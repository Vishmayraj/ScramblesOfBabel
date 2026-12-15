// Exact bijection between legal cube states and integers in [0, N),
// N = 8! * 12!/2 * 3^7 * 2^11 = 43,252,003,274,489,856,000.
//
// raw = ((cornerPermRank * 239500800 + edgePermRankHalf) * 2187 + twist) * 2048 + flip
//
// The edge permutation's parity is forced by the corner permutation's parity, so only half of
// the 12! edge permutations are legal for a given corner permutation. The Lehmer code's
// second-to-last digit (0 or 1) is exactly what toggles parity, so dropping it (>> 1) indexes the
// legal half without gaps, and unranking restores it from the corner parity.

import { cornerParity } from './cube.js';

export const N_CP = 40320;
export const N_EP_HALF = 239500800;
export const N_CO = 2187;
export const N_EO = 2048;
export const N = 43252003274489856000n;

const FACT = [1];
for (let i = 1; i <= 12; i++) FACT[i] = FACT[i - 1] * i;

// Lehmer code rank (lexicographic) of a permutation of 0..n-1.
export function lehmerRank(perm) {
  const n = perm.length;
  let r = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (perm[j] < perm[i]) smaller++;
    r += smaller * FACT[n - 1 - i];
  }
  return r;
}

// Lehmer digits for a rank (digit i is in [0, n-1-i]).
function lehmerDigits(rank, n) {
  const d = new Array(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    d[i] = Math.floor(rank / f);
    rank -= d[i] * f;
  }
  return d;
}

function permFromDigits(d) {
  const pool = d.map((_, i) => i);
  return d.map((x) => pool.splice(x, 1)[0]);
}

export function lehmerUnrank(rank, n) {
  return permFromDigits(lehmerDigits(rank, n));
}

export function rankParts(s) {
  const cpr = lehmerRank(s.cp);
  const epr = lehmerRank(s.ep); // < 12! = 479001600, safe as a double
  let twist = 0;
  for (let i = 0; i < 7; i++) twist = twist * 3 + s.co[i];
  let flip = 0;
  for (let i = 0; i < 11; i++) flip = flip * 2 + s.eo[i];
  return { cpr, eph: Math.floor(epr / 2), twist, flip };
}

export function rank(s) {
  const { cpr, eph, twist, flip } = rankParts(s);
  return ((BigInt(cpr) * BigInt(N_EP_HALF) + BigInt(eph)) * BigInt(N_CO) + BigInt(twist)) * BigInt(N_EO) + BigInt(flip);
}

export function unrank(k) {
  k = BigInt(k);
  if (k < 0n || k >= N) throw new RangeError('Index outside the archive');
  const flip = Number(k % 2048n); k /= 2048n;
  const twist = Number(k % 2187n); k /= 2187n;
  const eph = Number(k % 239500800n); k /= 239500800n;
  const cpr = Number(k);

  const cp = lehmerUnrank(cpr, 8);
  const par = cornerParity(cp);
  // Lehmer digits of the edge permutation: digit[10] restored from parity, digit[11] = 0.
  const d = lehmerDigits(eph * 2, 12);
  let sum = 0;
  for (let i = 0; i < 10; i++) sum += d[i];
  d[10] = (sum & 1) ^ par; // parity of a permutation = parity of the sum of its Lehmer digits
  d[11] = 0;
  const ep = permFromDigits(d);

  const co = new Array(8);
  let t = twist, tsum = 0;
  for (let i = 6; i >= 0; i--) { co[i] = t % 3; tsum += co[i]; t = Math.floor(t / 3); }
  co[7] = (3 - (tsum % 3)) % 3;
  const eo = new Array(12);
  let fl = flip, fsum = 0;
  for (let i = 10; i >= 0; i--) { eo[i] = fl & 1; fsum += eo[i]; fl >>= 1; }
  eo[11] = fsum & 1;
  return { cp, co, ep, eo };
}

// ---------- Format-preserving Feistel permutation on [0, N) ----------
// A balanced 8-round Feistel network on 66-bit blocks (two 33-bit halves), with cycle-walking to
// stay inside [0, N). Every step is invertible, so the whole map is a bijection on [0, N).
// Finally the permutation is composed with the transposition that sends Solved (raw 0) to
// address 0, so the archive opens at Cube #0.

const HALF_BITS = 33n;
const HALF_MASK = (1n << HALF_BITS) - 1n;
const M64 = (1n << 64n) - 1n;
const ROUNDS = 8;
// Fixed seed: the round keys are the first 64 bits of the fractional parts of sqrt of the first 8 primes.
const KEYS = [
  0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n,
];

function mix(x, key) {
  // splitmix64-style finaliser over (x ^ key)
  let z = (x ^ key) & M64;
  z = (z + 0x9e3779b97f4a7c15n) & M64;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & M64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & M64;
  z ^= z >> 31n;
  return z & HALF_MASK;
}

function feistelForward(x) {
  let l = x >> HALF_BITS, r = x & HALF_MASK;
  for (let i = 0; i < ROUNDS; i++) {
    const nl = r;
    r = l ^ mix(r, KEYS[i]);
    l = nl;
  }
  return (l << HALF_BITS) | r;
}

function feistelBackward(y) {
  let l = y >> HALF_BITS, r = y & HALF_MASK;
  for (let i = ROUNDS - 1; i >= 0; i--) {
    const pr = l;
    l = r ^ mix(l, KEYS[i]);
    r = pr;
  }
  return (l << HALF_BITS) | r;
}

function cycleWalk(x, step) {
  do { x = step(x); } while (x >= N);
  return x;
}

const Z = cycleWalk(0n, feistelForward);      // where raw 0 would land
const Z_PRE = cycleWalk(0n, feistelBackward); // which raw lands on address 0

// raw index -> archive address
export function encrypt(raw) {
  raw = BigInt(raw);
  if (raw < 0n || raw >= N) throw new RangeError('Index outside the archive');
  if (raw === 0n) return 0n;
  if (raw === Z_PRE) return Z;
  return cycleWalk(raw, feistelForward);
}

// archive address -> raw index
export function decrypt(addr) {
  addr = BigInt(addr);
  if (addr < 0n || addr >= N) throw new RangeError('Address outside the archive');
  if (addr === 0n) return 0n;
  if (addr === Z) return Z_PRE;
  return cycleWalk(addr, feistelBackward);
}

export function stateToAddress(s) {
  return encrypt(rank(s));
}

export function addressToState(a) {
  return unrank(decrypt(a));
}

export function formatAddress(a) {
  return BigInt(a).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function parseAddress(text) {
  const digits = String(text).replace(/[\s,_.#]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const v = BigInt(digits);
  return v < N ? v : null;
}
