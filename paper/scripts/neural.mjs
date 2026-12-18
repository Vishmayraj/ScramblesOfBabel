// The integer neural coder of engine/examples/neural.rs, in JavaScript, to check that a browser
// and a native program agree to the bit.
//   node paper/scripts/neural.mjs <model.sbn> <dump.tsv from NEURAL_DUMP>
// Each dump line is "number<TAB>hex of the text's bytes"; this spells every number and encodes
// every text again, and reports any difference.
import { readFileSync } from 'node:fs';

const N = 43252003274489856000n, F = 636954190679126496n, K = 9, SYM = 95;
const [modelPath, dumpPath] = process.argv.slice(2);
const b = readFileSync(modelPath);
if (b.toString('latin1', 0, 4) !== 'SBN1') throw new Error('not SBN1');
const V = b.readUInt16LE(4), E = b.readUInt16LE(6), H = b.readUInt16LE(8);
let at = 10;
const mat = (n) => { const s = b[at]; const m = new Int8Array(b.buffer.slice(b.byteOffset + at + 1, b.byteOffset + at + 1 + n)); at += 1 + n; return [s, m]; };
const [sEmb, emb] = mat(V * E), [sIh, wih] = mat(3 * H * E), [sHh, whh] = mat(3 * H * H), [sO, wo] = mat(V * H);
const ints = (n) => { const r = new Array(n); for (let k = 0; k < n; k++) r[k] = b.readInt32LE(at + 4 * k); at += 4 * n; return r; };
const bih = ints(3 * H), bhh = ints(3 * H), bo = ints(V), SIG = ints(4096), TANH = ints(4096), EXP = ints(4096);
if (at !== b.length) throw new Error('model size');

// floor(x / 2^k), or x * 2^-k when k < 0; exact for |x| < 2^53
const sh = (x, k) => (k >= 0 ? Math.floor(x / 2 ** k) : x * 2 ** -k);
const lut = (t, q) => t[Math.min(2047, Math.max(-2048, q)) + 2048];

function feed(h, sym) {
  const x = emb.subarray(sym * E, sym * E + E);
  const gi = new Array(3 * H), gh = new Array(3 * H);
  const si = sIh + sEmb - 8, shh = sHh + 12 - 8;
  for (let j = 0; j < 3 * H; j++) {
    let acc = 0; const o = j * E;
    for (let k = 0; k < E; k++) acc += wih[o + k] * x[k];
    gi[j] = sh(acc, si) + bih[j];
    let acc2 = 0; const o2 = j * H;
    for (let k = 0; k < H; k++) acc2 += whh[o2 + k] * h[k];
    gh[j] = sh(acc2, shh) + bhh[j];
  }
  for (let k = 0; k < H; k++) {
    const r = lut(SIG, gi[k] + gh[k]);
    const z = lut(SIG, gi[H + k] + gh[H + k]);
    const n = lut(TANH, gi[2 * H + k] + Math.floor((r * gh[2 * H + k]) / 4096));
    h[k] = Math.floor(((4096 - z) * n + z * h[k]) / 4096);
  }
}
const start = () => { const h = new Array(H).fill(0); feed(h, 0); return h; };

const ORDER = [];
for (let s = 0; s < SYM; s++) if (s !== 101 - 32) ORDER.push(s);
ORDER.push(101 - 32);
const POS = new Array(SYM); ORDER.forEach((s, i) => { POS[s] = i; });

function row(h) {
  const so = sO + 12 - 8, lo = new Array(SYM);
  for (let s = 0; s < SYM; s++) { let acc = 0; const o = (s + 1) * H; for (let k = 0; k < H; k++) acc += wo[o + k] * h[k]; lo[s] = sh(acc, so) + bo[s + 1]; }
  const m = Math.max(...lo);
  const w = lo.map((l) => BigInt(EXP[Math.min(m - l, 4095)]));
  let top = 0; for (let s = 1; s < SYM; s++) if (w[s] > w[top]) top = s;
  const rest = w.reduce((a, x) => a + x, 0n) - w[top];
  if (w[top] > 4n * rest) w[top] = 4n * rest;
  const cum = [0n]; for (let i = 0; i < SYM; i++) cum.push(cum[i] + w[ORDER[i]]);
  return cum;
}
const split = (size, cum, p, mayEnd) => (mayEnd ? 1n + (size - 1n) * cum[p] / cum[SYM] : size * cum[p] / cum[SYM]);

function numeral(t) {
  if (t.length <= K) return t.reduce((v, c) => v * 95n + BigInt(c - 31), 0n);
  let lo = F, size = N - F; const h = start();
  for (let i = 0; i < t.length; i++) {
    const cum = row(h), p = POS[t[i] - 32];
    const from = split(size, cum, p, i > K), to = split(size, cum, p + 1, i > K);
    if (to === from) return null;
    lo += from; size = to - from; feed(h, t[i] - 31);
  }
  return lo;
}
function spell(n) {
  const out = [];
  if (n < F) { while (n > 0n) { out.unshift(Number((n - 1n) % 95n) + 32); n = (n - 1n) / 95n; } return out; }
  let lo = F, size = N - F; const h = start();
  for (;;) {
    const mayEnd = out.length > K;
    if (mayEnd && n === lo) return out;
    const cum = row(h), off = n - lo;
    let l = 0, hi = SYM;
    while (hi - l > 1) { const mid = (l + hi) >> 1; if (split(size, cum, mid, mayEnd) <= off) l = mid; else hi = mid; }
    const from = split(size, cum, l, mayEnd), to = split(size, cum, l + 1, mayEnd);
    const c = ORDER[l] + 32; out.push(c);
    lo += from; size = to - from; feed(h, c - 31);
  }
}

let same = 0, diff = 0;
const t0 = Date.now();
for (const line of readFileSync(dumpPath, 'utf8').split('\n').filter(Boolean)) {
  const [ns, hex] = line.split('\t');
  const n = BigInt(ns), want = hex ? Buffer.from(hex, 'hex') : Buffer.alloc(0);
  const got = Buffer.from(spell(n));
  const back = numeral([...want]);
  if (got.equals(want) && back === n) same++; else { diff++; if (diff < 5) console.log('differs at', ns, JSON.stringify(got.toString('latin1')), JSON.stringify(want.toString('latin1'))); }
}
console.log(`JavaScript vs Rust: ${same} agree, ${diff} differ (${((Date.now() - t0) / (same + diff)).toFixed(1)} ms per number)`);
