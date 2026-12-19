//! How English is a random cube? Reads random cubes and counts how many of their words are real
//! words (in a word list), against uniform random text of the same lengths over the same 95
//! characters (Basile's library, roughly) and against real held-out sentences.
//!
//!   cargo run --release --example babel -- <words.txt> <sentences.txt> [cubes]
use babel::rank::N;
use babel::text::spell;
use std::collections::HashSet;

fn score(texts: &[String], dict: &HashSet<String>) -> (f64, f64) {
    let (mut words, mut real, mut letters) = (0usize, 0usize, 0usize);
    let mut chars = 0usize;
    for t in texts {
        chars += t.len();
        letters += t.bytes().filter(|b| b.is_ascii_alphabetic() || *b == b' ').count();
        for w in t.split(' ').filter(|w| !w.is_empty()) {
            let bare = w.trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '\'').to_lowercase();
            if bare.is_empty() { continue; }
            words += 1;
            if dict.contains(&bare) { real += 1; }
        }
    }
    (100.0 * real as f64 / words as f64, 100.0 * letters as f64 / chars as f64)
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let dict: HashSet<String> = std::fs::read_to_string(&a[1]).unwrap().lines().map(|l| l.trim().to_lowercase()).collect();
    let sents: Vec<String> = std::fs::read_to_string(&a[2]).unwrap().lines().map(|l| l.trim().to_string()).filter(|l| !l.is_empty()).collect();
    let n: usize = a.get(3).and_then(|s| s.parse().ok()).unwrap_or(100_000);
    let mut x: u64 = 0x5eed_1234_abcd_ef01;
    let mut rnd = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; x };
    let cubes: Vec<String> = (0..n).map(|_| spell(((rnd() as u128) << 64 | rnd() as u128) % N)).collect();
    let uniform: Vec<String> = cubes.iter().map(|t| (0..t.len()).map(|_| (32 + rnd() % 95) as u8 as char).collect()).collect();
    let (r1, l1) = score(&cubes, &dict);
    let (r2, l2) = score(&uniform, &dict);
    let (r3, l3) = score(&sents, &dict);
    println!("share of words that are in the word list ({} words), share of characters that are letters or spaces:", dict.len());
    println!("  random cubes ({n}):          {r1:6.2}%  {l1:6.2}%");
    println!("  uniform random text, same lengths: {r2:6.2}%  {l2:6.2}%");
    println!("  held-out sentences:          {r3:6.2}%  {l3:6.2}%");
    println!("examples:");
    for t in cubes.iter().take(12) { println!("  {t:?}"); }
}
