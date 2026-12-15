//! Depth-20 antipodes: positions proven to need exactly 20 face turns.
//!
//! The list holds published positions (with their sources). Conjugating by any of the 48
//! symmetries, and inverting, preserves distance, so each seed yields up to 96 antipodes.

use crate::cube::{invert_moves, parse_moves, Cube, Move};
use crate::symmetry::{conjugate, map_moves, sym_inverse};
use std::sync::OnceLock;

pub struct Antipode {
    pub name: &'static str,
    pub generator: &'static str,
    pub source: &'static str,
}

pub const SEEDS: &[Antipode] = &[
    Antipode {
        name: "Superflip",
        generator: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2",
        source: "Michael Reid, 1995; proved distance 20 (HTM)",
    },
    Antipode {
        name: "Superflip with Fourspot",
        generator: "F U2 R L D F2 U R2 D F2 D F' B' U2 L F2 R2 B2 U' D",
        source: "Listed 20f* on Jaap Scherphuis's Cayley graph page (jaapsch.net/puzzles/cayley.htm)",
    },
];

/// All distinct antipodes reachable from the seeds by symmetry and inversion, in a fixed order,
/// each with its known 20-move path home (so no search is ever needed for them).
pub fn all() -> &'static [(usize, Cube, Vec<Move>)] {
    static ALL: OnceLock<Vec<(usize, Cube, Vec<Move>)>> = OnceLock::new();
    ALL.get_or_init(|| {
        let mut out: Vec<(usize, Cube, Vec<Move>)> = Vec::new();
        for (i, a) in SEEDS.iter().enumerate() {
            let gen = parse_moves(a.generator).expect("valid generator");
            let base = Cube::from_moves(&gen);
            // base is built by gen, so gen⁻¹ solves it; base⁻¹ is solved by gen itself
            for (c, home) in [(base, invert_moves(&gen)), (base.inverse(), gen.clone())] {
                for k in 0..48 {
                    let v = conjugate(&c, k);
                    if out.iter().any(|(_, x, _)| *x == v) {
                        continue;
                    }
                    let path = [map_moves(&home, k), map_moves(&home, sym_inverse(k))]
                        .into_iter()
                        .find(|p| v.apply_all(p).is_solved())
                        .expect("symmetry maps a solution to a solution");
                    out.push((i, v, path));
                }
            }
        }
        out
    })
}

/// The known path home if `c` is one of the listed antipodes.
pub fn known(c: &Cube) -> Option<Vec<Move>> {
    all().iter().find(|(_, x, _)| x == c).map(|(_, _, p)| p.clone())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn antipode_paths_solve_and_are_twenty() {
        for (_, c, p) in all() {
            assert_eq!(p.len(), 20);
            assert!(c.apply_all(p).is_solved());
        }
    }
}
