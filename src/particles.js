/*
 * One particle system that tells the opening story:
 *   A. the security analyst as a white point-cloud sculpture (the white opening)
 *   B. bursts into a fibre sphere with a glowing core (the ring)
 *   C. streams back down and becomes the solid analyst (the room)
 * Each point carries its position in all three shapes; the shader blends them.
 * Positions are in the figure's local space (figure stands on the platform).
 */
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const VERT = /* glsl */`
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute float aR; attribute float aT; attribute float aS; attribute float aG;
uniform float uM1; uniform float uM2; uniform float uTime; uniform float uSize; uniform float uSpin; uniform float uTilt;
uniform vec3 uHead; uniform vec3 uCore;
varying float vT; varying float vS; varying float vE1; varying float vE2; varying float vR; varying float vG;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float stag(float m, float r){ float d = clamp(m * 1.6 - r * 0.6, 0.0, 1.0); return d * d * (3.0 - 2.0 * d); }
void main(){
  vec3 a = aA - uHead;
  a.yz = rot(uTilt) * a.yz;
  a.xz = rot(uSpin) * a.xz;
  a += normalize(a + vec3(0.0001)) * 0.006 * sin(uTime * 2.0 + aR * 40.0);
  a += uHead;
  vec3 b = aB - uCore;
  b.xz = rot(uTime * 0.22) * b.xz;
  b *= 1.0 + 0.05 * sin(uTime * 1.4 + aT * 5.0 + aR * 3.0);
  b += uCore;
  float e1 = stag(uM1, aR), e2 = stag(uM2, fract(aR * 7.13));
  vec3 p = mix(a, b, e1);
  p = mix(p, aC, e2);
  float s1 = sin(e1 * 3.14159), s2 = sin(e2 * 3.14159);
  p.xz += rot(aR * 6.2832) * vec2(0.9 * s1 + 0.7 * s2, 0.0);
  p.y += (aR - 0.5) * 0.9 * s1 + 0.6 * s2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * (0.7 + 0.6 * aR) * mix(1.0, 1.25, e1 * (1.0 - e2)) / -mv.z;
  gl_Position = projectionMatrix * mv;
  vT = aT; vS = aS; vE1 = e1; vE2 = e2; vR = aR; vG = aG;
}`;
const FRAG = /* glsl */`
uniform float uLight; uniform float uFade; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
varying float vT; varying float vS; varying float vE1; varying float vE2; varying float vR; varying float vG;
void main(){
  vec2 c = gl_PointCoord - 0.5; float r = length(c);
  if (r > 0.5) discard;
  vec3 bustLight = mix(vec3(0.018, 0.02, 0.07), vec3(0.5, 0.52, 0.7), vS);
  vec3 bustDark = mix(vec3(0.25, 0.3, 0.85), vec3(0.85, 0.88, 1.0), vS);
  vec3 col = mix(bustDark, bustLight, uLight);
  col = mix(col, mix(vec3(0.2, 0.75, 1.0), vec3(0.35, 0.2, 0.95), uLight), vG);
  vec3 tip = mix(vec3(0.62, 0.68, 1.0), vec3(0.3, 0.32, 0.5), uLight);
  vec3 urchin = mix(mix(uC2, uC3, vR), tip, smoothstep(0.05, 0.75, vT));
  col = mix(col, urchin, vE1);
  col = mix(col, mix(uC1, uC3, vR), vE2);
  float core = mix(1.0, mix(0.3, 1.0, smoothstep(0.0, 0.45, vT)), vE1 * (1.0 - vE2) * (1.0 - uLight));
  float a = uFade * (1.0 - smoothstep(0.32, 0.5, r)) * mix(1.0, 0.5, vE1 * (1.0 - vE2) * (1.0 - uLight)) * core;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

export function createMorphParticles({ opGroup, figure, count = 20000, head = new THREE.Vector3(0, 0, 0), core = new THREE.Vector3(0, 3.0, 0), colors = ['#3d6bff', '#7a3cff', '#d64bff'] }) {
  const K = 14;
  const N = Math.floor(count / K) * K;
  const aA = new Float32Array(N * 3), aB = new Float32Array(N * 3), aC = new Float32Array(N * 3);
  const aR = new Float32Array(N), aT = new Float32Array(N), aS = new Float32Array(N), aG = new Float32Array(N);
  const pos = new THREE.Vector3(), nrm = new THREE.Vector3();
  const light = new THREE.Vector3(-0.8, 0.45, 0.45).normalize();

  // A is filled from the analyst's surface below (same points as C, shaded for the white opening)
  // B: the fibre sphere — strands radiating from a glowing core
  const strands = N / K, golden = Math.PI * (3 - Math.sqrt(5));
  const d = new THREE.Vector3(), curl = new THREE.Vector3();
  for (let s = 0; s < strands; s++) {
    const y = 1 - (s / (strands - 1)) * 2, rad = Math.sqrt(1 - y * y), th = golden * s;
    d.set(Math.cos(th) * rad, y, Math.sin(th) * rad);
    curl.set(Math.sin(s * 1.7), Math.cos(s * 2.3), Math.sin(s * 0.9)).multiplyScalar(0.5);
    const len = 1.7 + 0.4 * Math.sin(s * 12.9898);
    for (let k = 0; k < K; k++) {
      const t = k / (K - 1), idx = s * K + k;
      const dir = d.clone().addScaledVector(curl, t * t).normalize();
      const r = 0.28 + len * Math.pow(t, 0.85);
      aB.set([core.x + dir.x * r, core.y + dir.y * r, core.z + dir.z * r], idx * 3);
      aT[idx] = t;
    }
  }

  // A and C: the analyst's surface (solid parts only, not the holographic screens)
  figure.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(figure.matrixWorld).invert();
  const samplers = [];
  let total = 0;
  opGroup.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    for (let p = o; p; p = p.parent) if (p.userData.noSample) return;
    const g = o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const smp = new MeshSurfaceSampler(new THREE.Mesh(g)).build();
    const area = smp.distribution[smp.distribution.length - 1];
    const glow = !!o.userData.glow, dark = !!o.userData.dark;
    const weight = glow ? area * 6 : dark ? area * 1.6 : area;   // glowing details and the face void get extra points so they read
    total += weight;
    samplers.push({ smp, weight, glow, dark });
  });
  let i = 0;
  samplers.forEach((sm, si) => {
    const n = si === samplers.length - 1 ? N - i : Math.round((N * sm.weight) / total);
    for (let k = 0; k < n && i < N; k++, i++) {
      sm.smp.sample(pos, nrm);
      aC.set([pos.x, pos.y, pos.z], i * 3);
      aA.set([pos.x, pos.y, pos.z], i * 3);
      const lit = Math.max(0, nrm.dot(light)), facing = Math.max(0, nrm.z);
      aS[i] = sm.dark ? 0 : Math.min(1, Math.pow(lit, 0.8) * 0.8 + facing * 0.25);
      aG[i] = sm.glow ? 1 : 0;
    }
  });
  for (; i < N; i++) { aC.set(aC.slice(0, 3), i * 3); aA.set(aA.slice(0, 3), i * 3); }

  // random order so each stage's points mix across the others
  for (let k = 0; k < N; k++) aR[k] = Math.random();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(aA.slice(), 3));
  geo.setAttribute('aA', new THREE.BufferAttribute(aA, 3));
  geo.setAttribute('aB', new THREE.BufferAttribute(aB, 3));
  geo.setAttribute('aC', new THREE.BufferAttribute(aC, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
  geo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
  geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geo.setAttribute('aG', new THREE.BufferAttribute(aG, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.5, 0), 6);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    uniforms: {
      uM1: { value: 0 }, uM2: { value: 0 }, uTime: { value: 0 }, uSize: { value: 30 }, uSpin: { value: 0 }, uTilt: { value: 0 },
      uLight: { value: 1 }, uFade: { value: 1 }, uHead: { value: head }, uCore: { value: core },
      uC1: { value: new THREE.Color(colors[0]) }, uC2: { value: new THREE.Color(colors[1]) }, uC3: { value: new THREE.Color(colors[2]) },
    },
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, uniforms: mat.uniforms, material: mat };
}
