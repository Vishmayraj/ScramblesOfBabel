// How well can a big character n-gram model (no size limit) price English? A ceiling for the
// small table model. Interpolated Witten-Bell over orders 0..K, counts in hashed tables
// (collisions are allowed, which makes it a little worse than exact counts would be).
//
//   node --max-old-space-size=14000 paper/scripts/ppm-ceiling.mjs --books <dir> --sentences <eng_sentences.tsv>
//        --order 6 --test a.txt [--test b.txt ...]
// Training data and cleaning as scripts/build-model.mjs. Test lines are kept out of training.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const one = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const many = (k) => args.flatMap((a, i) => (a === `--${k}` ? [args[i + 1]] : []));
const K = Number(one('order', 6));
const BUDGET = Math.log2(43252003274489856000 - 636954190679126496);

const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
const tests = many('test').map((f) => ({ f, lines: readFileSync(f, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && /^[\x20-\x7e]+$/.test(s)) }));
const banned = new Set(tests.flatMap((t) => t.lines.map(norm)));

// ---------- tables ----------
const PAIR_BITS = 27, CTX_BITS = 25;
const pair = new Uint32Array(1 << PAIR_BITS);
const total = new Uint32Array(1 << CTX_BITS);
const distinct = new Uint32Array(1 << CTX_BITS);
// h[k] = hash of the order-k context (the previous k characters); recomputed at each position
const h = new Uint32Array(K + 1);
function contexts(buf, i) {
  h[0] = 0x811c9dc5;
  for (let k = 1; k <= K; k++) {
    const c = i - k >= 0 ? buf[i - k] : 1; // 1 = before the start of the message
    h[k] = Math.imul(h[k - 1] ^ c, 0x01000193) ^ (k * 0x9e3779b1);
  }
}
const ctxSlot = (k) => (Math.imul(h[k] ^ (k << 24), 0x85ebca6b) >>> (32 - CTX_BITS));
const pairSlot = (k, s) => (Math.imul(h[k] ^ Math.imul(s + 1, 0xc2b2ae35) ^ (k << 20), 0x27d4eb2f) >>> (32 - PAIR_BITS));

function train(m) {
  const buf = Buffer.from(m, 'latin1');
  for (let i = 0; i < buf.length; i++) {
    contexts(buf, i);
    const s = buf[i] - 32;
    for (let k = 0; k <= K; k++) {
      const p = pairSlot(k, s), c = ctxSlot(k);
      if (pair[p] === 0) distinct[c]++;
      pair[p]++; total[c]++;
    }
  }
}

// probability of symbol s at position i, interpolating from order 0 up to K
function prob(buf, i, s) {
  contexts(buf, i);
  let p = 1 / 95;
  for (let k = 0; k <= K; k++) {
    const c = ctxSlot(k), t = total[c];
    if (t === 0) continue;
    const u = Math.max(1, distinct[c]); // a collision can leave it at 0
    p = (pair[pairSlot(k, s)] + u * p) / (t + u);
  }
  return p;
}

// ---------- training data, as build-model.mjs ----------
const clean = (t) => t.replace(/[\u2018\u2019`]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2014\u2013]/g, ' - ').replace(/_/g, '').replace(/\s+/g, ' ');
let n = 0;
const t0 = Date.now();
const add = (m) => {
  m = m.trim();
  if (m.length < 2 || m.length > 140 || /[^\x20-\x7e]/.test(m) || banned.has(norm(m))) return;
  train(m); train(m.toLowerCase());
  if (++n % 500000 === 0) console.error(`${n} messages, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
};
const books = one('books');
if (books) for (const f of readdirSync(books).filter((f) => f.endsWith('.txt')).sort()) {
  let t = readFileSync(path.join(books, f), 'utf8');
  const a = t.indexOf('*** START OF'), b = t.indexOf('*** END OF');
  if (a >= 0) t = t.slice(t.indexOf('\n', a) + 1, b > a ? b : undefined);
  for (const s of clean(t).split(/(?<=[.!?]["']?) /)) add(s);
}
const sent = one('sentences');
if (sent) for (const line of readFileSync(sent, 'utf8').split('\n')) add(clean(line.split('\t')[2] ?? ''));
let used = 0;
for (let i = 0; i < pair.length; i++) if (pair[i]) used++;
console.log(`order ${K}: trained on ${n} messages (x2 cases); pair table ${(100 * used / pair.length).toFixed(1)}% full`);

// ---------- test ----------
for (const { f, lines } of tests) {
  let bits = 0, chars = 0, fit = 0, front = 0;
  for (const s of lines) {
    const buf = Buffer.from(s, 'latin1');
    let acc = 0, words = 0;
    for (let i = 0; i < buf.length; i++) {
      acc += -Math.log2(prob(buf, i, buf[i] - 32));
      const end = i + 1 === buf.length || (buf[i + 1] === 32 && buf[i] !== 32);
      if (end && (acc <= BUDGET || i + 1 <= 9) && words === countWords(s, i + 1) - 1) words++;
    }
    bits += acc; chars += buf.length;
    if (acc <= BUDGET || buf.length <= 9) fit++;
    front += words;
  }
  console.log(`${path.basename(f)}: ${lines.length} lines, ${(bits / chars).toFixed(3)} bits/char, fit ${(100 * fit / lines.length).toFixed(1)}%, words from the front ${(front / lines.length).toFixed(2)}`);
}
// number of whole words in s[0, end)
function countWords(s, end) { return s.slice(0, end).split(' ').filter(Boolean).length; }
