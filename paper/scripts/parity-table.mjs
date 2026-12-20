// Rust vs JavaScript on many random cube numbers: same text, and the text encodes back.
import { execFileSync } from 'node:child_process';
import { readInscription, inscribe } from '../../src/engine/letters.js';
import { N } from '../../src/engine/rank.js';
const n = +process.argv[2] || 2000;
let x = 0x9e3779b97f4a7c15n, nums = [];
const m = (1n << 64n) - 1n;
const step = () => { x ^= (x << 13n) & m; x ^= x >> 7n; x ^= (x << 17n) & m; return x; };
for (let i = 0; i < n; i++) nums.push(((step() << 64n) | step()) % N);
let bad = 0;
for (const k of nums) {
  const js = readInscription(k);
  const rs = execFileSync('engine/target/release/babel.exe', ['spell-letters', String(k)], { encoding: 'utf8' }).replace(/\r?\n$/, '');
  if (js !== rs || inscribe(js) !== k) bad++;
}
console.log(`JavaScript vs Rust (table model): ${n} random numbers, ${n - bad} agree and re-encode, ${bad} differ`);
