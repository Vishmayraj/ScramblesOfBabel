//! Character-by-character prices of a few texts, for the paper's figure.
//!
//!   cargo run --release --example trace -- "i love you" "meet me at the station."
use babel::text::{inscribe, next_probs};

fn main() {
    for t in std::env::args().skip(1) {
        let mut bits = 0.0;
        println!("{t:?}  cube {:?}", inscribe(&t).ok());
        for (i, c) in t.bytes().enumerate() {
            let p = next_probs(&t[..i]).unwrap()[(c - 32) as usize];
            bits += -p.log2();
            // the three likeliest next characters, for the text
            let mut row: Vec<(f64, u8)> = next_probs(&t[..i]).unwrap().iter().enumerate().map(|(k, &q)| (q, k as u8 + 32)).collect();
            row.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap());
            let top: String = row[..3].iter().map(|(q, ch)| format!("{:?} {:.2} ", *ch as char, q)).collect();
            println!("  {:>2} {:?} p={:.4} cost {:5.2} total {:6.2}   top: {top}", i, c as char, p, -p.log2(), bits);
        }
    }
}
