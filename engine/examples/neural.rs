//! An exact bijection between cubes and texts priced by a small neural model, in integers only.
//!
//!   cargo run --release --example neural -- <model.sbn> <sentences.txt> [more.txt ...]
//!
//! The model is a one-layer GRU exported by paper/scripts/export-char.py: int8 weights with
//! power-of-two scales, a Q12 hidden state, and sigmoid / tanh / exp tables stored in the file.
//! Every step is integer arithmetic with floor shifts, so any program that follows these rules
//! gets the same weights, and the coder below (the same length split, cuts, "ends here" number and
//! cap as engine/src/text.rs) is a bijection on [0, N) by the same proof. The shipped model lives in
//! engine/src/neural.rs; this program measures any model file.
use babel::neural::{Coder, Net, K};
use babel::rank::N;
use babel::text::F;

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let net = Net::from_bytes(&std::fs::read(&a[1]).unwrap());
    println!("model: V {} E {} H {}, {} weight bytes", net.v, net.e, net.h, net.emb.len() + net.wih.len() + net.whh.len() + net.wo.len());
    let coder = Coder::new(net);
    // bijection checks on random numbers and on the boundaries
    let mut x: u64 = 0x0123_4567_89ab_cdef;
    let mut rnd = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; x };
    let t0 = std::time::Instant::now();
    let mut lens = 0usize;
    let mut nums: Vec<u128> = vec![0, 1, 94, 95, 96, F - 1, F, F + 1, N - 1];
    for _ in 0..300 { nums.push(((rnd() as u128) << 64 | rnd() as u128) % N); }
    for &n in &nums {
        let t = coder.spell(n);
        lens += t.len();
        assert_eq!(coder.numeral(&t), Some(n), "round trip failed at {n}: {:?}", String::from_utf8_lossy(&t));
    }
    println!("{} numbers read back exactly; mean text {:.1} chars; {:.1} ms per number",
        nums.len(), lens as f64 / nums.len() as f64, t0.elapsed().as_secs_f64() * 1e3 / nums.len() as f64);
    if let Ok(path) = std::env::var("NEURAL_DUMP") {
        // numbers and their texts (hex of the bytes), for the JavaScript cross-check
        let lines: Vec<String> = nums.iter().map(|&n| { let t = coder.spell(n); format!("{n}\t{}", t.iter().map(|b| format!("{b:02x}")).collect::<String>()) }).collect();
        std::fs::write(&path, lines.join("\n") + "\n").unwrap();
        println!("wrote {path}");
    }
    for &n in nums.iter().skip(9).take(6) { println!("  random cube says {:?}", String::from_utf8_lossy(&coder.spell(n))); }
    let budget = ((N - F) as f64).log2();
    for path in &a[2..] {
        let text = std::fs::read_to_string(path).unwrap();
        let lines: Vec<&str> = text.lines().map(|l| l.trim()).filter(|l| !l.is_empty() && l.bytes().all(|b| (32..=126).contains(&b))).collect();
        let lines: Vec<&str> = lines.iter().step_by((lines.len() / 2000).max(1)).cloned().collect();
        let (mut bits, mut chars, mut fit, mut front) = (0.0, 0usize, 0usize, 0usize);
        let mut gaps: Vec<f64> = Vec::new();
        for l in &lines {
            let t = l.as_bytes();
            let c = coder.price(t);
            bits += c; chars += t.len();
            // real minus ideal bits for long texts that fit, as in gap.rs
            if t.len() > K { if let Some((_, w)) = coder.section(t) { gaps.push(budget - (w as f64).log2() - c); } }
            if coder.numeral(t).is_some() { fit += 1; }
            let ws: Vec<&str> = l.split(' ').filter(|w| !w.is_empty()).collect();
            let mut k = 0;
            while k < ws.len() && coder.numeral(ws[..=k].join(" ").as_bytes()).is_some() { k += 1; }
            front += k;
        }
        println!("{path}: {} texts, {:.3} bits/char, fit {:.2}%, words from the front {:.2}",
            lines.len(), bits / chars as f64, 100.0 * fit as f64 / lines.len() as f64, front as f64 / lines.len() as f64);
        if !gaps.is_empty() {
            gaps.sort_by(|a, b| a.partial_cmp(b).unwrap());
            let n = gaps.len();
            println!("  coding overhead, {n} long texts that fit: mean {:.5} bits, median {:.5}, max {:.5}",
                gaps.iter().sum::<f64>() / n as f64, gaps[n / 2], gaps[n - 1]);
        }
    }
}
