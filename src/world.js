/*
 * 3D gallery for the portfolio: a ring of panels that the camera dives into,
 * landing in a dark cyber room (hex-grid floor, data-stream ribbons in the cover
 * banner's blue-violet) with Tushar, from his photo, on a hex platform in the middle.
 *
 * Every panel is drawn from the page's own HTML (projects, skills, jobs,
 * education, contact), so index.html stays the single source of truth and the
 * page still reads in full without WebGL or JavaScript.
 *
 * Build: npm install && npm run build   (writes assets/world.js)
 */
import * as THREE from 'three';
import { createOperative } from './operative.js';
import { createMorphParticles } from './particles.js';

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

const SANS = '"IBM Plex Sans", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

/* ------------------------------------------------------------------ */
/* Palettes: the cover banner's black and blue-violet silk             */
/* ------------------------------------------------------------------ */
const DISPLAY = '"Space Grotesk", "IBM Plex Sans", system-ui, sans-serif';
const PAL = {
  cobalt:  { a: '#020a26', b: '#0b3aa8', acc: '#5fb2ff', ink: '#eef6ff', sub: '#a6cdf5' },
  indigo:  { a: '#05061c', b: '#1c2488', acc: '#7f96ff', ink: '#eef0ff', sub: '#aeb8ff' },
  violet:  { a: '#0a0420', b: '#3a1888', acc: '#b48cff', ink: '#f4eeff', sub: '#c9b6ff' },
  magenta: { a: '#110419', b: '#561272', acc: '#ea7aff', ink: '#fdeeff', sub: '#e3b0f5' },
  cyan:    { a: '#01111b', b: '#074b6c', acc: '#5fe0ff', ink: '#e8fbff', sub: '#9cdcef' },
  night:   { a: '#030308', b: '#12122a', acc: '#8f7dff', ink: '#f2f0ff', sub: '#a7a3cc' },
  steel:   { a: '#06080f', b: '#1a2236', acc: '#7fb0ff', ink: '#eef3ff', sub: '#a3b2cc' },
  silk:    { a: '#000000', b: '#05041a', acc: '#a37dff', ink: '#f6f4ff', sub: '#b6b0e6', silk: true },
};
const GRAD = ['#2a4bff', '#3d6bff', '#7a3cff', '#b13cff', '#d64bff'];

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
function titleBlock(g, str, P, { x = 52, top, bottom, maxW, size, lines: maxLines, min = 36, lh = 1.02, weight = 600 }) {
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

/* The cover banner's silk ribbon, drawn with many fine strokes. */
function silk(g, ox = 470, oy = -40, sc = 1) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const n = 90;
  for (let k = 0; k < n; k++) {
    const t = k / n;
    const gr = g.createLinearGradient(ox, oy, ox + 560 * sc, oy + 700 * sc);
    gr.addColorStop(0, `rgba(42,75,255,${0.05 + 0.05 * Math.sin(t * 9) ** 2})`);
    gr.addColorStop(0.5, `rgba(122,60,255,${0.07 + 0.05 * Math.sin(t * 7) ** 2})`);
    gr.addColorStop(1, `rgba(214,75,255,${0.05 + 0.04 * Math.sin(t * 5) ** 2})`);
    g.strokeStyle = gr;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(ox + (140 + t * 160) * sc, oy);
    g.bezierCurveTo(ox + (560 - t * 300) * sc, oy + (190 + t * 70) * sc, ox + (-30 + t * 260) * sc, oy + (420 - t * 80) * sc, ox + (360 + t * 190) * sc, oy + 720 * sc);
    g.stroke();
  }
  for (let k = 0; k < 14; k++) {
    const t = 0.35 + k / 60;
    g.strokeStyle = 'rgba(220,225,255,0.06)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(ox + (140 + t * 160) * sc, oy);
    g.bezierCurveTo(ox + (560 - t * 300) * sc, oy + (190 + t * 70) * sc, ox + (-30 + t * 260) * sc, oy + (420 - t * 80) * sc, ox + (360 + t * 190) * sc, oy + 720 * sc);
    g.stroke();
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
    titleBlock(g, it.title, P, { bottom: FH - 150, maxW: it.motif ? 470 : 820, size: it.big ? 132 : 110, lines: 2, min: 56, lh: 0.95, weight: 700 });
    oneLine(g, it.sub, 52, FH - 84, it.motif ? 470 : 900, 25, MONO, 500, P.sub);
  },
};

function drawPoster(g, it) {
  const P = PAL[it.pal] || PAL.night;
  g.save();
  rr(g, 0, 0, FW, FH, 14);
  g.clip();
  const lg = g.createLinearGradient(0, 0, FW, FH);
  lg.addColorStop(0, P.a); lg.addColorStop(1, P.b);
  g.fillStyle = lg;
  g.fillRect(0, 0, FW, FH);
  // faint grid
  g.strokeStyle = hexA(P.ink, 0.045); g.lineWidth = 1;
  for (let x = 32; x < FW; x += 32) line(g, x, 0, x, FH);
  for (let y = 32; y < FH; y += 32) line(g, 0, y, FW, y);
  glow(g, 760, 330, 430, P.acc, 0.2);
  (DRAW[it.kind] || DRAW.link)(g, it, P);
  // scanlines
  g.fillStyle = 'rgba(0,0,0,.14)';
  for (let y = 0; y < FH; y += 4) g.fillRect(0, y, FW, 1);
  grain(g);
  g.restore();
  // HUD frame: thin border and corner brackets
  g.save();
  g.strokeStyle = hexA(P.acc, 0.3); g.lineWidth = 1.5;
  g.strokeRect(16, 16, FW - 32, FH - 32);
  g.strokeStyle = P.acc; g.lineWidth = 4;
  const L = 36, i = 16;
  [[i, i, 1, 1], [FW - i, i, -1, 1], [i, FH - i, 1, -1], [FW - i, FH - i, -1, -1]].forEach(([x, y, sx, sy]) => {
    g.beginPath(); g.moveTo(x, y + sy * L); g.lineTo(x, y); g.lineTo(x + sx * L, y); g.stroke();
  });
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
  if (!urlCache.has(k)) urlCache.set(k, posterCanvas(it, w, '#020206').toDataURL('image/jpeg', 0.9));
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
/* Textures for the cyber room                                          */
/* ------------------------------------------------------------------ */
function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
function gradAt(t, a = 1) {
  const cols = GRAD.map(h => parseInt(h.slice(1), 16));
  const x = ((t % 1) + 1) % 1 * (cols.length - 1), i = Math.floor(x), f = x - i;
  const c0 = cols[i], c1 = cols[Math.min(i + 1, cols.length - 1)];
  const ch = s => Math.round((((c0 >> s) & 255) * (1 - f)) + (((c1 >> s) & 255) * f));
  return `rgba(${ch(16)},${ch(8)},${ch(0)},${a})`;
}

function hexFloorCanvas(size, half) {
  return makeCanvas(size, size, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, size, size);
    const px = size / (half * 2), cx = size / 2, cy = size / 2;
    const hr = 0.55 * px, w = Math.sqrt(3) * hr, h = 1.5 * hr;
    const r = rng(9);
    g.lineWidth = Math.max(1.5, px * 0.025);
    for (let row = -Math.ceil(size / h); row <= Math.ceil(size / h); row++) {
      for (let col = -Math.ceil(size / w); col <= Math.ceil(size / w); col++) {
        const x = cx + col * w + (row & 1 ? w / 2 : 0), y = cy + row * h;
        const d = Math.hypot(x - cx, y - cy) / px;
        if (d > half) continue;
        const a = 0.1 + 0.6 * Math.exp(-((d - 3.4) ** 2) / 7) + 0.18 * Math.exp(-((d - 9) ** 2) / 6);
        const t = (Math.atan2(y - cy, x - cx) / (Math.PI * 2) + 1) % 1;
        g.beginPath();
        for (let k = 0; k <= 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + Math.PI / 6;
          g[k ? 'lineTo' : 'moveTo'](x + Math.cos(ang) * hr * 0.94, y + Math.sin(ang) * hr * 0.94);
        }
        g.strokeStyle = gradAt(t, a);
        g.stroke();
        if (r() < 0.05) { g.fillStyle = gradAt(t, a * 0.35); g.fill(); }
      }
    }
    // circuit traces running out from the platform
    g.lineWidth = Math.max(2, px * 0.035);
    for (let k = 0; k < 28; k++) {
      let ang = (k / 28) * Math.PI * 2 + r() * 0.1, rad = 2.3;
      let x = cx + Math.cos(ang) * rad * px, y = cy + Math.sin(ang) * rad * px;
      g.strokeStyle = gradAt(k / 28, 0.75);
      g.beginPath(); g.moveTo(x, y);
      const steps = 2 + Math.floor(r() * 3);
      for (let s = 0; s < steps; s++) {
        rad += 0.8 + r() * 1.6;
        if (s % 2) ang += (r() - 0.5) * 0.35;
        x = cx + Math.cos(ang) * rad * px; y = cy + Math.sin(ang) * rad * px;
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = gradAt(k / 28, 0.9);
      g.beginPath(); g.arc(x, y, px * 0.08, 0, Math.PI * 2); g.fill();
    }
  });
}

function wallCanvas() {
  return makeCanvas(2048, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const r = rng(21);
    g.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      let x = r() * w, y = r() * h;
      g.strokeStyle = gradAt(r(), 0.18 + r() * 0.2);
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        if (s % 2) x += (r() - 0.5) * 260; else y += (r() - 0.5) * 160;
        g.lineTo(x, y);
      }
      g.stroke();
      g.fillStyle = gradAt(r(), 0.5);
      g.fillRect(x - 3, y - 3, 6, 6);
    }
    for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(70,90,255,.05)'; g.fillRect(0, y, w, 1); }
  });
}

function platformCanvas() {
  return makeCanvas(1024, 1024, (g, w) => {
    const c = w / 2;
    g.clearRect(0, 0, w, w);
    const hexPath = (rad) => {
      g.beginPath();
      for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI * 2 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](c + Math.cos(a) * rad, c + Math.sin(a) * rad); }
    };
    [480, 430, 330, 250, 150].forEach((rad, i) => {
      hexPath(rad);
      g.strokeStyle = gradAt(i / 5, i === 0 ? 0.95 : 0.55);
      g.lineWidth = i === 0 ? 8 : 3;
      g.stroke();
    });
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2, r1 = 380, r2 = k % 6 === 0 ? 420 : 398;
      g.strokeStyle = gradAt(k / 72, 0.7); g.lineWidth = 3;
      line(g, c + Math.cos(a) * r1, c + Math.sin(a) * r1, c + Math.cos(a) * r2, c + Math.sin(a) * r2);
    }
    const rg = g.createRadialGradient(c, c, 0, c, c, 300);
    rg.addColorStop(0, 'rgba(140,90,255,.45)'); rg.addColorStop(1, 'rgba(60,80,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, w);
  });
}

/* ------------------------------------------------------------------ */
/* A flowing silk ribbon (the cover banner) used as a data stream       */
/* ------------------------------------------------------------------ */
function makeRibbon(seg, width, path, phase) {
  const n = (seg + 1) * 2;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const idx = [];
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.22, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15,
    iridescence: 0.9, iridescenceIOR: 1.4, emissive: 0x2a1470, emissiveIntensity: 0.6, transparent: true, opacity: 0.94,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), D = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const stops = GRAD.map(h => new THREE.Color(h));
  function update(t) {
    for (let i = 0; i <= seg; i++) {
      const s = i / seg;
      path(s, t, P); path(Math.min(1, s + 0.002), t, Q);
      T.subVectors(Q, P).normalize();
      if (i === seg) { path(s - 0.002, t, Q); T.subVectors(P, Q).normalize(); }
      B.crossVectors(T, up).normalize();
      N.crossVectors(B, T).normalize();
      const tw = s * Math.PI * 2.2 + t * 0.5 + phase + Math.sin(s * 7 + t * 0.7) * 0.5;
      D.copy(B).multiplyScalar(Math.cos(tw)).addScaledVector(N, Math.sin(tw));
      const w = width * Math.pow(Math.sin(Math.PI * s), 0.6) * (0.75 + 0.25 * Math.sin(s * 9 + t));
      pos.set([P.x + D.x * w / 2, P.y + D.y * w / 2, P.z + D.z * w / 2, P.x - D.x * w / 2, P.y - D.y * w / 2, P.z - D.z * w / 2], i * 6);
      const ct = ((s * 1.2 + t * 0.04 + phase) % 1 + 1) % 1 * (stops.length - 1);
      const k = Math.floor(ct);
      c.copy(stops[k]).lerp(stops[Math.min(k + 1, stops.length - 1)], ct - k);
      col.set([c.r, c.g, c.b, c.r * 0.8, c.g * 0.8, c.b * 0.9], i * 6);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  update(0);
  return { mesh, update };
}

/* ------------------------------------------------------------------ */
/* The 3D world                                                        */
/* ------------------------------------------------------------------ */
function buildWorld({ items, rows }, open) {
  const lab = $('#top.lab3d');
  const stage = $('.stage', lab);
  const canvas = $('canvas.gl', lab);
  const intro = $('.intro', lab);
  const ui = $('.room-ui', lab);
  const browse = $('#browse');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    lab.classList.add('no-gl');
    document.documentElement.classList.remove('is-light');
    return;
  }
  const small = COARSE || innerWidth < 700;
  // Full native resolution (up to 4K on a 4K screen); steps down only if frames get slow.
  const maxPR = Math.min(window.devicePixelRatio || 1, small ? 3 : 2);
  let pr = maxPR;
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  if (REDUCE) lab.classList.add('rm');
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const maxTex = renderer.capabilities.maxTextureSize;

  const scene = new THREE.Scene();
  const BG0 = new THREE.Color('#010104'), BG1 = new THREE.Color('#04030d'), WHITE = new THREE.Color('#eef0f7');
  scene.background = BG0.clone();
  scene.fog = new THREE.Fog(BG0.clone(), 30, 110);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 260);
  const rig = new THREE.Group();
  rig.add(camera);
  scene.add(rig);

  const hemi = new THREE.HemisphereLight(0x8c9cff, 0x05030c, 0.7);
  const key = new THREE.DirectionalLight(0xffffff, 1.0);
  key.position.set(4, 12, 9);
  const blueL = new THREE.PointLight(0x3d6bff, 60, 26, 1.4);
  blueL.position.set(-5, 4.5, -3);
  const violetL = new THREE.PointLight(0xa03dff, 60, 26, 1.4);
  violetL.position.set(5, 4.5, -3);
  const magentaL = new THREE.PointLight(0xd64bff, 18, 10, 1.6);
  magentaL.position.set(0, 1.2, 2);
  scene.add(hemi, key, blueL, violetL, magentaL);

  /* Layout */
  const COLS = Math.max(10, ...rows.map(r => r.length)) + 1;   // one empty column straight ahead (the aisle)
  const PW = 6.0, PH = 3.75, SLOT_W = 6.9;
  const R = (COLS * SLOT_W) / (Math.PI * 2);
  const SLOT = (Math.PI * 2) / COLS;
  const ROW_Y = [2.25, 6.45, 10.65];
  const TOP = ROW_Y[2] + PH / 2;
  // Flat panels are chords of the circle; the wall sits beyond their edges and glow so nothing is cut off.
  const WALL_R = Math.hypot(R, (PW * 1.2) / 2) + 0.45;

  /* Floor: dark glass with a glowing hex grid */
  const half = WALL_R + 1;
  const floorTex = new THREE.CanvasTexture(hexFloorCanvas(Math.min(maxTex, small ? 2048 : 4096), half));
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.anisotropy = aniso;
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x05050b, roughness: 0.3, metalness: 0.6, emissive: 0xffffff, emissiveMap: floorTex, emissiveIntensity: 1 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  /* Wall: dark with faint circuit traces */
  const wallTex = new THREE.CanvasTexture(wallCanvas());
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.wrapS = THREE.RepeatWrapping;
  wallTex.repeat.set(4, 1);
  const wallH = 24;
  const wallGeo = new THREE.CylinderGeometry(WALL_R, WALL_R, wallH, 120, 1, true);
  wallGeo.translate(0, wallH / 2 - 0.1, 0);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x07081a, side: THREE.BackSide, roughness: 0.7, metalness: 0.2, emissive: 0xffffff, emissiveMap: wallTex, emissiveIntensity: 0.55 });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  scene.add(wall);

  /* Hex platform */
  const platH = 0.32;
  const plat = new THREE.Group();
  const prism = new THREE.CylinderGeometry(1.75, 1.95, platH, 6, 1);
  prism.translate(0, platH / 2, 0);
  plat.add(new THREE.Mesh(prism, new THREE.MeshStandardMaterial({ color: 0x0b0b1a, roughness: 0.28, metalness: 0.85 })));
  plat.add(new THREE.LineSegments(new THREE.EdgesGeometry(prism), new THREE.LineBasicMaterial({ color: 0x9a6bff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, toneMapped: false })));
  const platTex = new THREE.CanvasTexture(platformCanvas());
  platTex.colorSpace = THREE.SRGBColorSpace;
  const platTop = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: platTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  platTop.rotation.x = -Math.PI / 2;
  platTop.position.y = platH + 0.005;
  plat.add(platTop);
  scene.add(plat);

  /* Radar pings: hexagonal rings that sweep out across the floor */
  const pings = [0, 1, 2].map(i => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 6, 1), new THREE.MeshBasicMaterial({ color: GRAD[1 + i], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.PI / 6;
    m.position.y = 0.02;
    scene.add(m);
    return { m, off: i / 3 };
  });

  /* Panels */
  const gallery = new THREE.Group();
  scene.add(gallery);
  const texW = Math.min(maxTex, small ? 1024 : 1536);
  const pGeo = new THREE.PlaneGeometry(PW, PH);
  const gGeo = new THREE.PlaneGeometry(PW * 1.2, PH * 1.32);
  const glowTex = new THREE.CanvasTexture(makeCanvas(256, 168, (g) => {
    g.shadowColor = '#fff'; g.shadowBlur = 26; g.fillStyle = '#fff';
    rr(g, 30, 30, 196, 108, 6); g.fill();
  }));
  const panels = [];
  const pickables = [];
  rows.forEach((list, r) => list.forEach((it, i) => {
    const th = (i + 1) * SLOT;
    const slot = new THREE.Group();
    slot.position.set(R * Math.sin(th), ROW_Y[r], -R * Math.cos(th));
    slot.lookAt(0, ROW_Y[r], 0);
    const tilt = new THREE.Group();
    const hov = new THREE.Group();
    slot.add(tilt);
    tilt.add(hov);
    const P = PAL[it.pal] || PAL.night;
    const glowMat = new THREE.MeshBasicMaterial({ color: P.acc, map: glowTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const gl = new THREE.Mesh(gGeo, glowMat);
    gl.position.z = -0.05;
    const tex = new THREE.CanvasTexture(posterCanvas(it, texW));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, toneMapped: false });
    const m = new THREE.Mesh(pGeo, mat);
    m.userData.index = it.index;
    hov.add(gl, m);
    gallery.add(slot);
    panels.push({ tilt, hov, mesh: m, glowMat, h: 0, index: it.index });
    pickables.push(m);
  }));

  /* Data-stream ribbons in the cover banner's colours */
  const ribbons = [
    makeRibbon(small ? 160 : 260, 0.75, (s, t, o) => {
      const a = -Math.PI * (0.08 + 0.84 * s) + Math.sin(t * 0.2) * 0.08;
      const rad = 2.7 + 0.45 * Math.sin(s * Math.PI * 3 + t * 0.35);
      return o.set(Math.cos(a) * rad, 0.9 + 3.4 * s + 0.5 * Math.sin(s * Math.PI * 2 + t * 0.4), Math.sin(a) * rad - 0.4);
    }, 0),
    makeRibbon(small ? 220 : 360, 1.25, (s, t, o) => {
      const a = s * Math.PI * 2 * 1.02 + t * 0.05;
      const rad = R - 2.4 + 0.8 * Math.sin(s * Math.PI * 4 + t * 0.3);
      return o.set(Math.cos(a) * rad, 13.4 + 0.9 * Math.sin(s * Math.PI * 6 + t * 0.35), Math.sin(a) * rad);
    }, 1.7),
  ];
  ribbons.forEach(r => scene.add(r.mesh));

  /* Data motes rising through the room */
  const NP = small ? 120 : 220;
  const pPos = new Float32Array(NP * 3), pCol = new Float32Array(NP * 3);
  const pr2 = rng(5), tmpC = new THREE.Color();
  for (let i = 0; i < NP; i++) {
    const a = pr2() * Math.PI * 2, d = 1 + pr2() * (R - 2);
    pPos.set([Math.cos(a) * d, pr2() * 12, Math.sin(a) * d], i * 3);
    tmpC.set(GRAD[i % GRAD.length]);
    pCol.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  }
  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  ptsGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const motes = new THREE.Points(ptsGeo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  scene.add(motes);

  /* Centrepiece: a hooded security analyst on the platform */
  const figure = new THREE.Group();
  figure.position.set(0, platH, 0.05);
  scene.add(figure);
  const op = createOperative({ mono: MONO, palette: GRAD });
  op.group.scale.setScalar(1.55);
  figure.add(op.group);
  const aboutIndex = (items.find(i => i.kind === 'about') || items[0]).index;
  const figHit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.9, 1.4), new THREE.MeshBasicMaterial({ visible: false }));
  figHit.position.y = 1.45;
  figHit.userData.index = aboutIndex;
  figure.add(figHit);
  pickables.push(figHit);
  const spot = new THREE.SpotLight(0xe8e6ff, 55, 22, 0.42, 0.7, 1.4);
  spot.position.set(2.5, 7.5, 7.5);
  spot.target = figure;
  scene.add(spot);
  const rimL = new THREE.PointLight(0x5fe0ff, 14, 7, 1.5);
  rimL.position.set(-1.6, 3.2, -1.6);
  scene.add(rimL);

  // Materialise effect: a clipping plane that rises with a glowing hex scan ring
  renderer.localClippingEnabled = true;
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  op.group.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.clippingPlanes = [clipPlane]; }); });
  const FIG_TOP = 1.95 * 1.55;
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.2, 6, 1), new THREE.MeshBasicMaterial({ color: 0x5fe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.rotation.z = Math.PI / 6;
  scene.add(scanRing);

  // Particles that carry the story from the white opening into the room
  const morph = createMorphParticles({ opGroup: op.group, figure, count: small ? 16000 : 32000, core: new THREE.Vector3(0, 3.2, 0), colors: [GRAD[1], GRAD[2], GRAD[4]] });
  figure.add(morph.points);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(makeCanvas(256, 256, (g) => {
    const rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, 'rgba(236,220,255,.95)'); rg.addColorStop(0.18, 'rgba(214,75,255,.8)'); rg.addColorStop(0.5, 'rgba(122,60,255,.3)'); rg.addColorStop(1, 'rgba(61,107,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  })), transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
  coreGlow.position.set(0, 3.2, 0);
  figure.add(coreGlow);

  // A spotlight beam falling on the platform from above
  const coneTex = new THREE.CanvasTexture(makeCanvas(4, 256, (g) => {
    const lg = g.createLinearGradient(0, 0, 0, 256);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.08, 'rgba(255,255,255,.9)'); lg.addColorStop(1, 'rgba(255,255,255,.15)');
    g.fillStyle = lg; g.fillRect(0, 0, 4, 256);
  }));
  const spotCone = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 2.7, 13, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0xb9a8ff, map: coneTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  spotCone.position.y = platH + 6.5;
  scene.add(spotCone);

  /* Camera path */
  const view = { fov0: 50, fov1: 60, y0: 30, z0: 3, y1: 2.6, z1: 9.2, ty: 4.2 };
  // The white opening's camera: the head sits right of the headline on wide screens, centred above it on phones.
  const camA = { wide: { x: -1.15, y: 2.75, z: 4.9, tx: -1.15, ty: 2.35, fov: 38 }, portrait: { x: 0, y: 2.2, z: 8.4, tx: 0, ty: 0.55, fov: 50 } };
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const portrait = camera.aspect < 0.85;
    view.fov0 = portrait ? 64 : 50;
    view.fov1 = portrait ? 72 : 60;
    const vHalf = THREE.MathUtils.degToRad(view.fov0 / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    const halfA = Math.min(vHalf, hHalf) * (portrait ? 0.94 : 0.86);
    view.y0 = TOP + (R * (portrait ? 1.05 : 1.2)) / Math.tan(halfA);
    view.z0 = view.y0 * 0.12;
    view.y1 = portrait ? 2.9 : 2.6;
    view.z1 = portrait ? 9.8 : 9.2;
    view.ty = portrait ? 4.9 : 4.2;
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  /* Input */
  const ndc = new THREE.Vector2(), ptr = new THREE.Vector2(), par = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  let hovered = -1, needsPick = false, down = null, dragging = false, yaw = 0, yawVel = 0, idle = 0, lastX = 0, lastT = 0;
  const setNdc = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const pick = () => {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.index : -1;
  };
  canvas.addEventListener('pointermove', e => {
    setNdc(e);
    if (e.pointerType === 'mouse') { ptr.copy(ndc); lastMouse = performance.now(); }
    needsPick = e.pointerType === 'mouse';
    idle = 0;
    if (down && down.id === e.pointerId) {
      const dx = e.clientX - down.x;
      if (!dragging && Math.abs(dx) > 7) { dragging = true; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      if (dragging) {
        const now = performance.now();
        const d = -(e.clientX - lastX) * 0.0045;
        yaw += d;
        yawVel = lerp(yawVel, d / (Math.max(8, now - lastT) / 1000), 0.5);
        lastT = now;
      }
      lastX = e.clientX;
    }
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY };
    dragging = false; lastX = e.clientX; lastT = performance.now(); yawVel = 0;
  });
  canvas.addEventListener('pointerup', e => {
    if (!down || down.id !== e.pointerId) return;
    if (!dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) {
      setNdc(e);
      const i = pick();
      if (i >= 0) open(i);
    }
    down = null;
    dragging = false;
  });
  canvas.addEventListener('pointercancel', () => { down = null; dragging = false; yawVel = 0; });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { ptr.set(0, 0); hovered = -1; } });
  if (browse) browse.addEventListener('click', () => open(0));

  /* Loop */
  let p = REDUCE ? 1 : 0, spin = 0, snapTo = null, visible = true, raf = 0, last = performance.now(), firstFrame = true, lightMode = null, lastMouse = 0;
  let perfN = 0, perfT = 0;
  const target = new THREE.Vector3(), tmpV = new THREE.Vector3(), camW = new THREE.Vector3();
  const TILT0 = 0.9;
  function progress() {
    if (REDUCE) return 1;
    const r = lab.getBoundingClientRect();
    const span = r.height - stage.clientHeight;
    return span > 1 ? clamp(-r.top / span) : 1;
  }

  function update(dt, t) {
    const pt = progress();
    p += (pt - p) * (1 - Math.exp(-dt * 5));
    if (Math.abs(pt - p) < 0.0004) p = pt;
    // Timeline: 0–0.4 white opening (head → fibre sphere, camera rises to the ring); 0.4–1 the dive into the vault.
    const pd = clamp((p - 0.4) / 0.6);
    const W = REDUCE ? 0 : 1 - ramp(p, 0.17, 0.36);            // how "white" the scene is
    const light = ramp(pd, 0.1, 0.62);
    const roomK = ramp(pd, 0.45, 0.9);
    const inRoom = ramp(pd, 0.8, 1);
    const tm = REDUCE ? 0 : t;

    hemi.intensity = lerp(0.15, 0.7, light);
    key.intensity = lerp(0.2, 1.0, light);
    blueL.intensity = violetL.intensity = lerp(15, 60, light);
    floorMat.emissiveIntensity = lerp(0.55, 1, light);
    wallMat.emissiveIntensity = lerp(0.15, 0.55, light);
    scene.background.lerpColors(BG0, BG1, light).lerp(WHITE, W);
    scene.fog.color.copy(scene.background);
    scene.fog.near = lerp(30, 7.5, W);
    scene.fog.far = lerp(110, 15, W);
    const hide = W > 0.97;
    [floor, wall, plat, motes, gallery, spotCone, scanRing].forEach(o => { o.visible = !hide; });
    pings.forEach(pg => { pg.m.visible = !hide; });
    ribbons.forEach(r => { r.mesh.visible = !hide; });
    const isLight = W > 0.5;
    if (isLight !== lightMode) {
      lightMode = isLight;
      document.documentElement.classList.toggle('is-light', isLight);
      morph.material.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
      coreGlow.material.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    }

    const tiltA = lerp(TILT0, 0, ramp(pd, 0.06, 0.72));
    panels.forEach(pp => {
      pp.tilt.rotation.x = -tiltA;
      const want = pp.index === hovered ? 1 : 0;
      pp.h += (want - pp.h) * (1 - Math.exp(-dt * 10));
      pp.hov.position.z = pp.h * 0.45;
      pp.hov.scale.setScalar(1 + pp.h * 0.05);
      pp.glowMat.opacity = 0.4 + pp.h * 0.5;
    });
    if (!REDUCE) spin += dt * 0.07 * (1 - roomK);
    if (roomK <= 0.001) snapTo = null;
    else if (snapTo === null) snapTo = Math.round(spin / SLOT) * SLOT;
    gallery.rotation.y = snapTo === null ? spin : lerp(spin, snapTo, roomK);

    if (!hide) ribbons.forEach(r => r.update(tm));
    platTop.rotation.z = tm * 0.12;
    pings.forEach(pg => {
      const k = ((tm * 0.22 + pg.off) % 1);
      const sc = 2 + k * (R - 2);
      pg.m.scale.set(sc, sc, sc);
      pg.m.material.opacity = (1 - k) * 0.55 * light;
    });
    const mp = motes.geometry.attributes.position;
    if (!REDUCE && !hide) {
      for (let i = 0; i < NP; i++) {
        let y = mp.getY(i) + dt * (0.2 + (i % 7) * 0.05);
        if (y > 13) y = 0;
        mp.setY(i, y);
      }
      mp.needsUpdate = true;
    }

    // Camera
    par.lerp(ptr, 1 - Math.exp(-dt * 3));
    const pk = REDUCE ? 0 : inRoom;
    if (p < 0.4 && !REDUCE) {
      const portrait = camera.aspect < 0.85;
      const A = portrait ? camA.portrait : camA.wide;
      const k = ease(ramp(p, 0.17, 0.4));
      camera.position.set(lerp(A.x, 0, k), lerp(A.y, view.y0, k), lerp(A.z, view.z0, k));
      camera.fov = lerp(A.fov, view.fov0, k);
      target.set(lerp(A.tx, 0, k), lerp(A.ty, 1.2, k), 0);
    } else {
      const d = ramp(pd, 0, 0.88), s = ramp(pd, 0.36, 1);
      camera.position.set(0, lerp(view.y0, view.y1, d), lerp(view.z0, view.z1, ease(pd)));
      camera.fov = lerp(view.fov0, view.fov1, ramp(pd, 0.3, 1));
      target.set(0, lerp(1.2, view.ty, s) + par.y * 0.7 * pk, lerp(0, -12, s));
    }
    camera.updateProjectionMatrix();
    idle += dt;
    if (!dragging) {
      yawVel *= Math.exp(-dt * 3.5);
      yaw += yawVel * dt;
      if (!REDUCE && idle > 4 && inRoom > 0.95) yaw += dt * 0.025;
    }
    rig.rotation.y = (yaw - par.x * 0.1) * pk;
    rig.updateMatrixWorld();
    camera.lookAt(rig.localToWorld(tmpV.copy(target)));

    // The figure group turns to face the visitor
    camera.getWorldPosition(camW);
    const face = Math.atan2(camW.x - figure.position.x, camW.z - figure.position.z) * 0.85;
    figure.rotation.y += (face - figure.rotation.y) * (1 - Math.exp(-dt * 4));

    // Particles: head → fibre sphere → the analyst
    const m1 = REDUCE ? 1 : ramp(p, 0.19, 0.42), m2 = REDUCE ? 1 : ramp(pd, 0.34, 0.78);
    const u = morph.uniforms;
    u.uM1.value = m1; u.uM2.value = m2; u.uTime.value = tm; u.uLight.value = W;
    // The head turns three-quarters towards the headline and follows the cursor
    u.uSpin.value = W > 0 ? (camera.aspect < 0.85 ? 0.15 : 0.35) + par.x * 0.5 + Math.sin(tm * 0.35) * 0.1 : 0;
    u.uTilt.value = 0;
    u.uSize.value = pr * (small ? 11 : 12) * (1 + 3.4 * m1 * (1 - ramp(pd, 0.3, 0.7)));
    u.uFade.value = 1 - 0.85 * ramp(pd, 0.88, 1);
    coreGlow.material.opacity = m1 * (1 - m2) * (W > 0.5 ? 0.55 : 0.9);
    coreGlow.scale.setScalar(2.6 + Math.sin(tm * 2) * 0.15);

    // The analyst materialises from the feet up behind the landing particles
    const reveal = REDUCE ? 1 : ramp(pd, 0.66, 0.97);
    clipPlane.constant = platH - 0.02 + reveal * (FIG_TOP + 0.4);
    op.group.visible = reveal > 0.001;
    scanRing.position.y = clipPlane.constant;
    scanRing.material.opacity = reveal > 0 && reveal < 1 ? 0.9 : 0;
    spotCone.material.opacity = 0.16 * roomK;
    const following = pk > 0.6 && performance.now() - lastMouse < 2500;
    op.update(REDUCE ? 1 : tm, REDUCE ? 0 : dt, { x: par.x, y: par.y, active: following });
    spot.intensity = lerp(8, 55, light);

    // UI
    const introO = REDUCE ? 1 : 1 - ramp(p, 0.1, 0.2);
    intro.style.opacity = REDUCE ? '' : String(introO);
    intro.style.visibility = introO < 0.01 && !REDUCE ? 'hidden' : '';
    const on = pd > 0.9 && (REDUCE || lab.getBoundingClientRect().bottom > innerHeight * 0.9);
    if (ui.classList.contains('on') !== on) { ui.classList.toggle('on', on); ui.inert = !on; }
    if (needsPick && !dragging) { needsPick = false; hovered = pd > 0.5 ? pick() : -1; }
    canvas.style.cursor = hovered >= 0 ? 'pointer' : dragging ? 'grabbing' : on ? 'grab' : '';
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt, now / 1000);
    renderer.render(scene, camera);
    if (firstFrame) { firstFrame = false; canvas.classList.add('ready'); lab.classList.add('gl-ready'); }
    // Adaptive resolution: drop pixel ratio a step if the device can't keep up.
    perfN++; perfT += dt;
    if (perfN >= 90) {
      if (perfT / perfN > 1 / 38 && pr > 1.25) { pr = Math.max(1.25, pr - 0.5); renderer.setPixelRatio(pr); resize(); }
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
      `500 40px ${DISPLAY}`, `600 40px ${DISPLAY}`, `700 40px ${DISPLAY}`, `500 24px ${SANS}`, `600 24px ${SANS}`,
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
  else if (lab) { lab.classList.add('no-gl'); document.documentElement.classList.remove('is-light'); }
  decoratePage(data.items, open);
}

main();
