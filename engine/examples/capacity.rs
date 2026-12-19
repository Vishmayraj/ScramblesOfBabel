//! Capacity of one cube for English text, measured exactly.
//!
//!   cargo run --release --example capacity -- <sentences.txt> [random-samples]
//!
//! For sentences the letter model never saw (one per line), prints the share that fit in one cube
//! by length, next to flat codes for comparison; then the lengths that random cubes spell.
use babel::rank::N;
use babel::text::{cost, normalise_inscription, numeral, read_inscription, InscriptionError};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let path = args.get(1).expect("usage: capacity <sentences.txt> [random-samples]");
    let samples: usize = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(200_000);
    let text = std::fs::read_to_string(path).unwrap();
    // flat codes: (name, characters that always fit, alphabet test)
    let lower = |c: char| c.is_ascii_lowercase() || " .,'!?".contains(c);
    let flats: [(&str, usize, &dyn Fn(char) -> bool); 4] = [
        ("32 signs, a-z . , ' ! ? (13)", 13, &|c| lower(c.to_ascii_lowercase())),
        ("95 signs, flat (9)", 9, &|_| true),
        ("7-bit ASCII (9)", 9, &|_| true),
        ("bytes (8)", 8, &|_| true),
    ];
    let mut rows = vec![[0u32; 6]; 401]; // per length: sentences, priced fit, then the flat codes
    let (mut bad, mut total, mut fit, mut bits, mut chars) = (0, 0, 0, 0.0, 0usize);
    let mut lens = Vec::new();
    let mut longest_fit = String::new();
    for line in text.lines() {
        let t = normalise_inscription(line.trim());
        if t.is_empty() { continue; }
        let n = t.len().min(400);
        let r = numeral(&t);
        if let Err(InscriptionError::BadChar(_)) = r { bad += 1; continue; }
        total += 1;
        lens.push(t.len());
        rows[n][0] += 1;
        bits += cost(&t).unwrap();
        chars += t.len();
        if r.is_ok() {
            fit += 1;
            rows[n][1] += 1;
            if t.len() > longest_fit.len() { longest_fit = t.clone(); }
        }
        for (k, (_, max, ok)) in flats.iter().enumerate() {
            if t.len() <= *max && t.chars().all(|c| ok(c)) { rows[n][2 + k] += 1; }
        }
    }
    lens.sort();
    let all = rows.iter().fold([0u32; 6], |mut a, r| { for i in 0..6 { a[i] += r[i]; } a });
    println!("sentences {total} (skipped {bad} with non-keyboard characters), median length {}", lens[lens.len() / 2]);
    println!("mean {:.3} bits/char by the letter model", bits / chars as f64);
    println!("longest that fits ({} chars): {longest_fit:?}", longest_fit.len());
    println!("\nshare that fit in one cube:");
    println!("  priced (this):                  {:6.2}%  ({fit})", 100.0 * all[1] as f64 / total as f64);
    for (k, (name, _, _)) in flats.iter().enumerate() {
        println!("  {name:<31} {:6.2}%", 100.0 * all[2 + k] as f64 / total as f64);
    }
    println!("\nlength  sentences  priced%  32-sign%  95-flat%");
    let band = |lo: usize, hi: usize| {
        let s = rows[lo..=hi].iter().fold([0u32; 6], |mut a, r| { for i in 0..6 { a[i] += r[i]; } a });
        if s[0] > 0 {
            let p = |i: usize| 100.0 * s[i] as f64 / s[0] as f64;
            println!("{:>3}-{:<4}{:>8}  {:>7.2}  {:>8.2}  {:>8.2}", lo, hi, s[0], p(1), p(2), p(3));
        }
    };
    band(1, 9);
    for lo in (10..=60).step_by(5) { band(lo, lo + 4); }
    band(65, 400);
    // 50% point: the length where the priced fit share crosses one half
    for (n, r) in rows.iter().enumerate().skip(10) {
        if r[0] >= 20 && (r[1] as f64) < 0.5 * r[0] as f64 { println!("\nfirst length where under half fit: {n}"); break; }
    }

    // random cubes: how long are their spellings?
    let mut x: u64 = 0x9e37_79b9_7f4a_7c15;
    let mut hist = vec![0usize; 260];
    let mut sum = 0usize;
    for _ in 0..samples {
        x ^= x << 13; x ^= x >> 7; x ^= x << 17;
        let hi = x;
        x ^= x << 13; x ^= x >> 7; x ^= x << 17;
        let a = (((hi as u128) << 64) | x as u128) % N;
        let l = read_inscription(a).len();
        hist[l.min(259)] += 1;
        sum += l;
    }
    let mut c = 0;
    let q = |p: f64| { let mut c = 0; for (l, &h) in hist.iter().enumerate() { c += h; if c as f64 >= p * samples as f64 { return l; } } 0 };
    for &h in &hist { c += h; }
    let max = hist.iter().rposition(|&h| h > 0).unwrap();
    println!("\nrandom cubes ({c}): mean spelling {:.2} chars, median {}, 1% {}, 99% {}, longest seen {max}",
        sum as f64 / samples as f64, q(0.5), q(0.01), q(0.99));
    println!("length histogram (length count):");
    for (l, &h) in hist.iter().enumerate() { if h > 0 { println!("  {l} {h}"); } }
}
