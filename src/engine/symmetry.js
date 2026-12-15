// Cubie-level symmetry: conjugating a state by any of the 48 cube symmetries, and how each
// move transforms under a symmetry.

import { applyMove, solved, equals, MOVES } from './cube.js';
import { toFaceletArray, fromFacelets, applySymmetryFacelets, SYMMETRIES } from './facelets.js';

// S -> M S M^-1 : the same physical pattern, seen through rotation/reflection k.
export function conjugate(s, k) {
  if (k === 0) return s;
  return fromFacelets(applySymmetryFacelets(toFaceletArray(s), k));
}

// MOVE_MAP[k][m] = the move m' with conjugate(s * m, k) = conjugate(s, k) * m'.
// Derived numerically (and so checked by construction) from a generic state.
export const MOVE_MAP = (() => {
  // a fixed, generic probe state
  let probe = solved();
  for (const m of [0, 4, 7, 9, 13, 16, 2, 5, 8, 10]) probe = applyMove(probe, m);
  return SYMMETRIES.map((_, k) => {
    const base = conjugate(probe, k);
    return MOVES.map((_, m) => {
      const target = conjugate(applyMove(probe, m), k);
      for (let m2 = 0; m2 < 18; m2++) if (equals(applyMove(base, m2), target)) return m2;
      throw new Error(`symmetry ${k} has no image for move ${m}`);
    });
  });
})();

// Index of the symmetry whose matrix maps x->y->z->x (120 degrees about the URF-DBL diagonal).
export const URF3 = SYMMETRIES.findIndex(({ matrix: M }) =>
  M[1][0] === 1 && M[2][1] === 1 && M[0][2] === 1);

export const SYMMETRY_INVERSE = SYMMETRIES.map((a) =>
  SYMMETRIES.findIndex((b) => {
    // b.matrix * a.matrix == I
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      let v = 0; for (let t = 0; t < 3; t++) v += b.matrix[i][t] * a.matrix[t][j];
      if (v !== (i === j ? 1 : 0)) return false;
    }
    return true;
  }));

export function mapMoves(moves, k) {
  return moves.map((m) => MOVE_MAP[k][m]);
}
