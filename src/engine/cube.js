// Cubie-level model of the 3x3x3 cube (Kociemba conventions).
//
// Corners: URF UFL ULB UBR DFR DLF DBL DRB   (0..7)
// Edges:   UR UF UL UB DR DF DL DB FR FL BL BR (0..11)
//
// A state is { cp, co, ep, eo }: cp[i] is the corner piece sitting in position i,
// co[i] its twist (0..2); same for edges with flip (0..1).
// Composition follows the "replaced-by" convention: (a*b) means "do a, then b".

export const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];

export function solved() {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function clone(s) {
  return { cp: s.cp.slice(), co: s.co.slice(), ep: s.ep.slice(), eo: s.eo.slice() };
}

export function equals(a, b) {
  for (let i = 0; i < 8; i++) if (a.cp[i] !== b.cp[i] || a.co[i] !== b.co[i]) return false;
  for (let i = 0; i < 12; i++) if (a.ep[i] !== b.ep[i] || a.eo[i] !== b.eo[i]) return false;
  return true;
}

export function isSolved(s) {
  return equals(s, SOLVED);
}

export const SOLVED = Object.freeze(solved());

// a * b : apply a, then b.
export function multiply(a, b) {
  const r = { cp: new Array(8), co: new Array(8), ep: new Array(12), eo: new Array(12) };
  for (let i = 0; i < 8; i++) {
    r.cp[i] = a.cp[b.cp[i]];
    r.co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    r.ep[i] = a.ep[b.ep[i]];
    r.eo[i] = (a.eo[b.ep[i]] + b.eo[i]) & 1;
  }
  return r;
}

export function inverse(s) {
  const r = { cp: new Array(8), co: new Array(8), ep: new Array(12), eo: new Array(12) };
  for (let i = 0; i < 8; i++) {
    r.cp[s.cp[i]] = i;
    r.co[s.cp[i]] = (3 - s.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    r.ep[s.ep[i]] = i;
    r.eo[s.ep[i]] = s.eo[i];
  }
  return r;
}

// The six clockwise quarter turns.
const BASIC = {
  U: { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
       ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  R: { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
       ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  F: { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
       ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  D: { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
       ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  L: { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
       ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  B: { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
       ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
};

// 18 moves, index m = face*3 + power-1  (face order U R F D L B; power 1,2,3 = X, X2, X').
export const MOVE_NAMES = [];
export const MOVES = [];
for (const f of FACES) {
  let m = BASIC[f];
  for (let p = 1; p <= 3; p++) {
    MOVE_NAMES.push(f + (p === 1 ? '' : p === 2 ? '2' : "'"));
    MOVES.push(Object.freeze(m));
    m = multiply(m, BASIC[f]);
  }
}

export function applyMove(s, m) {
  return multiply(s, MOVES[m]);
}

export function applyMoves(s, moves) {
  let r = s;
  for (const m of moves) r = multiply(r, MOVES[m]);
  return r;
}

export function invertMoves(moves) {
  return moves.slice().reverse().map((m) => {
    const p = m % 3;
    return m - p + (2 - p);
  });
}

// Parse "R U2 F' ..." (tolerant of commas, lowercase, ’ quotes, R2' etc.).
export function parseMoves(text) {
  const out = [];
  const src = String(text).replace(/[’`´‘]/g, "'").trim();
  if (!src) return out;
  const re = /([URFDLBurfdlb])\s*(2'|'2|2|3|'|i)?/g;
  let consumed = '';
  let m;
  while ((m = re.exec(src))) {
    consumed += m[0];
    const face = FACES.indexOf(m[1].toUpperCase());
    const suf = m[2] || '';
    const p = suf === '' ? 0 : suf === "'" || suf === 'i' || suf === '3' ? 2 : 1;
    out.push(face * 3 + p);
  }
  const leftover = src.replace(re, '').replace(/[\s,.;()]+/g, '');
  if (leftover.length) {
    const err = new Error(`Unrecognised notation: “${leftover.slice(0, 12)}”`);
    err.code = 'BAD_NOTATION';
    throw err;
  }
  return out;
}

export function formatMoves(moves) {
  return moves.map((m) => MOVE_NAMES[m]).join(' ');
}

export function cornerParity(cp) {
  let p = 0;
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (cp[i] > cp[j]) p ^= 1;
  return p;
}

export function edgeParity(ep) {
  let p = 0;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) if (ep[i] > ep[j]) p ^= 1;
  return p;
}

// Returns null when the state is a legal (reachable) cube, else a reason code.
export function verify(s) {
  const seenC = new Set(s.cp), seenE = new Set(s.ep);
  if (seenC.size !== 8 || s.cp.some((x) => x < 0 || x > 7)) return 'CORNER_SET';
  if (seenE.size !== 12 || s.ep.some((x) => x < 0 || x > 11)) return 'EDGE_SET';
  if (s.co.reduce((a, b) => a + b, 0) % 3 !== 0) return 'TWIST';
  if (s.eo.reduce((a, b) => a + b, 0) % 2 !== 0) return 'FLIP';
  if (cornerParity(s.cp) !== edgeParity(s.ep)) return 'PARITY';
  return null;
}
