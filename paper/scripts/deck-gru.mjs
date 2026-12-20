// The shipped integer GRU coder on a 52-card deck: range 52!, any 34 characters fit.
//   node paper/scripts/deck-gru.mjs paper/data/heldout.txt
// Round-trips random decks and the range edges, then measures fit on ~2,000 evenly spaced
// held-out sentences (the same sampling as engine/examples/neural.rs).
import { readFileSync } from 'node:fs';
import { loadGru, makeCoder } from '../../src/engine/gru.js';

let N = 1n; for (let k = 2n; k <= 52n; k++) N *= k;
const K = 34;
const net = loadGru(readFileSync(new URL('../../engine/src/gru.sbn', import.meta.url)));
const c = makeCoder(net, N, K);
if (!(c.F < N)) throw new Error('F');

let x = 0x0123456789abcdefn, ok = 0, chars = 0;
const nums = [0n, 1n, c.F - 1n, c.F, c.F + 1n, N - 1n];
for (let i = 0; i < 200; i++) { let v = 0n; for (let j = 0; j < 4; j++) { x = (x * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n); v = (v << 64n) | x; } nums.push(v % N); }
const t0 = Date.now();
for (const n of nums) { const t = c.spell(n); chars += t.length; if (c.numeral(t) === n) ok++; }
console.log(`${ok} of ${nums.length} decks read back exactly; mean text ${(chars / nums.length).toFixed(1)} chars; ${((Date.now() - t0) / nums.length).toFixed(0)} ms per deck`);

const all = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && /^[ -~]+$/.test(l));
const step = Math.max(1, Math.floor(all.length / 2000));
const lines = all.filter((_, i) => i % step === 0);
let fit = 0, longest = 0;
for (const l of lines) { const cs = [...l].map((ch) => ch.charCodeAt(0)); if (c.numeral(cs) !== null) { fit++; longest = Math.max(longest, l.length); } }
console.log(`held-out: ${lines.length} sentences, ${(100 * fit / lines.length).toFixed(2)}% fit in one deck, longest ${longest} chars`);
console.log(`always-fits share of decks: ${(100 * Number(c.F * 10000n / N) / 10000).toFixed(2)}%`);
