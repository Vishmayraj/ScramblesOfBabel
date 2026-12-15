// Facelet (sticker) level: 54 stickers in Kociemba order U1..U9 R1..R9 F1..F9 D1..D9 L1..L9 B1..B9.
// A facelet string holds colours as face letters, e.g. solved = "UUUUUUUUURRRRRRRRRFFF...".
// Also: 3D geometry of every sticker, and the 48 spatial symmetries.

import { FACES, verify } from './cube.js';

const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
const f = (face, n) => face * 9 + n - 1; // f(U,9) -> U9

export const CORNER_FACELET = [
  [f(U, 9), f(R, 1), f(F, 3)], [f(U, 7), f(F, 1), f(L, 3)], [f(U, 1), f(L, 1), f(B, 3)], [f(U, 3), f(B, 1), f(R, 3)],
  [f(D, 3), f(F, 9), f(R, 7)], [f(D, 1), f(L, 9), f(F, 7)], [f(D, 7), f(B, 9), f(L, 7)], [f(D, 9), f(R, 9), f(B, 7)],
];
export const EDGE_FACELET = [
  [f(U, 6), f(R, 2)], [f(U, 8), f(F, 2)], [f(U, 4), f(L, 2)], [f(U, 2), f(B, 2)],
  [f(D, 6), f(R, 8)], [f(D, 2), f(F, 8)], [f(D, 4), f(L, 8)], [f(D, 8), f(B, 8)],
  [f(F, 6), f(R, 4)], [f(F, 4), f(L, 6)], [f(B, 6), f(L, 4)], [f(B, 4), f(R, 6)],
];
export const CORNER_COLOR = [
  [U, R, F], [U, F, L], [U, L, B], [U, B, R], [D, F, R], [D, L, F], [D, B, L], [D, R, B],
];
export const EDGE_COLOR = [
  [U, R], [U, F], [U, L], [U, B], [D, R], [D, F], [D, L], [D, B], [F, R], [F, L], [B, L], [B, R],
];
export const CENTERS = [4, 13, 22, 31, 40, 49];

export const SOLVED_FACELETS = FACES.map((x) => x.repeat(9)).join('');

// state -> array of 54 colour indices (0..5)
export function toFaceletArray(s) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[i * 9 + 4] = i;
  for (let i = 0; i < 8; i++) {
    const j = s.cp[i], o = s.co[i];
    for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + o) % 3]] = CORNER_COLOR[j][n];
  }
  for (let i = 0; i < 12; i++) {
    const j = s.ep[i], o = s.eo[i];
    for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + o) % 2]] = EDGE_COLOR[j][n];
  }
  return out;
}

export function toFacelets(s) {
  return toFaceletArray(s).map((c) => FACES[c]).join('');
}

const NAME = ['U', 'R', 'F', 'D', 'L', 'B'];
const pieceName = (cols) => cols.map((c) => NAME[c]).join('');

// Error carrying a geometric explanation and the offending sticker indices.
export class CubeError extends Error {
  constructor(code, message, stickers = []) {
    super(message);
    this.code = code;
    this.stickers = stickers;
  }
}

// array of 54 colour indices (0..5) or a facelet string -> cubie state. Throws CubeError.
export function fromFacelets(input) {
  const a = typeof input === 'string'
    ? [...input].map((ch) => FACES.indexOf(ch.toUpperCase()))
    : input.slice();
  if (a.length !== 54 || a.some((c) => c < 0 || c > 5 || c == null)) {
    throw new CubeError('INCOMPLETE', 'Every sticker needs a colour before the cube can be read.',
      a.map((c, i) => (c < 0 || c > 5 || c == null ? i : -1)).filter((i) => i >= 0));
  }
  for (let i = 0; i < 6; i++) {
    if (a[CENTERS[i]] !== i) {
      throw new CubeError('CENTERS', 'Centres never move: each face is named by its centre sticker.', [CENTERS[i]]);
    }
  }
  const counts = [0, 0, 0, 0, 0, 0];
  a.forEach((c) => counts[c]++);
  const bad = counts.findIndex((c) => c !== 9);
  if (bad >= 0) {
    const stickers = [];
    a.forEach((c, i) => { if (c === bad) stickers.push(i); });
    throw new CubeError('COUNT',
      `There are ${counts[bad]} ${NAME[bad]} stickers. A real cube has exactly nine of each colour.`, stickers);
  }

  const s = { cp: new Array(8), co: new Array(8), ep: new Array(12), eo: new Array(12) };
  for (let i = 0; i < 8; i++) {
    const fl = CORNER_FACELET[i];
    let ori = 0;
    for (; ori < 3; ori++) if (a[fl[ori]] === U || a[fl[ori]] === D) break;
    if (ori === 3) {
      throw new CubeError('CORNER', `The corner ${pieceName(fl.map((x) => a[x]))} does not exist: every corner carries one U or D colour.`, fl);
    }
    const c1 = a[fl[(ori + 1) % 3]], c2 = a[fl[(ori + 2) % 3]];
    let piece = -1;
    for (let j = 0; j < 8; j++) {
      if (CORNER_COLOR[j][1] === c1 && CORNER_COLOR[j][2] === c2 && CORNER_COLOR[j][0] === a[fl[ori]]) piece = j;
    }
    if (piece < 0) {
      throw new CubeError('CORNER', `No real corner has the colours ${pieceName(fl.map((x) => a[x]))} in that order. It is either impossible or painted mirror-wise.`, fl);
    }
    s.cp[i] = piece;
    s.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const fl = EDGE_FACELET[i];
    let found = false;
    for (let j = 0; j < 12; j++) {
      if (a[fl[0]] === EDGE_COLOR[j][0] && a[fl[1]] === EDGE_COLOR[j][1]) { s.ep[i] = j; s.eo[i] = 0; found = true; }
      if (a[fl[0]] === EDGE_COLOR[j][1] && a[fl[1]] === EDGE_COLOR[j][0]) { s.ep[i] = j; s.eo[i] = 1; found = true; }
    }
    if (!found) {
      throw new CubeError('EDGE', `No real edge has the colours ${pieceName(fl.map((x) => a[x]))}. Opposite faces never share an edge.`, fl);
    }
  }
  const dupC = firstDuplicate(s.cp);
  if (dupC >= 0) {
    const pos = s.cp.map((p, i) => (p === dupC ? i : -1)).filter((i) => i >= 0);
    throw new CubeError('CORNER_SET', `The ${pieceName(CORNER_COLOR[dupC])} corner appears twice.`, pos.flatMap((i) => CORNER_FACELET[i]));
  }
  const dupE = firstDuplicate(s.ep);
  if (dupE >= 0) {
    const pos = s.ep.map((p, i) => (p === dupE ? i : -1)).filter((i) => i >= 0);
    throw new CubeError('EDGE_SET', `The ${pieceName(EDGE_COLOR[dupE])} edge appears twice.`, pos.flatMap((i) => EDGE_FACELET[i]));
  }
  const why = verify(s);
  if (why === 'TWIST') {
    const t = s.co.reduce((x, y) => x + y, 0) % 3;
    throw new CubeError('TWIST',
      `One corner is twisted ${t === 1 ? 'clockwise' : 'anticlockwise'} in place. No sequence of turns can do that; someone has popped and rotated a corner.`,
      CORNER_FACELET.flat());
  }
  if (why === 'FLIP') {
    throw new CubeError('FLIP', 'One edge is flipped in place. Turning the faces always flips edges in pairs, so this cube was taken apart.',
      EDGE_FACELET.flat());
  }
  if (why === 'PARITY') {
    throw new CubeError('PARITY', 'Two pieces are swapped. Every turn permutes corners and edges together, so a lone swap is unreachable.', []);
  }
  return s;
}

function firstDuplicate(arr) {
  const seen = new Set();
  for (const x of arr) { if (seen.has(x)) return x; seen.add(x); }
  return -1;
}

// ---------- Geometry ----------
// x = right (R), y = up (U), z = front (F). Each sticker: cubie position p in {-1,0,1}^3 and normal n.
const FACE_FRAME = [
  { n: [0, 1, 0], col: [1, 0, 0], row: [0, 0, 1] },   // U, viewed from above, B at top
  { n: [1, 0, 0], col: [0, 0, -1], row: [0, -1, 0] }, // R
  { n: [0, 0, 1], col: [1, 0, 0], row: [0, -1, 0] },  // F
  { n: [0, -1, 0], col: [1, 0, 0], row: [0, 0, -1] }, // D, viewed from below, F at top
  { n: [-1, 0, 0], col: [0, 0, 1], row: [0, -1, 0] }, // L
  { n: [0, 0, -1], col: [-1, 0, 0], row: [0, -1, 0] }, // B
];

export const STICKERS = [];
for (let face = 0; face < 6; face++) {
  const { n, col, row } = FACE_FRAME[face];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const p = [0, 1, 2].map((k) => n[k] + col[k] * (c - 1) + row[k] * (r - 1));
      STICKERS.push({ index: face * 9 + r * 3 + c, face, row: r, col: c, pos: p, normal: n.slice() });
    }
  }
}

const keyOf = (p, n) => `${p.join(',')}|${n.join(',')}`;
const STICKER_BY_KEY = new Map(STICKERS.map((s) => [keyOf(s.pos, s.normal), s.index]));
export function stickerAt(pos, normal) {
  return STICKER_BY_KEY.get(keyOf(pos, normal));
}

const mulMV = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);
const faceOfNormal = (n) => FACE_FRAME.findIndex((fr) => fr.n[0] === n[0] && fr.n[1] === n[1] && fr.n[2] === n[2]);

// The 48 symmetries of the cube as signed permutation matrices, identity first,
// then the 23 other rotations, then the 24 reflections.
export const SYMMETRIES = (() => {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const all = [];
  for (const p of perms) {
    for (let signs = 0; signs < 8; signs++) {
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let i = 0; i < 3; i++) M[i][p[i]] = signs & (1 << i) ? -1 : 1;
      const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1])
        - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0])
        + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
      all.push({ M, det });
    }
  }
  const isId = (M) => M[0][0] === 1 && M[1][1] === 1 && M[2][2] === 1;
  all.sort((a, b) => (b.det - a.det) || (isId(b.M) - isId(a.M)));
  return all.map(({ M, det }, i) => {
    // sticker permutation: new[dst[i]] = recolor[old[i]]
    const dst = STICKERS.map((s) => stickerAt(mulMV(M, s.pos), mulMV(M, s.normal)));
    const recolor = FACE_FRAME.map((fr) => faceOfNormal(mulMV(M, fr.n)));
    return { index: i, matrix: M, mirror: det < 0, dst, recolor };
  });
})();

// Conjugate a facelet-colour array by symmetry k: the same pattern, seen through a rotation or mirror,
// re-expressed with the standard centre colours.
export function applySymmetryFacelets(arr, k) {
  const { dst, recolor } = SYMMETRIES[k];
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[dst[i]] = recolor[arr[i]];
  return out;
}
