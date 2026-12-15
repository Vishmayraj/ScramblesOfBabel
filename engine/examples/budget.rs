//! Speed / length trade-off of the refine budget.
use babel::rank::{cube_at, N};
use babel::solver::{solve_with, SolveOptions};
fn main() {
    let mut x: u64 = 42;
    let mut next = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; x };
    let cubes: Vec<_> = (0..100).map(|_| cube_at((((next() as u128) << 64) | next() as u128) % N)).collect();
    babel::solver::tables();
    for rb in [0u64, 100_000, 300_000, 1_000_000, 2_000_000, 5_000_000] {
        let t = std::time::Instant::now();
        let mut lens = [0usize; 21];
        let mut worst = 0f64;
        for c in &cubes {
            let t1 = std::time::Instant::now();
            let s = solve_with(c, SolveOptions { max_len: 20, first_budget: u64::MAX, refine_budget: rb }).unwrap();
            worst = worst.max(t1.elapsed().as_secs_f64() * 1e3);
            lens[s.moves.len()] += 1;
        }
        let avg: f64 = lens.iter().enumerate().map(|(l, &n)| (l * n) as f64).sum::<f64>() / 100.0;
        println!("refine {:>9}: mean {:6.1} ms  worst {:6.0} ms  avg len {:.2}  {:?}", rb, t.elapsed().as_secs_f64() * 10.0, worst, avg, &lens[15..]);
    }
}
