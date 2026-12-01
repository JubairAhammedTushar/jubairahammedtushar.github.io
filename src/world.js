/*
 * 3D gallery for the portfolio: a ring of panels that the camera dives into,
 * landing in an orange room with the Cipherline server on a mound in the middle.
 *
 * Every panel is drawn from the page's own HTML (projects, skills, jobs,
 * education, contact), so index.html stays the single source of truth and the
 * page still reads in full without WebGL or JavaScript.
 *
 * Build: npm install && npm run build   (writes assets/world.js)
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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

const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"IBM Plex Sans", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, monospace';

/* ------------------------------------------------------------------ */
/* Palettes for the panels                                             */
/* ------------------------------------------------------------------ */
const PAL = {
  blue:   { a: '#071233', b: '#173a8f', acc: '#6e9bff', ink: '#eef3ff', sub: '#a9c0ff' },
  teal:   { a: '#031614', b: '#0b4c47', acc: '#3fe3c4', ink: '#e8fffa', sub: '#96dccd' },
  violet: { a: '#110a24', b: '#3d2185', acc: '#b39bff', ink: '#f3efff', sub: '#c8bbff' },
  lime:   { a: '#0b1109', b: '#24370f', acc: '#cdf25e', ink: '#f6ffe4', sub: '#bdd98d' },
  sky:    { a: '#05141f', b: '#0c4566', acc: '#5cc8ff', ink: '#eaf8ff', sub: '#9fd5f2' },
  rose:   { a: '#19060e', b: '#61163a', acc: '#ff6e9c', ink: '#fff0f5', sub: '#ffb0c8' },
  sand:   { a: '#f1e4d1', b: '#e0c9a8', acc: '#1d3c7a', ink: '#1a1612', sub: '#5d5145', light: true },
  paper:  { a: '#f6f1ea', b: '#e9dfd2', acc: '#c4562a', ink: '#1a1411', sub: '#6b5b50', light: true },
  mono:   { a: '#0b0b0d', b: '#1f1e22', acc: '#ff7a3d', ink: '#f5f1ed', sub: '#aaa39c' },
  ink:    { a: '#130c09', b: '#2a140b', acc: '#ff8a4c', ink: '#fbefe7', sub: '#d2b4a2' },
  ember:  { a: '#ff6b2c', b: '#e0471a', acc: '#2a0f05', ink: '#1f0a03', sub: '#4a1a08', light: true },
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
  const projPal = ['blue', 'teal', 'violet', 'lime', 'sky', 'rose', 'sand', 'paper'];

  const projects = $$('#projects article.card').map((a, i) => {
    const title = text($('h3', a));
    const num = (text($('.idx', a)).match(/\d+/) || [pad(i + 1)])[0];
    const summary = $$(':scope > p', a).find(p => !p.classList.contains('domain'));
    return {
      kind: 'project', label: `Project ${num}`, status: text($('.status', a)), title,
      sub: text($('.domain', a)), text: text(summary), tags: $$('.tag', a).map(text),
      body: $('.writeup .body', a), motif: motifFor(title), pal: projPal[i % projPal.length], el: a,
    };
  });

  const about = $('#about');
  const aboutItem = about && {
    kind: 'about', label: 'About', title: text($('h2', about)),
    quote: firstSentences(text($('.prose p', about)), 2), body: $('.prose', about), pal: 'ink',
  };
  const fig = $('#projects figure.lab-map');
  const mapItem = fig && {
    kind: 'map', label: 'Lab map', title: 'How the lab fits together', sub: 'JAT Cipherline 2300', body: fig, pal: 'sky',
  };

  const skillPal = ['mono', 'blue', 'teal', 'violet', 'sky', 'rose'];
  const skills = $$('#skills .skill').map((s, i) => ({
    kind: 'skill', label: 'Focus area', title: text($('h3', s)), tags: $$('.tag', s).map(text), pal: skillPal[i % skillPal.length],
  }));

  const jobs = $$('#experience .job').map((j, i) => ({
    kind: 'job', label: 'Experience', when: text($('.when', j)), title: text($('h3', j)),
    sub: text($('.org', j)), text: text($('.what', j)), pal: i % 2 ? 'sand' : 'paper',
  }));
  const eduPal = ['violet', 'mono', 'lime', 'sky'];
  const edu = $$('#education .job').map((j, i) => ({
    kind: 'job', label: 'Education', when: text($('.when', j)), title: text($('h3', j)),
    sub: text($('.org', j)), text: text($('.what', j)), pal: eduPal[i % eduPal.length],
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
    href: codeLink.href, action: 'Open the repository ↗', motif: 'code', pal: 'teal',
  });
  const linksTail = [];
  if (ghLink) linksTail.push({
    kind: 'link', label: 'Profile', title: 'GitHub', sub: 'JubairAhammedTushar',
    text: 'My public repositories, including this website and the Cipherline lab code.',
    href: ghLink.href, action: 'Open GitHub ↗', pal: 'sand',
  });
  if (liLink) linksTail.push({
    kind: 'link', label: 'Profile', title: 'LinkedIn', sub: 'jubair-ahammed-tushar',
    text: 'My work history and professional updates.', href: liLink.href, action: 'Open LinkedIn ↗', pal: 'blue',
  });
  if (contact) linksTail.push({
    kind: 'link', label: 'Contact', title: 'Let’s talk.', sub: email, text: text($('.lead', contact)),
    href: '#contact', action: 'Go to my contact details', pal: 'ember', big: true,
  });

  const next = $('#projects .next');
  const learnText = text(next).replace(/^What I want to learn next:\s*/i, '');
  const learnItem = next && {
    kind: 'learn', label: 'Next', title: 'What I want to learn next', text: learnText, pal: 'lime',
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
/* Poster drawing (2D canvas). Coordinates are in a 1024 x 640 frame.  */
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
  for (let s = size; s >= min; s -= 4) {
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
function chipW(g, t, size) { g.font = `500 ${size}px ${MONO}`; return g.measureText(t).width + 28; }
function chip(g, x, y, t, P, size = 20, fill) {
  const w = chipW(g, t, size), h = size + 18;
  rr(g, x, y, w, h, h / 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.strokeStyle = P.light ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.3)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = P.ink;
  g.textBaseline = 'middle';
  g.fillText(t, x + 14, y + h / 2 + 1);
  g.textBaseline = 'alphabetic';
  return w;
}
function chipsWrap(g, tags, x, y, maxW, P, maxRows, size) {
  let cx = x, cy = y, row = 0;
  const h = size + 18, gap = 10;
  for (const t of tags) {
    const w = chipW(g, t, size);
    if (cx + w > x + maxW) { row++; if (row >= maxRows) break; cx = x; cy += h + gap; }
    chip(g, cx, cy, t, P, size);
    cx += w + gap;
  }
}
function label(g, t, P) {
  g.font = `500 22px ${MONO}`;
  g.fillStyle = P.sub;
  g.fillText(t, 56, 80);
}
function titleBlock(g, str, P, { x = 56, top, bottom, maxW, size, lines: maxLines, min = 40, lh = 0.98 }) {
  const { lines, size: s } = fit(g, str, v => `400 ${v}px ${SERIF}`, size, maxW, maxLines, min);
  g.font = `400 ${s}px ${SERIF}`;
  g.fillStyle = P.ink;
  const step = s * lh;
  const first = bottom != null ? bottom - (lines.length - 1) * step : top + s * 0.8;
  lines.forEach((l, i) => g.fillText(l, x, first + i * step));
  return { first, last: first + (lines.length - 1) * step, size: s };
}

let grainCanvas;
function grain(g, light) {
  if (!grainCanvas) {
    grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = 160;
    const x = grainCanvas.getContext('2d');
    const d = x.createImageData(160, 160);
    const r = rng(42);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = r() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = r() * 26;
    }
    x.putImageData(d, 0, 0);
  }
  g.save();
  g.globalCompositeOperation = light ? 'multiply' : 'overlay';
  g.fillStyle = g.createPattern(grainCanvas, 'repeat');
  g.fillRect(0, 0, FW, FH);
  g.restore();
}
function nodeBox(g, x, y, t, P, opt = {}) {
  const size = opt.size || 19;
  g.font = `600 ${size}px ${MONO}`;
  const w = opt.w || g.measureText(t).width + 36, h = opt.h || 46;
  rr(g, x - w / 2, y - h / 2, w, h, 10);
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

/* Motifs: one picture per project, drawn on the right of the poster. */
const MOTIF = {
  net(g, P) {
    const cx = 760, cy = 340;
    g.save();
    g.setLineDash([6, 10]);
    g.lineWidth = 2;
    [110, 190, 262].forEach((r, i) => {
      g.strokeStyle = hexA(P.acc, 0.38 - i * 0.08);
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    });
    g.restore();
    const nodes = [['Proxmox', -150, -140], ['VPN', 160, -128], ['SOC', -160, 138], ['Kali', 162, 140]];
    g.strokeStyle = hexA(P.acc, 0.85);
    g.lineWidth = 2.5;
    nodes.forEach(([, dx, dy]) => line(g, cx, cy, cx + dx, cy + dy));
    nodes.forEach(([t, dx, dy]) => nodeBox(g, cx + dx, cy + dy, t, P));
    glow(g, cx, cy, 120, P.acc, 0.45);
    rr(g, cx - 92, cy - 52, 184, 104, 16);
    g.fillStyle = P.acc; g.fill();
    g.fillStyle = P.a;
    g.textAlign = 'center';
    g.font = `600 22px ${MONO}`; g.fillText('CIPHERLINE', cx, cy - 6);
    g.font = `400 44px ${SERIF}`; g.fillText('2300', cx, cy + 34);
    g.textAlign = 'left';
  },
  soc(g, P) {
    const r = rng(7), x0 = 560, base = 540, w = 22, gap = 10, n = 13, hot = [3, 8, 11];
    g.strokeStyle = hexA(P.ink, 0.08); g.lineWidth = 1;
    for (let y = 220; y <= base; y += 80) line(g, x0, y, x0 + n * (w + gap), y);
    const hs = [];
    for (let i = 0; i < n; i++) {
      const h = 50 + r() * 250; hs.push(h);
      g.fillStyle = hot.includes(i) ? P.acc : hexA(P.ink, 0.22);
      rr(g, x0 + i * (w + gap), base - h, w, h, 6); g.fill();
    }
    g.save();
    g.setLineDash([8, 8]); g.strokeStyle = hexA(P.acc, 0.75); g.lineWidth = 2;
    line(g, x0 - 10, 330, x0 + n * (w + gap), 330);
    g.restore();
    g.font = `500 18px ${MONO}`; g.fillStyle = P.sub; g.fillText('alert threshold', x0, 318);
    const i = 8, bx = x0 + i * (w + gap) + w / 2, top = base - hs[i];
    chip(g, bx - 70, top - 60, 'rule matched', P, 18, hexA(P.a, 0.9));
  },
  lock(g, P) {
    const cx = 760, cy = 356, r = rng(11);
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
    rr(g, cx - 36, cy - 4, 72, 56, 10); g.fillStyle = P.ink; g.fill();
    g.fillStyle = P.a; g.beginPath(); g.arc(cx, cy + 20, 7, 0, Math.PI * 2); g.fill();
  },
  term(g, P) {
    const x = 540, y = 120, w = 430, h = 410;
    rr(g, x, y, w, h, 18); g.fillStyle = 'rgba(0,0,0,.52)'; g.fill();
    g.strokeStyle = hexA(P.acc, 0.35); g.lineWidth = 2; g.stroke();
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
    chip(g, 668, 336, 'WireGuard', P, 18, hexA(P.a, 0.9));
  },
  shield(g, P) {
    const x = 560, y = 140, w = 400, h = 262;
    rr(g, x, y, w, h, 18); g.fillStyle = hexA(P.a, 0.6); g.fill();
    g.strokeStyle = hexA(P.ink, 0.55); g.lineWidth = 3; g.stroke();
    g.fillStyle = hexA(P.ink, 0.55);
    g.beginPath(); g.moveTo(740, y + h); g.lineTo(780, y + h); g.lineTo(792, y + h + 58); g.lineTo(728, y + h + 58); g.closePath(); g.fill();
    rr(g, 680, y + h + 56, 160, 10, 5); g.fill();
    const cx = 760, cy = 270;
    glow(g, cx, cy, 150, P.acc, 0.35);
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
      g.font = `400 38px ${SERIF}`; g.fillStyle = P.ink; g.fillText(t, x + 36, y + 6);
      g.font = `500 19px ${SANS}`; g.fillStyle = P.sub; g.fillText(s, x + 37, y + 38);
    });
  },
  grades(g, P) {
    const rows = [['96%', 'CCNA syllabus module'], ['93%', 'Linux'], ['25/25', 'Ethical Hacking final']];
    rows.forEach(([n, t], i) => {
      const y = 200 + i * 132;
      g.font = `400 96px ${SERIF}`; g.fillStyle = P.acc; g.fillText(n, 620, y);
      g.font = `500 20px ${MONO}`; g.fillStyle = P.sub; g.fillText(t, 624, y + 34);
    });
  },
  code(g, P) {
    const x = 560, y = 130, w = 410, h = 390;
    rr(g, x, y, w, h, 18); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    g.strokeStyle = hexA(P.acc, 0.3); g.lineWidth = 2; g.stroke();
    g.font = `500 20px ${MONO}`; g.fillStyle = P.acc; g.fillText('detections/', x + 26, y + 44);
    const r = rng(3);
    let ly = y + 78;
    for (let i = 0; i < 9; i++) {
      const indent = Math.floor(r() * 3) * 28, len = 70 + r() * 220;
      g.fillStyle = [P.acc, hexA(P.ink, 0.55), hexA(P.sub, 0.7)][i % 3];
      rr(g, x + 26 + indent, ly, len, 14, 7); g.fill();
      ly += 33;
    }
  },
};

/* Poster layouts by kind. */
const DRAW = {
  project(g, it, P) {
    MOTIF[it.motif](g, P, it);
    label(g, it.label, P);
    if (it.status) {
      const w = chipW(g, it.status, 18);
      chip(g, FW - 56 - w, 52, it.status, P, 18, hexA(P.a, 0.75));
    }
    titleBlock(g, it.title, P, { bottom: FH - 112, maxW: 470, size: 84, lines: 3, min: 44 });
    oneLine(g, it.sub, 56, FH - 62, 520, 23, SANS, 500, P.sub);
  },
  skill(g, it, P) {
    glow(g, 900, 560, 380, P.acc, 0.3);
    label(g, it.label, P);
    const t = titleBlock(g, it.title, P, { top: 128, maxW: 900, size: 96, lines: 2, min: 56 });
    chipsWrap(g, it.tags, 56, t.last + 64, 912, P, 4, 22);
  },
  job(g, it, P) {
    g.font = `500 24px ${MONO}`; g.fillStyle = P.acc; g.fillText(it.when, 56, 86);
    g.font = `500 20px ${MONO}`; g.fillStyle = P.sub; g.textAlign = 'right'; g.fillText(it.label, FW - 56, 86); g.textAlign = 'left';
    g.strokeStyle = hexA(P.sub, 0.35); g.lineWidth = 1.5; line(g, 56, 114, FW - 56, 114);
    const t = titleBlock(g, it.title, P, { top: 148, maxW: 912, size: 72, lines: 3, min: 44 });
    let y = t.last + 56;
    oneLine(g, it.sub, 56, y, 912, 26, SANS, 600, P.ink);
    y += 50;
    g.font = `400 22px ${SANS}`; g.fillStyle = P.sub;
    const ls = wrap(g, it.text, 912);
    const room = Math.max(0, Math.floor((FH - 40 - y) / 32) + 1);
    ls.slice(0, room).forEach((l, i) => {
      const last = i === room - 1 && ls.length > room;
      g.fillText(last ? clipText(g, l + '…', 912) : l, 56, y + i * 32);
    });
  },
  about(g, it, P) {
    glow(g, 860, 560, 480, P.acc, 0.3);
    label(g, it.label, P);
    const t = titleBlock(g, it.title, P, { top: 120, maxW: 880, size: 92, lines: 2, min: 56 });
    g.font = `italic 400 36px ${SERIF}`; g.fillStyle = P.sub;
    wrap(g, `“${it.quote}”`, 860).slice(0, 5).forEach((l, i) => g.fillText(l, 56, t.last + 76 + i * 44));
  },
  map(g, it, P) {
    label(g, it.label, P);
    const t = titleBlock(g, it.title, P, { top: 120, maxW: 330, size: 60, lines: 3, min: 40 });
    g.font = `500 19px ${MONO}`; g.fillStyle = P.sub; g.fillText(it.sub, 56, t.last + 44);
    const X = 448, W = 520;
    g.strokeStyle = hexA(P.acc, 0.8); g.lineWidth = 2;
    nodeBox(g, X + 125, 76, 'Family devices', P, { w: 230 });
    nodeBox(g, X + W - 125, 76, 'My phone & laptop', P, { w: 230 });
    line(g, X + 125, 99, X + 125, 147);
    nodeBox(g, X + 125, 170, 'Home router', P, { w: 230 });
    line(g, X + 125, 193, X + 125, 250);
    g.save(); g.setLineDash([7, 7]); g.strokeStyle = hexA(P.acc, 0.9); line(g, X + W - 125, 99, X + W - 125, 250); g.restore();
    g.font = `500 17px ${MONO}`; g.fillStyle = P.sub; g.fillText('Tailscale', X + W - 115, 180);
    g.save(); g.setLineDash([8, 7]); g.strokeStyle = hexA(P.acc, 0.6); rr(g, X, 252, W, 340, 18); g.stroke(); g.restore();
    const boxes = ['VPN gateway', 'SOC · Wazuh', 'Services', 'Splunk', 'Kali Linux'];
    boxes.forEach((b, i) => nodeBox(g, X + 136 + (i % 2) * 248, 304 + Math.floor(i / 2) * 82, b, P, { w: 224, h: 58, size: 18 }));
    g.font = `500 17px ${MONO}`; g.fillStyle = P.sub; g.fillText('Proxmox VE · one HP mini PC', X + 22, 574);
  },
  learn(g, it, P) {
    glow(g, 900, 120, 380, P.acc, 0.22);
    label(g, it.label, P);
    const t = titleBlock(g, it.title, P, { top: 120, maxW: 900, size: 84, lines: 2, min: 52 });
    let y = t.last + 78;
    (it.list || []).slice(0, 5).forEach(s => {
      g.font = `600 26px ${MONO}`; g.fillStyle = P.acc; g.fillText('→', 56, y);
      oneLine(g, s, 104, y, 860, 28, SANS, 500, P.ink);
      y += 58;
    });
  },
  link(g, it, P) {
    if (it.motif) MOTIF[it.motif](g, P, it);
    else glow(g, 820, 480, 460, P.light ? '#ffffff' : P.acc, P.light ? 0.35 : 0.3);
    label(g, it.label, P);
    g.font = `400 120px ${SERIF}`; g.fillStyle = P.acc; g.textAlign = 'right'; g.fillText('↗', FW - 52, 150); g.textAlign = 'left';
    titleBlock(g, it.title, P, { bottom: FH - 150, maxW: it.motif ? 470 : 820, size: it.big ? 168 : 136, lines: 2, min: 64, lh: 0.92 });
    oneLine(g, it.sub, 56, FH - 84, it.motif ? 470 : 900, 26, MONO, 500, P.sub);
  },
};

function drawPoster(g, it) {
  const P = PAL[it.pal] || PAL.mono;
  g.save();
  rr(g, 0, 0, FW, FH, 30);
  g.clip();
  const lg = g.createLinearGradient(0, 0, FW, FH);
  lg.addColorStop(0, P.a); lg.addColorStop(1, P.b);
  g.fillStyle = lg;
  g.fillRect(0, 0, FW, FH);
  glow(g, 760, 330, 430, P.acc, P.light ? 0.12 : 0.22);
  (DRAW[it.kind] || DRAW.link)(g, it, P);
  grain(g, P.light);
  g.restore();
  g.save();
  rr(g, 1.5, 1.5, FW - 3, FH - 3, 29);
  g.strokeStyle = P.light ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.14)';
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
function posterURL(it, w = 1200) {
  const k = `${it.index}:${w}`;
  if (!urlCache.has(k)) urlCache.set(k, posterCanvas(it, w, '#0c0908').toDataURL('image/jpeg', 0.88));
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
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = posterURL(cipher, 1000);
    flag.replaceChildren(im); flag.classList.add('has-art');
  });
  projects.forEach(p => work.push(() => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'thumb';
    b.setAttribute('aria-label', `Open ${p.title} in the gallery view`);
    const im = new Image(); im.alt = ''; im.decoding = 'async'; im.src = posterURL(p, 960);
    b.append(im);
    b.addEventListener('click', () => open(p.index));
    p.el.prepend(b);
  }));
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 300 }) : setTimeout(f, 60));
  const step = () => { const f = work.shift(); if (f) { f(); idle(step); } };
  idle(step);
}

/* ------------------------------------------------------------------ */
/* Ground                                                              */
/* ------------------------------------------------------------------ */
function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
function groundH(x, z) {
  const r = Math.hypot(x, z);
  const mound = 1.25 * Math.exp(-(r * r) / 5.2) * (0.8 + 0.4 * fbm(x * 1.1 + 3, z * 1.1));
  const dunes = 0.16 * Math.sin(x * 0.55 + Math.sin(z * 0.35) * 2.2) * Math.min(1, r / 4) + 0.3 * (fbm(x * 0.22, z * 0.22) - 0.5);
  return mound + dunes;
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
    return;
  }
  const small = COARSE || innerWidth < 700;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  if (REDUCE) lab.classList.add('rm');

  const scene = new THREE.Scene();
  const BG0 = new THREE.Color('#0c0908'), BG1 = new THREE.Color('#1a0904');
  scene.background = BG0.clone();
  scene.fog = new THREE.Fog(BG0.clone(), 24, 95);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 260);
  const rig = new THREE.Group();
  rig.add(camera);
  scene.add(rig);

  const hemi = new THREE.HemisphereLight(0xffdcc6, 0x3a1206, 1.2);
  const sun = new THREE.DirectionalLight(0xffc7a1, 1.5);
  sun.position.set(6, 16, 9);
  scene.add(hemi, sun);

  /* Layout */
  // One extra column is left empty straight ahead, so the server stands in a clear orange aisle.
  const COLS = Math.max(10, ...rows.map(r => r.length)) + 1;
  const PW = 6.0, PH = 3.75, SLOT_W = 6.9;
  const R = (COLS * SLOT_W) / (Math.PI * 2);
  const SLOT = (Math.PI * 2) / COLS;
  const ROW_Y = [2.25, 6.45, 10.65];
  const TOP = ROW_Y[2] + PH / 2;

  /* Floor */
  const fsize = R * 2 + 4;
  const floorGeo = new THREE.PlaneGeometry(fsize, fsize, small ? 110 : 160, small ? 110 : 160);
  floorGeo.rotateX(-Math.PI / 2);
  const pos = floorGeo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cA = new THREE.Color('#a7431f'), cB = new THREE.Color('#de7a42'), tmpC = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = groundH(x, z);
    pos.setY(i, h);
    tmpC.copy(cA).lerp(cB, clamp(0.35 + h * 0.35 + (fbm(x * 0.8, z * 0.8) - 0.5) * 0.6));
    cols.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  }
  floorGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  floorGeo.computeVertexNormals();
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  scene.add(floor);

  /* Wall */
  const wallH = 24;
  const wallGeo = new THREE.CylinderGeometry(R + 0.16, R + 0.16, wallH, 96, 12, true);
  wallGeo.translate(0, wallH / 2 - 0.6, 0);
  const wp = wallGeo.attributes.position;
  const wc = new Float32Array(wp.count * 3);
  const wA = new THREE.Color('#d0632d'), wB = new THREE.Color('#4c1a0a');
  for (let i = 0; i < wp.count; i++) {
    tmpC.copy(wA).lerp(wB, clamp(wp.getY(i) / wallH) ** 1.3);
    wc.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
  }
  wallGeo.setAttribute('color', new THREE.BufferAttribute(wc, 3));
  const wall = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.BackSide, roughness: 0.95 }));
  scene.add(wall);

  /* Panels */
  const gallery = new THREE.Group();
  scene.add(gallery);
  const texW = small ? 768 : 1024;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pGeo = new THREE.PlaneGeometry(PW, PH);
  const sGeo = new THREE.PlaneGeometry(PW * 1.14, PH * 1.22);
  const shadowTex = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 168;
    const g = c.getContext('2d');
    g.shadowColor = '#fff'; g.shadowBlur = 22; g.fillStyle = '#fff';
    rr(g, 26, 26, 204, 116, 10); g.fill();
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, map: shadowTex, transparent: true, opacity: 0.5, depthWrite: false });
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
    const sh = new THREE.Mesh(sGeo, shadowMat);
    sh.position.z = -0.06;
    sh.renderOrder = -1;
    const tex = new THREE.CanvasTexture(posterCanvas(it, texW));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, toneMapped: false });
    const m = new THREE.Mesh(pGeo, mat);
    m.userData.index = it.index;
    hov.add(sh, m);
    gallery.add(slot);
    panels.push({ tilt, hov, mesh: m, h: 0, index: it.index });
    pickables.push(m);
  }));

  /* Centrepiece: the Cipherline server with a holographic lock above it */
  const core = new THREE.Group();
  const baseY = groundH(0, 0) - 0.08;
  const towerH = 1.75;
  const tower = new THREE.Mesh(
    new RoundedBoxGeometry(1.0, towerH, 1.0, 4, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x18191d, metalness: 0.55, roughness: 0.36 }),
  );
  tower.position.y = baseY + towerH / 2;
  core.add(tower);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xff7a3d, toneMapped: false });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.02), ledMat);
  led.position.set(-0.3, tower.position.y, 0.51);
  core.add(led);
  const grooveMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6 });
  for (let k = 0; k < 6; k++) {
    const gr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.02), grooveMat);
    gr.position.set(0.1, tower.position.y - 0.45 + k * 0.18, 0.505);
    core.add(gr);
  }
  const dots = [0xff7a3d, 0x46c47c, 0xff7a3d];
  dots.forEach((c, k) => {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
    d.position.set(0.12 + k * 0.1, tower.position.y + 0.66, 0.512);
    core.add(d);
  });

  const holoY = baseY + towerH + 1.25;
  const holo = new THREE.Group();
  holo.position.y = holoY;
  const add = THREE.AdditiveBlending;
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xff8a4c, transparent: true, opacity: 0.16, blending: add, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const solidMat = new THREE.MeshBasicMaterial({ color: 0xff9a5c, transparent: true, opacity: 0.75, blending: add, depthWrite: false, toneMapped: false });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffa070, transparent: true, opacity: 0.95, blending: add, depthWrite: false, toneMapped: false });
  holo.add(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.78, 0.3, 3, 0.07), fillMat));
  holo.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 0.78, 0.3)), lineMat));
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.05, 10, 40, Math.PI), solidMat);
  shackle.position.y = 0.55;
  holo.add(shackle);
  [-0.31, 0.31].forEach(x => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.17, 10), solidMat);
    leg.position.set(x, 0.465, 0);
    holo.add(leg);
  });
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), solidMat);
  hole.position.set(0, 0.05, 0.16);
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.17), solidMat);
  slit.position.set(0, -0.07, 0.16);
  holo.add(hole, slit);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.012, 8, 120), solidMat);
  ringA.rotation.x = Math.PI / 2;
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.008, 8, 120), solidMat);
  ringB.rotation.x = Math.PI / 2.4;
  holo.add(ringA, ringB);
  core.add(holo);

  const beamH = holoY - 0.35 - (baseY + towerH);
  const beamTex = (() => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 128;
    const g = c.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 0, 128);
    lg.addColorStop(0, 'rgba(255,255,255,0.9)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect(0, 0, 4, 128);
    return new THREE.CanvasTexture(c);
  })();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.36, beamH, 40, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff8a4c, map: beamTex, transparent: true, opacity: 0.35, blending: add, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  );
  beam.position.y = baseY + towerH + beamH / 2;
  beam.rotation.x = Math.PI; // bright end at the bottom
  core.add(beam);

  const NP = small ? 50 : 90;
  const pPos = new Float32Array(NP * 3);
  const pr = rng(5);
  for (let i = 0; i < NP; i++) {
    const a = pr() * Math.PI * 2, d = 0.3 + pr() * 2.2;
    pPos.set([Math.cos(a) * d, baseY + pr() * 6, Math.sin(a) * d], i * 3);
  }
  const pGeoPts = new THREE.BufferGeometry();
  pGeoPts.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const motes = new THREE.Points(pGeoPts, new THREE.PointsMaterial({ color: 0xffa36b, size: 0.05, transparent: true, opacity: 0.8, blending: add, depthWrite: false, toneMapped: false }));
  core.add(motes);

  const coreLight = new THREE.PointLight(0xff7a3d, 30, 20, 1.6);
  coreLight.position.set(0, holoY, 0.4);
  core.add(coreLight);
  scene.add(core);
  const cipherIndex = (items.find(i => i.kind === 'project' && i.motif === 'net') || items[0]).index;
  const coreHit = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, holoY + 1 - baseY, 12), new THREE.MeshBasicMaterial({ visible: false }));
  coreHit.position.y = (holoY + 1 + baseY) / 2;
  coreHit.userData.index = cipherIndex;
  core.add(coreHit);
  pickables.push(coreHit);

  /* Camera path */
  const view = { fov0: 50, fov1: 60, y0: 30, z0: 3, y1: 2.6, z1: 9.2 };
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const portrait = camera.aspect < 0.85;
    view.fov0 = portrait ? 64 : 50;
    view.fov1 = portrait ? 74 : 60;
    const vHalf = THREE.MathUtils.degToRad(view.fov0 / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    const half = Math.min(vHalf, hHalf) * (portrait ? 0.94 : 0.86);
    view.y0 = TOP + (R * (portrait ? 1.05 : 1.2)) / Math.tan(half);
    view.z0 = view.y0 * 0.12;
    view.y1 = portrait ? 2.7 : 2.6;
    view.z1 = portrait ? 9.6 : 9.2;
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
    if (e.pointerType === 'mouse') ptr.copy(ndc);
    needsPick = e.pointerType === 'mouse';
    idle = 0;
    if (down && down.id === e.pointerId) {
      const dx = e.clientX - down.x;
      if (!dragging && Math.abs(dx) > 7) { dragging = true; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      if (dragging) {
        const now = performance.now();
        const d = -(e.clientX - lastX) * 0.0045;
        yaw += d;
        const dtm = Math.max(8, now - lastT) / 1000;
        yawVel = lerp(yawVel, d / dtm, 0.5);
        lastT = now;
      }
      lastX = e.clientX;
    }
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    dragging = false; lastX = e.clientX; lastT = performance.now(); yawVel = 0;
  });
  const end = e => {
    if (!down || down.id !== e.pointerId) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (!dragging && moved < 8 && e.type === 'pointerup') {
      setNdc(e);
      const i = pick();
      if (i >= 0) open(i);
    }
    down = null;
    dragging = false;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', e => { down = null; dragging = false; yawVel = 0; void e; });
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { ptr.set(0, 0); hovered = -1; } });
  if (browse) browse.addEventListener('click', () => open(0));

  /* Loop */
  let p = REDUCE ? 1 : 0, spin = 0, snapTo = null, visible = true, raf = 0, last = performance.now(), fovNow = 0, firstFrame = true;
  const target = new THREE.Vector3(), tmpV = new THREE.Vector3();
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

    const light = ramp(p, 0.1, 0.62);
    const roomK = ramp(p, 0.45, 0.9);
    const inRoom = ramp(p, 0.8, 1);

    hemi.intensity = lerp(0.04, 1.15, light);
    sun.intensity = lerp(0, 1.45, light);
    coreLight.intensity = lerp(3, 30, light);
    scene.background.lerpColors(BG0, BG1, light);
    scene.fog.color.copy(scene.background);

    const ws = lerp(1.22, 1, ramp(p, 0.08, 0.6));
    wall.scale.set(ws, 1, ws);

    const tiltA = lerp(TILT0, 0, ramp(p, 0.06, 0.72));
    panels.forEach(pp => {
      pp.tilt.rotation.x = -tiltA;
      const want = pp.index === hovered ? 1 : 0;
      pp.h += (want - pp.h) * (1 - Math.exp(-dt * 10));
      pp.hov.position.z = pp.h * 0.4;
      pp.hov.scale.setScalar(1 + pp.h * 0.05);
    });

    if (!REDUCE) spin += dt * 0.07 * (1 - roomK);
    if (roomK <= 0.001) snapTo = null;
    else if (snapTo === null) snapTo = Math.round(spin / SLOT) * SLOT;
    gallery.rotation.y = snapTo === null ? spin : lerp(spin, snapTo, roomK);

    holo.rotation.y = t * 0.6;
    holo.position.y = holoY + Math.sin(t * 1.4) * 0.06;
    ringB.rotation.z = t * 0.4;
    const mp = motes.geometry.attributes.position;
    for (let i = 0; i < NP; i++) {
      let y = mp.getY(i) + dt * (0.18 + (i % 5) * 0.05);
      if (y > baseY + 6) y = baseY;
      mp.setY(i, y);
    }
    mp.needsUpdate = true;
    ledMat.color.setHSL(0.055, 1, 0.55 + Math.sin(t * 2.2) * 0.08);

    // Camera
    const d = ramp(p, 0, 0.88), s = ramp(p, 0.36, 1);
    camera.position.set(0, lerp(view.y0, view.y1, d), lerp(view.z0, view.z1, ease(clamp(p))));
    const fov = lerp(view.fov0, view.fov1, ramp(p, 0.3, 1));
    if (Math.abs(fov - fovNow) > 0.01 || firstFrame) { camera.fov = fov; fovNow = fov; }
    camera.updateProjectionMatrix();

    par.lerp(ptr, 1 - Math.exp(-dt * 3));
    const pk = REDUCE ? 0 : inRoom;
    idle += dt;
    if (!dragging) {
      yawVel *= Math.exp(-dt * 3.5);
      yaw += yawVel * dt;
      if (!REDUCE && idle > 4 && inRoom > 0.95) yaw += dt * 0.025;
    }
    rig.rotation.y = yaw - par.x * 0.1 * pk;
    rig.updateMatrixWorld();
    target.set(0, lerp(1.2, 4.6, s) + par.y * 0.7 * pk, lerp(0, -12, s));
    camera.lookAt(rig.localToWorld(tmpV.copy(target)));

    // UI
    const introO = 1 - ramp(p, 0.015, 0.14);
    intro.style.opacity = REDUCE ? '' : String(introO);
    intro.style.visibility = introO < 0.01 && !REDUCE ? 'hidden' : '';
    const on = p > 0.9 && (REDUCE || lab.getBoundingClientRect().bottom > innerHeight * 0.9);
    if (ui.classList.contains('on') !== on) { ui.classList.toggle('on', on); ui.inert = !on; }

    if (needsPick && !dragging) {
      needsPick = false;
      hovered = pick();
    }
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
      `400 80px ${SERIF}`, `italic 400 40px ${SERIF}`, `500 24px ${SANS}`, `600 24px ${SANS}`,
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
