/*
 * Portfolio opening: a realistic fibre-optic cable sculpture that morphs as the visitor
 * scrolls (flat rosette with a glowing core → sweeping bundle → hanging bundle → half-rosette).
 *
 * Every panel is drawn from the page's own HTML (projects, skills, jobs,
 * education, contact), so index.html stays the single source of truth and the
 * page still reads in full without WebGL or JavaScript.
 *
 * Build: npm install && npm run build   (writes assets/world.js)
 */
import * as THREE from 'three';
import { createFibres } from './fibres.js';
import { createChip } from './chip.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const ramp = (p, a, b) => ease(clamp((p - a) / (b - a)));
const text = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const pad = n => String(n).padStart(2, '0');

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COARSE = matchMedia('(pointer: coarse)').matches;

const SANS = '"Inter", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

/* ------------------------------------------------------------------ */
/* Palettes: warm studio whites and greys with one orange glow           */
/* ------------------------------------------------------------------ */
const DISPLAY = '"Inter Tight", "Inter", system-ui, sans-serif';
const LIGHT = { a: '#f6f3f0', b: '#e7e0db', acc: '#ff6a1a', ink: '#141312', sub: '#6f6863', light: true };
const STONE = { a: '#ece6e2', b: '#d8cfca', acc: '#ff6a1a', ink: '#141312', sub: '#6a625d', light: true };
const DARK = { a: '#1d1b1a', b: '#2d2a28', acc: '#ff7a2e', ink: '#f6f2ee', sub: '#b5ada7' };
const PAL = {
  cobalt: LIGHT, cyan: STONE, indigo: LIGHT, steel: STONE,
  night: DARK, violet: DARK, magenta: STONE,
  silk: { ...DARK, silk: true },
};

/* ------------------------------------------------------------------ */
/* Read the page into gallery items                                    */
/* ------------------------------------------------------------------ */
function firstSentences(s, n) {
  const parts = s.match(/[^.!?]+[.!?]+/g) || [s];
  return parts.slice(0, n).join('').trim();
}

function collectItems() {
  const motifFor = t =>
    /cipherline/i.test(t) ? 'net' :
    /operations/i.test(t) ? 'soc' :
    /identity/i.test(t) ? 'lock' :
    /offensive/i.test(t) ? 'term' :
    /archer|router/i.test(t) ? 'wave' :
    /malware|windows/i.test(t) ? 'shield' :
    /mark 2000|jacg/i.test(t) ? 'timeline' :
    /diploma/i.test(t) ? 'grades' : 'net';
  const projPal = ['cobalt', 'cyan', 'violet', 'night', 'indigo', 'magenta', 'steel', 'violet'];

  const projects = $$('#projects article.card').map((a, i) => {
    const title = text($('h3', a));
    const num = (text($('.idx', a)).match(/\d+/) || [pad(i + 1)])[0];
    const summary = $$(':scope > p', a).find(p => !p.classList.contains('domain'));
    return {
      kind: 'project', label: `Project ${num}`, status: text($('.status', a)), title,
      sub: text($('.domain', a)), text: text(summary), tags: $$('.tag', a).map(text),
      body: $('.writeup .body', a), motif: motifFor(title), pal: projPal[i % projPal.length], el: a, path: `projects/${num}`,
    };
  });

  const about = $('#about');
  const aboutItem = about && {
    kind: 'about', label: 'About', title: text($('h2', about)),
    quote: firstSentences(text($('.prose p', about)), 2), body: $('.prose', about), pal: 'silk', path: 'about',
  };
  const fig = $('#projects figure.lab-map');
  const mapItem = fig && {
    kind: 'map', label: 'Lab map', title: 'How the lab fits together', sub: 'JAT Cipherline 2300', body: fig, pal: 'cobalt', path: 'lab/map',
  };

  const skillPal = ['night', 'indigo', 'cyan', 'violet', 'cobalt', 'magenta'];
  const skills = $$('#skills .skill').map((s, i) => ({
    kind: 'skill', label: 'Focus area', title: text($('h3', s)), tags: $$('.tag', s).map(text), pal: skillPal[i % skillPal.length], path: `focus/${pad(i + 1)}`,
  }));

  const jobs = $$('#experience .job').map((j, i) => ({
    kind: 'job', label: 'Experience', when: text($('.when', j)), title: text($('h3', j)),
    sub: text($('.org', j)), text: text($('.what', j)), pal: i % 2 ? 'night' : 'steel', path: `experience/${pad(i + 1)}`,
  }));
  const eduPal = ['violet', 'night', 'cyan', 'indigo'];
  const edu = $$('#education .job').map((j, i) => ({
    kind: 'job', label: 'Education', when: text($('.when', j)), title: text($('h3', j)),
    sub: text($('.org', j)), text: text($('.what', j)), pal: eduPal[i % eduPal.length], path: `education/${pad(i + 1)}`,
  }));

  const contact = $('#contact');
  const email = text($('.mail .addr', contact));
  const ghLink = contact && $('a[href^="https://github.com/JubairAhammedTushar"]', contact);
  const liLink = contact && $('a[href*="linkedin.com"]', contact);
  const codeLink = $('a[href^="https://github.com/JubairAhammedTushar/cipherline-lab"]');

  const links = [];
  if (codeLink) links.push({
    kind: 'link', label: 'Public code', title: 'Cipherline code', sub: 'github.com/JubairAhammedTushar/cipherline-lab',
    text: 'The detection code, tests, architecture notes and small security examples from my lab. The live installers and private settings are not included.',
    href: codeLink.href, action: 'Open the repository ↗', motif: 'code', pal: 'night', path: 'code/cipherline-lab',
  });
  const linksTail = [];
  if (ghLink) linksTail.push({
    kind: 'link', label: 'Profile', title: 'GitHub', sub: 'JubairAhammedTushar',
    text: 'My public repositories, including this website and the Cipherline lab code.',
    href: ghLink.href, action: 'Open GitHub ↗', pal: 'steel', path: 'github',
  });
  if (liLink) linksTail.push({
    kind: 'link', label: 'Profile', title: 'LinkedIn', sub: 'jubair-ahammed-tushar',
    text: 'My work history and professional updates.', href: liLink.href, action: 'Open LinkedIn ↗', pal: 'indigo', path: 'linkedin',
  });
  if (contact) linksTail.push({
    kind: 'link', label: 'Contact', title: 'Let’s talk.', sub: email, text: text($('.lead', contact)),
    href: '#contact', action: 'Go to my contact details', pal: 'silk', big: true, path: 'contact',
  });

  const next = $('#projects .next');
  const learnText = text(next).replace(/^What I want to learn next:\s*/i, '');
  const learnItem = next && {
    kind: 'learn', label: 'Next', title: 'What I want to learn next', text: learnText, pal: 'cyan', path: 'next',
    list: learnText.replace(/\.$/, '').split(/,\s*(?:and\s+)?/).map(s => s.charAt(0).toUpperCase() + s.slice(1)),
  };

  const rows = [
    [...projects, aboutItem, mapItem].filter(Boolean),
    [...links, ...skills, ...linksTail].filter(Boolean),
    [learnItem, ...jobs, ...edu].filter(Boolean),
  ];
  const items = rows.flat();
  items.forEach((it, i) => { it.index = i; });
  return { items, rows };
}

/* ------------------------------------------------------------------ */
/* Poster drawing (2D canvas): HUD-style screens. 1024 x 640 frame.    */
/* ------------------------------------------------------------------ */
const FW = 1024, FH = 640;

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function wrap(g, str, maxW) {
  const words = String(str).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
function clipText(g, s, maxW) {
  if (g.measureText(s).width <= maxW) return s;
  let t = s;
  while (t.length > 1 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd() + '…';
}
function fit(g, str, font, size, maxW, maxLines, min = 30) {
  for (let s = size; s >= min; s -= 3) {
    g.font = font(s);
    const lines = wrap(g, str, maxW);
    if (lines.length <= maxLines) return { lines, size: s };
  }
  g.font = font(min);
  const lines = wrap(g, str, maxW).slice(0, maxLines);
  lines[maxLines - 1] = clipText(g, lines[maxLines - 1] + '…', maxW);
  return { lines, size: min };
}
function oneLine(g, s, x, y, maxW, size, family, weight, color) {
  let sz = size;
  g.font = `${weight} ${sz}px ${family}`;
  while (sz > 16 && g.measureText(s).width > maxW) { sz -= 2; g.font = `${weight} ${sz}px ${family}`; }
  g.fillStyle = color;
  g.fillText(clipText(g, s, maxW), x, y);
}
function glow(g, x, y, r, col, a) {
  const rg = g.createRadialGradient(x, y, 0, x, y, r);
  rg.addColorStop(0, hexA(col, a));
  rg.addColorStop(1, hexA(col, 0));
  g.fillStyle = rg;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function chipW(g, t, size) { g.font = `500 ${size}px ${MONO}`; return g.measureText(t).width + 26; }
function chip(g, x, y, t, P, size = 20, fill) {
  const w = chipW(g, t, size), h = size + 16, c = 8;
  g.beginPath();
  g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + c); g.closePath();
  g.fillStyle = fill || hexA(P.acc, 0.1);
  g.fill();
  g.strokeStyle = hexA(P.acc, 0.55);
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = P.ink;
  g.textBaseline = 'middle';
  g.fillText(t, x + 13, y + h / 2 + 1);
  g.textBaseline = 'alphabetic';
  return w;
}
function chipsWrap(g, tags, x, y, maxW, P, maxRows, size) {
  let cx = x, cy = y, row = 0;
  const h = size + 16, gap = 10;
  for (const t of tags) {
    const w = chipW(g, t, size);
    if (cx + w > x + maxW) { row++; if (row >= maxRows) break; cx = x; cy += h + gap; }
    chip(g, cx, cy, t, P, size);
    cx += w + gap;
  }
}
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
function header(g, it, P) {
  g.font = `500 19px ${MONO}`;
  g.fillStyle = P.acc;
  g.fillText(`JAT://${it.path || slug(it.title)}`, 52, 72);
  const right = it.status || `ID 0x${(0x1a0 + it.index * 37).toString(16).toUpperCase()}`;
  const w = chipW(g, right, 17);
  chip(g, FW - 52 - w, 48, right, P, 17, hexA(P.a, 0.85));
  g.fillStyle = P.acc;
  g.beginPath(); g.arc(FW - 52 - w - 16, 66, 5, 0, Math.PI * 2); g.fill();
}
function titleBlock(g, str, P, { x = 52, top, bottom, maxW, size, lines: maxLines, min = 36, lh = 1.04, weight = 400 }) {
  const { lines, size: s } = fit(g, str, v => `${weight} ${v}px ${DISPLAY}`, size, maxW, maxLines, min);
  g.font = `${weight} ${s}px ${DISPLAY}`;
  g.fillStyle = P.ink;
  const step = s * lh;
  const first = bottom != null ? bottom - (lines.length - 1) * step : top + s * 0.8;
  lines.forEach((l, i) => g.fillText(l, x, first + i * step));
  return { first, last: first + (lines.length - 1) * step, size: s };
}

let grainCanvas;
function grain(g) {
  if (!grainCanvas) {
    grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = 160;
    const x = grainCanvas.getContext('2d');
    const d = x.createImageData(160, 160);
    const r = rng(42);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = r() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = r() * 20;
    }
    x.putImageData(d, 0, 0);
  }
  g.save();
  g.globalCompositeOperation = 'overlay';
  g.fillStyle = g.createPattern(grainCanvas, 'repeat');
  g.fillRect(0, 0, FW, FH);
  g.restore();
}
function nodeBox(g, x, y, t, P, opt = {}) {
  const size = opt.size || 19;
  g.font = `600 ${size}px ${MONO}`;
  const w = opt.w || g.measureText(t).width + 36, h = opt.h || 46;
  rr(g, x - w / 2, y - h / 2, w, h, 6);
  g.fillStyle = opt.fill || hexA(P.a, 0.92);
  g.fill();
  g.strokeStyle = opt.stroke || hexA(P.acc, 0.85);
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = opt.color || P.ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, x, y + 1);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
}
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

/* White cables with glowing orange tips, like the hero sculpture. */
function silk(g, ox = 470, oy = -40, sc = 1) {
  const r = rng(77);
  g.save();
  g.lineCap = 'round';
  for (let k = 0; k < 46; k++) {
    const t = k / 46;
    const x0 = ox + (60 + t * 360) * sc, y0 = oy + 720 * sc;
    const x3 = ox + (520 + t * 120) * sc, y3 = oy + (40 + t * 160) * sc;
    const c1x = ox + (40 + t * 200) * sc, c1y = oy + (420 - t * 60) * sc, c2x = ox + (480 - t * 60) * sc, c2y = oy + (380 + t * 40) * sc;
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 15 * sc;
    g.beginPath(); g.moveTo(x0 + 4, y0 + 6); g.bezierCurveTo(c1x + 4, c1y + 6, c2x + 4, c2y + 6, x3 + 4, y3 + 6); g.stroke();
    const shade = 200 + Math.floor(r() * 50);
    g.strokeStyle = `rgb(${shade},${shade - 4},${shade - 8})`; g.lineWidth = 12 * sc;
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3 * sc;
    g.beginPath(); g.moveTo(x0 - 3, y0 - 3); g.bezierCurveTo(c1x - 3, c1y - 3, c2x - 3, c2y - 3, x3 - 3, y3 - 3); g.stroke();
    if (r() < 0.45) { glow(g, x3, y3, 26 * sc, '#ff6a1a', 0.8); g.fillStyle = '#ffb27a'; g.beginPath(); g.arc(x3, y3, 6 * sc, 0, Math.PI * 2); g.fill(); }
  }
  g.restore();
}

/* Motifs: one picture per project, on the right of the screen. */
const MOTIF = {
  net(g, P) {
    const cx = 760, cy = 345;
    g.save();
    g.setLineDash([5, 9]);
    g.lineWidth = 2;
    [110, 190, 262].forEach((r, i) => {
      g.strokeStyle = hexA(P.acc, 0.4 - i * 0.1);
      g.beginPath();
      for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.stroke();
    });
    g.restore();
    const nodes = [['Proxmox', -150, -140], ['VPN', 160, -128], ['SOC', -160, 138], ['Kali', 162, 140]];
    g.strokeStyle = hexA(P.acc, 0.85);
    g.lineWidth = 2.5;
    nodes.forEach(([, dx, dy]) => line(g, cx, cy, cx + dx, cy + dy));
    nodes.forEach(([t, dx, dy]) => nodeBox(g, cx + dx, cy + dy, t, P));
    glow(g, cx, cy, 130, P.acc, 0.5);
    g.beginPath();
    for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 78, cy + Math.sin(a) * 78); }
    g.fillStyle = P.acc; g.fill();
    g.fillStyle = P.a;
    g.textAlign = 'center';
    g.font = `600 19px ${MONO}`; g.fillText('CIPHERLINE', cx, cy - 4);
    g.font = `700 34px ${DISPLAY}`; g.fillText('2300', cx, cy + 30);
    g.textAlign = 'left';
  },
  soc(g, P) {
    const r = rng(7), x0 = 560, base = 540, w = 22, gap = 10, n = 13, hot = [3, 8, 11];
    g.strokeStyle = hexA(P.ink, 0.08); g.lineWidth = 1;
    for (let y = 220; y <= base; y += 80) line(g, x0, y, x0 + n * (w + gap), y);
    const hs = [];
    for (let i = 0; i < n; i++) {
      const h = 50 + r() * 250; hs.push(h);
      g.fillStyle = hot.includes(i) ? P.acc : hexA(P.ink, 0.2);
      g.fillRect(x0 + i * (w + gap), base - h, w, h);
    }
    g.save();
    g.setLineDash([8, 8]); g.strokeStyle = hexA(P.acc, 0.75); g.lineWidth = 2;
    line(g, x0 - 10, 330, x0 + n * (w + gap), 330);
    g.restore();
    g.font = `500 18px ${MONO}`; g.fillStyle = P.sub; g.fillText('alert threshold', x0, 318);
    const i = 8, bx = x0 + i * (w + gap) + w / 2, top = base - hs[i];
    chip(g, bx - 70, top - 58, 'rule matched', P, 17, hexA(P.a, 0.9));
  },
  lock(g, P) {
    const cx = 760, cy = 360, r = rng(11);
    g.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const rad = 70 + k * 16;
      g.strokeStyle = hexA(P.acc, 0.85 - k * 0.06);
      g.lineWidth = 6;
      let a = r() * Math.PI * 2;
      const end = a + Math.PI * 2;
      while (a < end) {
        const len = 0.35 + r() * 1.1;
        g.beginPath(); g.arc(cx, cy, rad, a, Math.min(a + len, end)); g.stroke();
        a += len + 0.14 + r() * 0.3;
      }
    }
    g.lineCap = 'butt';
    g.strokeStyle = P.ink; g.lineWidth = 9;
    g.beginPath(); g.arc(cx, cy - 12, 22, Math.PI, Math.PI * 2); g.stroke();
    line(g, cx - 22, cy - 12, cx - 22, cy); line(g, cx + 22, cy - 12, cx + 22, cy);
    rr(g, cx - 36, cy - 4, 72, 56, 8); g.fillStyle = P.ink; g.fill();
    g.fillStyle = P.a; g.beginPath(); g.arc(cx, cy + 20, 7, 0, Math.PI * 2); g.fill();
  },
  term(g, P) {
    const x = 540, y = 118, w = 432, h = 412;
    rr(g, x, y, w, h, 10); g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
    g.strokeStyle = hexA(P.acc, 0.4); g.lineWidth = 2; g.stroke();
    [P.acc, hexA(P.ink, 0.4), hexA(P.ink, 0.22)].forEach((c, i) => {
      g.fillStyle = c; g.beginPath(); g.arc(x + 30 + i * 24, y + 30, 7, 0, Math.PI * 2); g.fill();
    });
    const rows = [
      ['$ nmap -sV metasploitable', P.acc], ['PORT     STATE  SERVICE', P.sub], ['21/tcp   open   ftp', P.ink],
      ['22/tcp   open   ssh', P.ink], ['80/tcp   open   http', P.ink], ['', P.ink],
      ['$ wireshark -i lab0', P.acc], ['capturing on lab0 …', P.sub],
    ];
    g.font = `500 21px ${MONO}`;
    rows.forEach(([t, c], i) => { g.fillStyle = c; g.fillText(t, x + 28, y + 86 + i * 38); });
    g.fillStyle = P.acc; g.fillRect(x + 28, y + 86 + rows.length * 38 - 20, 12, 24);
  },
  wave(g, P) {
    const ax = 600, ay = 470, bx = 900, by = 250;
    g.save();
    g.lineWidth = 3; g.setLineDash([12, 10]); g.strokeStyle = hexA(P.acc, 0.95);
    g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(640, 250, bx, by); g.stroke();
    g.setLineDash([]); g.lineWidth = 14; g.strokeStyle = hexA(P.acc, 0.12);
    g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(640, 250, bx, by); g.stroke();
    g.restore();
    g.lineCap = 'round';
    for (let k = 1; k <= 4; k++) {
      g.strokeStyle = hexA(P.acc, 0.9 - k * 0.18); g.lineWidth = 5;
      g.beginPath(); g.arc(bx, by, 24 * k + 10, -Math.PI * 0.82, -Math.PI * 0.18); g.stroke();
    }
    g.lineCap = 'butt';
    [[ax, ay], [bx, by]].forEach(([x, y]) => {
      g.fillStyle = P.acc; g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill();
      g.strokeStyle = hexA(P.acc, 0.4); g.lineWidth = 2; g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.stroke();
    });
    g.font = `500 20px ${MONO}`; g.fillStyle = P.sub;
    g.fillText('Cardiff', ax - 36, ay + 52);
    g.fillText('Bangladesh', bx - 64, by + 52);
    chip(g, 668, 336, 'WireGuard', P, 17, hexA(P.a, 0.9));
  },
  shield(g, P) {
    const x = 560, y = 140, w = 400, h = 262;
    rr(g, x, y, w, h, 10); g.fillStyle = hexA(P.a, 0.6); g.fill();
    g.strokeStyle = hexA(P.ink, 0.55); g.lineWidth = 3; g.stroke();
    g.fillStyle = hexA(P.ink, 0.55);
    g.beginPath(); g.moveTo(740, y + h); g.lineTo(780, y + h); g.lineTo(792, y + h + 58); g.lineTo(728, y + h + 58); g.closePath(); g.fill();
    rr(g, 680, y + h + 56, 160, 10, 5); g.fill();
    const cx = 760, cy = 270;
    glow(g, cx, cy, 150, P.acc, 0.4);
    g.beginPath();
    g.moveTo(cx, cy - 92); g.lineTo(cx + 74, cy - 64); g.lineTo(cx + 68, cy + 6);
    g.quadraticCurveTo(cx + 56, cy + 66, cx, cy + 92);
    g.quadraticCurveTo(cx - 56, cy + 66, cx - 68, cy + 6);
    g.lineTo(cx - 74, cy - 64); g.closePath();
    g.fillStyle = P.acc; g.fill();
    g.strokeStyle = P.a; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx - 30, cy + 2); g.lineTo(cx - 6, cy + 26); g.lineTo(cx + 34, cy - 22); g.stroke();
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  },
  timeline(g, P) {
    const x = 600, ys = [180, 330, 480];
    const rows = [['Mark 2000', 'Ubuntu laptop experiments'], ['JACG-2300', 'Design and installer prototype'], ['JAT Cipherline 2300', 'Built and installed']];
    g.strokeStyle = hexA(P.sub, 0.6); g.lineWidth = 3; line(g, x, ys[0], x, ys[2]);
    rows.forEach(([t, s], i) => {
      const y = ys[i], last = i === rows.length - 1;
      g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2);
      g.fillStyle = last ? P.acc : P.a; g.fill();
      g.strokeStyle = P.acc; g.lineWidth = 3; g.stroke();
      oneLine(g, t, x + 36, y + 8, 330, 32, DISPLAY, 600, P.ink);
      g.font = `500 19px ${SANS}`; g.fillStyle = P.sub; g.fillText(s, x + 37, y + 40);
    });
  },
  grades(g, P) {
    const rows = [['96%', 'CCNA syllabus module'], ['93%', 'Linux'], ['25/25', 'Ethical Hacking final']];
    rows.forEach(([n, t], i) => {
      const y = 200 + i * 132;
      g.font = `700 84px ${DISPLAY}`; g.fillStyle = P.acc; g.fillText(n, 620, y);
      g.font = `500 20px ${MONO}`; g.fillStyle = P.sub; g.fillText(t, 624, y + 34);
    });
  },
  code(g, P) {
    const x = 560, y = 130, w = 410, h = 390;
    rr(g, x, y, w, h, 10); g.fillStyle = 'rgba(0,0,0,.4)'; g.fill();
    g.strokeStyle = hexA(P.acc, 0.35); g.lineWidth = 2; g.stroke();
    g.font = `500 20px ${MONO}`; g.fillStyle = P.acc; g.fillText('detections/', x + 26, y + 44);
    const r = rng(3);
    let ly = y + 78;
    for (let i = 0; i < 9; i++) {
      const indent = Math.floor(r() * 3) * 28, len = 70 + r() * 220;
      g.fillStyle = [P.acc, hexA(P.ink, 0.55), hexA(P.sub, 0.7)][i % 3];
      g.fillRect(x + 26 + indent, ly, len, 12);
      ly += 33;
    }
  },
};

/* Screen layouts by kind. */
const DRAW = {
  project(g, it, P) {
    MOTIF[it.motif](g, P, it);
    header(g, it, P);
    titleBlock(g, it.title, P, { bottom: FH - 112, maxW: 460, size: 66, lines: 3, min: 38 });
    oneLine(g, it.sub, 52, FH - 64, 500, 22, MONO, 500, P.sub);
  },
  skill(g, it, P) {
    glow(g, 900, 560, 380, P.acc, 0.3);
    header(g, it, P);
    const t = titleBlock(g, it.title, P, { top: 120, maxW: 900, size: 76, lines: 2, min: 48 });
    chipsWrap(g, it.tags, 52, t.last + 56, 916, P, 4, 21);
  },
  job(g, it, P) {
    header(g, it, P);
    g.font = `600 24px ${MONO}`; g.fillStyle = P.acc; g.fillText(it.when, 52, 132);
    const t = titleBlock(g, it.title, P, { top: 160, maxW: 916, size: 58, lines: 3, min: 38 });
    let y = t.last + 52;
    oneLine(g, it.sub, 52, y, 916, 25, SANS, 600, P.ink);
    y += 48;
    g.font = `400 22px ${SANS}`; g.fillStyle = P.sub;
    const ls = wrap(g, it.text, 916);
    const room = Math.max(0, Math.floor((FH - 44 - y) / 32) + 1);
    ls.slice(0, room).forEach((l, i) => {
      const last = i === room - 1 && ls.length > room;
      g.fillText(last ? clipText(g, l + '…', 916) : l, 52, y + i * 32);
    });
  },
  about(g, it, P) {
    if (P.silk) silk(g, 440, -40, 1.05);
    header(g, it, P);
    const t = titleBlock(g, it.title, P, { top: 128, maxW: 620, size: 70, lines: 3, min: 44 });
    g.font = `400 26px ${SANS}`; g.fillStyle = P.sub;
    wrap(g, it.quote, 560).slice(0, 5).forEach((l, i) => g.fillText(l, 52, t.last + 64 + i * 36));
  },
  map(g, it, P) {
    header(g, it, P);
    const t = titleBlock(g, it.title, P, { top: 120, maxW: 340, size: 52, lines: 3, min: 36 });
    g.font = `500 19px ${MONO}`; g.fillStyle = P.sub; g.fillText(it.sub, 52, t.last + 44);
    const X = 448, W = 520;
    g.strokeStyle = hexA(P.acc, 0.8); g.lineWidth = 2;
    nodeBox(g, X + 125, 120, 'Family devices', P, { w: 230 });
    nodeBox(g, X + W - 125, 120, 'My phone & laptop', P, { w: 230 });
    line(g, X + 125, 143, X + 125, 177);
    nodeBox(g, X + 125, 200, 'Home router', P, { w: 230 });
    line(g, X + 125, 223, X + 125, 262);
    g.save(); g.setLineDash([7, 7]); g.strokeStyle = hexA(P.acc, 0.9); line(g, X + W - 125, 143, X + W - 125, 262); g.restore();
    g.font = `500 17px ${MONO}`; g.fillStyle = P.sub; g.fillText('Tailscale', X + W - 115, 210);
    g.save(); g.setLineDash([8, 7]); g.strokeStyle = hexA(P.acc, 0.6); rr(g, X, 264, W, 320, 10); g.stroke(); g.restore();
    const boxes = ['VPN gateway', 'SOC · Wazuh', 'Services', 'Splunk', 'Kali Linux'];
    boxes.forEach((b, i) => nodeBox(g, X + 136 + (i % 2) * 248, 312 + Math.floor(i / 2) * 78, b, P, { w: 224, h: 56, size: 18 }));
    g.font = `500 17px ${MONO}`; g.fillStyle = P.sub; g.fillText('Proxmox VE · one HP mini PC', X + 22, 566);
  },
  learn(g, it, P) {
    glow(g, 900, 120, 380, P.acc, 0.22);
    header(g, it, P);
    const t = titleBlock(g, it.title, P, { top: 120, maxW: 900, size: 66, lines: 2, min: 44 });
    let y = t.last + 74;
    (it.list || []).slice(0, 5).forEach(s => {
      g.font = `600 24px ${MONO}`; g.fillStyle = P.acc; g.fillText('>', 52, y);
      oneLine(g, s, 92, y, 870, 27, SANS, 500, P.ink);
      y += 56;
    });
  },
  link(g, it, P) {
    if (P.silk) silk(g, 420, -60, 1.1);
    else if (it.motif) MOTIF[it.motif](g, P, it);
    else glow(g, 820, 480, 460, P.acc, 0.3);
    header(g, it, P);
    g.font = `500 96px ${DISPLAY}`; g.fillStyle = P.acc; g.textAlign = 'right'; g.fillText('↗', FW - 52, 200); g.textAlign = 'left';
    titleBlock(g, it.title, P, { bottom: FH - 150, maxW: it.motif ? 470 : 820, size: it.big ? 132 : 110, lines: 2, min: 56, lh: 0.95, weight: 300 });
    oneLine(g, it.sub, 52, FH - 84, it.motif ? 470 : 900, 25, MONO, 500, P.sub);
  },
};

function drawPoster(g, it) {
  const P = PAL[it.pal] || LIGHT;
  g.save();
  rr(g, 0, 0, FW, FH, 18);
  g.clip();
  const lg = g.createLinearGradient(0, 0, FW, FH);
  lg.addColorStop(0, P.a); lg.addColorStop(1, P.b);
  g.fillStyle = lg;
  g.fillRect(0, 0, FW, FH);
  g.strokeStyle = hexA(P.ink, 0.035); g.lineWidth = 1;
  for (let x = 32; x < FW; x += 32) line(g, x, 0, x, FH);
  for (let y = 32; y < FH; y += 32) line(g, 0, y, FW, y);
  glow(g, 780, 330, 420, P.acc, P.light ? 0.1 : 0.16);
  (DRAW[it.kind] || DRAW.link)(g, it, P);
  grain(g);
  g.restore();
  g.save();
  rr(g, 1, 1, FW - 2, FH - 2, 17);
  g.strokeStyle = P.light ? 'rgba(20,19,18,.12)' : 'rgba(255,255,255,.12)';
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}

function posterCanvas(it, w, opaqueBg) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round((w * FH) / FW);
  const g = c.getContext('2d');
  if (opaqueBg) { g.fillStyle = opaqueBg; g.fillRect(0, 0, c.width, c.height); }
  g.scale(w / FW, w / FW);
  drawPoster(g, it);
  return c;
}

const urlCache = new Map();
function posterURL(it, w = 1600) {
  const k = `${it.index}:${w}`;
  if (!urlCache.has(k)) urlCache.set(k, posterCanvas(it, w, '#e7e0db').toDataURL('image/jpeg', 0.9));
  return urlCache.get(k);
}

/* ------------------------------------------------------------------ */
/* Detail view (works with or without WebGL)                           */
/* ------------------------------------------------------------------ */
function setupDetail(items) {
  const dlg = $('#detail');
  if (!dlg || typeof dlg.showModal !== 'function') return () => {};
  const img = $('#detailImg', dlg), count = $('#detailCount', dlg), kicker = $('#detailKicker', dlg);
  const title = $('#detailTitle', dlg), sub = $('#detailSub', dlg), body = $('#detailText', dlg);
  const scroller = $('.detail-scroll', dlg) || dlg;
  let cur = 0;

  const kickerFor = it =>
    it.kind === 'project' ? [it.label, it.status].filter(Boolean).join(' · ') :
    it.kind === 'job' ? `${it.label} · ${it.when}` : it.label;

  function contentFor(it) {
    const frag = document.createDocumentFragment();
    const para = t => { const p = document.createElement('p'); p.textContent = t; return p; };
    if (it.kind === 'learn') {
      const ul = document.createElement('ul');
      (it.list || []).forEach(s => { const li = document.createElement('li'); li.textContent = s; ul.append(li); });
      frag.append(ul);
    } else if (it.text) frag.append(para(it.text));
    if (it.body) {
      const c = it.body.cloneNode(true);
      c.removeAttribute('id');
      $$('[id]', c).forEach(n => n.removeAttribute('id'));
      $$('[aria-labelledby]', c).forEach(n => { n.removeAttribute('aria-labelledby'); n.setAttribute('aria-label', 'Diagram of how the lab fits together'); });
      c.classList.add('detail-rich');
      frag.append(c);
    }
    if (it.tags && it.tags.length) {
      const t = document.createElement('div');
      t.className = 'tags';
      it.tags.forEach(x => { const s = document.createElement('span'); s.className = 'tag'; s.textContent = x; t.append(s); });
      frag.append(t);
    }
    if (it.href) {
      const a = document.createElement('a');
      a.className = 'btn pri';
      a.href = it.href;
      a.textContent = it.action;
      if (/^https?:/.test(it.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      else a.addEventListener('click', () => dlg.close());
      const row = document.createElement('div');
      row.className = 'cta';
      row.append(a);
      frag.append(row);
    }
    return frag;
  }

  function show(i) {
    cur = (i + items.length) % items.length;
    const it = items[cur];
    count.textContent = `${pad(cur + 1)} / ${pad(items.length)}`;
    img.src = posterURL(it);
    img.alt = '';
    kicker.textContent = kickerFor(it);
    title.textContent = it.title;
    sub.textContent = it.kind === 'project' || it.kind === 'job' || it.kind === 'map' || it.kind === 'link' ? it.sub || '' : '';
    sub.hidden = !sub.textContent;
    body.replaceChildren(contentFor(it));
    scroller.scrollTop = 0;
  }
  function open(i) {
    show(i);
    if (!dlg.open) {
      dlg.showModal();
      document.documentElement.classList.add('modal-open');
    }
  }
  dlg.addEventListener('close', () => document.documentElement.classList.remove('modal-open'));
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.classList.contains('detail-scroll')) dlg.close(); });
  $$('[data-go]', dlg).forEach(b => b.addEventListener('click', () => show(cur + Number(b.dataset.go))));
  $$('[data-close]', dlg).forEach(b => b.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('keydown', e => {
    if (e.code === 'ArrowRight') { e.preventDefault(); show(cur + 1); }
    if (e.code === 'ArrowLeft') { e.preventDefault(); show(cur - 1); }
  });
  return open;
}

/* Poster thumbnails on the project cards and the featured block. */
function decoratePage(items, open) {
  const projects = items.filter(i => i.kind === 'project');
  const flag = $('#flagArt');
  const cipher = projects.find(p => p.motif === 'net') || projects[0];
  const btn = $('#openGallery');
  if (btn) { btn.hidden = false; btn.addEventListener('click', () => open(0)); }
  const work = [];
  if (flag && cipher) work.push(() => {
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = posterURL(cipher, 1400);
    flag.replaceChildren(im); flag.classList.add('has-art');
  });
  projects.forEach(p => work.push(() => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'thumb';
    b.setAttribute('aria-label', `Open ${p.title} in the gallery view`);
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = posterURL(p, 1200);
    b.append(im);
    b.addEventListener('click', () => open(p.index));
    p.el.prepend(b);
  }));
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 300 }) : setTimeout(f, 60));
  const step = () => { const f = work.shift(); if (f) { f(); idle(step); } };
  idle(step);
}

/* ------------------------------------------------------------------ */
/* The fibre-optic sculpture scene                                       */
/* ------------------------------------------------------------------ */
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function buildWorld(data, open) {
  const lab = $('#top.lab3d');
  const stage = $('.stage', lab);
  const canvas = $('canvas.gl', lab);
  const intro = $('.intro', lab);
  const caps = $$('.cap', lab);
  const cue = $('.cue', lab);
  const side = $('.hero-side', lab);
  const browse = $('#browse');
  if (browse) browse.addEventListener('click', () => open(0));

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    lab.classList.add('no-gl');
    return;
  }
  const small = COARSE || innerWidth < 700;
  // Full native resolution (up to 4K on a 4K screen); steps down only if frames get slow.
  const maxPR = Math.min(window.devicePixelRatio || 1, small ? 3 : 2);
  let pr = maxPR;
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  if (REDUCE) lab.classList.add('rm');

  const scene = new THREE.Scene();
  // Warm light-grey studio backdrop, brighter in the middle
  const bg = new THREE.CanvasTexture(makeCanvas(1024, 1024, (g, w, h) => {
    const rg = g.createRadialGradient(w * 0.58, h * 0.42, 0, w * 0.5, h * 0.5, w * 0.75);
    rg.addColorStop(0, '#f3efec'); rg.addColorStop(0.55, '#e3dcd8'); rg.addColorStop(1, '#cfc5c0');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  }));
  bg.colorSpace = THREE.SRGBColorSpace;
  scene.background = bg;

  // Soft studio reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 11);
  scene.add(new THREE.HemisphereLight(0xfffaf5, 0xc9bdb6, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-3.5, 6, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 25 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffe3d1, 0.6);
  fill.position.set(5, -2, 4);
  scene.add(fill);
  const coreLight = new THREE.PointLight(0xffa850, 1.2, 3.4, 2);
  scene.add(coreLight);

  // The opening object: a microchip the cables burst out of
  const chip = createChip({ mono: MONO, display: DISPLAY });
  scene.add(chip.group);

  const fib = createFibres({ strands: small ? 56 : 64, segments: small ? 50 : 66, radial: small ? 10 : 14 });
  scene.add(fib.mesh);
  const U = fib.uniforms;

  // A hot, fiery glow at the centre of the bloom
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(makeCanvas(256, 256, (g) => {
    const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,226,150,1)'); rg.addColorStop(0.14, 'rgba(255,150,40,.92)'); rg.addColorStop(0.4, 'rgba(255,104,16,.4)'); rg.addColorStop(1, 'rgba(255,90,10,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  })), transparent: true, depthWrite: false, opacity: 0.85 }));
  scene.add(glow);

  // Embers drifting up from the hot centre
  const EMB = small ? 36 : 64;
  const embPos = new Float32Array(EMB * 3), embSeed = Array.from({ length: EMB }, () => [Math.random(), Math.random(), Math.random(), Math.random()]);
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
  const embers = new THREE.Points(embGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(makeCanvas(64, 64, (g) => {
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,244,210,1)'); rg.addColorStop(0.3, 'rgba(255,150,50,.9)'); rg.addColorStop(1, 'rgba(255,110,30,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  })), size: 0.075, transparent: true, depthWrite: false, opacity: 0.9 }));
  embers.frustumCulled = false;
  scene.add(embers);

  // Post-processing: multisampled HDR target, bloom only on the glowing tips and pulses
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.5, 0.35, 3.4);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Layout per screen shape: where each arrangement sits
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    const portrait = camera.aspect < 0.85;
    camera.fov = portrait ? 46 : 30;
    camera.updateProjectionMatrix();
    if (portrait) {
      U.uCore0.value.set(0, 1.25, 0); U.uR0.value = 1.45; U.uYaw0.value = -0.3;
      U.uCore3.value.set(0, -3.7, 0); U.uR3.value = 2.4;
      U.uS0.value.set(-4, -6, 1); U.uS1.value.set(-1.5, -2, 0.5); U.uS2.value.set(1.6, 2, -0.5); U.uS3.value.set(4, 7, -1);
      U.uD0.value.set(0, 6.5, -0.3); U.uD1.value.set(0, -0.5, 0.3);
    } else {
      U.uCore0.value.set(1.6, 0, 0); U.uR0.value = 1.75; U.uYaw0.value = -0.45;
      U.uCore3.value.set(1.75, -2.9, 0); U.uR3.value = 2.5;
      U.uS0.value.set(-7, -4.5, 1.5); U.uS1.value.set(-1.5, -2.2, 0.5); U.uS2.value.set(1.5, 2.5, -0.5); U.uS3.value.set(7.5, 4.8, -1.5);
      U.uD0.value.set(0.7, 4.4, -0.3); U.uD1.value.set(0.7, -0.8, 0.3);
    }
  }
  layout();
  new ResizeObserver(layout).observe(stage);

  const ptr = new THREE.Vector2(), par = new THREE.Vector2();
  addEventListener('pointermove', e => { ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }, { passive: true });

  let p = REDUCE ? 0 : 0, visible = true, raf = 0, last = performance.now(), firstFrame = true, perfN = 0, perfT = 0, capOn = -1;
  function progress() {
    if (REDUCE) return 0;
    const r = lab.getBoundingClientRect();
    const span = r.height - stage.clientHeight;
    return span > 1 ? clamp(-r.top / span) : 0;
  }
  const tmp = new THREE.Vector3();

  function update(dt, t) {
    const pt = progress();
    p += (pt - p) * (1 - Math.exp(-dt * 4.5));
    if (Math.abs(pt - p) < 0.0004) p = pt;
    const tm = REDUCE ? 0 : t;
    // Story: chip → it burns away as the cables burst out → sweep → drop → half-rosette
    const burn = REDUCE ? 0 : ramp(p, 0.05, 0.24);
    chip.uniforms.uDissolve.value = burn;
    chip.group.visible = burn < 0.999;
    U.uGrow.value = REDUCE ? 0 : ramp(p, 0.07, 0.28);
    U.uM1.value = ramp(p, 0.32, 0.52);
    U.uM2.value = ramp(p, 0.54, 0.7);
    U.uM3.value = ramp(p, 0.73, 0.93);
    U.uTime.value = tm;
    par.lerp(ptr, 1 - Math.exp(-dt * 2.5));
    fib.mesh.rotation.y = par.x * 0.25 + (REDUCE ? 0 : Math.sin(tm * 0.15) * 0.08);
    fib.mesh.rotation.x = -par.y * 0.12;
    camera.position.set(par.x * 0.3, par.y * 0.2, 11);
    camera.lookAt(0, 0, 0);

    // the chip floats at the rosette's core, tilted to show its lid, turning towards the cursor
    chip.group.position.copy(U.uCore0.value).applyEuler(fib.mesh.rotation);
    chip.group.rotation.set(0.95 - par.y * 0.25 + burn * 0.4, -0.55 + par.x * 0.6 + (REDUCE ? 0 : Math.sin(tm * 0.4) * 0.1) + burn * 1.2, 0.08);
    chip.group.scale.setScalar(camera.aspect < 0.85 ? 0.82 : 1);

    // core glow follows whichever rosette is showing
    const s3 = U.uM3.value, s1 = U.uM1.value;
    tmp.copy(U.uCore0.value).lerp(U.uCore3.value, s3).applyEuler(fib.mesh.rotation);
    glow.position.copy(tmp);
    coreLight.position.copy(tmp);
    const roseVis = Math.max(1 - s1, s3) * Math.max(U.uGrow.value, s3);
    glow.material.opacity = 0.82 * roseVis;
    glow.scale.setScalar((0.95 + 0.07 * Math.sin(tm * 2.3)) * (s3 > 0.5 ? 1.35 : 1) * (camera.aspect < 0.85 ? 0.85 : 1));
    coreLight.intensity = 4.5 * roseVis;
    // embers rise from the centre and fade; a few stay around while the cables travel
    for (let i = 0; i < EMB; i++) {
      const [a, b, c, d] = embSeed[i];
      const life = (a + tm * (0.05 + 0.07 * b)) % 1, ang = c * Math.PI * 2 + life * 1.5, r = 0.3 + 2.2 * d * life;
      embPos[i * 3] = tmp.x + Math.cos(ang) * r;
      embPos[i * 3 + 1] = tmp.y + Math.sin(ang) * r * 0.7 + life * 1.4;
      embPos[i * 3 + 2] = tmp.z + 0.6 + Math.sin(ang * 2) * 0.4;
    }
    embGeo.attributes.position.needsUpdate = true;
    embers.material.opacity = 0.9 * (0.3 + 0.7 * roseVis);

    // captions
    const step = p < 0.2 ? 0 : p < 0.53 ? 1 : p < 0.72 ? 2 : 3;
    if (step !== capOn) { capOn = step; caps.forEach(c => c.classList.toggle('on', Number(c.dataset.step) === step)); }
    const introO = 1 - ramp(p, 0.06, 0.15);
    intro.style.opacity = String(introO);
    intro.style.visibility = introO < 0.01 ? 'hidden' : '';
    if (cue) cue.style.opacity = String(1 - ramp(p, 0.02, 0.08));
    if (side) side.style.opacity = String(introO);
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now / 1000);
    composer.render();
    if (firstFrame) { firstFrame = false; canvas.classList.add('ready'); lab.classList.add('gl-ready'); }
    perfN++; perfT += dt;
    if (perfN >= 90) {
      if (perfT / perfN > 1 / 38 && pr > 1.25) { pr = Math.max(1.25, pr - 0.5); renderer.setPixelRatio(pr); layout(); }
      perfN = 0; perfT = 0;
    }
    raf = requestAnimationFrame(frame);
  }
  const start = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) start(); }, { rootMargin: '80px' }).observe(lab);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', () => start());
  lab.classList.add('is-3d');
  start();
}

/* ------------------------------------------------------------------ */
async function main() {
  const data = collectItems();
  if (!data.items.length) return;
  if (document.fonts && document.fonts.load) {
    const faces = [
      `300 40px ${DISPLAY}`, `400 40px ${DISPLAY}`, `500 24px ${SANS}`, `600 24px ${SANS}`,
      `400 22px ${SANS}`, `500 20px ${MONO}`, `600 20px ${MONO}`,
    ];
    await Promise.race([
      Promise.all(faces.map(f => document.fonts.load(f).catch(() => null))),
      new Promise(r => setTimeout(r, 2500)),
    ]);
  }
  const open = setupDetail(data.items);
  const lab = $('#top.lab3d');
  const hasGL = (() => {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  })();
  if (lab && hasGL) buildWorld(data, open);
  else if (lab) lab.classList.add('no-gl');
  decoratePage(data.items, open);
}

main();
