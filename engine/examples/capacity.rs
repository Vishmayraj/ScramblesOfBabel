//! Capacity on sentences the letter model never saw (one per line in the file given).
//! For each length, the share of sentences that fit in one cube, exactly.
use babel::text::{cost, normalise_inscription, numeral, InscriptionError};
fn main() {
    let path = std::env::args().nth(1).expect("usage: capacity <sentences.txt>");
    let text = std::fs::read_to_string(path).unwrap();
    let mut by_len = vec![(0u32, 0u32); 401];
    let (mut bad, mut total, mut fit, mut bits, mut chars) = (0, 0, 0, 0.0, 0usize);
    let mut longest_fit = String::new();
    for line in text.lines() {
        let t = normalise_inscription(line.trim());
        if t.is_empty() { continue; }
        let n = t.len().min(400);
        match numeral(&t) {
            Err(InscriptionError::BadChar(_)) => { bad += 1; continue; }
            r => {
                total += 1;
                by_len[n].0 += 1;
                bits += cost(&t).unwrap();
                chars += t.len();
                if r.is_ok() {
                    fit += 1;
                    by_len[n].1 += 1;
                    if t.len() > longest_fit.len() { longest_fit = t.clone(); }
                }
            }
        }
    }
    println!("sentences {total} (skipped {bad} with non-keyboard characters)");
    println!("fit {fit} ({:.1}%), mean {:.3} bits/char", 100.0 * fit as f64 / total as f64, bits / chars as f64);
    println!("longest that fits ({} chars): {longest_fit:?}", longest_fit.len());
    println!("length  sentences  fit%");
    for lo in (10..=60).step_by(5) {
        let (s, f) = by_len[lo..lo + 5].iter().fold((0, 0), |a, b| (a.0 + b.0, a.1 + b.1));
        if s > 0 { println!("{lo:>2}-{:<3} {s:>9}  {:>5.1}", lo + 4, 100.0 * f as f64 / s as f64); }
    }
    let (s, f) = by_len[1..10].iter().fold((0, 0), |a, b| (a.0 + b.0, a.1 + b.1));
    println!(" 1-9   {s:>9}  {:>5.1}", 100.0 * f as f64 / s.max(1) as f64);
}
