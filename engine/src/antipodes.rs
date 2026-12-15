//! Depth-20 antipodes: positions proven to need exactly 20 face turns.
//!
//! The list holds published positions (with their sources). Conjugating by any of the 48
//! symmetries, and inverting, preserves distance, so each seed yields up to 96 antipodes.

use crate::cube::{parse_moves, Cube};
use crate::symmetry::conjugate;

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

/// All distinct antipodes reachable from the seeds by symmetry and inversion, in a fixed order.
pub fn all() -> Vec<(usize, Cube)> {
    let mut out: Vec<(usize, Cube)> = Vec::new();
    for (i, a) in SEEDS.iter().enumerate() {
        let base = Cube::from_moves(&parse_moves(a.generator).expect("valid generator"));
        for c in [base, base.inverse()] {
            for k in 0..48 {
                let v = conjugate(&c, k);
                if !out.iter().any(|(_, x)| *x == v) {
                    out.push((i, v));
                }
            }
        }
    }
    out
}
