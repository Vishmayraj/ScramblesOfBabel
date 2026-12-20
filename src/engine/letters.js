// The letter-table coder the site used before the GRU (mirrors engine/src/text.rs). Kept for the
// paper's measurements (paper/scripts); the site imports text.js, not this file.
// Fingerprint: SHA-256(utf-8 text) mod N (one-way).
// Inscription (readable): any printable ASCII text. Every text has exactly one number and every
// number reads back as exactly one text. Numbers [0, F) hold every text of up to 9 characters in
// plain base 95 (so any 9 characters always fit); numbers [F, N) hold longer texts,
// arithmetic-coded with a letter model, so common English packs tighter than odd strings. Then a
// fixed keyed permutation of [0, N) that keeps 0 at 0 (Feistel + cycle-walking on [1, N)).

import { N } from './rank.js';
import MODEL_B64 from './model.js';
import { scatter, gather } from './text.js';

export const ALWAYS_FITS = 9;                // any text this long or shorter fits
export const F = 636954190679126496n;        // 95^0 + ... + 95^9: the numbers of the short texts
export const ALPHABET = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
export const BITS = Math.log2(Number(N - F)); // a cube's room for longer texts, in bits (~65.2)

const SYMBOLS = 95, CLASSES = 31, START = 30;
const bytes = Uint8Array.from(atob(MODEL_B64), (c) => c.charCodeAt(0));
if (String.fromCharCode(...bytes.slice(0, 4)) !== 'SBM1') throw new Error('model.js: wrong format');
const BUCKETS = new DataView(bytes.buffer).getUint32(4, true);
const KEEP = bytes[8];
const ORDER = bytes.slice(9, 9 + SYMBOLS);
const POS = new Uint8Array(SYMBOLS);
ORDER.forEach((s, i) => { POS[s] = i; });
const BASE = bytes.subarray(9 + SYMBOLS, 9 + SYMBOLS + CLASSES * CLASSES * SYMBOLS);
const WORD = bytes.subarray(9 + SYMBOLS + CLASSES * CLASSES * SYMBOLS);
if (WORD.length !== BUCKETS * KEEP * 2) throw new Error('model.js: wrong size');
const WEIGHT = Array.from({ length: 256 }, (_, c) => BigInt(8 + (c & 7)) << BigInt(c >> 3));

const classOf = (c) => c >= 97 && c <= 122 ? c - 97 : c >= 65 && c <= 90 ? c - 65 : c === 32 ? 26
  : c >= 48 && c <= 57 ? 27 : (c === 46 || c === 33 || c === 63) ? 28 : 29;
const isLetter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);

function newContext() { return { a: START, b: START, word: 0, prev: 0 }; }
function push(ctx, c) {
  ctx.a = ctx.b; ctx.b = classOf(c);
  if (isLetter(c)) ctx.word = (Math.imul(ctx.word ^ (c | 32), 16777619) + 1) >>> 0;
  else { if (ctx.word !== 0) ctx.prev = ctx.word; ctx.word = 0; }
}
// Cumulative weights in coding order (BigInt), as engine/src/text.rs Context::row.
function row(ctx) {
  const w = new Array(SYMBOLS);
  const off = (ctx.a * CLASSES + ctx.b) * SYMBOLS;
  for (let s = 0; s < SYMBOLS; s++) w[s] = WEIGHT[BASE[off + s]];
  const x = ctx.word === 0 && ctx.b === 26
    ? (Math.imul(ctx.prev, 7) + 12345) >>> 0
    : (Math.imul(ctx.word, 31) + ctx.a * 961 + ctx.b) >>> 0;
  const k = (Math.imul(x, 0x9E3779B1) >>> 0) % BUCKETS;
  for (let j = 0; j < KEEP; j++) {
    const at = (k * KEEP + j) * 2, s = WORD[at];
    if (s !== 255) w[s] = WEIGHT[WORD[at + 1]];
  }
  let top = 0, tot = 0n;
  for (let s = 0; s < SYMBOLS; s++) { tot += w[s]; if (w[s] > w[top]) top = s; }
  const rest = tot - w[top];
  if (w[top] > 4n * rest) w[top] = 4n * rest;
  const cum = new Array(SYMBOLS + 1);
  cum[0] = 0n;
  for (let i = 0; i < SYMBOLS; i++) cum[i + 1] = cum[i] + w[ORDER[i]];
  return cum;
}
const split = (size, cum, p, mayEnd) => mayEnd ? 1n + (size - 1n) * cum[p] / cum[SYMBOLS] : size * cum[p] / cum[SYMBOLS];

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

// How much of a cube a text uses by the letter model, in bits (BITS is full). Texts of up to 9
// characters always fit, whatever this says.
export function cost(text) {
  const ctx = newContext();
  let bits = 0;
  for (const c of codes(text)) {
    const cum = row(ctx), p = POS[c - 32];
    bits += Math.log2(Number(cum[SYMBOLS]) / Number(cum[p + 1] - cum[p]));
    push(ctx, c);
  }
  return bits;
}

// The bare number of a text (before scattering).
export function numeral(text) {
  const cs = codes(text);
  if (cs.length <= ALWAYS_FITS) return cs.reduce((v, c) => v * 95n + BigInt(c - 31), 0n);
  let lo = F, size = N - F;
  const ctx = newContext();
  for (let i = 0; i < cs.length; i++) {
    const cum = row(ctx), p = POS[cs[i] - 32], mayEnd = i > ALWAYS_FITS;
    const from = split(size, cum, p, mayEnd), to = split(size, cum, p + 1, mayEnd);
    if (to === from) throw Object.assign(new Error('Too long for one cube.'), { code: 'INK_LONG' });
    lo += from; size = to - from;
    push(ctx, cs[i]);
  }
  return lo;
}

// The text whose bare number is n.
export function spell(n) {
  n = BigInt(n);
  let out = '';
  if (n < F) {
    while (n > 0n) { out = String.fromCharCode(Number((n - 1n) % 95n) + 32) + out; n = (n - 1n) / 95n; }
    return out;
  }
  let lo = F, size = N - F;
  const ctx = newContext();
  for (;;) {
    const mayEnd = out.length > ALWAYS_FITS;
    if (mayEnd && n === lo) return out;
    const cum = row(ctx), off = n - lo;
    let l = 0, h = SYMBOLS;
    while (h - l > 1) { const mid = (l + h) >> 1; if (split(size, cum, mid, mayEnd) <= off) l = mid; else h = mid; }
    const from = split(size, cum, l, mayEnd), to = split(size, cum, l + 1, mayEnd);
    const c = ORDER[l] + 32;
    out += String.fromCharCode(c);
    lo += from; size = to - from;
    push(ctx, c);
  }
}

