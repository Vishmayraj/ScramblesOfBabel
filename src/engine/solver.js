// Two-phase solver (Kociemba's algorithm), written for determinism.
//
// Phase 1 brings the cube into G1 = <U, D, R2, L2, F2, B2> (all twists/flips solved, the four
// E-slice edges back in the E slice). Phase 2 solves within G1 using only those ten moves.
// The search raises the phase-1 depth one step at a time and, for every phase-1 ending, runs an
// IDA* phase 2 inside the remaining budget, so the first hit is a solution of total length
// <= maxLength. It then tries to shorten it within a fixed node budget.
//
// Because the search order and budgets are fixed (counted in nodes, never in milliseconds), the
// same cube always gets the same solution on every machine: its canonical path.

import { MOVES, inverse, invertMoves } from './cube.js';
import { conjugate, mapMoves, URF3, SYMMETRY_INVERSE } from './symmetry.js';
import { lehmerRank, lehmerUnrank } from './rank.js';

const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495, N_PERM8 = 40320, N_SPERM = 24;
const P2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16]; // U U2 U' R2 F2 D D2 D' L2 B2
const IS_P2 = new Uint8Array(18);
P2.forEach((m) => { IS_P2[m] = 1; });

const BINOM = [];
for (let n = 0; n <= 12; n++) {
  BINOM[n] = [];
  for (let k = 0; k <= 12; k++) BINOM[n][k] = k > n ? 0 : k === 0 || k === n ? 1 : BINOM[n - 1][k - 1] + BINOM[n - 1][k];
}

// ---------- coordinates ----------
export function twistOf(co) { let t = 0; for (let i = 0; i < 7; i++) t = t * 3 + co[i]; return t; }
export function flipOf(eo) { let t = 0; for (let i = 0; i < 11; i++) t = t * 2 + eo[i]; return t; }
export function sliceOf(ep) {
  let a = 0, x = 0;
  for (let j = 11; j >= 0; j--) if (ep[j] >= 8) { a += BINOM[11 - j][x + 1]; x++; }
  return a;
}
const udEdgeOf = (ep) => lehmerRank(ep.slice(0, 8));
const slicePermOf = (ep) => lehmerRank(ep.slice(8, 12).map((e) => e - 8));

function twistToCo(t) {
  const co = new Array(8); let s = 0;
  for (let i = 6; i >= 0; i--) { co[i] = t % 3; s += co[i]; t = (t / 3) | 0; }
  co[7] = (3 - (s % 3)) % 3; return co;
}
function flipToEo(t) {
  const eo = new Array(12); let s = 0;
  for (let i = 10; i >= 0; i--) { eo[i] = t & 1; s += eo[i]; t >>= 1; }
  eo[11] = s & 1; return eo;
}

// corners / edges of (a * move)
function mulCorners(cp, co, m) {
  const M = MOVES[m], rp = new Array(8), ro = new Array(8);
  for (let i = 0; i < 8; i++) { rp[i] = cp[M.cp[i]]; ro[i] = (co[M.cp[i]] + M.co[i]) % 3; }
  return [rp, ro];
}
function mulEdges(ep, eo, m) {
  const M = MOVES[m], rp = new Array(12), ro = new Array(12);
  for (let i = 0; i < 12; i++) { rp[i] = ep[M.ep[i]]; ro[i] = (eo[M.ep[i]] + M.eo[i]) & 1; }
  return [rp, ro];
}

// ---------- tables ----------
let T = null;

function buildMoveTable(n, make, read, moves = null) {
  const tab = new Uint16Array(n * 18);
  for (let c = 0; c < n; c++) {
    const rep = make(c);
    for (let m = 0; m < 18; m++) {
      if (moves && !IS_P2[m]) continue;
      tab[c * 18 + m] = read(rep, m);
    }
  }
  return tab;
}

function buildPrune(n1, n2, mv1, mv2, moves) {
  const size = n1 * n2;
  const tab = new Int8Array(size).fill(-1);
  tab[0] = 0;
  let filled = 1, d = 0;
  while (filled < size) {
    let changed = 0;
    for (let i = 0; i < size; i++) {
      if (tab[i] !== d) continue;
      const c1 = (i / n2) | 0, c2 = i - c1 * n2;
      for (let k = 0; k < moves.length; k++) {
        const m = moves[k];
        const j = mv1[c1 * 18 + m] * n2 + mv2[c2 * 18 + m];
        if (tab[j] === -1) { tab[j] = d + 1; changed++; }
      }
    }
    if (!changed) break;
    filled += changed; d++;
  }
  return tab;
}

const ALL18 = Array.from({ length: 18 }, (_, i) => i);
const SLICE_REPS = (() => {
  const reps = new Array(N_SLICE);
  for (let mask = 0; mask < 4096; mask++) {
    let bits = 0; for (let b = 0; b < 12; b++) bits += (mask >> b) & 1;
    if (bits !== 4) continue;
    const ep = new Array(12); let s = 8, o = 0;
    for (let p = 0; p < 12; p++) ep[p] = (mask >> p) & 1 ? s++ : o++;
    reps[sliceOf(ep)] = ep;
  }
  return reps;
})();

export function initSolver() {
  if (T) return T;
  const id8 = [0, 1, 2, 3, 4, 5, 6, 7], z8 = new Array(8).fill(0), id12 = [...Array(12).keys()], z12 = new Array(12).fill(0);
  const twistMove = buildMoveTable(N_TWIST, twistToCo, (co, m) => twistOf(mulCorners(id8, co, m)[1]));
  const flipMove = buildMoveTable(N_FLIP, flipToEo, (eo, m) => flipOf(mulEdges(id12, eo, m)[1]));
  const sliceMove = buildMoveTable(N_SLICE, (c) => SLICE_REPS[c], (ep, m) => sliceOf(mulEdges(ep, z12, m)[0]));
  const cpermMove = buildMoveTable(N_PERM8, (c) => lehmerUnrank(c, 8), (cp, m) => lehmerRank(mulCorners(cp, z8, m)[0]));
  const udEdgeMove = buildMoveTable(N_PERM8, (c) => lehmerUnrank(c, 8).concat([8, 9, 10, 11]),
    (ep, m) => udEdgeOf(mulEdges(ep, z12, m)[0]), P2);
  const slicePermMove = buildMoveTable(N_SPERM, (c) => [0, 1, 2, 3, 4, 5, 6, 7].concat(lehmerUnrank(c, 4).map((x) => x + 8)),
    (ep, m) => slicePermOf(mulEdges(ep, z12, m)[0]), P2);

  T = {
    twistMove, flipMove, sliceMove, cpermMove, udEdgeMove, slicePermMove,
    pTwistSlice: buildPrune(N_TWIST, N_SLICE, twistMove, sliceMove, ALL18),
    pFlipSlice: buildPrune(N_FLIP, N_SLICE, flipMove, sliceMove, ALL18),
    pTwistFlip: buildPrune(N_TWIST, N_FLIP, twistMove, flipMove, ALL18),
    pCpermSlice: buildPrune(N_PERM8, N_SPERM, cpermMove, slicePermMove, P2),
    pUdEdgeSlice: buildPrune(N_PERM8, N_SPERM, udEdgeMove, slicePermMove, P2),
  };
  return T;
}

// ---------- search ----------
class Abort extends Error {}

// Searches several equivalent views of the cube at once (rotations / inverse), raising the
// phase-1 depth in lock-step, and returns the first solution found as { dir, moves }.
function search(views, maxLength, budget) {
  const { twistMove, flipMove, sliceMove, cpermMove, udEdgeMove, slicePermMove,
    pTwistSlice, pFlipSlice, pTwistFlip, pCpermSlice, pUdEdgeSlice } = T;
  const m1 = new Int8Array(32), m2 = new Int8Array(32);
  const cpBuf = new Int8Array(8), cpTmp = new Int8Array(8), epBuf = new Int8Array(12), epTmp = new Int8Array(12);
  let nodes = 0, result = null, d1Cur = 0, view = null;

  const h1 = (tw, fl, sl) => {
    const a = pTwistSlice[tw * N_SLICE + sl], b = pFlipSlice[fl * N_SLICE + sl], c = pTwistFlip[tw * N_FLIP + fl];
    return a > b ? (a > c ? a : c) : (b > c ? b : c);
  };
  const h2 = (cp, ue, sp) => {
    const a = pCpermSlice[cp * N_SPERM + sp], b = pUdEdgeSlice[ue * N_SPERM + sp];
    return a > b ? a : b;
  };

  function phase2(cp, ue, sp, depth, togo, lastFace) {
    if (togo === 0) return cp === 0 && ue === 0 && sp === 0;
    if (++nodes > budget) throw new Abort();
    for (let k = 0; k < 10; k++) {
      const m = P2[k], face = (m / 3) | 0;
      if (face === lastFace || face === lastFace - 3) continue;
      const ncp = cpermMove[cp * 18 + m], nue = udEdgeMove[ue * 18 + m], nsp = slicePermMove[sp * 18 + m];
      if (h2(ncp, nue, nsp) > togo - 1) continue;
      m2[depth] = m;
      if (phase2(ncp, nue, nsp, depth + 1, togo - 1, face)) return true;
    }
    return false;
  }

  function rank8(a) {
    let r = 0;
    for (let i = 0; i < 8; i++) { let s = 0; for (let j = i + 1; j < 8; j++) if (a[j] < a[i]) s++; r = r * (8 - i) + s; }
    return r;
  }

  function startPhase2() {
    const d1 = d1Cur;
    if (d1 > 0 && IS_P2[m1[d1 - 1]]) return false; // a shorter phase 1 already covered this
    for (let j = 0; j < 8; j++) cpBuf[j] = view.cp[j];
    for (let j = 0; j < 12; j++) epBuf[j] = view.ep[j];
    let cp = cpBuf, ep = epBuf, ct = cpTmp, et = epTmp;
    for (let i = 0; i < d1; i++) {
      const M = MOVES[m1[i]];
      for (let j = 0; j < 8; j++) ct[j] = cp[M.cp[j]];
      for (let j = 0; j < 12; j++) et[j] = ep[M.ep[j]];
      let t = cp; cp = ct; ct = t; t = ep; ep = et; et = t;
    }
    const c = rank8(cp), ue = rank8(ep);
    let sp = 0;
    for (let i = 8; i < 12; i++) { let s = 0; for (let j = i + 1; j < 12; j++) if (ep[j] < ep[i]) s++; sp = sp * (12 - i) + s; }
    const lastFace = d1 > 0 ? (m1[d1 - 1] / 3) | 0 : -9;
    const max2 = maxLength - d1;
    for (let d2 = h2(c, ue, sp); d2 <= max2; d2++) {
      if (phase2(c, ue, sp, 0, d2, lastFace)) {
        result = [...m1.slice(0, d1), ...m2.slice(0, d2)];
        return true;
      }
    }
    return false;
  }

  function phase1(tw, fl, sl, depth, togo, lastFace) {
    if (togo === 0) return tw === 0 && fl === 0 && sl === 0 && startPhase2();
    if (++nodes > budget) throw new Abort();
    for (let m = 0; m < 18; m++) {
      const face = (m / 3) | 0;
      if (face === lastFace || face === lastFace - 3) continue;
      const ntw = twistMove[tw * 18 + m], nfl = flipMove[fl * 18 + m], nsl = sliceMove[sl * 18 + m];
      if (h1(ntw, nfl, nsl) > togo - 1) continue;
      m1[depth] = m;
      if (phase1(ntw, nfl, nsl, depth + 1, togo - 1, face)) return true;
    }
    return false;
  }

  const coords = views.map((v) => [twistOf(v.co), flipOf(v.eo), sliceOf(v.ep)]);
  try {
    for (let d1 = 0; d1 <= maxLength; d1++) {
      d1Cur = d1;
      for (let i = 0; i < views.length; i++) {
        const [tw, fl, sl] = coords[i];
        if (h1(tw, fl, sl) > d1) continue;
        view = views[i];
        if (phase1(tw, fl, sl, 0, d1, -9)) return { dir: i, moves: result, nodes };
      }
    }
  } catch (e) {
    if (!(e instanceof Abort)) throw e;
    return { moves: null, nodes, aborted: true };
  }
  return { moves: null, nodes };
}

// The six views searched together: the cube seen along three diagonal rotations, and its inverse.
function makeViews(state) {
  const views = [], back = [];
  const inv = inverse(state);
  const syms = [0, URF3, SYMMETRY_INVERSE[URF3]];
  for (const [s, inverted] of [[state, false], [inv, true]]) {
    for (const k of syms) {
      views.push(conjugate(s, k));
      back.push({ sym: SYMMETRY_INVERSE[k], inverted });
    }
  }
  return { views, back };
}

function translate(moves, { sym, inverted }) {
  const m = mapMoves(moves, sym);
  return inverted ? invertMoves(m) : m;
}

export const DEFAULT_SOLVE = Object.freeze({ maxLength: 20, firstBudget: 2e8, refineBudget: 3e5 });

// Canonical solution: the first path of length <= 20 found by the fixed search order, then
// shortened while each shorter search finishes inside refineBudget nodes.
export function solve(state, opts = {}) {
  initSolver();
  const { maxLength, firstBudget, refineBudget } = { ...DEFAULT_SOLVE, ...opts };
  const { views, back } = makeViews(state);
  const r = search(views, maxLength, firstBudget);
  if (!r.moves) throw new Error('No solution found within budget');
  let best = translate(r.moves, back[r.dir]), total = r.nodes;
  while (best.length > 0 && refineBudget > 0) {
    const s = search(views, best.length - 1, refineBudget);
    total += s.nodes;
    if (!s.moves) break;
    best = translate(s.moves, back[s.dir]);
  }
  return { moves: best, nodes: total };
}
