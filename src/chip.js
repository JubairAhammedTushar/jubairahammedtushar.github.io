/*
 * The opening object: a realistic microchip (white ceramic package, brushed-metal lid etched
 * with the lab's name, gold gull-wing pins, glowing pin-1 marker). As the visitor scrolls it
 * burns away with an orange edge and the fibre cables burst out of its centre.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const dissolve = { uDissolve: { value: 0 }, uEdge: { value: new THREE.Color('#ff4d00') } };

const NOISE = /* glsl */`
uniform float uDissolve; uniform vec3 uEdge;
varying vec3 vDPos;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float dn(vec3 p){ return clamp((vn(p * 2.2) * 0.65 + vn(p * 6.0) * 0.35 - 0.26) / 0.48, 0.0, 1.0); }
`;

function withDissolve(mat, depth = false) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, dissolve);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vDPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float dN = dn(vDPos); if (dN < uDissolve * 1.08 - 0.04) discard;');
    if (!depth) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n float dE = 1.0 - smoothstep(0.0, 0.07, dN - (uDissolve * 1.08 - 0.04));\n totalEmissiveRadiance += uEdge * dE * step(0.001, uDissolve) * 12.0;');
    }
  };
  mat.customProgramCacheKey = () => 'dissolve-' + (depth ? 'd' : mat.type);
  return mat;
}

export function createChip({ mono = 'monospace', display = 'sans-serif' } = {}) {
  const group = new THREE.Group();
  const ceramic = withDissolve(new THREE.MeshPhysicalMaterial({ color: 0xebe7e3, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.35, envMapIntensity: 0.45 }));
  // Brushed metal lid with the etched label
  const lidC = document.createElement('canvas');
  lidC.width = lidC.height = 1024;
  const g = lidC.getContext('2d');
  g.fillStyle = '#c9c6c2'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '90,86,82'},${0.05 + Math.random() * 0.08})`; g.fillRect(0, Math.random() * 1024, 1024, 1); }
  g.fillStyle = 'rgba(60,56,52,.75)';
  g.font = `400 92px ${display}`; g.textAlign = 'center'; g.fillText('CIPHERLINE', 512, 470);
  g.font = `300 190px ${display}`; g.fillText('2300', 512, 650);
  g.font = `500 40px ${mono}`; g.fillText('JAT · SEC · CARDIFF', 512, 760);
  g.strokeStyle = 'rgba(60,56,52,.5)'; g.lineWidth = 6; g.strokeRect(120, 120, 784, 784);
  g.beginPath(); g.arc(190, 190, 26, 0, Math.PI * 2); g.fillStyle = 'rgba(60,56,52,.6)'; g.fill();
  const lidMap = new THREE.CanvasTexture(lidC);
  lidMap.colorSpace = THREE.SRGBColorSpace;
  lidMap.anisotropy = 8;
  const metal = withDissolve(new THREE.MeshPhysicalMaterial({ color: 0xe6e3df, map: lidMap, metalness: 0.85, roughness: 0.38, envMapIntensity: 0.55 }));
  const metalEdge = withDissolve(new THREE.MeshPhysicalMaterial({ color: 0xcfcbc6, metalness: 1, roughness: 0.3, envMapIntensity: 0.6 }));
  const gold = withDissolve(new THREE.MeshPhysicalMaterial({ color: 0xd9a95a, metalness: 1, roughness: 0.28, envMapIntensity: 0.7 }));
  const glowMat = withDissolve(new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0xff4d00, emissiveIntensity: 11, roughness: 0.4 }));
  const depth = withDissolve(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true);

  const S = 1.8, T = 0.18;
  const pkg = new THREE.Mesh(new RoundedBoxGeometry(S, T, S, 6, 0.05), ceramic);
  const lidSide = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.09, 1.16, 6, 0.07), metalEdge);
  lidSide.position.y = T / 2 + 0.035;
  const lidTop = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06), metal);
  lidTop.rotation.x = -Math.PI / 2;
  lidTop.position.y = T / 2 + 0.081;
  // Gull-wing pins on all four sides, merged into one mesh
  const pins = [], N = 14, pitch = (S - 0.3) / (N - 1);
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < N; k++) {
      const off = -((S - 0.3) / 2) + k * pitch;
      const flat = new THREE.BoxGeometry(0.05, 0.022, 0.2); flat.translate(off, 0, S / 2 + 0.1);
      const down = new THREE.BoxGeometry(0.05, 0.14, 0.022); down.translate(off, -0.07, S / 2 + 0.19);
      const foot = new THREE.BoxGeometry(0.05, 0.022, 0.1); foot.translate(off, -0.14, S / 2 + 0.235);
      [flat, down, foot].forEach(b => { b.rotateY(side * Math.PI / 2); pins.push(b); });
    }
  }
  const pinMesh = new THREE.Mesh(mergeGeometries(pins), gold);
  // Pin-1 marker and a soft glow line round the lid
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.045, 32), glowMat);
  dot.rotation.x = -Math.PI / 2;
  dot.position.set(-S / 2 + 0.16, T / 2 + 0.002, -S / 2 + 0.16);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.006, 8, 4, Math.PI * 2), glowMat);
  seam.rotation.set(Math.PI / 2, 0, Math.PI / 4);
  seam.scale.set(1.32, 1.32, 1);
  seam.position.y = T / 2 + 0.004;

  [pkg, lidSide, lidTop, pinMesh, dot, seam].forEach(m => {
    m.castShadow = true;
    m.receiveShadow = true;
    m.customDepthMaterial = depth;
    group.add(m);
  });
  const glowLight = new THREE.PointLight(0xff5a10, 0, 1.2, 2);
  glowLight.position.set(0, 0.4, 0);
  group.add(glowLight);
  return { group, uniforms: dissolve, glowLight };
}
