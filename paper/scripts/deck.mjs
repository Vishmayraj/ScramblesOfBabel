// The same text coder, on a deck of 52 cards instead of a cube.
//   node paper/scripts/deck.mjs
//
// Nothing in the coder depends on the cube except the size of the range, N. Here the range is
// the 52! orders of a deck. Texts of up to K characters (K = 34, the most with 95^K <= 52!) take
// [0, F) in bijective base 95; longer texts are arithmetic-coded with the same letter model into
// [F, 52!), with the same "ends here" number from character K + 2 on. With the cube's numbers
// (N, K = 9) this is exactly src/engine/text.js, which the self-check confirms.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { N } from '../../src/engine/rank.js';
import { numeral, spell } from '../../src/engine/letters.js';
import MODEL_B64 from '../../src/engine/model.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// ---------- the letter model, copied from text.js ----------
const SYMBOLS = 95, CLASSES = 31, START = 30;
const bytes = Uint8Array.from(atob(MODEL_B64), (c) => c.charCodeAt(0));
const BUCKETS = new DataView(bytes.buffer).getUint32(4, true);
const KEEP = bytes[8];
const ORDER = bytes.slice(9, 9 + SYMBOLS);
const POS = new Uint8Array(SYMBOLS);
ORDER.forEach((s, i) => { POS[s] = i; });
const BASE = bytes.subarray(9 + SYMBOLS, 9 + SYMBOLS + CLASSES * CLASSES * SYMBOLS);
const WORD = bytes.subarray(9 + SYMBOLS + CLASSES * CLASSES * SYMBOLS);
const WEIGHT = Array.from({ length: 256 }, (_, c) => BigInt(8 + (c & 7)) << BigInt(c >> 3));
const classOf = (c) => c >= 97 && c <= 122 ? c - 97 : c >= 65 && c <= 90 ? c - 65 : c === 32 ? 26
  : c >= 48 && c <= 57 ? 27 : (c === 46 || c === 33 || c === 63) ? 28 : 29;
const isLetter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const newContext = () => ({ a: START, b: START, word: 0, prev: 0 });
function push(ctx, c) {
  ctx.a = ctx.b; ctx.b = classOf(c);
  if (isLetter(c)) ctx.word = (Math.imul(ctx.word ^ (c | 32), 16777619) + 1) >>> 0;
  else { if (ctx.word !== 0) ctx.prev = ctx.word; ctx.word = 0; }
}
function row(ctx) {
  const w = new Array(SYMBOLS);
  const off = (ctx.a * CLASSES + ctx.b) * SYMBOLS;
  for (let s = 0; s < SYMBOLS; s++) w[s] = WEIGHT[BASE[off + s]];
  const x = ctx.word === 0 && ctx.b === 26 ? (Math.imul(ctx.prev, 7) + 12345) >>> 0 : (Math.imul(ctx.word, 31) + ctx.a * 961 + ctx.b) >>> 0;
  const k = (Math.imul(x, 0x9E3779B1) >>> 0) % BUCKETS;
  for (let j = 0; j < KEEP; j++) { const at = (k * KEEP + j) * 2, s = WORD[at]; if (s !== 255) w[s] = WEIGHT[WORD[at + 1]]; }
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

// ---------- the coder for any range [0, M) ----------
function rangeOf(M) {
  let K = 0, pow = 1n, F = 1n; // F = 95^0 + ... + 95^K
  while (F + pow * 95n <= M && pow * 95n <= M) { pow *= 95n; F += pow; K++; }
  return { M, K, F };
}
const codes = (t) => [...t].map((ch) => { const c = ch.charCodeAt(0); if (c < 32 || c > 126) throw new Error(`can't spell ${ch}`); return c; });

function numeralIn(text, { M, K, F }) {
  const cs = codes(text);
  if (cs.length <= K) return cs.reduce((v, c) => v * 95n + BigInt(c - 31), 0n);
  let lo = F, size = M - F;
  const ctx = newContext();
  for (let i = 0; i < cs.length; i++) {
    const cum = row(ctx), p = POS[cs[i] - 32], mayEnd = i > K;
    const from = split(size, cum, p, mayEnd), to = split(size, cum, p + 1, mayEnd);
    if (to === from) throw Object.assign(new Error('too long'), { code: 'LONG' });
    lo += from; size = to - from;
    push(ctx, cs[i]);
  }
  return lo;
}

function spellIn(n, { M, K, F }) {
  let out = '';
  if (n < F) {
    while (n > 0n) { out = String.fromCharCode(Number((n - 1n) % 95n) + 32) + out; n = (n - 1n) / 95n; }
    return out;
  }
  let lo = F, size = M - F;
  const ctx = newContext();
  for (;;) {
    const mayEnd = out.length > K;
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

// ---------- the deck ----------
const CARDS = [];
for (const s of 'SHDC') for (const r of ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']) CARDS.push(r + s);
let FACT52 = 1n;
for (let i = 2n; i <= 52n; i++) FACT52 *= i;
const DECK = rangeOf(FACT52);

// Lehmer code: for each position, how many of the cards still unused come before this one.
function rankDeck(deck) {
  const left = [...CARDS];
  let r = 0n;
  for (const card of deck) {
    const i = left.indexOf(card);
    if (i < 0) throw new Error(`bad or repeated card ${card}`);
    r = r * BigInt(left.length) + BigInt(i);
    left.splice(i, 1);
  }
  return r;
}
function unrankDeck(r) {
  const digits = [];
  for (let n = 1n; n <= 52n; n++) { digits.push(r % n); r /= n; } // last card first
  digits.reverse();
  const left = [...CARDS];
  return digits.map((d) => left.splice(Number(d), 1)[0]);
}
const textToDeck = (t) => unrankDeck(numeralIn(t, DECK));
const deckToText = (d) => spellIn(rankDeck(d), DECK);

// ---------- checks and measurements ----------
let seed = 0x9e3779b97f4a7c15n;
const rnd64 = () => { seed ^= (seed << 13n) & 0xffffffffffffffffn; seed ^= seed >> 7n; seed ^= (seed << 17n) & 0xffffffffffffffffn; return seed; };
const rndBelow = (m) => { let x = 0n; for (let i = 0; i < 5; i++) x = (x << 64n) | rnd64(); return x % m; };

// 1. With the cube's numbers, this coder is text.js.
const CUBE = rangeOf(N);
if (CUBE.K !== 9) throw new Error('K for the cube should be 9');
const samples = readFileSync(path.join(root, 'paper/data/heldout.txt'), 'utf8').split(/\r?\n/).filter(Boolean).slice(0, 400);
let same = 0;
for (const t of samples.slice(0, 200)) {
  let a, b;
  try { a = numeral(t); } catch { a = 'long'; }
  try { b = numeralIn(t, CUBE); } catch { b = 'long'; }
  if (a !== b) throw new Error(`numeral differs on ${t}`);
  same++;
}
for (let i = 0; i < 200; i++) { const n = rndBelow(N); if (spell(n) !== spellIn(n, CUBE)) throw new Error(`spell differs at ${n}`); same++; }
console.log(`self-check: ${same} of 400 cube numbers and texts agree with text.js`);

// 2. Every deck reads back.
for (let i = 0; i < 2000; i++) {
  const r = rndBelow(FACT52);
  const t = deckToText(unrankDeck(r));
  if (rankDeck(textToDeck(t)) !== r) throw new Error(`deck round trip failed at ${r}`);
}
console.log(`deck: 52! = ${FACT52} orders, ${Math.log2(Number(FACT52)).toFixed(1)} bits; any ${DECK.K} characters fit; 2000 random decks read back exactly`);

// 3. Held-out sentences in one deck.
const all = readFileSync(path.join(root, 'paper/data/heldout.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
let fit = 0, longest = '';
const lens = [];
for (const t of all) {
  try { numeralIn(t, DECK); fit++; if (t.length > longest.length) longest = t; } catch { /* does not fit */ }
}
console.log(`held-out sentences that fit whole in one deck: ${fit} of ${all.length} (${(100 * fit / all.length).toFixed(1)}%)`);
console.log(`longest (${longest.length} chars): ${JSON.stringify(longest)}`);

// 4. What random decks say.
for (let i = 0; i < 5; i++) { const t = deckToText(unrankDeck(rndBelow(FACT52))); lens.push(t.length); console.log(`random deck says: ${JSON.stringify(t)}`); }

// 5. An example.
const msg = 'Meet me at the old bridge at nine tonight, bring the map and come alone.';
try {
  const d = textToDeck(msg);
  console.log(`\n${JSON.stringify(msg)} (${msg.length} chars) as a deck, top card first:\n${d.join(' ')}`);
  console.log(`read back: ${JSON.stringify(deckToText(d))}`);
} catch { console.log(`${JSON.stringify(msg)} does not fit in one deck`); }
