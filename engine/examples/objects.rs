//! How many English words fit in an object with B bits of states?
//!
//!   cargo run --release --example objects -- <sentences.txt>
//!
//! Joins the sentences into one long stream (consecutive lines, space between), then for
//! starting points spread over the stream measures the ideal cost (sum of -log2 p under the
//! letter model, which the exact coder matches to about 0.01 bits, see gap.rs) at every word
//! end. For each object, the number of whole words from the start point whose cost fits in
//! log2(states). Any text of up to floor(log_95(states)) characters is assumed to fit too, as in
//! the cube's length split.
use babel::text::{next_probs, normalise_inscription};

fn main() {
    let path = std::env::args().nth(1).expect("usage: objects <sentences.txt>");
    let text = std::fs::read_to_string(path).unwrap();
    let lines: Vec<String> = text.lines().map(|l| normalise_inscription(l.trim()))
        .filter(|l| !l.is_empty() && l.bytes().all(|b| (32..=126).contains(&b))).collect();
    let l2 = |x: f64| x.log2();
    // (name, log2 of the number of states)
    let fact = |n: u32| (1..=n).map(|k| (k as f64).log2()).sum::<f64>();
    let objects: Vec<(&str, f64)> = vec![
        ("2x2x2 cube", l2(3_674_160.0)),
        ("Cube seen in one photo (3 faces)", 52.6),
        ("15-puzzle", fact(16) - 1.0),
        ("Rubik's Cube 3x3x3", l2(43_252_003_274_489_856_000.0)),
        ("Sudoku grid (solved)", l2(6.670903752021072e21)),
        ("Dominoes, double-six, in a row", fact(28) + 21.0),
        ("Two Rubik's Cubes", 2.0 * l2(43_252_003_274_489_856_000.0)),
        ("QR code, version 1-L (152 data bits)", 152.0),
        ("4x4x4 cube", l2(7.401196841564901e45)),
        ("Megaminx", l2(1.0067486399630871e68)),
        ("Deck of 52 cards", fact(52)),
        ("5x5x5 cube", l2(2.8287094227774e74)),
        ("Deck + 2 jokers", fact(54)),
        ("7x7x7 cube", l2(1.95e160)),
    ];
    let max_bits = objects.iter().map(|o| o.1).fold(0.0, f64::max);
    // starting points: the first character of every 25th line
    let mut stream = String::new();
    let mut starts = Vec::new();
    for (i, l) in lines.iter().enumerate() {
        if !stream.is_empty() { stream.push(' '); }
        if i % 25 == 0 { starts.push(stream.len()); }
        stream.push_str(l);
    }
    let s = stream.as_bytes();
    let mut words = vec![0usize; objects.len()];
    let mut chars = vec![0usize; objects.len()];
    let mut n = 0;
    for &st in &starts {
        // costs at each word end from st, until the budget of the biggest object is spent
        let mut bits = 0.0;
        let mut ends: Vec<(usize, f64, usize)> = Vec::new(); // (words, cost, chars)
        let mut i = st;
        let mut w = 0;
        // feed the context one character at a time, recomputing the row from the prefix
        // (slow but simple: prefixes are at most a few hundred characters)
        while i < s.len() && bits <= max_bits + 1.0 {
            let p = next_probs(std::str::from_utf8(&s[st..i]).unwrap()).unwrap();
            bits += -p[(s[i] - 32) as usize].log2();
            i += 1;
            if i == s.len() || (s[i] == b' ' && s[i - 1] != b' ') { w += 1; ends.push((w, bits, i - st)); }
        }
        if i >= s.len() { break; }
        n += 1;
        for (k, (_, b)) in objects.iter().enumerate() {
            let flat = (b / 95f64.log2()).floor() as usize;
            let best = ends.iter().filter(|e| e.1 <= *b || e.2 <= flat).last();
            if let Some(e) = best { words[k] += e.0; chars[k] += e.2; }
        }
    }
    println!("start points {n}");
    println!("{:<32} {:>8} {:>10} {:>10}", "object", "bits", "words", "chars");
    for (k, (name, b)) in objects.iter().enumerate() {
        println!("{:<32} {:>8.2} {:>10.2} {:>10.2}", name, b, words[k] as f64 / n as f64, chars[k] as f64 / n as f64);
    }
}
