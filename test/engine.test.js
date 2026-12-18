// Round-trip and cross-implementation tests for the archive's bijection.
// Run: npm test   (builds nothing; uses engine/target/release/babel if present for the cross-check)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { solved, applyMoves, parseMoves, equals, verify, inverse, multiply, isSolved } from '../src/engine/cube.js';
import { rank, unrank, encrypt, decrypt, N, stateToAddress, addressToState } from '../src/engine/rank.js';
import { toFacelets, fromFacelets, SOLVED_FACELETS, CubeError } from '../src/engine/facelets.js';

const SUPERFLIP = "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2";

// deterministic 64-bit xorshift -> addresses
function* addresses(count, seed = 0x5eedn) {
  let x = seed;
  const M = (1n << 64n) - 1n;
  const next = () => { x ^= (x << 13n) & M; x ^= x >> 7n; x ^= (x << 17n) & M; return x; };
  for (let i = 0; i < count; i++) yield ((next() << 64n) | next()) % N;
}

test('solved is cube #0', () => {
  assert.equal(rank(solved()), 0n);
  assert.ok(equals(unrank(0n), solved()));
  assert.equal(stateToAddress(solved()), 0n);
  assert.equal(toFacelets(solved()), SOLVED_FACELETS);
});

test('superflip round-trips', () => {
  const sf = applyMoves(solved(), parseMoves(SUPERFLIP));
  assert.ok(sf.eo.every((x) => x === 1) && sf.co.every((x) => x === 0));
  assert.ok(equals(addressToState(stateToAddress(sf)), sf));
  assert.ok(equals(fromFacelets(toFacelets(sf)), sf));
});

test('edges of the index space', () => {
  for (const k of [0n, 1n, 2n, 2047n, 2048n, N / 2n, N - 2n, N - 1n]) {
    const s = unrank(k);
    assert.equal(verify(s), null);
    assert.equal(rank(s), k);
    assert.equal(decrypt(encrypt(k)), k);
  }
  assert.throws(() => unrank(N));
  assert.throws(() => encrypt(-1n));
});

test('10,000 random states: unrank(rank(s)) === s, address round-trip, facelet round-trip', () => {
  for (const a of addresses(10000)) {
    const s = addressToState(a);
    assert.equal(verify(s), null);
    assert.equal(stateToAddress(s), a);
    assert.ok(equals(unrank(rank(s)), s));
    assert.ok(equals(fromFacelets(toFacelets(s)), s));
  }
});

test('random move sequences land on legal, round-tripping states', () => {
  let x = 12345;
  for (let i = 0; i < 2000; i++) {
    const ms = Array.from({ length: 25 }, () => (x = (x * 1103515245 + 12345) % 2147483648) % 18);
    const s = applyMoves(solved(), ms);
    assert.equal(verify(s), null);
    assert.ok(equals(unrank(rank(s)), s));
    assert.ok(isSolved(multiply(s, inverse(s))));
  }
});

test('impossible stickers are explained', () => {
  const twisted = [...SOLVED_FACELETS];
  [twisted[8], twisted[9], twisted[20]] = [twisted[20], twisted[8], twisted[9]]; // twist URF in place
  assert.throws(() => fromFacelets(twisted.join('')), (e) => e instanceof CubeError && e.code === 'TWIST');
  const flipped = [...SOLVED_FACELETS];
  [flipped[5], flipped[10]] = [flipped[10], flipped[5]]; // flip UR in place
  assert.throws(() => fromFacelets(flipped.join('')), (e) => e.code === 'FLIP');
});

import { fileURLToPath } from 'node:url';
const BIN = fileURLToPath(new URL('../engine/target/release/babel' + (process.platform === 'win32' ? '.exe' : ''), import.meta.url));
test('JS reference and Rust engine agree on 300 addresses', { skip: !existsSync(BIN) && 'build the Rust engine first' }, () => {
  const list = [0n, 1n, N - 1n, ...addresses(297, 0xabcdefn)];
  const out = execFileSync(BIN, ['facelets', ...list.map(String)], { encoding: 'utf8' }).trim().split(/\r?\n/);
  assert.equal(out.length, list.length);
  list.forEach((a, i) => assert.equal(out[i], toFacelets(addressToState(a)), `address ${a}`));
});

import { fingerprint, inscribe, readInscription, sha256, numeral, spell, scatter, gather, cost, ALPHABET, F } from '../src/engine/text.js';
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

test('sha256 vectors', () => {
  assert.equal(hex(sha256(new Uint8Array())), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(hex(sha256(new TextEncoder().encode('abc'))), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(hex(sha256(new Uint8Array(1000).fill(97))), '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3');
});

test('inscriptions round-trip; empty inscription is Solved', () => {
  for (const s of ['', 'a', 'cat', 'Cat', 'i love you.', "it's you", 'qzxj vkpw', '~~~~~~~~~', 'happy birthday mom!', "can't wait to see you tomorrow"]) assert.equal(readInscription(inscribe(s)), s);
  assert.equal(inscribe(''), 0n);
  assert.equal(numeral('~'.repeat(9)), F - 1n);
  assert.equal(spell(F - 1n), '~'.repeat(9));
  assert.throws(() => inscribe('q~'.repeat(20)), (e) => e.code === 'INK_LONG');
  assert.throws(() => inscribe('caf\u00e9'), (e) => e.code === 'INK_CHAR');
  assert.ok(cost('i love you') < cost('i love you so much'));
});

test('every address spells something, and spells back to itself', () => {
  const edge = [0n, 1n, 2n, 94n, 95n, 96n, F - 1n, F, F + 1n, N / 3n, N - 3n, N - 2n, N - 1n];
  for (const a of [...edge, ...addresses(3000, 0xabcden)]) {
    const t = readInscription(a);
    assert.equal(inscribe(t), a, `${a} -> “${t}”`);
    assert.equal(gather(scatter(a)), a);
    assert.equal(scatter(gather(a)), a);
  }
  assert.equal(scatter(0n), 0n);
});

test('single characters land on big, distinct numbers', () => {
  const seen = new Set();
  for (const ch of ALPHABET) {
    const a = inscribe(ch);
    assert.ok(a > 10n ** 12n, `“${ch}” -> ${a}`);
    assert.equal(readInscription(a), ch);
    seen.add(a);
  }
  assert.equal(seen.size, 95);
});

test('JS and Rust agree on inscriptions', { skip: !existsSync(BIN) && 'build the Rust engine first' }, () => {
  const words = ['a', 'z', '?', 'anna', 'cat', 'Hello, world!', "it's you", 'i love you so much', 'see you at 9pm!'];
  const addrs = [1n, F - 1n, F, N - 1n, N - 2n, ...addresses(60, 0x1234n)];
  const out = execFileSync(BIN, ['spell', ...words, ...addrs.map(String)], { encoding: 'utf8' }).split(/\r?\n/);
  words.forEach((w, i) => assert.equal(out[i], inscribe(w).toString(), w));
  addrs.forEach((a, i) => assert.equal(out[words.length + i], readInscription(a), String(a)));
});

test('JS and Rust agree on fingerprints', { skip: !existsSync(BIN) && 'build the Rust engine first' }, () => {
  for (const phrase of ['cat', 'cats', '2026-12-15', 'Ünïcödé ✓ 東京', '']) {
    const rust = execFileSync(BIN, ['fp', phrase], { encoding: 'utf8' }).trim();
    assert.equal(rust, fingerprint(phrase).toString(), phrase);
  }
});
