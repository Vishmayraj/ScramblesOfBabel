//! How many words fit in one cube?
//!
//!   cargo run --release --example lexicon -- <sentences.txt> <words.txt (most common first)>
//!
//! 1. Real sentences: the longest whole-word prefix of each sentence that fits, and the number
//!    of cubes a whole sentence needs when it is cut at word boundaries (each cube starts fresh).
//! 2. Random word strings: words drawn by Zipf's law from the word list, joined by spaces,
//!    until the next word does not fit.
//! 3. The same for flat codes: 9 printable characters, and word-index codes over a fixed
//!    dictionary of V words (floor(log_V N) words, if every word is in the dictionary).
use babel::rank::N;
use babel::text::{cost, normalise_inscription, numeral};
use std::collections::HashMap;

fn fits(t: &str) -> bool { numeral(t).is_ok() }

/// Greedy: how many whole words from the front fit in one cube.
fn prefix_words(words: &[&str]) -> usize {
    let mut k = 0;
    while k < words.len() && fits(&words[..=k].join(" ")) { k += 1; }
    k
}

fn flat_words(v: f64) -> usize {
    let mut k = 0;
    while v.powi(k as i32 + 1) <= N as f64 { k += 1; }
    k
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let sents = std::fs::read_to_string(&a[1]).unwrap();
    let vocab: Vec<String> = std::fs::read_to_string(&a[2]).unwrap().lines()
        .map(|l| l.trim().to_string()).filter(|w| !w.is_empty()).collect();
    let rank: HashMap<&str, usize> = vocab.iter().enumerate().map(|(i, w)| (w.as_str(), i)).collect();

    // 1. real sentences
    let (mut ns, mut first, mut words_all, mut cubes_all, mut wfit) = (0usize, 0usize, 0usize, 0usize, 0usize);
    let mut chars_all = 0usize;
    let mut hist = [0usize; 16];
    let mut in_vocab = [0usize; 4]; // sentences fully inside top-1k, 2k(2048), 10k vocab, counted at lowercase without punctuation
    let mut flat9 = 0usize;
    for line in sents.lines() {
        let t = normalise_inscription(line.trim());
        if t.is_empty() || cost(&t).is_err() { continue; }
        let ws: Vec<&str> = t.split(' ').filter(|w| !w.is_empty()).collect();
        if ws.is_empty() { continue; }
        ns += 1;
        let k = prefix_words(&ws);
        first += k;
        hist[k.min(15)] += 1;
        if k == ws.len() { wfit += 1; }
        // cut the whole sentence into cubes at word boundaries
        let mut i = 0;
        let mut cubes = 0;
        while i < ws.len() {
            let k = prefix_words(&ws[i..]).max(1); // a word that never fits alone would still need a cube; does not occur for words <= 9 chars
            i += k;
            cubes += 1;
        }
        cubes_all += cubes;
        words_all += ws.len();
        chars_all += t.len();
        // flat 9 characters: whole words in the first 9 characters
        let mut c = 0; let mut kk = 0;
        for w in &ws { c += w.len() + if kk > 0 { 1 } else { 0 }; if c > 9 { break; } kk += 1; }
        flat9 += kk;
        // vocabulary coverage
        let bare: Vec<String> = ws.iter().map(|w| w.trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '\'').to_lowercase()).filter(|w| !w.is_empty()).collect();
        let worst = bare.iter().map(|w| *rank.get(w.as_str()).unwrap_or(&usize::MAX)).max().unwrap_or(0);
        for (j, lim) in [1000, 2048, 10_000, usize::MAX - 1].iter().enumerate() { if worst < *lim { in_vocab[j] += 1; } }
    }
    println!("REAL SENTENCES ({ns})");
    println!("  whole sentence fits in one cube: {:.2}%", 100.0 * wfit as f64 / ns as f64);
    println!("  words that fit from the front of a sentence: mean {:.2}", first as f64 / ns as f64);
    println!("  distribution of that count (0..15+):");
    for (k, h) in hist.iter().enumerate() { if *h > 0 { println!("    {k:>2}: {:5.1}%", 100.0 * *h as f64 / ns as f64); } }
    println!("  cutting every sentence into cubes at word breaks: {:.2} words per cube, {:.2} chars per cube",
        words_all as f64 / cubes_all as f64, chars_all as f64 / cubes_all as f64);
    println!("  flat 9 characters: {:.2} whole words from the front", flat9 as f64 / ns as f64);
    println!("  sentences whose every word is in the top 1000 / 2048 / 10000 words: {:.2}% / {:.2}% / {:.2}%",
        100.0 * in_vocab[0] as f64 / ns as f64, 100.0 * in_vocab[1] as f64 / ns as f64, 100.0 * in_vocab[2] as f64 / ns as f64);
    for v in [1000.0, 2048.0, 10_000.0, 100_000.0] {
        println!("  word-index code over {v} words: {} words per cube", flat_words(v));
    }

    // 2. random word strings by Zipf's law
    let h: f64 = (1..=vocab.len()).map(|r| 1.0 / r as f64).sum();
    let mut x: u64 = 0x2545_f491_4f6c_dd1d;
    let mut rnd = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; (x >> 11) as f64 / (1u64 << 53) as f64 };
    let trials = 20_000;
    let mut tot = 0usize;
    let mut hist = [0usize; 16];
    for _ in 0..trials {
        let mut ws: Vec<&str> = Vec::new();
        loop {
            let u = rnd() * h;
            let (mut acc, mut r) = (0.0, 0);
            while r + 1 < vocab.len() { acc += 1.0 / (r + 1) as f64; if acc >= u { break; } r += 1; }
            ws.push(&vocab[r]);
            if !fits(&ws.join(" ")) { ws.pop(); break; }
        }
        tot += ws.len();
        hist[ws.len().min(15)] += 1;
    }
    println!("\nRANDOM ZIPF WORD STRINGS ({trials}, from {} words)", vocab.len());
    println!("  words per cube: mean {:.2}", tot as f64 / trials as f64);
    for (k, h) in hist.iter().enumerate() { if *h > 0 { println!("    {k:>2}: {:5.1}%", 100.0 * *h as f64 / trials as f64); } }

    // 3. each dictionary word alone, and its cost after a space
    let mut bits = Vec::new();
    for w in &vocab { if let Ok(c) = cost(w) { bits.push((c, w.as_str())); } }
    let mean = bits.iter().map(|b| b.0).sum::<f64>() / bits.len() as f64;
    bits.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
    println!("\nDICTIONARY WORDS ALONE: mean {:.1} bits, cheapest {:?}, dearest {:?}", mean, &bits[..5], &bits[bits.len() - 3..]);
}
