//! Probes for new ideas. Usage:
//!   cargo run --release --example ideas -- <common-words.txt> [depth]
//! A. Order: how many times must a word's scramble be repeated to come back to solved?
//! B. First words: every cube within `depth` turns of solved, what does it spell? Most English ones.
//! C. Word to word: how many turns from one word's cube to another's?
//! D. Word algebra: the inverse of a word, and the product of two words, spelled.
use babel::cube::{format_moves, invert_moves, moves, Cube, Move, SOLVED};
use babel::rank::{address_of, cube_at, N};
use babel::solver::solve;
use babel::text::{inscribe, read_inscription};
use std::collections::HashSet;
use std::sync::{Arc, Mutex};

fn rng(s: &mut u64) -> u64 { *s ^= *s << 13; *s ^= *s >> 7; *s ^= *s << 17; *s }
fn rand_addr(s: &mut u64) -> u128 { (((rng(s) as u128) << 64) | rng(s) as u128) % N }

fn order(c: &Cube) -> u32 {
    let mut x = *c;
    for k in 1..=1260 { if x == SOLVED { return k; } x = x.mul(c); }
    0 // unreachable: no cube has order above 1260
}

/// How English a spelling looks: letters inside tokens that are common words (len >= 3, or "a"/"i"),
/// and the longest common word (len >= 5) hidden anywhere inside it.
fn score(s: &str, dict: &HashSet<String>, long: &[String]) -> (usize, usize, String) {
    let mut covered = 0;
    for t in s.split(|ch: char| !ch.is_ascii_lowercase()) {
        if (t.len() >= 3 || t == "a" || t == "i") && dict.contains(t) { covered += t.len(); }
    }
    let hidden = long.iter().find(|w| s.contains(w.as_str())).cloned().unwrap_or_default();
    (covered, hidden.len(), hidden)
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let common: Vec<String> = std::fs::read_to_string(&args[1]).unwrap().lines()
        .map(|l| l.trim().to_lowercase()).filter(|w| !w.is_empty() && inscribe(w).is_ok()).collect();
    let depth: usize = args.get(2).and_then(|d| d.parse().ok()).unwrap_or(6);
    let dict: HashSet<String> = common.iter().cloned().collect();
    let mut long: Vec<String> = common.iter().filter(|w| w.len() >= 5 && w.chars().all(|c| c.is_ascii_lowercase())).cloned().collect();
    long.sort_by_key(|w| std::cmp::Reverse(w.len()));

    // ---------- A. order ----------
    let hist = |os: &[u32]| { let mut h = std::collections::BTreeMap::new(); for &o in os { *h.entry(o).or_insert(0u32) += 1; } h };
    let wo: Vec<(u32, &String)> = common.iter().map(|w| (order(&cube_at(inscribe(w).unwrap())), w)).collect();
    let mut s = 0x9E3779B97F4A7C15u64;
    let ro: Vec<u32> = (0..200_000).map(|_| order(&cube_at(rand_addr(&mut s)))).collect();
    let (hw, hr) = (hist(&wo.iter().map(|x| x.0).collect::<Vec<_>>()), hist(&ro));
    println!("A. ORDER (repeat the scramble this many times to get home)");
    println!("   words {}, random {}", wo.len(), ro.len());
    let mut top: Vec<_> = hr.iter().collect(); top.sort_by_key(|x| std::cmp::Reverse(*x.1));
    for (o, c) in top.iter().take(12) {
        println!("   order {:5}: random {:5.2}%  words {:5.2}%", o, 100.0 * **c as f64 / ro.len() as f64, 100.0 * *hw.get(o).unwrap_or(&0) as f64 / wo.len() as f64);
    }
    let maxw: Vec<&str> = wo.iter().filter(|x| x.0 == 1260).map(|x| x.1.as_str()).take(15).collect();
    println!("   order 1260 (the most possible): {} words, e.g. {:?}", wo.iter().filter(|x| x.0 == 1260).count(), maxw);
    let mut lo: Vec<_> = wo.clone(); lo.sort();
    println!("   lowest-order words: {:?}", lo.iter().take(10).map(|x| format!("{} ({})", x.1, x.0)).collect::<Vec<_>>());
    println!("   random min order seen: {}", ro.iter().min().unwrap());
    let mw = wo.iter().map(|x| x.0 as f64).sum::<f64>() / wo.len() as f64;
    let mr = ro.iter().map(|&x| x as f64).sum::<f64>() / ro.len() as f64;
    println!("   mean order: words {mw:.1}, random {mr:.1}");

    // ---------- B. first words ----------
    println!("\nB. FIRST WORDS: every turn sequence up to {depth} turns from solved");
    let _ms = moves();
    let best: Arc<Mutex<Vec<(usize, usize, String, String, usize)>>> = Arc::new(Mutex::new(Vec::new()));
    let seen_lens = Arc::new(Mutex::new([0u64; 15]));
    let total = Arc::new(Mutex::new(0u64));
    // canonical sequences: never the same face twice in a row; opposite faces only in order U<D, R<L, F<B.
    fn ok(prev: Option<Move>, m: Move) -> bool {
        match prev { None => true, Some(p) => { let (a, b) = (p / 3, m / 3); a != b && !(a % 3 == b % 3 && a > b) } }
    }
    let mut firsts = Vec::new();
    for a in 0..18u8 { for b in 0..18u8 { if ok(Some(a), b) { firsts.push(vec![a, b]); } } }
    let threads = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4);
    let firsts = Arc::new(Mutex::new(firsts));
    let (dict, long) = (Arc::new(dict), Arc::new(long));
    let hs: Vec<_> = (0..threads).map(|_| {
        let (firsts, best, seen_lens, total, dict, long) = (firsts.clone(), best.clone(), seen_lens.clone(), total.clone(), dict.clone(), long.clone());
        std::thread::spawn(move || {
            let mut local: Vec<(usize, usize, String, String, usize)> = Vec::new();
            let mut lens = [0u64; 15]; let mut n = 0u64;
            fn walk(c: Cube, seq: &mut Vec<Move>, depth: usize, ms: &[Cube; 18], f: &mut dyn FnMut(&Cube, &[Move])) {
                f(&c, seq);
                if seq.len() == depth { return; }
                for m in 0..18u8 {
                    if !ok(seq.last().copied(), m) { continue; }
                    seq.push(m); walk(c.mul(&ms[m as usize]), seq, depth, ms, f); seq.pop();
                }
            }
            loop {
                let start = { let mut f = firsts.lock().unwrap(); f.pop() };
                let Some(start) = start else { break };
                let c = Cube::from_moves(&start);
                let mut seq = start.clone();
                walk(c, &mut seq, depth, moves(), &mut |c, seq| {
                    let sp = read_inscription(address_of(c));
                    lens[sp.len().min(14)] += 1; n += 1;
                    let (cov, hid, w) = score(&sp, &dict, &long);
                    if cov >= 6 || hid >= 7 { local.push((cov, hid, sp, format!("{} [{w}]", format_moves(seq)), seq.len())); }
                });
            }
            best.lock().unwrap().extend(local);
            let mut sl = seen_lens.lock().unwrap(); for i in 0..15 { sl[i] += lens[i]; }
            *total.lock().unwrap() += n;
        })
    }).collect();
    for h in hs { h.join().unwrap(); }
    // depth 0 and 1 handled separately (walk starts at depth 2)
    for (seq, c) in std::iter::once((vec![], SOLVED)).chain((0..18u8).map(|m| (vec![m], Cube::from_moves(&[m])))) {
        println!("   {:>4} spells {:?}", if seq.is_empty() { "home".into() } else { format_moves(&seq) }, read_inscription(address_of(&c)));
    }
    println!("   sequences spelled (2..={depth} turns): {}", total.lock().unwrap());
    let sl = seen_lens.lock().unwrap();
    println!("   spelling lengths: {}", (1..=14).filter(|&l| sl[l] > 0).map(|l| format!("{l}:{}", sl[l])).collect::<Vec<_>>().join(" "));
    let mut b = best.lock().unwrap().clone();
    b.sort_by(|x, y| (y.0, y.1).cmp(&(x.0, x.1)));
    println!("   most English spellings (letters in real words, longest hidden word):");
    for (cov, hid, sp, seq, _) in b.iter().take(25) { println!("     {cov:2} {hid:2}  {sp:?}  <- {seq}"); }
    b.sort_by(|x, y| y.1.cmp(&x.1).then(x.4.cmp(&y.4)));
    println!("   longest hidden words:");
    for (_, _, sp, seq, _) in b.iter().take(15) { println!("     {sp:?}  <- {seq}"); }

    // ---------- C. word to word ----------
    println!("\nC. WORD TO WORD (turns to get from the first word's cube to the second's)");
    for (a, z) in [("love", "hate"), ("cat", "dog"), ("yes", "no"), ("hello", "goodbye"), ("good", "evil"), ("day", "night"), ("vishmay", "vishmayraj"), ("i love you", "i hate you")] {
        let p = cube_at(inscribe(a).unwrap()).inverse().mul(&cube_at(inscribe(z).unwrap()));
        let path = invert_moves(&solve(&p).moves);
        assert_eq!(cube_at(inscribe(a).unwrap()).apply_all(&path), cube_at(inscribe(z).unwrap()));
        println!("   {a:>10} -> {z:<10} {:2} turns: {}", path.len(), format_moves(&path));
    }

    // ---------- D. word algebra ----------
    println!("\nD. WORD ALGEBRA (the cube group carried over to text)");
    let sp = |c: &Cube| read_inscription(address_of(c));
    for w in ["love", "vishmayraj", "babel", "hello world"] {
        let c = cube_at(inscribe(w).unwrap());
        println!("   inverse of {w:?} spells {:?}", sp(&c.inverse()));
    }
    for (a, z) in [("cat", "dog"), ("dog", "cat"), ("love", "hate")] {
        let p = cube_at(inscribe(a).unwrap()).mul(&cube_at(inscribe(z).unwrap()));
        println!("   {a:?} then {z:?} spells {:?}", sp(&p));
    }
}
