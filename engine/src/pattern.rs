//! Partial pattern search: paint some stickers, leave the rest wild.
//!
//! The matching cubes are counted exactly, and numbered 0..count by an exact bijection, so
//! "match #n" is always the same cube and every match is reachable. The numbering walks the
//! constrained pieces in a fixed order, completes the free pieces by Lehmer rank (respecting
//! twist, flip and parity conservation), and is then shuffled by a small format-preserving
//! Feistel permutation so neighbouring matches look unrelated.

use crate::cube::{parity, Cube, SOLVED};
use crate::facelets::{CENTERS, CORNER_COLOR, CORNER_FACELET, EDGE_COLOR, EDGE_FACELET};
use crate::rank::lehmer_unrank;

pub const WILD: u8 = 255;

#[derive(Clone, Copy)]
struct Kind {
    n: usize,       // pieces of this kind
    ori_mod: u8,    // 3 for corners, 2 for edges
}
const CORNERS: Kind = Kind { n: 8, ori_mod: 3 };
const EDGES: Kind = Kind { n: 12, ori_mod: 2 };

fn options(pat: &[u8; 54], kind: Kind) -> Vec<Option<Vec<(u8, u8)>>> {
    (0..kind.n)
        .map(|i| {
            let fl: Vec<u8> = if kind.n == 8 { CORNER_FACELET[i].to_vec() } else { EDGE_FACELET[i].to_vec() };
            let k = fl.len();
            if fl.iter().all(|&x| pat[x as usize] == WILD) {
                return None; // free position
            }
            let mut opts = Vec::new();
            for j in 0..kind.n {
                let cols: &[u8] = if kind.n == 8 { &CORNER_COLOR[j] } else { &EDGE_COLOR[j] };
                for o in 0..kind.ori_mod as usize {
                    if (0..k).all(|n| {
                        let p = pat[fl[(n + o) % k] as usize];
                        p == WILD || p == cols[n]
                    }) {
                        opts.push((j as u8, o as u8));
                    }
                }
            }
            Some(opts)
        })
        .collect()
}

/// One side (corners or edges) of a pattern.
struct Side {
    kind: Kind,
    opts: Vec<Option<Vec<(u8, u8)>>>,
    constrained: Vec<usize>,
    free_pos: Vec<usize>,
}

struct Assignment<'a> {
    perm: &'a [u8],  // perm[pos] = piece, 255 for free positions
    ori: &'a [u8],
}

fn pow(b: u128, e: usize) -> u128 {
    (0..e).fold(1, |a, _| a * b)
}
fn fact(n: usize) -> u128 {
    (1..=n as u128).product()
}

impl Side {
    fn new(pat: &[u8; 54], kind: Kind) -> Side {
        let opts = options(pat, kind);
        let constrained = (0..kind.n).filter(|&i| opts[i].is_some()).collect();
        let free_pos = (0..kind.n).filter(|&i| opts[i].is_none()).collect();
        Side { kind, opts, constrained, free_pos }
    }

    /// Visit every injective assignment of the constrained positions, in a fixed order.
    fn each(&self, mut visit: impl FnMut(&Assignment) -> bool) {
        let n = self.kind.n;
        let mut perm = vec![255u8; n];
        let mut ori = vec![0u8; n];
        fn rec(s: &Side, k: usize, used: u32, perm: &mut Vec<u8>, ori: &mut Vec<u8>, visit: &mut dyn FnMut(&Assignment) -> bool) -> bool {
            if k == s.constrained.len() {
                return visit(&Assignment { perm, ori });
            }
            let pos = s.constrained[k];
            for &(j, o) in s.opts[pos].as_ref().unwrap() {
                if used & (1 << j) != 0 {
                    continue;
                }
                perm[pos] = j;
                ori[pos] = o;
                if rec(s, k + 1, used | (1 << j), perm, ori, visit) {
                    return true;
                }
            }
            perm[pos] = 255;
            false
        }
        rec(self, 0, 0, &mut perm, &mut ori, &mut visit);
    }

    fn free_pieces(&self, a: &Assignment) -> Vec<u8> {
        (0..self.kind.n as u8).filter(|j| !a.perm.contains(j)).collect()
    }

    fn ori_ways(&self, a: &Assignment) -> u128 {
        let f = self.free_pos.len();
        if f >= 1 {
            pow(self.kind.ori_mod as u128, f - 1)
        } else {
            let s: u32 = a.ori.iter().map(|&x| x as u32).sum();
            (s % self.kind.ori_mod as u32 == 0) as u128
        }
    }

    /// Ways to complete assignment `a` with total permutation parity p.
    fn ways(&self, a: &Assignment, p: u8) -> u128 {
        let f = self.free_pos.len();
        let ow = self.ori_ways(a);
        if ow == 0 {
            return 0;
        }
        if f >= 2 {
            return ow * fact(f) / 2;
        }
        let full = self.complete_perm(a, 0);
        ow * (parity(&full) == p) as u128
    }

    /// Place the free pieces into the free positions by Lehmer rank `idx` (full rank space).
    fn complete_perm(&self, a: &Assignment, idx: u64) -> Vec<u8> {
        let free = self.free_pieces(a);
        let sigma = lehmer_unrank(idx, free.len());
        let mut full = a.perm.to_vec();
        for (k, &pos) in self.free_pos.iter().enumerate() {
            full[pos] = free[sigma[k] as usize];
        }
        full
    }

    fn totals(&self) -> [u128; 2] {
        let mut t = [0u128; 2];
        self.each(|a| {
            t[0] += self.ways(a, 0);
            t[1] += self.ways(a, 1);
            false
        });
        t
    }

    /// The idx-th completion (in this side's order) with parity p: (perm, ori).
    fn nth(&self, mut idx: u128, p: u8) -> (Vec<u8>, Vec<u8>) {
        let mut out = None;
        self.each(|a| {
            let w = self.ways(a, p);
            if idx >= w {
                idx -= w;
                return false;
            }
            let ow = self.ori_ways(a);
            let (perm_idx, mut ori_idx) = (idx / ow, idx % ow);
            let f = self.free_pos.len();
            let perm = if f >= 2 {
                // the legal half: Lehmer rank 2*perm_idx or 2*perm_idx+1, whichever has parity p
                let c = self.complete_perm(a, (perm_idx * 2) as u64);
                if parity(&c) == p { c } else { self.complete_perm(a, (perm_idx * 2 + 1) as u64) }
            } else {
                self.complete_perm(a, 0)
            };
            let mut ori = a.ori.to_vec();
            let m = self.kind.ori_mod as u128;
            let mut sum: u32 = self.constrained.iter().map(|&i| a.ori[i] as u32).sum();
            for (k, &pos) in self.free_pos.iter().enumerate() {
                if k + 1 < f {
                    ori[pos] = (ori_idx % m) as u8;
                    ori_idx /= m;
                    sum += ori[pos] as u32;
                } else {
                    let mm = self.kind.ori_mod as u32;
                    ori[pos] = ((mm - sum % mm) % mm) as u8;
                }
            }
            out = Some((perm, ori));
            true
        });
        out.expect("index within count")
    }
}

pub struct Pattern {
    corners: Side,
    edges: Side,
    ct: [u128; 2],
    et: [u128; 2],
    pub count: u128,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PatternError {
    pub code: &'static str,
    pub message: String,
}

impl Pattern {
    /// `pat[i]` is a colour 0..5 or WILD. Centres are ignored (they never move).
    pub fn new(pat: &[u8; 54]) -> Result<Pattern, PatternError> {
        let mut p = *pat;
        for (i, &c) in CENTERS.iter().enumerate() {
            p[c as usize] = i as u8;
        }
        let corners = Side::new(&p, CORNERS);
        let edges = Side::new(&p, EDGES);
        for (side, name) in [(&corners, "corner"), (&edges, "edge")] {
            if let Some(&pos) = side.constrained.iter().find(|&&i| side.opts[i].as_ref().unwrap().is_empty()) {
                let _ = pos;
                return Err(PatternError {
                    code: if name == "corner" { "CORNER" } else { "EDGE" },
                    message: format!("One {name} has a colour combination that no real {name} carries."),
                });
            }
        }
        let ct = corners.totals();
        let et = edges.totals();
        let count = ct[0] * et[0] + ct[1] * et[1];
        if count == 0 {
            let (c, e) = (ct[0] + ct[1], et[0] + et[1]);
            let (code, message) = if c == 0 {
                if corners.free_pos.is_empty() && any_assignment(&corners) {
                    ("TWIST", "Every corner is painted, and their twists don't add up. This pattern needs a corner twisted in place.".into())
                } else {
                    ("CORNER_SET", "These corner stickers ask for the same corner piece twice.".into())
                }
            } else if e == 0 {
                if edges.free_pos.is_empty() && any_assignment(&edges) {
                    ("FLIP", "Every edge is painted, and an odd number are flipped. This pattern needs an edge flipped in place.".into())
                } else {
                    ("EDGE_SET", "These edge stickers ask for the same edge piece twice.".into())
                }
            } else {
                ("PARITY", "Corners and edges each fit, but only with opposite parity. This pattern needs a lone swap of two pieces.".into())
            };
            return Err(PatternError { code, message });
        }
        Ok(Pattern { corners, edges, ct, et, count })
    }

    /// The match numbered `n` (0-based, n < count). Bijective on [0, count).
    pub fn nth(&self, n: u128) -> Cube {
        assert!(n < self.count);
        let mut i = shuffle(n, self.count);
        let block0 = self.ct[0] * self.et[0];
        let p = if i < block0 { 0 } else { 1 };
        if p == 1 {
            i -= block0;
        }
        let (ci, ei) = (i / self.et[p as usize], i % self.et[p as usize]);
        let (cp, co) = self.corners.nth(ci, p);
        let (ep, eo) = self.edges.nth(ei, p);
        let mut c = SOLVED;
        c.cp.copy_from_slice(&cp);
        c.co.copy_from_slice(&co);
        c.ep.copy_from_slice(&ep);
        c.eo.copy_from_slice(&eo);
        debug_assert!(c.verify().is_ok());
        c
    }

    /// Whether a cube carries this pattern.
    pub fn matches(pat: &[u8; 54], c: &Cube) -> bool {
        let f = crate::facelets::to_facelets(c);
        (0..54).all(|i| pat[i] == WILD || CENTERS.contains(&(i as u8)) || pat[i] == f[i])
    }
}

fn any_assignment(s: &Side) -> bool {
    let mut found = false;
    s.each(|_| {
        found = true;
        true
    });
    found
}

// Small-domain format-preserving permutation of [0, count): balanced Feistel + cycle walking.
fn shuffle(x: u128, count: u128) -> u128 {
    if count <= 2 {
        return x;
    }
    let bits = 128 - (count - 1).leading_zeros();
    let half = ((bits + 1) / 2).max(1);
    let mask = (1u128 << half) - 1;
    let round = |l: u128, r: u128, k: u64| {
        let mut z = (r as u64 ^ k).wrapping_add(0x9e3779b97f4a7c15);
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        z ^= z >> 31;
        (r, l ^ (z as u128 & mask))
    };
    const KEYS: [u64; 6] = [0x243f6a8885a308d3, 0x13198a2e03707344, 0xa4093822299f31d0, 0x082efa98ec4e6c89, 0x452821e638d01377, 0xbe5466cf34e90c6c];
    let mut v = x;
    loop {
        let (mut l, mut r) = (v >> half, v & mask);
        for k in KEYS {
            (l, r) = round(l, r, k);
        }
        v = (l << half) | r;
        if v < count {
            return v;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::facelets::to_facelets;
    use crate::rank::N;

    fn wild() -> [u8; 54] {
        [WILD; 54]
    }

    #[test]
    fn empty_pattern_is_whole_archive() {
        assert_eq!(Pattern::new(&wild()).unwrap().count, N);
    }

    #[test]
    fn full_pattern_has_one_match() {
        let c = Cube::from_moves(&crate::cube::parse_moves("R U F' L2 D B'").unwrap());
        let pat = to_facelets(&c);
        let p = Pattern::new(&pat).unwrap();
        assert_eq!(p.count, 1);
        assert_eq!(p.nth(0), c);
    }

    #[test]
    fn solved_u_face_count() {
        // U face all U: the 4 U corners and 4 U edges are in place up to... exactly:
        // corners: 4 U-corners in U layer with U up, permuted any way: 4! * rest
        let mut pat = wild();
        for i in 0..9 {
            pat[i] = 0;
        }
        let p = Pattern::new(&pat).unwrap();
        // U-layer pieces: 4! corner arrangements * 4! edge arrangements, with orientations fixed;
        // remaining 4 corners, 8 edges free: 4! * 3^3 * 8! * 2^7, halved for parity.
        let expected = 24u128 * 24 * 24 * 27 * 40320 * 128 / 2;
        assert_eq!(p.count, expected);
        for n in [0, 1, 2, expected / 2, expected - 1] {
            let c = p.nth(n);
            assert!(c.verify().is_ok());
            assert!(Pattern::matches(&pat, &c));
        }
    }

    #[test]
    fn matches_are_distinct_and_valid() {
        // a sparse pattern with a small-ish count: paint a full cube except a few stickers
        let c = Cube::from_moves(&crate::cube::parse_moves("R U F' L2 D B' R2 U'").unwrap());
        let mut pat = to_facelets(&c);
        // blank out two whole corners and three whole edges
        for i in [0usize, 1] {
            for &x in &CORNER_FACELET[i] {
                pat[x as usize] = WILD;
            }
        }
        for i in [0usize, 5, 9] {
            for &x in &EDGE_FACELET[i] {
                pat[x as usize] = WILD;
            }
        }
        let p = Pattern::new(&pat).unwrap();
        // 2 corners: 2! perms * 3 twists (one free) ; 3 edges: 3! * 4 flips; parity couples: total/2
        assert_eq!(p.count, (2 * 3) * (6 * 4) / 2);
        let mut seen = std::collections::HashSet::new();
        for n in 0..p.count {
            let m = p.nth(n);
            assert!(m.verify().is_ok());
            assert!(Pattern::matches(&pat, &m));
            assert!(seen.insert(m));
        }
        assert!(seen.contains(&c));
    }

    #[test]
    fn impossible_patterns_explained() {
        let mut pat = wild();
        pat[CORNER_FACELET[0][0] as usize] = 0; // U on URF corner's U sticker
        pat[CORNER_FACELET[0][1] as usize] = 3; // D on the same corner
        assert_eq!(Pattern::new(&pat).err().unwrap().code, "CORNER");
        let mut pat = to_facelets(&SOLVED);
        let fl = EDGE_FACELET[0];
        pat.swap(fl[0] as usize, fl[1] as usize);
        assert_eq!(Pattern::new(&pat).err().unwrap().code, "FLIP");
    }
}
