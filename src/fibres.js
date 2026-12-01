/*
 * Fibre-optic cable sculpture (after the white "fibres" reference).
 * Hundreds of thick white cables are drawn as instanced tubes whose centrelines are
 * computed on the GPU, so they can morph between four arrangements as the visitor scrolls:
 *   0 a flat, wavy rosette of cables radiating from a glowing core
 *   1 a bundle sweeping across the screen, with light pulses travelling along it
 *   2 the bundle hanging down from the top
 *   3 a half-rosette rising from the bottom with a glowing core
 * Real lighting: a standard PBR material (shadows, reflections) patched with the tube maths.
 */
import * as THREE from 'three';

const GLSL_HEAD = /* glsl */`
attribute vec2 aTube;            // x: position along the cable (0..1), y: angle round it
attribute vec4 iP;               // x: seed, y: length, z: radius, w: offset angle in the bundle
attribute vec2 iB;               // x: offset radius in the bundle, y: start along the bundle path
uniform float uTime, uM1, uM2, uM3, uGrow;
uniform vec3 uCore0, uCore3;
uniform float uR0, uR3, uTilt0, uTilt3;
uniform vec3 uS0, uS1, uS2, uS3;  // sweep bezier
uniform vec3 uD0, uD1;            // drop line
uniform float uBundle;
varying float vT, vGlow, vAO;

vec3 bez(float u){ float v = 1.0 - u; return v*v*v*uS0 + 3.0*v*v*u*uS1 + 3.0*v*u*u*uS2 + u*u*u*uS3; }
vec3 bezD(float u){ float v = 1.0 - u; return 3.0*v*v*(uS1-uS0) + 6.0*v*u*(uS2-uS1) + 3.0*u*u*(uS3-uS2); }
float stag(float m, float seed){ float d = clamp(m * 1.7 - seed * 0.7, 0.0, 1.0); return d * d * (3.0 - 2.0 * d); }

mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// A flat rosette facing the viewer: wavy cables radiating from a glowing centre, ends curling up at the rim
vec3 rosetteC(float t, vec3 core, float R, float tilt){
  float seed = iP.x, th = iP.w;
  float r = mix(0.3, R * iP.y, t);
  vec2 radial = vec2(cos(th), sin(th)), tang = vec2(-radial.y, radial.x);
  float wav = sin(t * 16.0 + float(gl_InstanceID % 2) * 3.1416 + uTime * 0.6) * 0.07 * smoothstep(0.08, 0.35, t);
  vec2 xy = radial * r + tang * wav;
  float layer = (fract(seed * 7.31) - 0.5) * 0.05;
  float z = -0.42 * (1.0 - t) * (1.0 - t) + 0.5 * smoothstep(0.8, 1.0, t) + layer * (0.4 + t);
  vec3 p = vec3(xy, z);
  p.yz = rot2(tilt) * p.yz;
  return core + p;
}
vec3 frameOff(vec3 T, float ang, float rad){
  vec3 N = normalize(cross(T, abs(T.z) < 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
  vec3 B = cross(T, N);
  return (N * cos(ang) + B * sin(ang)) * rad;
}
vec3 sweepC(float t){
  float u = clamp(iB.y + t * 0.62, 0.0, 1.0);
  vec3 T = normalize(bezD(u));
  return bez(u) + frameOff(T, iP.w + u * 5.0, iB.x * uBundle);
}
vec3 dropC(float t){
  float u = clamp(iB.y * 0.5 + t * 0.75, 0.0, 1.0);
  vec3 P = mix(uD0, uD1, u);
  P.x += sin(u * 3.0 + iP.x * 2.0) * 0.05;
  return P + frameOff(normalize(uD1 - uD0), iP.w + u * 3.0, iB.x * uBundle * 0.8);
}
vec3 centre(float t){
  float s = iP.x;
  float e1 = stag(uM1, s), e2 = stag(uM2, fract(s * 3.7)), e3 = stag(uM3, fract(s * 5.3));
  vec3 p = mix(rosetteC(t, uCore0, uR0 * max(uGrow, 0.02), uTilt0), sweepC(t), e1);
  p = mix(p, dropC(t), e2);
  p = mix(p, rosetteC(t, uCore3, uR3, uTilt3), e3);
  // strands swing outward while they travel between shapes
  float sw = sin(e1 * 3.14159) + sin(e2 * 3.14159) + sin(e3 * 3.14159);
  p += vec3(sin(s * 40.0), cos(s * 31.0), sin(s * 23.0)) * 0.35 * sw * t;
  return p;
}
void fibre(out vec3 pos, out vec3 nrm){
  float t = aTube.x, ang = aTube.y;
  vec3 c = centre(t);
  vec3 c2 = centre(min(1.0, t + 0.01));
  vec3 T = t < 0.99 ? normalize(c2 - c) : normalize(c - centre(t - 0.01));
  float rad = iP.z * smoothstep(0.0, 0.04, t) * sqrt(max(0.0, 1.0 - smoothstep(0.955, 1.0, t)));
  rad *= clamp(uGrow * 1.4 + stag(uM1, iP.x), 0.0, 1.0);   // cables grow out of the chip
  vec3 n = normalize(frameOff(T, ang, 1.0));
  pos = c + n * rad;
  nrm = n;
}
`;

function patch(shader, isDepth) {
  Object.assign(shader.uniforms, fibreUniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n' + GLSL_HEAD)
    .replace('#include <begin_vertex>', (isDepth ? 'vec3 transformed; vec3 fN; fibre(transformed, fN);' : 'vec3 transformed = fibreP;') + /* glsl */`
      float s = iP.x;
      float e1 = stag(uM1, s), e2 = stag(uM2, fract(s * 3.7)), e3 = stag(uM3, fract(s * 5.3));
      float roseW = (1.0 - e1) + e3 * (1.0 - 0.0);
      float bundleW = clamp(e1 - e3, 0.0, 1.0);
      vT = aTube.x;
      // glow: bead at each cable tip in the rosette, a hot core, and pulses running along the bundle
      float tip = smoothstep(0.962, 0.99, aTube.x) * step(0.55, fract(s * 9.1));
      float core = 1.0 - smoothstep(0.0, 0.13, aTube.x);
      float pulse = smoothstep(0.018, 0.0, abs(fract(aTube.x * 1.3 - uTime * 0.32 + s * 4.0) - 0.5)) * step(0.7, fract(s * 13.7));
      vGlow = clamp(roseW, 0.0, 1.0) * (tip * 1.4 + core * 0.9) + bundleW * pulse * 1.4;
      vAO = mix(mix(0.45, 1.0, smoothstep(0.08, 0.5, aTube.x)), 1.0, bundleW * 0.85);
    `);
  if (!isDepth) {
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 fibreP; vec3 objectNormal; fibre(fibreP, objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow;\nvarying float vT, vGlow, vAO;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vAO;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow * vGlow * 6.0;\n diffuseColor.rgb = mix(diffuseColor.rgb, uGlow, clamp(vGlow, 0.0, 1.0));');
  }
}

const fibreUniforms = {
  uTime: { value: 0 }, uM1: { value: 0 }, uM2: { value: 0 }, uM3: { value: 0 }, uGrow: { value: 1 },
  uCore0: { value: new THREE.Vector3(1.4, -0.1, 0) }, uCore3: { value: new THREE.Vector3(0, -2.6, 0) },
  uR0: { value: 1.75 }, uR3: { value: 2.6 }, uTilt0: { value: 0.32 }, uTilt3: { value: 0.12 }, uBundle: { value: 0.5 },
  uS0: { value: new THREE.Vector3(-7, -4.5, 1.5) }, uS1: { value: new THREE.Vector3(-1.5, -2.2, 0.5) },
  uS2: { value: new THREE.Vector3(1.5, 2.5, -0.5) }, uS3: { value: new THREE.Vector3(7.5, 4.8, -1.5) },
  uD0: { value: new THREE.Vector3(0.6, 4.4, -0.3) }, uD1: { value: new THREE.Vector3(0.6, -1.2, 0.3) },
  uGlow: { value: new THREE.Color('#ff5a0a') },
};

export function createFibres({ strands = 700, segments = 44, radial = 10, shadows = true } = {}) {
  // one cable: a ring of `radial` vertices at each of `segments + 1` steps along it
  const base = new THREE.BufferGeometry();
  const tube = [], idx = [];
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < radial; j++) tube.push(i / segments, (j / radial) * Math.PI * 2);
  }
  for (let i = 0; i < segments; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + ((j + 1) % radial), c = a + radial, d = b + radial;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('aTube', new THREE.Float32BufferAttribute(tube, 2));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(tube.length / 2 * 3), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(tube.length / 2 * 3), 3));
  void base;

  const iP = new Float32Array(strands * 4), iB = new Float32Array(strands * 2);
  for (let s = 0; s < strands; s++) {
    const seed = (Math.sin(s * 12.9898) * 43758.5453) % 1;
    const sd = Math.abs(seed);
    iP.set([sd, 0.9 + 0.1 * Math.abs(Math.sin(s * 3.3)), 0.068 + 0.012 * Math.abs(Math.sin(s * 7.1)), (s / strands) * Math.PI * 2], s * 4);
    iB.set([Math.sqrt(Math.abs(Math.sin(s * 1.7))) , Math.abs(Math.sin(s * 5.9)) * 0.38], s * 2);
  }
  geo.setAttribute('iP', new THREE.InstancedBufferAttribute(iP, 4));
  geo.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 2));
  geo.instanceCount = strands;

  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), emissive: 0x000000 });
  mat.onBeforeCompile = sh => patch(sh, false);
  mat.customProgramCacheKey = () => 'fibres';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  if (shadows) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = sh => patch(sh, true);
    depth.customProgramCacheKey = () => 'fibres-depth';
    mesh.customDepthMaterial = depth;
  }
  return { mesh, uniforms: fibreUniforms };
}
