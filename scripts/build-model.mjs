// Builds the letter model that prices text. Usage:
//   node scripts/build-model.mjs --books <dir of .txt> --sentences <eng_sentences.tsv> --words <words.txt>
//        [--buckets 16384] [--keep 12] [--holdout <file of test lines>] [--out]
// Sources: Project Gutenberg books (public domain; headers and footers are cut off) and Tatoeba
// English sentences (CC BY 2.0 FR, https://tatoeba.org). Only counts are kept, no text.
// With --out it writes engine/src/model.bin and src/engine/model.js (the same bytes).
//
// The model guesses the next printable character (95 of them) from:
//   base: the classes of the two characters before it (31 x 31 rows of 95 codes)
//   word: a hashed bucket for "the word typed so far" (or, at the start of a word, the previous
//         word); each bucket overrides up to KEEP characters of the base row.
// A code c means weight (8 + (c & 7)) << (c >> 3). The coder only uses these integers, so the
// Rust engine and the web page agree exactly.
//
// model.bin: "SBM1", buckets (u32 LE), keep (u8), order (95 bytes: the character list in coding
// order, commonest last), base (961 * 95 codes by ASCII - 32), word (buckets * keep * 2 bytes:
// character, code; character 255 = unused).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const BUCKETS = Number(arg('buckets', 16384)), KEEP = Number(arg('keep', 12));
const SYM = 95, C = 31, START = 30;
const cls = (c) => c >= 97 && c <= 122 ? c - 97 : c >= 65 && c <= 90 ? c - 65 : c === 32 ? 26 : c >= 48 && c <= 57 ? 27 : (c === 46 || c === 33 || c === 63) ? 28 : 29;
const isLetter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const weight = (code) => (8 + (code & 7)) * 2 ** (code >> 3);
const toCode = (p) => Math.max(0, Math.min(191, Math.round(8 * Math.log2(p * 2 ** 26 / 8.5)))); // ~ inverse of weight
const bucketOf = (pw, pv, c2, c1) => {
  const x = pw === 0 && c1 === 26 ? (Math.imul(pv, 7) + 12345) >>> 0 : (Math.imul(pw, 31) + c2 * 961 + c1) >>> 0;
  return (Math.imul(x, 0x9E3779B1) >>> 0) % BUCKETS;
};
const stepWord = (st, ch) => { if (isLetter(ch)) st.pw = (Math.imul(st.pw ^ (ch | 32), 16777619) + 1) >>> 0; else { if (st.pw) st.pv = st.pw; st.pw = 0; } };

// ---------- messages ----------
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
const holdout = arg('holdout') ? readFileSync(arg('holdout'), 'utf8').split(/\r?\n/).filter(Boolean) : [];
const banned = new Set(holdout.map(norm));
const clean = (t) => t.replace(/[\u2018\u2019`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2014\u2013]/g, ' - ').replace(/_/g, '').replace(/\s+/g, ' ');
const msgs = [], held = []; let seen = 0;
const add = (m) => { m = m.trim(); if (m.length < 2 || m.length > 140 || /[^\x20-\x7e]/.test(m) || banned.has(norm(m))) return; const to = ++seen % 100 === 37 && holdout.length ? held : msgs; to.push(m, m.toLowerCase()); if (TITLE && to === msgs && seen % TITLE === 0) to.push(m.replace(/\b[a-z]/g, (c) => c.toUpperCase())); };
// research only: --title k adds a Title Case copy of every k-th training sentence (0 = none, the shipped model)
const TITLE = Number(arg('title', 0));
if (arg('books')) for (const f of readdirSync(arg('books')).filter((f) => f.endsWith('.txt')).sort()) {
  let t = readFileSync(path.join(arg('books'), f), 'utf8');
  const a = t.indexOf('*** START OF'), b = t.indexOf('*** END OF');
  if (a >= 0) t = t.slice(t.indexOf('\n', a) + 1, b > a ? b : undefined);
  for (const s of clean(t).split(/(?<=[.!?]["']?) /)) add(s);
}
if (arg('sentences')) for (const line of readFileSync(arg('sentences'), 'utf8').split('\n')) add(clean(line.split('\t')[2] ?? ''));
if (arg('words')) readFileSync(arg('words'), 'utf8').split(/\r?\n/).map((w) => w.trim()).filter(Boolean).forEach((w, r) => { for (let k = Math.max(1, Math.round(3000 / (r + 30))); k > 0; k--) msgs.push(w); });
console.log(`training messages ${msgs.length}, held out ${held.length}`);

// ---------- counts ----------
const c0 = new Float64Array(SYM), c1 = new Float64Array(C * SYM), c2 = new Float64Array(C * C * SYM);
const cb = new Float64Array(BUCKETS * SYM), tb = new Float64Array(BUCKETS), dom = new Float64Array(BUCKETS * C * C);
for (const m of msgs) {
  let a = START, b = START; const st = { pw: 0, pv: 0 };
  for (let i = 0; i < m.length; i++) {
    const ch = m.charCodeAt(i), s = ch - 32, k = bucketOf(st.pw, st.pv, a, b);
    c0[s]++; c1[b * SYM + s]++; c2[(a * C + b) * SYM + s]++; cb[k * SYM + s]++; tb[k]++; dom[k * C * C + a * C + b]++;
    a = b; b = cls(ch); stepWord(st, ch);
  }
}
const sum = (arr, off, n = SYM) => { let t = 0; for (let s = 0; s < n; s++) t += arr[off + s]; return t; };

// ---------- base rows ----------
const EPS = 0.01;
const T0 = sum(c0, 0);
const p0 = Array.from(c0, (c) => (c + 0.5) / (T0 + 0.5 * SYM));
const pBase = new Float64Array(C * C * SYM);
const base = new Uint8Array(C * C * SYM);
for (let a = 0; a < C; a++) for (let b = 0; b < C; b++) {
  const off = (a * C + b) * SYM, T1 = sum(c1, b * SYM), T2 = sum(c2, off);
  for (let s = 0; s < SYM; s++) {
    const p1 = (c1[b * SYM + s] + 4 * p0[s]) / (T1 + 4);
    const p = (1 - EPS) * (c2[off + s] + 6 * p1) / (T2 + 6) + EPS * (0.9 * p0[s] + 0.1 / SYM);
    pBase[off + s] = p; base[off + s] = toCode(p);
  }
}

// ---------- word buckets: keep the characters that differ most from the base row ----------
const word = new Uint8Array(BUCKETS * KEEP * 2).fill(255);
let used = 0;
for (let k = 0; k < BUCKETS; k++) {
  if (tb[k] < 8) continue;
  used++;
  let best = 0; for (let x = 1; x < C * C; x++) if (dom[k * C * C + x] > dom[k * C * C + best]) best = x;
  const bo = best * SYM, cand = [];
  for (let s = 0; s < SYM; s++) {
    const p = (1 - EPS) * (cb[k * SYM + s] + 6 * pBase[bo + s]) / (tb[k] + 6) + EPS * pBase[bo + s];
    cand.push([Math.abs(p - pBase[bo + s]) * Math.abs(Math.log(p / pBase[bo + s])), s, toCode(p)]);
  }
  cand.sort((x, y) => y[0] - x[0]);
  cand.slice(0, KEEP).forEach(([, s, code], j) => { word[(k * KEEP + j) * 2] = s; word[(k * KEEP + j) * 2 + 1] = code; });
}

// ---------- coding order: rarest first, commonest last ----------
const order = Array.from({ length: SYM }, (_, s) => s).filter((s) => s !== 69).sort((x, y) => c0[x] - c0[y] || x - y).concat(69); // 'e' last: the last character always keeps a number, so random texts end in 'e', not a space

// ---------- cost, exactly as the coder will weigh it ----------
function bitsOf(m) {
  let a = START, b = START, bits = 0; const st = { pw: 0, pv: 0 };
  for (let i = 0; i < m.length; i++) {
    const ch = m.charCodeAt(i), w = new Float64Array(SYM), off = (a * C + b) * SYM, k = bucketOf(st.pw, st.pv, a, b);
    for (let s = 0; s < SYM; s++) w[s] = weight(base[off + s]);
    for (let j = 0; j < KEEP; j++) { const s = word[(k * KEEP + j) * 2]; if (s !== 255) w[s] = weight(word[(k * KEEP + j) * 2 + 1]); }
    let tot = 0, top = 0; for (let s = 0; s < SYM; s++) { tot += w[s]; if (w[s] > w[top]) top = s; }
    const rest = tot - w[top]; if (w[top] > 4 * rest) { tot = tot - w[top] + 4 * rest; w[top] = 4 * rest; }
    bits += Math.log2(tot / w[ch - 32]);
    a = b; b = cls(ch); stepWord(st, ch);
  }
  return bits;
}
if (holdout.length) {
  let hb = 0, hc = 0; for (const m of held) { hb += bitsOf(m); hc += m.length; }
  let tb2 = 0, tc = 0, fit = 0; for (const m of holdout) { const b = bitsOf(m); tb2 += b; tc += m.length; if (b <= 65) fit++; }
  console.log(`buckets ${BUCKETS} keep ${KEEP} (used ${used}): held-out ${(hb / hc).toFixed(3)} b/ch, test ${(tb2 / tc).toFixed(3)} b/ch, test fits ${fit}/${holdout.length}`);
}

const bytes = Buffer.concat([Buffer.from('SBM1'), Buffer.from(new Uint32Array([BUCKETS]).buffer), Buffer.from([KEEP]), Buffer.from(order), Buffer.from(base), Buffer.from(word)]);
const zlib = await import('node:zlib');
console.log(`model ${(bytes.length / 1024).toFixed(0)} KB, gzip ${(zlib.gzipSync(bytes, { level: 9 }).length / 1024).toFixed(0)} KB`);
if (process.argv.includes('--out')) {
  writeFileSync(path.join(root, 'engine', 'src', 'model.bin'), bytes);
  writeFileSync(path.join(root, 'src', 'engine', 'model.js'), `// Generated by scripts/build-model.mjs. The same bytes as engine/src/model.bin.\nexport default '${bytes.toString('base64')}';\n`);
  console.log('wrote engine/src/model.bin and src/engine/model.js');
}
if (arg('save')) { writeFileSync(arg('save'), bytes); console.log(`saved ${arg('save')}`); }
if (arg('heldfile')) { writeFileSync(arg('heldfile'), held.filter((_, i) => i % 2 === 0).join('\n') + '\n'); console.log(`wrote ${held.length / 2} held-out sentences`); }
