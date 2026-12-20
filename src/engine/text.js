// Words to addresses, synchronously (mirrors engine/src/neural.rs and text.rs; cross-checked in test/).
// Fingerprint: SHA-256(utf-8 text) mod N (one-way).
// Inscription (readable): any printable ASCII text. Every text has exactly one number and every
// number reads back as exactly one text. Numbers [0, F) hold every text of up to 9 characters in
// plain base 95 (so any 9 characters always fit); numbers [F, N) hold longer texts,
// arithmetic-coded with a small integer neural model (gru.js, engine/src/neural.rs), so common
// English packs tighter than odd strings. Then a
// fixed keyed permutation of [0, N) that keeps 0 at 0 (Feistel + cycle-walking on [1, N)).

import { N } from './rank.js';
import GRU_B64 from './gru-model.js';
import { loadGru, makeCoder } from './gru.js';

export const ALWAYS_FITS = 9;                // any text this long or shorter fits
export const F = 636954190679126496n;        // 95^0 + ... + 95^9: the numbers of the short texts
export const ALPHABET = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
export const BITS = Math.log2(Number(N - F)); // a cube's room for longer texts, in bits (~65.2)

const coder = makeCoder(loadGru(Uint8Array.from(atob(GRU_B64), (c) => c.charCodeAt(0))), N, ALWAYS_FITS);
if (coder.F !== F) throw new Error('text.js: F');

// Tidy free text toward printable ASCII (curly quotes to straight, dashes to '-', no-break space).
export function normaliseInscription(text) {
  return String(text).replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[—–]/g, '-').replace(/\u00a0/g, ' ');
}

export function isInscribable(ch) {
  return ch.length === 1 && ch >= ' ' && ch <= '~';
}

function codes(text) {
  const out = [];
  for (const ch of text) {
    if (!isInscribable(ch)) throw Object.assign(new Error(`“${ch}” can’t be spelled`), { code: 'INK_CHAR', char: ch });
    out.push(ch.charCodeAt(0));
  }
  return out;
}

// -> BigInt address, or throws { code: 'INK_CHAR' | 'INK_LONG' }
export function inscribe(text) {
  return scatter(numeral(text));
}

// address -> the text it carries (always defined)
export function readInscription(addr) {
  return spell(gather(BigInt(addr)));
}

// Whether a text (already normalised) has a cube.
export function fitsInscription(text) {
  try { numeral(text); return true; } catch { return false; }
}

// How much of a cube a text uses by the model, in bits (BITS is full). Texts of up to 9
// characters always fit, whatever this says.
export function cost(text) {
  return coder.cost(codes(text));
}

// The bare number of a text (before scattering).
export function numeral(text) {
  const n = coder.numeral(codes(text));
  if (n === null) throw Object.assign(new Error('Too long for one cube.'), { code: 'INK_LONG' });
  return n;
}

// The text whose bare number is n.
export function spell(n) {
  return String.fromCharCode(...coder.spell(n));
}

// ---------- Scatter: a keyed permutation of [0, N) that fixes 0 (mirrors text.rs) ----------
// x in [1, N) -> x - 1 in [0, N - 1) -> 8-round Feistel on 66-bit blocks, cycle-walked inside
// [0, N - 1) -> + 1. Keys: SHA-512's first 8 round constants (cube roots of the first 8 primes).
const HALF_BITS = 33n;
const HALF_MASK = (1n << HALF_BITS) - 1n;
const M64 = (1n << 64n) - 1n;
const M = N - 1n;
const KEYS = [
  0x428a2f98d728ae22n, 0x7137449123ef65cdn, 0xb5c0fbcfec4d3b2fn, 0xe9b5dba58189dbbcn,
  0x3956c25bf348b538n, 0x59f111f1b605d019n, 0x923f82a4af194f9bn, 0xab1c5ed5da6d8118n,
];

function mix(x, key) {
  let z = (x ^ key) & M64;
  z = (z + 0x9e3779b97f4a7c15n) & M64;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & M64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & M64;
  z ^= z >> 31n;
  return z & HALF_MASK;
}

function forward(x) {
  let l = x >> HALF_BITS, r = x & HALF_MASK;
  for (let i = 0; i < KEYS.length; i++) { const nl = r; r = l ^ mix(r, KEYS[i]); l = nl; }
  return (l << HALF_BITS) | r;
}

function backward(y) {
  let l = y >> HALF_BITS, r = y & HALF_MASK;
  for (let i = KEYS.length - 1; i >= 0; i--) { const pr = l; l = r ^ mix(l, KEYS[i]); r = pr; }
  return (l << HALF_BITS) | r;
}

function walk(x, step) {
  do { x = step(x); } while (x >= M);
  return x;
}

// numeral -> address
export function scatter(x) {
  x = BigInt(x);
  if (x < 0n || x >= N) throw new RangeError('Numeral outside the archive');
  return x === 0n ? 0n : walk(x - 1n, forward) + 1n;
}

// address -> numeral
export function gather(a) {
  a = BigInt(a);
  if (a < 0n || a >= N) throw new RangeError('Address outside the archive');
  return a === 0n ? 0n : walk(a - 1n, backward) + 1n;
}

export function fingerprint(text) {
  const h = sha256(new TextEncoder().encode(String(text)));
  let r = 0n;
  for (const b of h) r = ((r << 8n) | BigInt(b)) % N;
  return r;
}

// ---------- SHA-256, synchronous (so a #seed= link renders before anything async) ----------
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256(bytes) {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const len = bytes.length;
  const total = Math.ceil((len + 9) / 64) * 64;
  const msg = new Uint8Array(total);
  msg.set(bytes);
  msg[len] = 0x80;
  const bits = len * 8;
  const dv = new DataView(msg.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 2 ** 32));
  dv.setUint32(total - 4, bits >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, h[i]);
  return out;
}
