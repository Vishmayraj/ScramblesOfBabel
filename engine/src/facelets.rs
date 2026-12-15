//! Sticker level: 54 facelets in Kociemba order U1..U9 R1..R9 F1..F9 D1..D9 L1..L9 B1..B9.
//! Colours are face indices 0..5 (U R F D L B). Also sticker geometry and the 48 symmetries.

use crate::cube::{Cube, Invalid, FACES, SOLVED};
use std::sync::OnceLock;

pub type Facelets = [u8; 54];

const fn f(face: usize, n: usize) -> u8 {
    (face * 9 + n - 1) as u8
}
const U: usize = 0;
const R: usize = 1;
const F: usize = 2;
const D: usize = 3;
const L: usize = 4;
const B: usize = 5;

pub const CORNER_FACELET: [[u8; 3]; 8] = [
    [f(U, 9), f(R, 1), f(F, 3)], [f(U, 7), f(F, 1), f(L, 3)], [f(U, 1), f(L, 1), f(B, 3)], [f(U, 3), f(B, 1), f(R, 3)],
    [f(D, 3), f(F, 9), f(R, 7)], [f(D, 1), f(L, 9), f(F, 7)], [f(D, 7), f(B, 9), f(L, 7)], [f(D, 9), f(R, 9), f(B, 7)],
];
pub const EDGE_FACELET: [[u8; 2]; 12] = [
    [f(U, 6), f(R, 2)], [f(U, 8), f(F, 2)], [f(U, 4), f(L, 2)], [f(U, 2), f(B, 2)],
    [f(D, 6), f(R, 8)], [f(D, 2), f(F, 8)], [f(D, 4), f(L, 8)], [f(D, 8), f(B, 8)],
    [f(F, 6), f(R, 4)], [f(F, 4), f(L, 6)], [f(B, 6), f(L, 4)], [f(B, 4), f(R, 6)],
];
pub const CORNER_COLOR: [[u8; 3]; 8] = [
    [0, 1, 2], [0, 2, 4], [0, 4, 5], [0, 5, 1], [3, 2, 1], [3, 4, 2], [3, 5, 4], [3, 1, 5],
];
pub const EDGE_COLOR: [[u8; 2]; 12] = [
    [0, 1], [0, 2], [0, 4], [0, 5], [3, 1], [3, 2], [3, 4], [3, 5], [2, 1], [2, 4], [5, 4], [5, 1],
];
pub const CENTERS: [u8; 6] = [4, 13, 22, 31, 40, 49];

pub fn to_facelets(c: &Cube) -> Facelets {
    let mut out = [0u8; 54];
    for i in 0..6 {
        out[i * 9 + 4] = i as u8;
    }
    for i in 0..8 {
        let (j, o) = (c.cp[i] as usize, c.co[i] as usize);
        for n in 0..3 {
            out[CORNER_FACELET[i][(n + o) % 3] as usize] = CORNER_COLOR[j][n];
        }
    }
    for i in 0..12 {
        let (j, o) = (c.ep[i] as usize, c.eo[i] as usize);
        for n in 0..2 {
            out[EDGE_FACELET[i][(n + o) % 2] as usize] = EDGE_COLOR[j][n];
        }
    }
    out
}

pub fn facelets_to_string(fl: &Facelets) -> String {
    fl.iter().map(|&c| FACES[c as usize]).collect()
}

/// Parse a 54-char facelet string. Any char other than URFDLB (e.g. '.', '?', '-') is "unknown" (255).
pub fn parse_facelet_string(s: &str) -> Result<[u8; 54], CubeError> {
    let v: Vec<u8> = s
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| FACES.iter().position(|&x| x == c.to_ascii_uppercase()).map(|p| p as u8).unwrap_or(255))
        .collect();
    if v.len() != 54 {
        return Err(CubeError::new("LENGTH", format!("A cube has 54 stickers; this description has {}.", v.len()), vec![]));
    }
    let mut a = [0u8; 54];
    a.copy_from_slice(&v);
    Ok(a)
}

/// An impossible sticker pattern, with a geometric explanation and the stickers to blame.
#[derive(Clone, Debug, PartialEq)]
pub struct CubeError {
    pub code: &'static str,
    pub message: String,
    pub stickers: Vec<u8>,
}

impl CubeError {
    pub fn new(code: &'static str, message: String, stickers: Vec<u8>) -> Self {
        CubeError { code, message, stickers }
    }
}

impl std::fmt::Display for CubeError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}

const COLOR_WORD: [&str; 6] = ["U", "R", "F", "D", "L", "B"];

fn piece_name(cols: &[u8]) -> String {
    cols.iter().map(|&c| COLOR_WORD.get(c as usize).copied().unwrap_or("?")).collect()
}

/// Read a fully painted cube. Every failure names the geometric reason.
pub fn from_facelets(a: &[u8; 54]) -> Result<Cube, CubeError> {
    let missing: Vec<u8> = (0..54u8).filter(|&i| a[i as usize] > 5).collect();
    if !missing.is_empty() {
        return Err(CubeError::new("INCOMPLETE", format!("{} stickers are still blank. Every sticker needs a colour before the cube can be read.", missing.len()), missing));
    }
    for i in 0..6 {
        if a[CENTERS[i] as usize] != i as u8 {
            return Err(CubeError::new("CENTERS", "Centres never move: each face is named by its centre sticker.".into(), vec![CENTERS[i]]));
        }
    }
    let mut counts = [0usize; 6];
    for &c in a.iter() {
        counts[c as usize] += 1;
    }
    if let Some(bad) = (0..6).find(|&i| counts[i] != 9) {
        let stickers = (0..54u8).filter(|&i| a[i as usize] == bad as u8).collect();
        return Err(CubeError::new("COUNT", format!("There are {} {} stickers. A real cube has exactly nine of each colour.", counts[bad], COLOR_WORD[bad]), stickers));
    }
    let mut c = SOLVED;
    for i in 0..8 {
        let fl = CORNER_FACELET[i];
        let cols: Vec<u8> = fl.iter().map(|&x| a[x as usize]).collect();
        let ori = match (0..3).find(|&o| cols[o] == 0 || cols[o] == 3) {
            Some(o) => o,
            None => return Err(CubeError::new("CORNER", format!("The corner {} does not exist: every corner carries one U or D colour.", piece_name(&cols)), fl.to_vec())),
        };
        let (c0, c1, c2) = (cols[ori], cols[(ori + 1) % 3], cols[(ori + 2) % 3]);
        match (0..8).find(|&j| CORNER_COLOR[j] == [c0, c1, c2]) {
            Some(j) => {
                c.cp[i] = j as u8;
                c.co[i] = ori as u8;
            }
            None => return Err(CubeError::new("CORNER", format!("No real corner has the colours {} in that order. It is either impossible or painted mirror-wise.", piece_name(&cols)), fl.to_vec())),
        }
    }
    for i in 0..12 {
        let fl = EDGE_FACELET[i];
        let (x, y) = (a[fl[0] as usize], a[fl[1] as usize]);
        let mut found = false;
        for j in 0..12 {
            if EDGE_COLOR[j] == [x, y] {
                c.ep[i] = j as u8;
                c.eo[i] = 0;
                found = true;
            } else if EDGE_COLOR[j] == [y, x] {
                c.ep[i] = j as u8;
                c.eo[i] = 1;
                found = true;
            }
        }
        if !found {
            return Err(CubeError::new("EDGE", format!("No real edge has the colours {}. {}", piece_name(&[x, y]),
                if x == y { "An edge never has the same colour twice." } else { "Opposite faces never share an edge." }), fl.to_vec()));
        }
    }
    for j in 0..8u8 {
        let pos: Vec<usize> = (0..8).filter(|&i| c.cp[i] == j).collect();
        if pos.len() > 1 {
            return Err(CubeError::new("CORNER_SET", format!("The {} corner appears {} times.", piece_name(&CORNER_COLOR[j as usize]), pos.len()), pos.iter().flat_map(|&i| CORNER_FACELET[i]).collect()));
        }
    }
    for j in 0..12u8 {
        let pos: Vec<usize> = (0..12).filter(|&i| c.ep[i] == j).collect();
        if pos.len() > 1 {
            return Err(CubeError::new("EDGE_SET", format!("The {} edge appears {} times.", piece_name(&EDGE_COLOR[j as usize]), pos.len()), pos.iter().flat_map(|&i| EDGE_FACELET[i]).collect()));
        }
    }
    match c.verify() {
        Ok(()) => Ok(c),
        Err(Invalid::Twist) => {
            let t = c.co.iter().map(|&x| x as u32).sum::<u32>() % 3;
            Err(CubeError::new("TWIST", format!("One corner is twisted {} in place. No sequence of turns can do that; a corner has been popped out and rotated.",
                if t == 1 { "clockwise" } else { "anticlockwise" }), CORNER_FACELET.iter().flatten().copied().collect()))
        }
        Err(Invalid::Flip) => Err(CubeError::new("FLIP", "One edge is flipped in place. Turning the faces always flips edges in pairs, so this cube was taken apart.".into(),
            EDGE_FACELET.iter().flatten().copied().collect())),
        Err(Invalid::Parity) => Err(CubeError::new("PARITY", "Two pieces are swapped. Every quarter turn swaps corners and edges together, so a lone swap is unreachable.".into(), vec![])),
        Err(_) => Err(CubeError::new("PIECES", "Some pieces are missing or repeated.".into(), vec![])),
    }
}

// ---------- geometry ----------
// x = right (R), y = up (U), z = front (F).

pub type V3 = [i8; 3];

struct Frame {
    n: V3,
    col: V3,
    row: V3,
}
const FRAMES: [Frame; 6] = [
    Frame { n: [0, 1, 0], col: [1, 0, 0], row: [0, 0, 1] },
    Frame { n: [1, 0, 0], col: [0, 0, -1], row: [0, -1, 0] },
    Frame { n: [0, 0, 1], col: [1, 0, 0], row: [0, -1, 0] },
    Frame { n: [0, -1, 0], col: [1, 0, 0], row: [0, 0, -1] },
    Frame { n: [-1, 0, 0], col: [0, 0, 1], row: [0, -1, 0] },
    Frame { n: [0, 0, -1], col: [-1, 0, 0], row: [0, -1, 0] },
];

#[derive(Clone, Copy, Debug)]
pub struct Sticker {
    pub pos: V3,
    pub normal: V3,
}

pub fn stickers() -> &'static [Sticker; 54] {
    static S: OnceLock<[Sticker; 54]> = OnceLock::new();
    S.get_or_init(|| {
        let mut out = [Sticker { pos: [0; 3], normal: [0; 3] }; 54];
        for face in 0..6 {
            let fr = &FRAMES[face];
            for r in 0..3i8 {
                for c in 0..3i8 {
                    let mut p = [0i8; 3];
                    for k in 0..3 {
                        p[k] = fr.n[k] + fr.col[k] * (c - 1) + fr.row[k] * (r - 1);
                    }
                    out[face * 9 + (r * 3 + c) as usize] = Sticker { pos: p, normal: fr.n };
                }
            }
        }
        out
    })
}

pub fn sticker_at(pos: V3, normal: V3) -> Option<usize> {
    stickers().iter().position(|s| s.pos == pos && s.normal == normal)
}

fn mul_mv(m: &[[i8; 3]; 3], v: V3) -> V3 {
    let mut r = [0i8; 3];
    for i in 0..3 {
        r[i] = m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2];
    }
    r
}

pub struct Symmetry {
    pub matrix: [[i8; 3]; 3],
    pub mirror: bool,
    /// sticker i moves to dst[i]
    pub dst: [u8; 54],
    /// colour of face X becomes colour of face recolor[X]
    pub recolor: [u8; 6],
}

fn det(m: &[[i8; 3]; 3]) -> i8 {
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
        + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
}

/// The 48 symmetries: identity, the other 23 rotations, then the 24 reflections
/// (same order as the JS reference implementation).
pub fn symmetries() -> &'static Vec<Symmetry> {
    static S: OnceLock<Vec<Symmetry>> = OnceLock::new();
    S.get_or_init(|| {
        let perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
        let mut all: Vec<[[i8; 3]; 3]> = Vec::new();
        for p in perms {
            for signs in 0..8 {
                let mut m = [[0i8; 3]; 3];
                for i in 0..3 {
                    m[i][p[i]] = if signs & (1 << i) != 0 { -1 } else { 1 };
                }
                all.push(m);
            }
        }
        let is_id = |m: &[[i8; 3]; 3]| m[0][0] == 1 && m[1][1] == 1 && m[2][2] == 1;
        all.sort_by(|a, b| det(b).cmp(&det(a)).then((is_id(b) as i8).cmp(&(is_id(a) as i8))));
        let st = stickers();
        all.into_iter()
            .map(|m| {
                let mut dst = [0u8; 54];
                for i in 0..54 {
                    dst[i] = sticker_at(mul_mv(&m, st[i].pos), mul_mv(&m, st[i].normal)).unwrap() as u8;
                }
                let mut recolor = [0u8; 6];
                for (k, fr) in FRAMES.iter().enumerate() {
                    let n = mul_mv(&m, fr.n);
                    recolor[k] = FRAMES.iter().position(|g| g.n == n).unwrap() as u8;
                }
                Symmetry { matrix: m, mirror: det(&m) < 0, dst, recolor }
            })
            .collect()
    })
}

/// Same pattern seen through symmetry k, re-expressed with the standard centres.
/// Unknown stickers (>5) stay unknown.
pub fn apply_symmetry_facelets(a: &[u8; 54], k: usize) -> [u8; 54] {
    let s = &symmetries()[k];
    let mut out = [0u8; 54];
    for i in 0..54 {
        let c = a[i];
        out[s.dst[i] as usize] = if c < 6 { s.recolor[c as usize] } else { c };
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cube::parse_moves;

    #[test]
    fn solved_string() {
        assert_eq!(facelets_to_string(&to_facelets(&SOLVED)), "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB");
    }

    #[test]
    fn facelet_roundtrip() {
        let c = Cube::from_moves(&parse_moves("R U F' L2 D B' R2 U'").unwrap());
        assert_eq!(from_facelets(&to_facelets(&c)).unwrap(), c);
    }

    #[test]
    fn errors_are_explained() {
        let mut a = to_facelets(&SOLVED);
        // twist the URF corner in place
        let fl = CORNER_FACELET[0];
        let (x, y, z) = (a[fl[0] as usize], a[fl[1] as usize], a[fl[2] as usize]);
        a[fl[0] as usize] = z;
        a[fl[1] as usize] = x;
        a[fl[2] as usize] = y;
        assert_eq!(from_facelets(&a).unwrap_err().code, "TWIST");
        let mut a = to_facelets(&SOLVED);
        let fl = EDGE_FACELET[0];
        a.swap(fl[0] as usize, fl[1] as usize);
        assert_eq!(from_facelets(&a).unwrap_err().code, "FLIP");
        let mut c = SOLVED;
        c.ep.swap(0, 1);
        assert_eq!(from_facelets(&to_facelets(&c)).unwrap_err().code, "PARITY");
        let mut a = to_facelets(&SOLVED);
        a[0] = 1;
        assert_eq!(from_facelets(&a).unwrap_err().code, "COUNT");
    }

    #[test]
    fn geometry_matches_corner_table() {
        // the three stickers of every corner share one cubie position
        let st = stickers();
        for cf in CORNER_FACELET {
            let p = st[cf[0] as usize].pos;
            assert!(cf.iter().all(|&i| st[i as usize].pos == p));
        }
        for ef in EDGE_FACELET {
            assert_eq!(st[ef[0] as usize].pos, st[ef[1] as usize].pos);
        }
    }

    #[test]
    fn forty_eight_symmetries() {
        let s = symmetries();
        assert_eq!(s.len(), 48);
        assert_eq!(s.iter().filter(|x| x.mirror).count(), 24);
        assert!(!s[0].mirror && s[0].dst.iter().enumerate().all(|(i, &d)| d as usize == i));
    }
}
