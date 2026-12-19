//! Probes for carrying a message on a real cube. Run: cargo run --release --example physical
//! E. One photo: from the three faces a photo shows (U, R, F), how many cubes are still possible?
//! F. Misreads: if two stickers are read wrong (swapped), how often does the cube itself notice?
//! G. Slips: a 50-bit message plus a 15-bit check; after 1 or 2 accidental turns, can we recover it?
//! H. Long messages: a chain of cubes, each one read relative to the previous.
use babel::cube::{Cube, SOLVED};
use babel::facelets::{from_facelets, to_facelets, CENTERS};
use babel::pattern::{Pattern, WILD};
use babel::rank::{address_of, cube_at, N};
use babel::text::{inscribe, read_inscription};

fn rng(s: &mut u64) -> u64 { *s ^= *s << 13; *s ^= *s >> 7; *s ^= *s << 17; *s }
fn rand_addr(s: &mut u64) -> u128 { (((rng(s) as u128) << 64) | rng(s) as u128) % N }
fn check15(p: u64) -> u64 { let mut z = p.wrapping_mul(0x9E3779B97F4A7C15); z ^= z >> 29; z = z.wrapping_mul(0xBF58476D1CE4E5B9); (z >> 40) & 0x7FFF }

fn main() {
    let mut s = 0x2545F4914F6CDD1Du64;

    // ---------- E ----------
    println!("E. ONE PHOTO (U, R, F visible; D, L, B hidden)");
    let mut bits: Vec<f64> = (0..2000).map(|_| {
        let f = to_facelets(&cube_at(rand_addr(&mut s)));
        let mut pat = f; for i in 27..54 { if !CENTERS.contains(&(i as u8)) { pat[i] = WILD; } }
        (Pattern::new(&pat).unwrap().count as f64).log2()
    }).collect();
    bits.sort_by(|a, b| a.partial_cmp(b).unwrap());
    println!("   cubes still possible: min 2^{:.2}, median 2^{:.2}, max 2^{:.2}  (of 2^65.23)", bits[0], bits[1000], bits[1999]);
    println!("   so one photo pins down about {:.2} of the 65.23 bits", 65.229 - bits[1000]);

    // ---------- F ----------
    println!("\nF. MISREADS (swap two stickers of different colours)");
    let (mut tried, mut caught) = (0u64, 0u64);
    for _ in 0..200 {
        let f = to_facelets(&cube_at(rand_addr(&mut s)));
        for i in 0..54 { for j in i + 1..54 {
            if CENTERS.contains(&(i as u8)) || CENTERS.contains(&(j as u8)) || f[i] == f[j] { continue; }
            let mut g = f; g.swap(i, j); tried += 1;
            if from_facelets(&g).is_err() { caught += 1; }
        }}
    }
    println!("   swaps tried {tried}, caught by the cube's own rules {caught} ({:.3}%)", 100.0 * caught as f64 / tried as f64);

    // ---------- G ----------
    println!("\nG. SLIPS (50-bit message + 15-bit check, then accidental turns)");
    let ms = babel::cube::moves();
    let mut ball: Vec<Cube> = vec![SOLVED];
    for a in 0..18 { ball.push(ms[a]); for b in 0..18 { if a / 3 != b / 3 { ball.push(ms[a].mul(&ms[b])); } } }
    for slips in [0usize, 1, 2] {
        let (mut ok, mut wrong, mut lost) = (0, 0, 0);
        for _ in 0..2000 {
            let p = rng(&mut s) & ((1 << 50) - 1);
            let addr = ((p as u128) << 15) | check15(p) as u128;
            let mut c = cube_at(addr);
            for _ in 0..slips { c = c.mul(&ms[(rng(&mut s) % 18) as usize]); }
            // undo every possible slip of up to 2 turns; keep the ones whose check matches
            let found: std::collections::HashSet<u64> = ball.iter().filter_map(|u| {
                let a = address_of(&c.mul(&u.inverse()));
                let q = (a >> 15) as u64;
                (a < (1u128 << 65) && check15(q) as u128 == a & 0x7FFF).then_some(q)
            }).collect();
            if found.len() == 1 && found.contains(&p) { ok += 1 } else if found.contains(&p) { wrong += 1 } else { lost += 1 }
        }
        println!("   {slips} slips: recovered exactly {ok}/2000, ambiguous {wrong}, lost {lost}");
    }
    println!("   (states checked per read: {})", ball.len());

    // ---------- H ----------
    println!("\nH. CHAINS (each cube is read relative to the one before)");
    let msg = "the library of babel holds every book. this cube holds every message, about five words at a time, and a chain of cubes holds a letter.";
    // cut at word ends: each piece is the most whole words (with their trailing spaces) that fit in one cube
    let words: Vec<&str> = msg.split_inclusive(' ').collect();
    let mut chunks: Vec<String> = vec![];
    let mut cur = String::new();
    for w in &words {
        let next = format!("{cur}{w}");
        if !cur.is_empty() && inscribe(&next).is_err() { chunks.push(std::mem::take(&mut cur)); cur = w.to_string(); } else { cur = next; }
    }
    chunks.push(cur);
    println!("   {} characters in {} cubes: {:?}", msg.len(), chunks.len(), chunks);
    let mut state = SOLVED; let mut chain = vec![];
    for ch in &chunks { state = state.mul(&cube_at(inscribe(ch).unwrap())); chain.push(state); }
    let read = |ch: &[Cube]| { let mut prev = SOLVED; ch.iter().map(|c| { let t = read_inscription(address_of(&prev.inverse().mul(c))); prev = *c; t }).collect::<String>() };
    println!("   {} cubes, numbers: {}", chain.len(), chain.iter().map(|c| address_of(c).to_string()).collect::<Vec<_>>().join(" "));
    println!("   read back: {:?}", read(&chain));
    let mut swapped = chain.clone(); swapped.swap(3, 4);
    println!("   cubes 4 and 5 swapped: {:?}", read(&swapped));
}
