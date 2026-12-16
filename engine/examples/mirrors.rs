//! Research: do a spelled cube's 48 mirrors (and their reverses) spell anything like the original?
//! Compares each string's 95 related cubes with 95 random cubes. Run: cargo run --release --example mirrors
use babel::rank::{address_of, cube_at, N};
use babel::symmetry::conjugate;
use babel::text::{inscribe, read_inscription};

fn rng(s: &mut u64) -> u64 { *s ^= *s << 13; *s ^= *s >> 7; *s ^= *s << 17; *s }
fn rand_addr(s: &mut u64) -> u128 { (((rng(s) as u128) << 64) | rng(s) as u128) % N }

#[derive(Default)]
struct Stat { n: u64, first: u64, last: u64, aligned: f64, shared: f64, contains_first2: u64 }
impl Stat {
    fn add(&mut self, orig: &str, other: &str) {
        let o: Vec<char> = orig.chars().collect();
        let t: Vec<char> = other.chars().collect();
        self.n += 1;
        if o.first() == t.first() { self.first += 1; }
        if o.last() == t.last() { self.last += 1; }
        // characters equal at the same position, counted from the start
        let m = o.iter().zip(t.iter()).filter(|(a, b)| a == b).count();
        self.aligned += m as f64 / o.len() as f64;
        // multiset overlap of characters, as a share of the original
        let mut pool = t.clone();
        let mut shared = 0;
        for c in &o { if let Some(i) = pool.iter().position(|x| x == c) { pool.remove(i); shared += 1; } }
        self.shared += shared as f64 / o.len() as f64;
        if o.len() >= 2 && other.contains(&orig[..2]) { self.contains_first2 += 1; }
    }
    fn row(&self) -> String {
        let n = self.n as f64;
        format!("first {:5.1}%  last {:5.1}%  same-position {:5.1}%  shared-letters {:5.1}%  contains-first-2 {:5.1}%",
            100.0 * self.first as f64 / n, 100.0 * self.last as f64 / n, 100.0 * self.aligned / n, 100.0 * self.shared / n, 100.0 * self.contains_first2 as f64 / n)
    }
}

fn main() {
    let words = ["i", "im just better", "raining", "anna", "catsanddogs", "hello world", "i love you", "bitch", "the cube", "babel"];
    let mut seed = 0x9E3779B97F4A7C15u64;
    let (mut mir_all, mut rnd_all) = (Stat::default(), Stat::default());
    for w in words {
        let Ok(a) = inscribe(w) else { println!("{w:?}: does not fit"); continue };
        let c = cube_at(a);
        let mut seen = vec![a];
        let (mut mir, mut rnd) = (Stat::default(), Stat::default());
        let mut samples = Vec::new();
        for base in [c, c.inverse()] {
            for k in 0..48 {
                let t = address_of(&conjugate(&base, k));
                if seen.contains(&t) { continue; }
                seen.push(t);
                let sp = read_inscription(t);
                if samples.len() < 6 { samples.push(sp.clone()); }
                mir.add(w, &sp);
                mir_all.add(w, &sp);
            }
        }
        for _ in 0..mir.n.max(1) * 50 {
            let sp = read_inscription(rand_addr(&mut seed));
            rnd.add(w, &sp);
            rnd_all.add(w, &sp);
        }
        println!("\n{w:?} = Cube {a}  ({} related cubes)", mir.n);
        println!("  mirrors: {}", mir.row());
        println!("  random : {}", rnd.row());
        println!("  e.g.   : {}", samples.iter().map(|s| format!("{s:?}")).collect::<Vec<_>>().join("  "));
    }
    println!("\nALL mirrors: {}\nALL random : {}", mir_all.row(), rnd_all.row());
}
