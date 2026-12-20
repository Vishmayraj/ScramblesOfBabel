// Same test as steganalysis.mjs, with message states from the shipped GRU coder (text.js).
// Can a trained classifier tell cubes that carry held-out sentences from uniformly random cubes?
// Features: the colour of every sticker (54 x 6 one-hot). Logistic regression, 5-fold cross-validation.
// Positive controls: cubes from k random face turns against uniform cubes, which a working
// detector must separate.
//   node paper/scripts/steganalysis.mjs <sentences.txt>
import { readFileSync } from 'node:fs';
import { inscribe, fitsInscription, normaliseInscription } from '../../src/engine/text.js';
import { N, addressToState } from '../../src/engine/rank.js';
import { solved, applyMoves } from '../../src/engine/cube.js';
import { toFacelets } from '../../src/engine/facelets.js';

let seed = 0x2545f491n;
const m64 = (1n << 64n) - 1n;
const r64 = () => { seed ^= (seed << 13n) & m64; seed ^= seed >> 7n; seed ^= (seed << 17n) & m64; return seed; };
const rnd = () => Number(r64() & 0xffffffn) / 0x1000000;
const uniform = () => addressToState(((r64() << 64n) | r64()) % N);
const COL = 'URFDLB';
const feat = (s) => { const f = toFacelets(s), v = new Float64Array(324); for (let i = 0; i < 54; i++) v[i * 6 + COL.indexOf(f[i])] = 1; return v; };

function cv(pos, neg) {
  const X = [...pos.map((s) => [feat(s), 1]), ...neg.map((s) => [feat(s), 0])];
  for (let i = X.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [X[i], X[j]] = [X[j], X[i]]; }
  const K = 5; let correct = 0; const scores = [];
  for (let k = 0; k < K; k++) {
    const test = X.filter((_, i) => i % K === k), train = X.filter((_, i) => i % K !== k);
    const w = new Float64Array(325);
    for (let ep = 0; ep < 8; ep++) for (const [x, y] of train) {
      let z = w[324]; for (let i = 0; i < 324; i++) if (x[i]) z += w[i];
      const g = 1 / (1 + Math.exp(-z)) - y, lr = 0.05;
      for (let i = 0; i < 324; i++) if (x[i]) w[i] -= lr * (g + 1e-4 * w[i]);
      w[324] -= lr * g;
    }
    for (const [x, y] of test) { let z = w[324]; for (let i = 0; i < 324; i++) if (x[i]) z += w[i]; scores.push([z, y]); if ((z > 0) === (y === 1)) correct++; }
  }
  scores.sort((a, b) => a[0] - b[0]);
  let rankSum = 0, np = 0; scores.forEach(([, y], i) => { if (y) { rankSum += i + 1; np++; } });
  const nn = scores.length - np, auc = (rankSum - np * (np + 1) / 2) / (np * nn);
  return { acc: (100 * correct / X.length).toFixed(2), auc: auc.toFixed(3) };
}

const lines = readFileSync(process.argv[2], 'utf8').split(/\r?\n/).map((l) => normaliseInscription(l.trim())).filter((l) => l && fitsInscription(l));
const msgs = lines.map((t) => addressToState(inscribe(t)));
const unif = Array.from({ length: msgs.length }, uniform);
console.log(`message cubes ${msgs.length} vs uniform cubes ${unif.length}: accuracy %, AUC (chance 50.00, 0.500)`);
const r = cv(msgs, unif); console.log(`  held-out sentences      ${r.acc}  ${r.auc}`);
for (const k of [5, 10, 15, 20, 25]) {
  // k face turns, never the same face twice in a row (as engine/examples/secret.rs does)
  const turns = () => { const ms = []; let last = -1; while (ms.length < k) { const m = Math.floor(rnd() * 18); if (Math.floor(m / 3) !== last) { ms.push(m); last = Math.floor(m / 3); } } return ms; };
  const turned = Array.from({ length: msgs.length }, () => applyMoves(solved(), turns()));
  const c = cv(turned, Array.from({ length: msgs.length }, uniform));
  console.log(`  ${String(k).padStart(2)} random turns (control) ${c.acc}  ${c.auc}`);
}
