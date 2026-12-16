//! Research on English words as cubes. Usage:
//!   cargo run --release --example words -- <common-words.txt> <dictionary.txt>
//! 1. Which common words land on cubes whose way home is 20 turns? Are any a known antipode?
//! 2. Is any dictionary word's cube a reverse or mirror of another word's cube?
//! 3. Do common words' turn counts look like random cubes' turn counts?
use babel::antipodes;
use babel::rank::{address_of, cube_at, N};
use babel::solver::solve;
use babel::symmetry::conjugate;
use babel::text::{inscribe, read_inscription};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

fn words(path: &str) -> Vec<String> {
    let mut v: Vec<String> = std::fs::read_to_string(path).unwrap().lines()
        .map(|l| l.trim().to_lowercase()).filter(|w| !w.is_empty() && inscribe(w).is_ok()).collect();
    v.sort(); v.dedup(); v
}

/// Solve every address on all cores; returns path lengths in input order.
fn lengths(addrs: &[u128]) -> Vec<usize> {
    let addrs = Arc::new(addrs.to_vec());
    let next = Arc::new(AtomicUsize::new(0));
    let out = Arc::new(std::sync::Mutex::new(vec![0usize; addrs.len()]));
    let threads = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4);
    let hs: Vec<_> = (0..threads).map(|_| {
        let (addrs, next, out) = (addrs.clone(), next.clone(), out.clone());
        std::thread::spawn(move || loop {
            let i = next.fetch_add(1, Ordering::Relaxed);
            if i >= addrs.len() { break; }
            let n = solve(&cube_at(addrs[i])).moves.len();
            out.lock().unwrap()[i] = n;
            if i % 1000 == 0 { eprintln!("  solved {i}/{}", addrs.len()); }
        })
    }).collect();
    for h in hs { h.join().unwrap(); }
    Arc::try_unwrap(out).unwrap().into_inner().unwrap()
}

fn histogram(ls: &[usize]) -> String {
    let n = ls.len() as f64;
    (14..=20).map(|d| format!("{d}:{:5.1}%", 100.0 * ls.iter().filter(|&&x| x == d).count() as f64 / n)).collect::<Vec<_>>().join("  ")
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let common = words(&args[1]);
    let dict = words(&args[2]);
    println!("common words that spell: {}   dictionary words that spell: {}", common.len(), dict.len());

    // ---------- 2. reverse and mirror pairs across the whole dictionary ----------
    let by_addr: HashMap<u128, &str> = dict.iter().map(|w| (inscribe(w).unwrap(), w.as_str())).collect();
    let set: HashSet<&str> = dict.iter().map(|w| w.as_str()).collect();
    let (mut checked, mut pairs, mut spelled_len) = (0u64, Vec::new(), [0u64; 15]);
    for w in &dict {
        let c = cube_at(inscribe(w).unwrap());
        for (label, base) in [("mirror", c), ("reverse+mirror", c.inverse())] {
            for k in 0..48 {
                if label == "mirror" && k == 0 { continue; }
                let t = address_of(&conjugate(&base, k));
                let sp = read_inscription(t);
                spelled_len[sp.len().min(14)] += 1;
                checked += 1;
                if set.contains(sp.as_str()) || by_addr.contains_key(&t) {
                    pairs.push(format!("{w:?} -> {} {k} -> {sp:?}", if k == 0 && label != "mirror" { "reverse" } else { label }));
                }
            }
        }
    }
    println!("\n2. REVERSE / MIRROR PAIRS");
    println!("   related cubes checked: {checked}");
    println!("   lengths of what they spell: {}", (1..=14).filter(|&l| spelled_len[l] > 0).map(|l| format!("{l}:{}", spelled_len[l])).collect::<Vec<_>>().join(" "));
    let long_words = dict.iter().filter(|w| w.len() >= 13).count();
    println!("   dictionary words 13-14 letters long (the only ones a related cube could realistically spell): {long_words}");
    if pairs.is_empty() { println!("   pairs found: none"); } else { for p in &pairs { println!("   FOUND {p}"); } }

    // ---------- 1 and 3. turn counts ----------
    let antis: HashSet<u128> = antipodes::all().iter().map(|(_, c, _)| address_of(c)).collect();
    let addrs: Vec<u128> = common.iter().map(|w| inscribe(w).unwrap()).collect();
    eprintln!("solving {} common words…", addrs.len());
    let ls = lengths(&addrs);
    let mut seed = 0x2545F4914F6CDD1Du64;
    let mut rnd = Vec::new();
    for _ in 0..3000 {
        seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; let a = seed as u128;
        seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17;
        rnd.push(((a << 64) | seed as u128) % N);
    }
    eprintln!("solving 3000 random cubes…");
    let rl = lengths(&rnd);

    println!("\n1. WORDS WHOSE WAY HOME IS 20 TURNS");
    let twenty: Vec<&str> = common.iter().zip(&ls).filter(|(_, &l)| l == 20).map(|(w, _)| w.as_str()).collect();
    println!("   {} of {} common words ({:.1}%)", twenty.len(), common.len(), 100.0 * twenty.len() as f64 / common.len() as f64);
    let mut sample: Vec<&str> = twenty.iter().copied().filter(|w| w.len() >= 4).collect();
    sample.sort_by_key(|w| std::cmp::Reverse(w.len()));
    println!("   longest of them: {}", sample.iter().take(25).map(|w| format!("{w:?}")).collect::<Vec<_>>().join(" "));
    let hits: Vec<&str> = common.iter().filter(|w| antis.contains(&inscribe(w).unwrap())).map(|w| w.as_str()).collect();
    let dict_hits: Vec<&str> = dict.iter().filter(|w| antis.contains(&inscribe(w).unwrap())).map(|w| w.as_str()).collect();
    println!("   words that are a proven most-scrambled cube (known antipode): common {:?}, dictionary {:?}", hits, dict_hits);
    let shortest = common.iter().zip(&ls).min_by_key(|(_, &l)| l).unwrap();
    println!("   shortest way home among common words: {:?} in {} turns", shortest.0, shortest.1);

    println!("\n3. TURN COUNTS: COMMON WORDS vs RANDOM CUBES");
    println!("   words  ({:5}): {}", ls.len(), histogram(&ls));
    println!("   random ({:5}): {}", rl.len(), histogram(&rl));
    let mean = |v: &[usize]| v.iter().sum::<usize>() as f64 / v.len() as f64;
    println!("   mean: words {:.3}, random {:.3}", mean(&ls), mean(&rl));
}
