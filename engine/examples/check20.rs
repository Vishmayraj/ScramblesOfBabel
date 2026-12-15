//! Screens candidate antipodes: a candidate is rejected if a deep search finds a path under 20.
use babel::cube::{parse_moves, Cube, format_moves};
use babel::solver::{solve_with, SolveOptions};
fn main() {
    for line in std::env::args().skip(1) {
        let c = Cube::from_moves(&parse_moves(&line).unwrap());
        let t = std::time::Instant::now();
        let s = solve_with(&c, SolveOptions { max_len: 20, first_budget: u64::MAX, refine_budget: 300_000_000 }).unwrap();
        println!("{:2} moves ({:.1?})  {}  <- {}", s.moves.len(), t.elapsed(), format_moves(&s.moves), line);
    }
}
