//! Two-phase solver (Kociemba's algorithm), built for determinism.
//!
//! Phase 1 brings the cube into G1 = <U, D, R2, L2, F2, B2>; phase 2 solves inside G1.
//! Six views of the cube (three diagonal rotations x {S, S^-1}) are searched in lock-step by
//! phase-1 depth; the first phase-1 ending whose phase 2 fits in the remaining budget wins.
//! A fixed node budget (never a clock) then tries to shorten that path. Same cube, same machine
//! or not: same path. That path is the cube's canonical route home.

use crate::cube::{invert_moves, moves, Cube, Move};
use crate::symmetry::{conjugate, map_moves, sym_inverse, urf3};
use std::sync::OnceLock;

const N_TWIST: usize = 2187;
const N_FLIP: usize = 2048;
const N_SLICE: usize = 495;
const N_PERM8: usize = 40320;
const N_SPERM: usize = 24;
const P2: [u8; 10] = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];

fn is_p2(m: u8) -> bool {
    P2.contains(&m)
}

fn binom(n: usize, k: usize) -> usize {
    if k > n {
        return 0;
    }
    let mut r = 1usize;
    for i in 0..k {
        r = r * (n - i) / (i + 1);
    }
    r
}

pub fn twist_of(co: &[u8; 8]) -> usize {
    co[..7].iter().fold(0, |t, &x| t * 3 + x as usize)
}
pub fn flip_of(eo: &[u8; 12]) -> usize {
    eo[..11].iter().fold(0, |t, &x| t * 2 + x as usize)
}
pub fn slice_of(ep: &[u8; 12]) -> usize {
    let (mut a, mut x) = (0, 0);
    for j in (0..12).rev() {
        if ep[j] >= 8 {
            a += binom(11 - j, x + 1);
            x += 1;
        }
    }
    a
}
fn rank8(a: &[u8]) -> usize {
    let mut r = 0;
    for i in 0..8 {
        let s = a[i + 1..8].iter().filter(|&&x| x < a[i]).count();
        r = r * (8 - i) + s;
    }
    r
}
fn slice_perm_of(ep: &[u8]) -> usize {
    let mut r = 0;
    for i in 8..12 {
        let s = ep[i + 1..12].iter().filter(|&&x| x < ep[i]).count();
        r = r * (12 - i) + s;
    }
    r
}

pub struct Tables {
    twist_move: Vec<u16>,
    flip_move: Vec<u16>,
    slice_move: Vec<u16>,
    cperm_move: Vec<u16>,
    ud_move: Vec<u16>,
    sperm_move: Vec<u16>,
    p_twist_slice: Vec<i8>,
    p_flip_slice: Vec<i8>,
    p_twist_flip: Vec<i8>,
    p_cperm_sperm: Vec<i8>,
    p_ud_sperm: Vec<i8>,
}

fn move_table(n: usize, only_p2: bool, f: impl Fn(usize, &Cube) -> usize) -> Vec<u16> {
    let mut t = vec![0u16; n * 18];
    for c in 0..n {
        for m in 0..18u8 {
            if only_p2 && !is_p2(m) {
                continue;
            }
            t[c * 18 + m as usize] = f(c, &moves()[m as usize]) as u16;
        }
    }
    t
}

fn prune(n1: usize, n2: usize, mv1: &[u16], mv2: &[u16], ms: &[u8]) -> Vec<i8> {
    let size = n1 * n2;
    let mut t = vec![-1i8; size];
    t[0] = 0;
    let mut d = 0i8;
    loop {
        let mut changed = 0usize;
        for i in 0..size {
            if t[i] != d {
                continue;
            }
            let (c1, c2) = (i / n2, i % n2);
            for &m in ms {
                let j = mv1[c1 * 18 + m as usize] as usize * n2 + mv2[c2 * 18 + m as usize] as usize;
                if t[j] < 0 {
                    t[j] = d + 1;
                    changed += 1;
                }
            }
        }
        if changed == 0 {
            break;
        }
        d += 1;
    }
    t
}

fn slice_reps() -> Vec<[u8; 12]> {
    let mut reps = vec![[0u8; 12]; N_SLICE];
    for mask in 0u32..4096 {
        if mask.count_ones() != 4 {
            continue;
        }
        let mut ep = [0u8; 12];
        let (mut s, mut o) = (8u8, 0u8);
        for p in 0..12 {
            if mask & (1 << p) != 0 {
                ep[p] = s;
                s += 1;
            } else {
                ep[p] = o;
                o += 1;
            }
        }
        reps[slice_of(&ep)] = ep;
    }
    reps
}

pub fn tables() -> &'static Tables {
    static T: OnceLock<Tables> = OnceLock::new();
    T.get_or_init(build_tables)
}

fn build_tables() -> Tables {
    use crate::rank::lehmer_unrank;
    let twist_move = move_table(N_TWIST, false, |t, m| {
        let mut co = [0u8; 8];
        let (mut x, mut s) = (t, 0);
        for i in (0..7).rev() {
            co[i] = (x % 3) as u8;
            s += co[i] as usize;
            x /= 3;
        }
        co[7] = ((3 - s % 3) % 3) as u8;
        let mut r = [0u8; 8];
        for i in 0..8 {
            r[i] = (co[m.cp[i] as usize] + m.co[i]) % 3;
        }
        twist_of(&r)
    });
    let flip_move = move_table(N_FLIP, false, |t, m| {
        let mut eo = [0u8; 12];
        let (mut x, mut s) = (t, 0);
        for i in (0..11).rev() {
            eo[i] = (x & 1) as u8;
            s += eo[i] as usize;
            x >>= 1;
        }
        eo[11] = (s & 1) as u8;
        let mut r = [0u8; 12];
        for i in 0..12 {
            r[i] = (eo[m.ep[i] as usize] + m.eo[i]) & 1;
        }
        flip_of(&r)
    });
    let reps = slice_reps();
    let slice_move = move_table(N_SLICE, false, |c, m| {
        let ep = reps[c];
        let mut r = [0u8; 12];
        for i in 0..12 {
            r[i] = ep[m.ep[i] as usize];
        }
        slice_of(&r)
    });
    let cperm_move = move_table(N_PERM8, false, |c, m| {
        let cp = lehmer_unrank(c as u64, 8);
        let r: Vec<u8> = (0..8).map(|i| cp[m.cp[i] as usize]).collect();
        rank8(&r)
    });
    let ud_move = move_table(N_PERM8, true, |c, m| {
        let mut ep = lehmer_unrank(c as u64, 8);
        ep.extend_from_slice(&[8, 9, 10, 11]);
        let r: Vec<u8> = (0..12).map(|i| ep[m.ep[i] as usize]).collect();
        rank8(&r)
    });
    let sperm_move = move_table(N_SPERM, true, |c, m| {
        let mut ep: Vec<u8> = (0..8).collect();
        ep.extend(lehmer_unrank(c as u64, 4).iter().map(|x| x + 8));
        let r: Vec<u8> = (0..12).map(|i| ep[m.ep[i] as usize]).collect();
        slice_perm_of(&r)
    });
    let all: Vec<u8> = (0..18).collect();
    Tables {
        p_twist_slice: prune(N_TWIST, N_SLICE, &twist_move, &slice_move, &all),
        p_flip_slice: prune(N_FLIP, N_SLICE, &flip_move, &slice_move, &all),
        p_twist_flip: prune(N_TWIST, N_FLIP, &twist_move, &flip_move, &all),
        p_cperm_sperm: prune(N_PERM8, N_SPERM, &cperm_move, &sperm_move, &P2),
        p_ud_sperm: prune(N_PERM8, N_SPERM, &ud_move, &sperm_move, &P2),
        twist_move,
        flip_move,
        slice_move,
        cperm_move,
        ud_move,
        sperm_move,
    }
}

struct Search<'a> {
    t: &'a Tables,
    max_len: usize,
    budget: u64,
    nodes: u64,
    m1: [u8; 32],
    m2: [u8; 32],
    d1: usize,
    view: Cube,
    view_index: usize,
    refine: u64,
    result: Option<(usize, Vec<Move>)>,
}

struct Abort;

impl<'a> Search<'a> {
    #[inline]
    fn h1(&self, tw: usize, fl: usize, sl: usize) -> i8 {
        let t = self.t;
        t.p_twist_slice[tw * N_SLICE + sl].max(t.p_flip_slice[fl * N_SLICE + sl]).max(t.p_twist_flip[tw * N_FLIP + fl])
    }
    #[inline]
    fn h2(&self, cp: usize, ue: usize, sp: usize) -> i8 {
        self.t.p_cperm_sperm[cp * N_SPERM + sp].max(self.t.p_ud_sperm[ue * N_SPERM + sp])
    }

    fn phase2(&mut self, cp: usize, ue: usize, sp: usize, depth: usize, togo: i8, last: i8) -> Result<bool, Abort> {
        if togo == 0 {
            return Ok(cp == 0 && ue == 0 && sp == 0);
        }
        self.nodes += 1;
        if self.nodes > self.budget {
            return Err(Abort);
        }
        for &m in &P2 {
            let face = (m / 3) as i8;
            if face == last || face == last - 3 {
                continue;
            }
            let t = self.t;
            let (ncp, nue, nsp) = (
                t.cperm_move[cp * 18 + m as usize] as usize,
                t.ud_move[ue * 18 + m as usize] as usize,
                t.sperm_move[sp * 18 + m as usize] as usize,
            );
            if self.h2(ncp, nue, nsp) > togo - 1 {
                continue;
            }
            self.m2[depth] = m;
            if self.phase2(ncp, nue, nsp, depth + 1, togo - 1, face)? {
                return Ok(true);
            }
        }
        Ok(false)
    }

    fn start_phase2(&mut self) -> Result<bool, Abort> {
        let d1 = self.d1;
        if d1 > 0 && is_p2(self.m1[d1 - 1]) {
            return Ok(false); // a shorter phase 1 already covered this ending
        }
        let (mut cp, mut ep) = (self.view.cp, self.view.ep);
        for i in 0..d1 {
            let m = &moves()[self.m1[i] as usize];
            let (ocp, oep) = (cp, ep);
            for j in 0..8 {
                cp[j] = ocp[m.cp[j] as usize];
            }
            for j in 0..12 {
                ep[j] = oep[m.ep[j] as usize];
            }
        }
        let (c, ue, sp) = (rank8(&cp), rank8(&ep), slice_perm_of(&ep));
        let last = if d1 > 0 { (self.m1[d1 - 1] / 3) as i8 } else { -9 };
        let max2 = self.max_len as i8 - d1 as i8;
        let mut d2 = self.h2(c, ue, sp);
        while d2 <= max2 {
            if self.phase2(c, ue, sp, 0, d2, last)? {
                // Found a path of length d1 + d2. Keep searching for strictly shorter ones,
                // within the refine budget (counted from the first find).
                let mut r = self.m1[..d1].to_vec();
                r.extend_from_slice(&self.m2[..d2 as usize]);
                if self.result.is_none() {
                    self.budget = self.nodes.saturating_add(self.refine);
                }
                self.result = Some((self.view_index, r));
                self.max_len = d1 + d2 as usize - 1;
                if self.max_len < d1 {
                    return Err(Abort);
                }
                return Ok(false);
            }
            d2 += 1;
        }
        Ok(false)
    }

    fn phase1(&mut self, tw: usize, fl: usize, sl: usize, depth: usize, togo: i8, last: i8) -> Result<bool, Abort> {
        if self.d1 > self.max_len {
            return Err(Abort);
        }
        if togo == 0 {
            return if tw == 0 && fl == 0 && sl == 0 { self.start_phase2() } else { Ok(false) };
        }
        self.nodes += 1;
        if self.nodes > self.budget {
            return Err(Abort);
        }
        for m in 0..18u8 {
            let face = (m / 3) as i8;
            if face == last || face == last - 3 {
                continue;
            }
            let t = self.t;
            let (ntw, nfl, nsl) = (
                t.twist_move[tw * 18 + m as usize] as usize,
                t.flip_move[fl * 18 + m as usize] as usize,
                t.slice_move[sl * 18 + m as usize] as usize,
            );
            if self.h1(ntw, nfl, nsl) > togo - 1 {
                continue;
            }
            self.m1[depth] = m;
            if self.phase1(ntw, nfl, nsl, depth + 1, togo - 1, face)? {
                return Ok(true);
            }
        }
        Ok(false)
    }
}

/// Search the views in lock-step by phase-1 depth. The first path found (length <= max_len)
/// starts the refine budget; the search then keeps going for strictly shorter paths until the
/// budget is spent or the bound falls below the phase-1 depth. Returns (view, moves) and nodes.
fn search(views: &[Cube], max_len: usize, first_budget: u64, refine: u64) -> (Option<(usize, Vec<Move>)>, u64) {
    let t = tables();
    let mut s = Search { t, max_len, budget: first_budget, nodes: 0, m1: [0; 32], m2: [0; 32], d1: 0, view: views[0], view_index: 0, refine, result: None };
    let coords: Vec<(usize, usize, usize)> = views.iter().map(|v| (twist_of(&v.co), flip_of(&v.eo), slice_of(&v.ep))).collect();
    let mut d1 = 0;
    'outer: while d1 <= s.max_len {
        s.d1 = d1;
        for (i, &(tw, fl, sl)) in coords.iter().enumerate() {
            if s.h1(tw, fl, sl) as usize > d1 {
                continue;
            }
            s.view = views[i];
            s.view_index = i;
            if s.phase1(tw, fl, sl, 0, d1 as i8, -9).is_err() {
                break 'outer;
            }
        }
        d1 += 1;
    }
    (s.result, s.nodes)
}

#[derive(Clone, Copy, Debug)]
pub struct SolveOptions {
    pub max_len: usize,
    pub first_budget: u64,
    pub refine_budget: u64,
}

/// Part of the definition of "canonical": changing these changes every cube's published path.
pub const CANONICAL: SolveOptions = SolveOptions { max_len: 20, first_budget: 4_000_000_000, refine_budget: 100_000 };

pub struct Solution {
    pub moves: Vec<Move>,
    pub nodes: u64,
}

/// The canonical path home: `c.apply_all(&moves)` is solved and `moves.len() <= 20`.
pub fn solve(c: &Cube) -> Solution {
    solve_with(c, CANONICAL).expect("every legal cube is within 20 moves")
}

pub fn solve_with(c: &Cube, o: SolveOptions) -> Option<Solution> {
    assert!(c.verify().is_ok(), "cannot solve an illegal cube");
    if c.is_solved() {
        return Some(Solution { moves: vec![], nodes: 0 });
    }
    // views and how to map their solutions back; identical views (symmetric cubes) are dropped
    let r = urf3();
    let syms = [0, r, sym_inverse(r)];
    let inv = c.inverse();
    let mut views: Vec<Cube> = Vec::new();
    let mut back: Vec<(usize, bool)> = Vec::new();
    for (s, inverted) in [(*c, false), (inv, true)] {
        for &k in &syms {
            let v = conjugate(&s, k);
            if !views.contains(&v) {
                views.push(v);
                back.push((sym_inverse(k), inverted));
            }
        }
    }
    let translate = |i: usize, ms: Vec<Move>| {
        let m = map_moves(&ms, back[i].0);
        if back[i].1 {
            invert_moves(&m)
        } else {
            m
        }
    };
    let (found, nodes) = search(&views, o.max_len, o.first_budget, o.refine_budget);
    let (i, ms) = found?;
    let best = translate(i, ms);
    debug_assert!(c.apply_all(&best).is_solved());
    Some(Solution { moves: best, nodes })
}

/// Maximum depth of each pruning table (a regression check on table construction).
pub fn table_depths() -> [i8; 5] {
    let t = tables();
    let mx = |v: &Vec<i8>| *v.iter().max().unwrap();
    [mx(&t.p_twist_slice), mx(&t.p_flip_slice), mx(&t.p_twist_flip), mx(&t.p_cperm_sperm), mx(&t.p_ud_sperm)]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cube::{parse_moves, SOLVED};

    #[test]
    fn prune_tables_full() {
        let t = tables();
        for p in [&t.p_twist_slice, &t.p_flip_slice, &t.p_twist_flip, &t.p_cperm_sperm, &t.p_ud_sperm] {
            assert!(p.iter().all(|&x| x >= 0), "every coordinate pair is reachable");
        }
        // known phase-1 / phase-2 maximum depths
        assert_eq!(table_depths(), [9, 9, 9, 14, 12]);
    }

    #[test]
    fn solves_short_scramble() {
        let c = Cube::from_moves(&parse_moves("R U R' U'").unwrap());
        let s = solve(&c);
        assert!(c.apply_all(&s.moves).is_solved());
        assert_eq!(s.moves.len(), 4);
        assert!(solve(&SOLVED).moves.is_empty());
    }
}
