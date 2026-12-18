//! How much the exact integer coder loses against an ideal code under the same model.
//!
//!   cargo run --release --example gap -- <sentences.txt>
//!
//! The ideal cost of a text is the sum of -log2 p over its characters. The coder really uses
//! log2((N - F) / w) bits, where w is the width left after the last character. For every
//! sentence of 10 or more characters that fits, print the difference; also count sentences
//! where the two disagree about fitting.
use babel::rank::N;
use babel::text::{cost, final_width, normalise_inscription, F};

fn main() {
    let path = std::env::args().nth(1).expect("usage: gap <sentences.txt>");
    let text = std::fs::read_to_string(path).unwrap();
    let budget = ((N - F) as f64).log2();
    let (mut n, mut sum, mut max, mut ideal_fit, mut real_fit, mut only_ideal, mut only_real) =
        (0usize, 0.0f64, 0.0f64, 0, 0, 0, 0);
    let mut diffs = Vec::new();
    for line in text.lines() {
        let t = normalise_inscription(line.trim());
        if t.len() < 10 { continue; }
        let Ok(c) = cost(&t) else { continue };
        let fits_ideal = c <= budget;
        let w = final_width(&t);
        let fits_real = w.is_ok();
        if fits_ideal { ideal_fit += 1; }
        if fits_real { real_fit += 1; }
        if fits_ideal && !fits_real { only_ideal += 1; }
        if fits_real && !fits_ideal { only_real += 1; }
        if let Ok(w) = w {
            let used = budget - (w as f64).log2();
            let d = used - c;
            n += 1;
            sum += d;
            max = max.max(d);
            diffs.push(d);
        }
    }
    diffs.sort_by(|a, b| a.partial_cmp(b).unwrap());
    println!("budget for long texts: log2(N - F) = {budget:.4} bits");
    println!("sentences that fit (10+ chars): {n}");
    println!("real minus ideal bits: mean {:.5}, median {:.5}, 99th pct {:.5}, max {:.5}",
        sum / n as f64, diffs[n / 2], diffs[n * 99 / 100], max);
    println!("fit by ideal code {ideal_fit}, by real coder {real_fit}; only ideal {only_ideal}, only real {only_real}");
}
