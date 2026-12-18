// Model experiments: bits per character for many context shapes (no quantisation).
// Usage: node --max-old-space-size=12000 paper/scripts/model-experiments.mjs <books-folder> <common-words.txt> paper/data/chat.txt
// Env: TATO=<eng_sentences.tsv> adds Tatoeba, TW=<repeat>, WW=<word-list weight>, NOBOOKS=1 drops the books.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const [booksDir, wordsFile, chatFile] = process.argv.slice(2);
const SYM = 95, C = 31, START = 30;
const cls = (c) => c >= 97 && c <= 122 ? c - 97 : c >= 65 && c <= 90 ? c - 65 : c === 32 ? 26 : c >= 48 && c <= 57 ? 27 : (c === 46 || c === 33 || c === 63) ? 28 : 29;
const VOW = new Set([0, 4, 8, 14, 20, 24]);
const coarse = (k) => k === START ? 5 : k < 26 ? (VOW.has(k) ? 0 : 1) : k - 24; // vowel, consonant, space(2), digit(3), end(4), other(5)... start
const clean = (t) => t.replace(/[\u2018\u2019`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2014\u2013]/g, ' - ').replace(/_/g, '').replace(/\s+/g, ' ');
const msgs = [];
for (const f of readdirSync(booksDir).filter((f) => f.endsWith('.txt')).sort()) {
  let t = readFileSync(path.join(booksDir, f), 'utf8');
  const a = t.indexOf('*** START OF'), b = t.indexOf('*** END OF');
  if (a >= 0) t = t.slice(t.indexOf('\n', a) + 1, b > a ? b : undefined);
  for (const s of clean(t).split(/(?<=[.!?]["']?) /)) { const m = s.trim(); if (m.length >= 2 && m.length <= 140 && !/[^\x20-\x7e]/.test(m)) msgs.push(m, m.toLowerCase()); }
}
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
const banned = new Set(readFileSync(chatFile, 'utf8').split(/\r?\n/).filter(Boolean).map(norm));
if (process.env.NOBOOKS) msgs.length = 0;
if (process.env.TATO) { let k = 0; for (const line of readFileSync(process.env.TATO, 'utf8').split('\n')) { const m = clean(line.split('\t')[2] ?? '').trim(); if (m.length < 2 || m.length > 140 || /[^\x20-\x7e]/.test(m) || banned.has(norm(m))) continue; for (let r = Number(process.env.TW ?? 1); r > 0; r--) msgs.push(m, m.toLowerCase()); k++; } console.log('tatoeba', k); }
const WW = Number(process.env.WW ?? 3000);
readFileSync(wordsFile, 'utf8').split(/\r?\n/).map((w) => w.trim()).filter(Boolean).forEach((w, r) => { for (let k = Math.max(1, Math.round(WW / (r + 30))); k > 0; k--) msgs.push(w); });
const held = msgs.filter((_, i) => (i >> 1) % 50 === 7), train = msgs.filter((_, i) => (i >> 1) % 50 !== 7);
const chat = readFileSync(chatFile, 'utf8').split(/\r?\n/).filter(Boolean);
console.log(`train ${train.length}, held ${held.length}, chat ${chat.length}`);

// levels: name -> (h = [c4,c3,c2,c1]) => index
const H = (x, n) => (Math.imul(x | 0, 0x9E3779B1) >>> 0) % n;
const levels = {
  o0: { n: 1, f: () => 0 },
  o1: { n: C, f: (h) => h[3] },
  o2: { n: C * C, f: (h) => h[2] * C + h[3] },
  o3: { n: C * C * C, f: (h) => (h[1] * C + h[2]) * C + h[3] },
  o3c: { n: 6 * C * C, f: (h) => (Math.min(coarse(h[1]), 5) * C + h[2]) * C + h[3] },
  o3h4k: { n: 4096, f: (h) => H((h[1] * C + h[2]) * C + h[3], 4096) },
  o3h8k: { n: 8192, f: (h) => H((h[1] * C + h[2]) * C + h[3], 8192) },
  o4h8k: { n: 8192, f: (h) => H(((h[0] * C + h[1]) * C + h[2]) * C + h[3] + 7777777, 8192) },
  o4h16k: { n: 16384, f: (h) => H(((h[0] * C + h[1]) * C + h[2]) * C + h[3] + 7777777, 16384) },
  o4h32k: { n: 32768, f: (h) => H(((h[0] * C + h[1]) * C + h[2]) * C + h[3] + 7777777, 32768) },
  o5h32k: { n: 32768, f: (h) => H((((h[4] * C + h[0]) * C + h[1]) * C + h[2]) * C + h[3] + 99991, 32768) },
  pw16k: { n: 16384, f: (h) => h.pw === 0 ? (h[3] + 1) % 16384 : H(h.pw ^ (h[2] << 20), 16384) },
  pw32k: { n: 32768, f: (h) => h.pw === 0 ? (h[3] + 1) % 32768 : H(h.pw ^ (h[2] << 20), 32768) },
  pwv_8k: { n: 8192, f: (h) => h.pw === 0 && h[3] === 26 ? H(h.pv * 7 + 12345, 8192) : H(h.pw * 31 + h[2] * 961 + h[3], 8192) },
  pwv_16k: { n: 16384, f: (h) => h.pw === 0 && h[3] === 26 ? H(h.pv * 7 + 12345, 16384) : H(h.pw * 31 + h[2] * 961 + h[3], 16384) },
  pwo2_2k: { n: 2048, f: (h) => H(h.pw * 31 + h[2] * 961 + h[3], 2048) },
  pwo2_4k: { n: 4096, f: (h) => H(h.pw * 31 + h[2] * 961 + h[3], 4096) },
  pwo2_8k: { n: 8192, f: (h) => H(h.pw * 31 + h[2] * 961 + h[3], 8192) },
  pwo2_32k: { n: 32768, f: (h) => H(h.pw * 31 + h[2] * 961 + h[3], 32768) },
  pwo2_16k: { n: 16384, f: (h) => H(h.pw * 31 + h[2] * 961 + h[3], 16384) },
};
const counts = {}, tots = {};
for (const [k, L] of Object.entries(levels)) { counts[k] = new Float64Array(L.n * SYM); tots[k] = new Float64Array(L.n); }
for (const m of train) {
  const h = [START, START, START, START, START];
  let pw = 0, pv = 0; const hist = () => { const r = [h[1], h[2], h[3], h[4], h[0]]; r.pw = pw; r.pv = pv; return r; };
  for (let i = 0; i < m.length; i++) {
    const ch = m.charCodeAt(i), s = ch - 32, hh = hist();
    for (const [k, L] of Object.entries(levels)) { const x = L.f(hh); counts[k][x * SYM + s]++; tots[k][x]++; }
    h.shift(); h.push(cls(ch)); if ((ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122)) pw = (Math.imul(pw ^ (ch | 32), 16777619) + 1) | 0; else { if (pw) pv = pw; pw = 0; }
  }
}
function model(chain, Ks, eps) {
  return (hh, s) => {
    let p = 1 / SYM;
    let pAll = null;
    chain.forEach((k, j) => {
      const x = levels[k].f(hh);
      const K = Ks[j];
      p = (counts[k][x * SYM + s] + K * p) / (tots[k][x] + K);
    });
    return p;
  };
}
function cost(chain, Ks, eps, m) {
  const pf = model(chain, Ks, eps);
  // need p0 (unigram) for floor
  const h = [START, START, START, START, START]; let bits = 0, pw = 0, pv = 0;
  for (let i = 0; i < m.length; i++) {
    const ch = m.charCodeAt(i), s = ch - 32, hh = [h[1], h[2], h[3], h[4], h[0]]; hh.pw = pw; hh.pv = pv;
    const p = (1 - eps) * pf(hh, s) + eps / SYM;
    bits += -Math.log2(p); h.shift(); h.push(cls(ch)); if ((ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122)) pw = (Math.imul(pw ^ (ch | 32), 16777619) + 1) | 0; else { if (pw) pv = pw; pw = 0; }
  }
  return bits;
}
const variants = [
  ['o0', 'o1', 'o2', 'pwv_8k'],
  ['o0', 'o1', 'o2', 'pwv_16k'],
  ['o0', 'o1', 'o2', 'pwo2_2k'],
  ['o0', 'o1', 'o2', 'pwo2_4k'],
  ['o0', 'o1', 'o2', 'pwo2_8k'],
  ['o0', 'o1', 'o2', 'pwo2_32k'],
  ['o0', 'o1', 'o2', 'pw16k'],
  ['o0', 'o1', 'o2', 'pw32k'],
  ['o0', 'o1', 'o2', 'o3h8k', 'pw32k'],
  ['o0', 'o1', 'o2', 'pwo2_16k'],
  ['o0', 'o1', 'o2'],
  ['o0', 'o1', 'o2', 'o3'],
  ['o0', 'o1', 'o2', 'o3c'],
  ['o0', 'o1', 'o2', 'o3h4k'],
  ['o0', 'o1', 'o2', 'o3h8k'],
  ['o0', 'o1', 'o2', 'o3', 'o4h16k'],
  ['o0', 'o1', 'o2', 'o3h8k', 'o4h8k'],
  ['o0', 'o1', 'o2', 'o3h8k', 'o4h16k'],
  ['o0', 'o1', 'o2', 'o3h8k', 'o4h32k'],
  ['o0', 'o1', 'o2', 'o3', 'o4h32k', 'o5h32k'],
];
const sample = held.filter((_, i) => i % 4 === 0);
const pick = process.env.V ? process.env.V.split(',').map(Number) : variants.map((_, i) => i);
const KK = (process.env.K ?? '1,4,6').split(',').map(Number);
for (const eps of (process.env.EPS ?? '0.02').split(',').map(Number)) for (const v of pick.map((i) => variants[i])) {
  const Ks = v.map((_, j) => KK[Math.min(j, KK.length - 1)]);
  let hb = 0, hc = 0; for (const m of sample) { hb += cost(v, Ks, eps, m); hc += m.length; }
  let cb = 0, cc = 0, fit = 0; for (const m of chat) { const b = cost(v, Ks, eps, m); cb += b; cc += m.length; if (b < 65.2) fit++; }
  const size = v.reduce((a, k) => a + levels[k].n, 0) * SYM;
  console.log(`eps ${eps}  ${v.slice(2).join('+').padEnd(26)} books ${(hb / hc).toFixed(3)}  chat ${(cb / cc).toFixed(3)} b/ch  chat fits ${fit}/${chat.length}  ~${(65.2 / (cb / cc)).toFixed(1)} chars  table ${(size / 1024).toFixed(0)} KB`);
}
if (process.env.SHOW) {
  const v = variants[Number(process.env.SHOW)];
  for (const m of chat) { const b = cost(v, v.map(() => 4), 0.01, m); console.log(`${b.toFixed(1).padStart(6)} ${b < 65.2 ? '   ' : 'NO '} ${m}`); }
}

if (process.env.GZ) {
  const zlib = await import('node:zlib');
  for (const v of pick.map((i) => variants[i])) {
    const last = v[v.length - 1], n = levels[last].n, buf = new Uint8Array(n * SYM);
    const tf = model(v, v.map(() => 4), 0.01);
    // quantised final rows for every bucket of the last level, using a representative history
    let used = 0;
    for (let x = 0; x < n; x++) { if (tots[last][x] >= 20) used++; for (let s2 = 0; s2 < SYM; s2++) { const c = counts[last][x * SYM + s2], t = tots[last][x]; const p = (c + 4 / SYM) / (t + 4); buf[x * SYM + s2] = Math.max(0, Math.min(191, Math.round(8 * Math.log2(p * 2 ** 26 / 8)))); } }
    console.log(last, 'rows with data', used, 'of', n, 'raw', (buf.length/1024).toFixed(0), 'KB gzip', (zlib.gzipSync(buf, {level: 9}).length / 1024).toFixed(0), 'KB brotli', (zlib.brotliCompressSync(buf).length/1024).toFixed(0), 'KB');
  }
}
