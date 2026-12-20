// The integer GRU text coder (mirrors engine/src/neural.rs bit for bit).
// A model in the SBN1 format (paper/scripts/export-char.py): int8 weights with power-of-two scales,
// a Q12 hidden state, and sigmoid / tanh / exp tables stored in the file. Every step is integer
// arithmetic with floor shifts, exact in doubles (all sums stay far below 2^53), so a browser and
// a native program get the same weights for every character.
//
// makeCoder(bytes, N, K) gives an exact bijection between [0, N) and texts: texts of up to K
// characters take [0, F) in bijective base 95, longer ones are arithmetic-coded into [F, N) with
// the same cuts, "ends here" number and cap as the letter coder. Nothing depends on the cube but N.

const SYM = 95;

export function loadGru(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'SBN1') throw new Error('gru: not an SBN1 model');
  const V = dv.getUint16(4, true), E = dv.getUint16(6, true), H = dv.getUint16(8, true);
  let at = 10;
  const mat = (n) => { const s = b[at]; const m = new Int8Array(b.buffer, b.byteOffset + at + 1, n); at += 1 + n; return [s, m]; };
  const [sEmb, emb] = mat(V * E), [sIh, wih] = mat(3 * H * E), [sHh, whh] = mat(3 * H * H), [sO, wo] = mat(V * H);
  const ints = (n) => { const r = new Int32Array(n); for (let k = 0; k < n; k++) r[k] = dv.getInt32(at + 4 * k, true); at += 4 * n; return r; };
  const bih = ints(3 * H), bhh = ints(3 * H), bo = ints(V), SIG = ints(4096), TANH = ints(4096), EXP = ints(4096);
  if (at !== b.length) throw new Error('gru: wrong model size');

  // floor(x / 2^k), or x * 2^k' when k < 0
  const sh = (x, k) => (k >= 0 ? Math.floor(x / 2 ** k) : x * 2 ** -k);
  const lut = (t, q) => t[Math.min(2047, Math.max(-2048, q)) + 2048];
  const si = sIh + sEmb - 8, shh = sHh + 12 - 8, so = sO + 12 - 8;
  const gi = new Float64Array(3 * H), gh = new Float64Array(3 * H);

  // Advance the hidden state by one symbol (0 = start of text, 1..95 = ' '..'~').
  function feed(h, sym) {
    const xo = sym * E;
    for (let j = 0; j < 3 * H; j++) {
      let acc = 0; const o = j * E;
      for (let k = 0; k < E; k++) acc += wih[o + k] * emb[xo + k];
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
  function start() { const h = new Float64Array(H); feed(h, 0); return h; }

  // coding order: ASCII with 'e' last (the last place always keeps a number)
  const ORDER = [];
  for (let s = 0; s < SYM; s++) if (s !== 101 - 32) ORDER.push(s);
  ORDER.push(101 - 32);
  const POS = new Array(SYM); ORDER.forEach((s, i) => { POS[s] = i; });

  // Cumulative integer weights of the 95 characters in coding order, after the cap.
  const lo = new Float64Array(SYM);
  function row(h) {
    let m = -Infinity;
    for (let s = 0; s < SYM; s++) {
      let acc = 0; const o = (s + 1) * H;
      for (let k = 0; k < H; k++) acc += wo[o + k] * h[k];
      lo[s] = sh(acc, so) + bo[s + 1];
      if (lo[s] > m) m = lo[s];
    }
    const w = new Array(SYM);
    let top = 0, tot = 0n;
    for (let s = 0; s < SYM; s++) { w[s] = BigInt(EXP[Math.min(m - lo[s], 4095)]); tot += w[s]; if (w[s] > w[top]) top = s; }
    const rest = tot - w[top];
    if (w[top] > 4n * rest) w[top] = 4n * rest;
    const cum = new Array(SYM + 1); cum[0] = 0n;
    for (let i = 0; i < SYM; i++) cum[i + 1] = cum[i] + w[ORDER[i]];
    return cum;
  }
  return { V, E, H, start, feed, row, ORDER, POS };
}

export function makeCoder(net, N, K) {
  let F = 0n;
  for (let k = 0, p = 1n; k <= K; k++, p *= 95n) F += p;
  const split = (size, cum, p, mayEnd) => (mayEnd ? 1n + (size - 1n) * cum[p] / cum[SYM] : size * cum[p] / cum[SYM]);

  // codes: array of character codes 32..126 -> bare number, or null if the text has none
  function numeral(codes) {
    if (codes.length <= K) return codes.reduce((v, c) => v * 95n + BigInt(c - 31), 0n);
    let lo = F, size = N - F; const h = net.start();
    for (let i = 0; i < codes.length; i++) {
      const cum = net.row(h), p = net.POS[codes[i] - 32], mayEnd = i > K;
      const from = split(size, cum, p, mayEnd), to = split(size, cum, p + 1, mayEnd);
      if (to === from) return null;
      lo += from; size = to - from; net.feed(h, codes[i] - 31);
    }
    return lo;
  }
  // bare number -> array of character codes
  function spell(n) {
    n = BigInt(n);
    const out = [];
    if (n < F) { while (n > 0n) { out.unshift(Number((n - 1n) % 95n) + 32); n = (n - 1n) / 95n; } return out; }
    let lo = F, size = N - F; const h = net.start();
    for (;;) {
      const mayEnd = out.length > K;
      if (mayEnd && n === lo) return out;
      const cum = net.row(h), off = n - lo;
      let l = 0, hi = SYM;
      while (hi - l > 1) { const mid = (l + hi) >> 1; if (split(size, cum, mid, mayEnd) <= off) l = mid; else hi = mid; }
      const from = split(size, cum, l, mayEnd), to = split(size, cum, l + 1, mayEnd);
      const c = net.ORDER[l] + 32; out.push(c);
      lo += from; size = to - from; net.feed(h, c - 31);
    }
  }
  // ideal cost of a text in bits under the integer weights
  function cost(codes) {
    const h = net.start();
    let bits = 0;
    for (const c of codes) {
      const cum = net.row(h), p = net.POS[c - 32];
      bits += Math.log2(Number(cum[SYM]) / Number(cum[p + 1] - cum[p]));
      net.feed(h, c - 31);
    }
    return bits;
  }
  return { F, numeral, spell, cost };
}
