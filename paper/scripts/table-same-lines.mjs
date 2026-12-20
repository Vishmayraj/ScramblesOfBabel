// The letter-table coder on exactly the lines engine/examples/neural.rs samples (trimmed,
// non-empty, printable ASCII, every (len/2000)-th from the first), so table and GRU rows compare
// like with like.   node paper/scripts/table-same-lines.mjs <file> [more ...]
import { readFileSync } from 'node:fs';
import { cost, fitsInscription } from '../../src/engine/letters.js';

for (const path of process.argv.slice(2)) {
  const all = readFileSync(path, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && /^[ -~]+$/.test(l));
  const step = Math.max(1, Math.floor(all.length / 2000));
  const lines = all.filter((_, i) => i % step === 0);
  let bits = 0, chars = 0, fit = 0, flat = 0;
  for (const l of lines) { bits += cost(l); chars += l.length; if (fitsInscription(l)) fit++; if (l.length <= 9) flat++; }
  console.log(`${path}: ${lines.length} texts, table ${(bits / chars).toFixed(3)} bits/char, fit ${(100 * fit / lines.length).toFixed(2)}%, flat (9 chars) ${(100 * flat / lines.length).toFixed(2)}%`);
}
