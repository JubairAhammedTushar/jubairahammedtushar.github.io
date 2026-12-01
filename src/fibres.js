/*
 * Fibre-optic cable sculpture (after the white "fibres" reference).
 * About sixty thick, braided white cables are drawn as instanced tubes whose centrelines are
 * computed on the GPU, so they can morph between four arrangements as the visitor scrolls:
 *   0 a bloom: a twisted rope that flares into a bell, its cables running back to a glowing centre
 *   1 a bundle sweeping across the screen, with light pulses travelling along it
 *   2 the bundle hanging down from the top
 *   3 the bloom rising from the bottom of the screen
 * Real lighting: a standard PBR material (shadows, reflections) patched with the tube maths.
 */
import * as THREE from 'three';

const GLSL_HEAD = /* glsl */`
attribute vec2 aTube;            // x: position along the cable (0..1), y: angle round it
attribute vec4 iP;               // x: seed, y: length, z: radius, w: offset angle in the bundle
attribute vec2 iB;               // x: offset radius in the bundle, y: start along the bundle path
uniform float uTime, uM1, uM2, uM3, uGrow;
uniform vec3 uCore0, uCore3;
uniform float uR0, uR3, uTilt0, uTilt3, uYaw0;
uniform vec3 uS0, uS1, uS2, uS3;  // sweep bezier
uniform vec3 uD0, uD1;            // drop line
uniform float uBundle;
varying float vT, vGlow, vAO;
varying vec3 vTanV;
varying vec2 vRing;
vec3 gTan;

vec3 bez(float u){ float v = 1.0 - u; return v*v*v*uS0 + 3.0*v*v*u*uS1 + 3.0*v*u*u*uS2 + u*u*u*uS3; }
vec3 bezD(float u){ float v = 1.0 - u; return 3.0*v*v*(uS1-uS0) + 6.0*v*u*(uS2-uS1) + 3.0*u*u*(uS3-uS2); }
float stag(float m, float seed){ float d = clamp(m * 1.7 - seed * 0.7, 0.0, 1.0); return d * d * (3.0 - 2.0 * d); }

mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// The bloom from the reference: a twisted rope of cables comes in from behind, flares out into a bell,
// rolls over the rim and runs back across the face to the centre, where every cable ends in a glowing tip.
vec3 rosetteC(float t, vec3 core, float R, float tilt, float yaw, float flip, float g){
  float th = iP.w, seed = iP.x;
  vec3 p;
  if (t < 0.4) {
    float u = t / 0.4, v = 1.0 - u;
    // spine of the rope: from off-screen behind the bloom to the back of the bell
    vec3 S0 = vec3(1.4, 6.6 * flip, -5.0), S1 = vec3(0.8, 2.4 * flip, -3.4), S2 = vec3(0.0, 0.0, -2.0), S3 = vec3(0.0, 0.0, -0.62);
    vec3 sp = v*v*v*S0 + 3.0*v*v*u*S1 + 3.0*v*u*u*S2 + u*u*u*S3;
    float rho = mix(0.12 + 0.3 * sqrt(fract(seed * 3.1)), R * 0.9, u * u * u);
    float a = th + 2.8 * v * v;                      // the rope's twist loosens as it flares
    p = sp + vec3(cos(a), sin(a), 0.0) * rho;
  } else if (t < 0.52) {
    float v = (t - 0.4) / 0.12;                      // roll over the rim
    float rr = R * 0.9 + 0.3 * sin(v * 3.14159);
    p = vec3(cos(th) * rr, sin(th) * rr, -0.31 - 0.31 * cos(v * 3.14159));
  } else {
    float w = (t - 0.52) / 0.48;                     // across the face, into the hot centre
    float r = mix(R * 0.9, R * (0.08 + 0.24 * fract(seed * 5.13)), w);
    vec2 rad = vec2(cos(th), sin(th)), tng = vec2(-rad.y, rad.x);
    float wav = sin(w * 26.0 + seed * 0.8 + uTime * 0.9) * 0.034 * R * sin(w * 3.14159);
    p = vec3(rad * r + tng * wav, -0.3 * R * w * w);
  }
  p.yz = rot2(tilt) * p.yz;
  p.xz = rot2(yaw) * p.xz;
  return core + p * g;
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
  vec3 p = mix(rosetteC(t, uCore0, uR0, uTilt0, uYaw0, 1.0, max(uGrow, 0.02)), sweepC(t), e1);
  p = mix(p, dropC(t), e2);
  p = mix(p, rosetteC(t, uCore3, uR3, uTilt3, 0.0, -1.0, 1.0), e3);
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
  gTan = T;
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
      // glow: every cable ends in a glowing tip, the cables warm up towards the centre of the bloom,
      // and light pulses run along the bundle
      float tip = smoothstep(0.958, 0.985, aTube.x);
      float heat = clamp(roseW, 0.0, 1.0) * smoothstep(0.7, 1.0, aTube.x) * 0.55;
      float pulse = smoothstep(0.018, 0.0, abs(fract(aTube.x * 1.3 - uTime * 0.32 + s * 4.0) - 0.5)) * step(0.7, fract(s * 13.7));
      vGlow = tip * 1.5 + heat + bundleW * pulse * 1.2;
      vAO = mix(1.0 - 0.32 * smoothstep(0.7, 0.95, aTube.x), 1.0, bundleW * 0.85);
    `);
  if (!isDepth) {
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 fibreP; vec3 objectNormal; fibre(fibreP, objectNormal);\n vTanV = normalize(normalMatrix * gTan);\n vRing = vec2(cos(aTube.y), sin(aTube.y));');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGlow;\nvarying float vT, vGlow, vAO;\nvarying vec3 vTanV;\nvarying vec2 vRing;')
      // braided cable surface: three helical strands bumped into the normal and shaded into the grooves
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n float ph = atan(vRing.y, vRing.x) * 3.0 + vT * 176.0;\n normal = normalize(normal + vTanV * cos(ph) * 0.38);\n diffuseColor.rgb *= 0.86 + 0.14 * sin(ph);')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vAO;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow * vGlow * 0.85 + vec3(1.0, 0.78, 0.45) * max(vGlow - 1.0, 0.0) * 2.2;\n diffuseColor.rgb = mix(diffuseColor.rgb, uGlow, clamp(vGlow, 0.0, 1.0));');
  }
}

const fibreUniforms = {
  uTime: { value: 0 }, uM1: { value: 0 }, uM2: { value: 0 }, uM3: { value: 0 }, uGrow: { value: 1 },
  uCore0: { value: new THREE.Vector3(1.4, -0.1, 0) }, uCore3: { value: new THREE.Vector3(0, -2.6, 0) },
  uR0: { value: 1.75 }, uR3: { value: 2.6 }, uTilt0: { value: -0.3 }, uTilt3: { value: 0.1 }, uYaw0: { value: -0.45 }, uBundle: { value: 0.5 },
  uS0: { value: new THREE.Vector3(-7, -4.5, 1.5) }, uS1: { value: new THREE.Vector3(-1.5, -2.2, 0.5) },
  uS2: { value: new THREE.Vector3(1.5, 2.5, -0.5) }, uS3: { value: new THREE.Vector3(7.5, 4.8, -1.5) },
  uD0: { value: new THREE.Vector3(0.6, 4.4, -0.3) }, uD1: { value: new THREE.Vector3(0.6, -1.2, 0.3) },
  uGlow: { value: new THREE.Color('#ffa040') },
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
    iP.set([sd, 0.9 + 0.1 * Math.abs(Math.sin(s * 3.3)), 0.08 + 0.014 * Math.abs(Math.sin(s * 7.1)), (s / strands) * Math.PI * 2], s * 4);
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
