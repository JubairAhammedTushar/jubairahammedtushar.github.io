/*
 * The centrepiece: a hooded security analyst, built entirely from code.
 * Dark hood with a glowing visor, hex-shield emblem, typing on a holographic
 * keyboard between two floating screens (a log feed and a threat radar).
 * Idle animation: breathing, typing, glancing up at the visitor.
 * Units are metres; the figure stands on y = 0 facing +z.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const ADD = THREE.AdditiveBlending;

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function limb(r1, r2, len, mat, seg = 24) {
  const g = new THREE.CylinderGeometry(r1, r2, len, seg, 6);
  g.translate(0, -len / 2, 0);
  return new THREE.Mesh(g, mat);
}
function mapVerts(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  return geo;
}
function glowSprite(color, size) {
  const c = canvas(128, 128), g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), color, blending: ADD, transparent: true, depthWrite: false, toneMapped: false }));
  s.scale.set(size, size, 1);
  return s;
}

export function createOperative({ mono = '"IBM Plex Mono", monospace', palette = ['#2a4bff', '#3d6bff', '#7a3cff', '#b13cff', '#d64bff'] } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const cyan = new THREE.Color('#5fe0ff'), violet = new THREE.Color('#8a4dff');

  /* Materials */
  const knit = canvas(128, 128), kg = knit.getContext('2d');
  kg.fillStyle = '#16171f'; kg.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2600; i++) { kg.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.18)'; kg.fillRect(Math.random() * 128, Math.random() * 128, 1, 2); }
  const knitTex = tex(knit); knitTex.wrapS = knitTex.wrapT = THREE.RepeatWrapping; knitTex.repeat.set(6, 6);
  const hoodie = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: knitTex, roughness: 0.82, sheen: 0.9, sheenColor: new THREE.Color(0x463c86), sheenRoughness: 0.5 });
  const hoodieIn = new THREE.MeshStandardMaterial({ color: 0x050509, roughness: 1, side: THREE.BackSide });
  const pants = new THREE.MeshPhysicalMaterial({ color: 0x0e1019, roughness: 0.72, sheen: 0.6, sheenColor: new THREE.Color(0x3a4aa0), sheenRoughness: 0.4 });
  const glove = new THREE.MeshPhysicalMaterial({ color: 0x0c0c14, roughness: 0.45, clearcoat: 0.6 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.4, metalness: 0.2 });
  const void_ = new THREE.MeshBasicMaterial({ color: 0x010103 });
  const glowCyan = new THREE.MeshBasicMaterial({ color: cyan, toneMapped: false });
  const glowViolet = new THREE.MeshBasicMaterial({ color: violet, toneMapped: false });

  /* Shoes with glowing soles, legs */
  [-1, 1].forEach(s => {
    const sh = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.09, 0.29, 4, 0.04), shoe);
    sh.position.set(s * 0.1, 0.055, 0.045);
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.126, 0.022, 0.296, 2, 0.01), glowCyan);
    sole.userData.glow = true;
    sole.position.set(s * 0.1, 0.012, 0.045);
    body.add(sh, sole);
    const leg = limb(0.092, 0.07, 0.84, pants);
    leg.position.set(s * 0.1, 0.93, 0);
    body.add(leg);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 8, 28), pants);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(s * 0.1, 0.12, 0);
    body.add(cuff);
  });
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), pants);
  pelvis.scale.set(0.195, 0.12, 0.13);
  pelvis.position.y = 0.92;
  body.add(pelvis);

  /* Torso: a loose hoodie */
  const torso = new THREE.Group();
  torso.position.y = 0.82;
  body.add(torso);
  const prof = [[0, 0], [0.19, 0], [0.198, 0.03], [0.19, 0.08], [0.186, 0.2], [0.195, 0.34], [0.21, 0.46], [0.214, 0.53], [0.2, 0.585], [0.14, 0.62], [0.08, 0.64], [0, 0.645]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const shirtMesh = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), hoodie);
  shirtMesh.scale.set(1, 1, 0.66);
  torso.add(shirtMesh);
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.193, 0.018, 10, 64), hoodie);
  hem.rotation.x = Math.PI / 2; hem.scale.set(1, 0.66, 1); hem.position.y = 0.02;
  torso.add(hem);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 12, 40), hoodie);
  collar.rotation.x = Math.PI / 2; collar.scale.set(1, 0.85, 1); collar.position.y = 0.625;
  torso.add(collar);

  // Hex-shield emblem on the chest
  const emblem = new THREE.Group();
  emblem.position.set(-0.075, 0.45, 0.137);
  emblem.rotation.x = -0.18;
  const hexPts = [];
  for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; hexPts.push(V(Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0)); }
  emblem.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(hexPts), new THREE.LineBasicMaterial({ color: violet, toneMapped: false })));
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.026); sh.lineTo(0.02, 0.016); sh.lineTo(0.018, -0.004); sh.quadraticCurveTo(0.012, -0.02, 0, -0.028); sh.quadraticCurveTo(-0.012, -0.02, -0.018, -0.004); sh.lineTo(-0.02, 0.016); sh.closePath();
  const shieldMesh = new THREE.Mesh(new THREE.ShapeGeometry(sh), glowViolet);
  shieldMesh.userData.glow = true;
  emblem.add(shieldMesh);
  const eg = glowSprite(violet, 0.1); eg.position.z = 0.002; emblem.add(eg);
  torso.add(emblem);

  // Drawstrings with glowing tips
  [-1, 1].forEach(s => {
    const str = limb(0.005, 0.005, 0.16, new THREE.MeshStandardMaterial({ color: 0x2a2b3c, roughness: 0.8 }), 8);
    str.position.set(s * 0.035, 0.61, 0.11);
    str.rotation.x = -0.12;
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.016, 4, 8), glowCyan);
    tip.position.set(s * 0.035, 0.44, 0.13);
    torso.add(str, tip);
  });

  /* Arms: shoulder → elbow → hand, posed to type */
  const arms = [-1, 1].map(s => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.205, 0.54, 0);
    torso.add(shoulder);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.078, 28, 20), hoodie);
    cap.scale.set(1, 0.9, 0.9);
    shoulder.add(cap);
    shoulder.add(limb(0.074, 0.064, 0.3, hoodie));
    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    shoulder.add(elbow);
    elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.064, 20, 14), hoodie));
    elbow.add(limb(0.064, 0.052, 0.24, hoodie));
    const cuffR = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 24), hoodie);
    cuffR.rotation.x = Math.PI / 2; cuffR.position.y = -0.235;
    elbow.add(cuffR);
    const hand = new THREE.Group();
    hand.position.y = -0.25;
    elbow.add(hand);
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.078, 0.095, 0.032, 3, 0.014), glove);
    palm.position.y = -0.048;
    const fingers = new THREE.Mesh(new RoundedBoxGeometry(0.074, 0.05, 0.026, 3, 0.011), glove);
    fingers.position.set(0, -0.11, 0.012);
    fingers.rotation.x = 0.5;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.035, 4, 10), glove);
    thumb.position.set(-s * 0.042, -0.045, 0.01);
    thumb.rotation.z = s * 0.6;
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.004, 0.004), glowCyan);
    knuckle.position.set(0, -0.09, -0.018);
    hand.add(palm, fingers, thumb, knuckle);
    return { s, shoulder, elbow, hand };
  });

  /* Head in a deep hood, face hidden, glowing visor */
  const neck = limb(0.055, 0.06, 0.1, void_);
  neck.position.y = 0.68;
  torso.add(neck);
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.66;
  torso.add(headPivot);
  const head = new THREE.Group();
  head.position.set(0, 0.13, 0.01);
  headPivot.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.108, 40, 30), void_);
  face.scale.set(0.9, 1.12, 1);
  face.userData.dark = true;
  head.add(face);
  // Visor: a thin curved band across the eyes
  const visorGeo = new THREE.TorusGeometry(0.113, 0.0095, 12, 64, 1.7);
  const visor = new THREE.Mesh(visorGeo, new THREE.MeshBasicMaterial({ color: cyan, toneMapped: false }));
  visor.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.85);
  visor.scale.set(0.9, 1, 1);
  visor.position.y = 0.02;
  visor.userData.glow = true;
  head.add(visor);
  // soft halo around the visor (a wide, thin glow in front of the face)
  const haloC = canvas(256, 64), hg = haloC.getContext('2d');
  const hgr = hg.createRadialGradient(128, 32, 0, 128, 32, 128);
  hgr.addColorStop(0, 'rgba(255,255,255,.9)'); hgr.addColorStop(0.35, 'rgba(255,255,255,.25)'); hgr.addColorStop(1, 'rgba(255,255,255,0)');
  hg.fillStyle = hgr; hg.fillRect(0, 0, 256, 64);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075), new THREE.MeshBasicMaterial({ map: tex(haloC), color: cyan, transparent: true, blending: ADD, depthWrite: false, toneMapped: false }));
  halo.position.set(0, 0.02, 0.118);
  head.add(halo);

  // Hood: a shell with an oval opening at the front
  const hoodShape = (n, out) => {
    let x = n.x * 0.152, y = n.y * 0.178, z = n.z * 0.165;
    if (n.y < -0.2) { const k = smooth(-0.2, -0.9, n.y); x *= 1 + 0.5 * k; z *= 1 + 0.15 * k; y -= 0.03 * k; }
    if (n.y > 0.5 && n.z > 0) z += 0.03 * n.z * smooth(0.5, 0.9, n.y);   // the hood's peak leans forward
    return out.set(x, y, z);
  };
  const hoodGeo = new THREE.SphereGeometry(1, 80, 60, 0, Math.PI * 2, 0, Math.PI * 0.86);
  const unit = [];
  { const p0 = hoodGeo.attributes.position; for (let i = 0; i < p0.count; i++) unit.push(V(p0.getX(i), p0.getY(i), p0.getZ(i))); }
  mapVerts(hoodGeo, v => hoodShape(v.clone().normalize(), v));
  const ip = hoodGeo.index.array, tri = [];
  const inOpening = i => {
    const n = unit[i];
    return n.z > 0.05 && (n.x * n.x) / (0.62 * 0.62) + ((n.y + 0.12) * (n.y + 0.12)) / (0.72 * 0.72) < 1;
  };
  for (let i = 0; i < ip.length; i += 3) {
    if (inOpening(ip[i]) && inOpening(ip[i + 1]) && inOpening(ip[i + 2])) continue;
    tri.push(ip[i], ip[i + 1], ip[i + 2]);
  }
  hoodGeo.setIndex(tri);
  hoodGeo.computeVertexNormals();
  const hood = new THREE.Group();
  hood.position.set(0, 0.01, -0.012);
  hood.add(new THREE.Mesh(hoodGeo, hoodie), new THREE.Mesh(hoodGeo, hoodieIn));
  // thick rim around the opening
  const rimPts = [];
  for (let k = 0; k <= 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    const x = Math.cos(a) * 0.62, y = Math.sin(a) * 0.72 - 0.12;
    const zz = Math.sqrt(Math.max(0.02, 1 - x * x - y * y));
    rimPts.push(hoodShape(V(x, y, zz).normalize(), V()).multiplyScalar(1.01));
  }
  const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 96, 0.012, 10, true), hoodie);
  hood.add(rim);
  head.add(hood);

  /* Holographic keyboard and two floating screens */
  const holo = new THREE.Group();
  holo.userData.noSample = true;
  root.add(holo);
  const kbC = canvas(512, 192), kbG = kbC.getContext('2d');
  const kbTex = tex(kbC);
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: kbTex, transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  kb.position.set(0, 1.02, 0.36);
  kb.rotation.x = -Math.PI / 2 + 0.35;
  holo.add(kb);
  function drawKeys(t) {
    kbG.clearRect(0, 0, 512, 192);
    kbG.strokeStyle = 'rgba(120,140,255,.9)'; kbG.lineWidth = 3;
    kbG.strokeRect(4, 4, 504, 184);
    const cols = 14, rowsN = 4, w = 34, h = 36;
    for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) {
      const x = 14 + c * w + (r % 2) * 8, y = 16 + r * (h + 6);
      const lit = Math.sin(c * 12.9 + r * 7.3 + Math.floor(t * 9) * 3.1) > 0.82;
      kbG.fillStyle = lit ? 'rgba(95,224,255,.85)' : 'rgba(122,60,255,.22)';
      kbG.fillRect(x, y, w - 6, h);
    }
    kbG.fillStyle = 'rgba(122,60,255,.25)'; kbG.fillRect(120, 16 + 4 * 42, 270, 0);
    kbTex.needsUpdate = true;
  }

  const lines = ['auth      ok', 'fw        drop  tcp/23', 'ids       alert low', 'hash      sha256 ✓', 'tunnel    up', 'mfa       verified', 'logs      shipped', 'patch     applied', 'scan      complete', 'cert      valid', 'session   locked', 'policy    enforced'];
  function screen(w, h, x, y, z, ry) {
    const c = canvas(512, 340), t = tex(c);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    holo.add(m);
    return { c, g: c.getContext('2d'), t, m };
  }
  const left = screen(0.78, 0.52, -0.82, 1.72, 0.28, 0.55);
  const right = screen(0.78, 0.52, 0.82, 1.72, 0.28, -0.55);
  function frame(g, title) {
    g.clearRect(0, 0, 512, 340);
    g.fillStyle = 'rgba(20,20,70,.35)'; g.fillRect(0, 0, 512, 340);
    g.strokeStyle = 'rgba(120,140,255,.9)'; g.lineWidth = 3; g.strokeRect(3, 3, 506, 334);
    g.fillStyle = 'rgba(122,60,255,.35)'; g.fillRect(3, 3, 506, 36);
    g.fillStyle = '#e8ebff'; g.font = `600 20px ${mono}`; g.fillText(title, 16, 28);
    g.fillStyle = '#5fe0ff'; g.beginPath(); g.arc(486, 21, 6, 0, Math.PI * 2); g.fill();
  }
  function drawLog(t) {
    const g = left.g;
    frame(g, 'SOC // live log');
    const off = Math.floor(t * 2.2);
    g.font = `500 19px ${mono}`;
    for (let i = 0; i < 9; i++) {
      const l = lines[(off + i) % lines.length];
      g.fillStyle = i === 8 ? '#5fe0ff' : `rgba(200,205,255,${0.35 + i * 0.07})`;
      g.fillText(`[${String((off + i) % 60).padStart(2, '0')}] ${l}`, 16, 66 + i * 30);
    }
    left.t.needsUpdate = true;
  }
  function drawRadar(t) {
    const g = right.g;
    frame(g, 'THREAT // radar');
    const cx = 170, cy = 192, r = 128;
    g.strokeStyle = 'rgba(120,140,255,.5)'; g.lineWidth = 2;
    [1, 0.66, 0.33].forEach(k => { g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.stroke(); });
    g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
    const a = t * 1.6;
    const sw = g.createConicGradient ? g.createConicGradient(a - 0.9, cx, cy) : null;
    if (sw) {
      sw.addColorStop(0, 'rgba(95,224,255,0)'); sw.addColorStop(0.14, 'rgba(95,224,255,.45)'); sw.addColorStop(0.145, 'rgba(95,224,255,0)');
      g.fillStyle = sw; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    }
    [[0.6, 0.5], [2.2, 0.8], [4.1, 0.35]].forEach(([ang, d], i) => {
      const fade = 1 - (((a - ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      g.fillStyle = i === 1 ? `rgba(214,75,255,${0.3 + fade * 0.7})` : `rgba(95,224,255,${0.3 + fade * 0.7})`;
      g.beginPath(); g.arc(cx + Math.cos(ang) * r * d, cy + Math.sin(ang) * r * d, 6, 0, Math.PI * 2); g.fill();
    });
    g.font = `600 18px ${mono}`; g.fillStyle = '#c9ceff';
    g.fillText('THREAT LEVEL', 330, 120);
    g.fillStyle = '#6ef0c2'; g.font = `700 34px ${mono}`; g.fillText('LOW', 330, 160);
    g.fillStyle = 'rgba(200,205,255,.75)'; g.font = `500 17px ${mono}`;
    g.fillText('blocked   ' + (128 + Math.floor(t) % 900), 330, 220);
    g.fillText('watching  24/7', 330, 250);
    right.t.needsUpdate = true;
  }
  const holoGlow = glowSprite(violet, 1.6);
  holoGlow.position.set(0, 1.1, 0.4);
  holoGlow.material.opacity = 0.35;
  holo.add(holoGlow);

  /* Animation */
  const state = { look: 0, lookT: 3, yaw: 0, pitch: 0.32 };
  let lastDraw = -1;
  function update(t, dt, lookAt) {
    const br = Math.sin(t * 1.6);
    shirtMesh.scale.set(1 + br * 0.006, 1 + br * 0.004, 0.66 * (1 + br * 0.014));
    body.position.x = Math.sin(t * 0.45) * 0.01;
    body.rotation.z = Math.sin(t * 0.45) * 0.01;

    // Mostly heads-down typing; every few seconds looks up at the visitor.
    // When the visitor moves the cursor he stops typing and follows it; otherwise he types and glances up now and then.
    const follow = !!(lookAt && lookAt.active);
    if (!follow) {
      state.lookT -= dt;
      if (state.lookT < 0) { state.look = state.look ? 0 : 1; state.lookT = state.look ? 2.4 : 4 + Math.random() * 3; }
    }
    const looking = follow || state.look;
    const k = 1 - Math.exp(-dt * (follow ? 5 : 3));
    const wantPitch = follow ? -lookAt.y * 0.38 : state.look ? -0.05 : 0.34;
    const wantYaw = follow ? lookAt.x * 0.65 : state.look ? 0 : Math.sin(t * 0.3) * 0.12;
    state.pitch += (wantPitch - state.pitch) * k;
    state.yaw += (wantYaw - state.yaw) * k;
    headPivot.rotation.set(state.pitch, state.yaw, 0);
    visor.material.color.copy(cyan).lerp(violet, 0.35 + 0.35 * Math.sin(t * 1.3));
    halo.material.color.copy(visor.material.color);

    arms.forEach(a => {
      const tap = Math.max(0, Math.sin(t * 13 + (a.s > 0 ? 0 : 2.1))) * 0.07 * (looking ? 0.25 : 1);
      a.shoulder.rotation.set(-0.42, 0, a.s * 0.05);
      a.elbow.rotation.set(-1.08 - tap, 0, -a.s * 0.42);
      a.hand.rotation.set(0.1, 0, a.s * 0.25);
    });

    holo.position.y = Math.sin(t * 1.1) * 0.01;
    left.m.position.y = 1.72 + Math.sin(t * 0.9) * 0.025;
    right.m.position.y = 1.72 + Math.sin(t * 0.9 + 1.4) * 0.025;
    if (t - lastDraw > 0.1) { lastDraw = t; drawKeys(t); drawLog(t); drawRadar(t); }
  }
  drawKeys(0); drawLog(0); drawRadar(0);
  update(0, 0.016);
  return { group: root, update };
}
