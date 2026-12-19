//! The cube as a hiding place.
//!
//!   cargo run --release --example secret -- <sentences.txt>
//!
//! 1. Warden test. Can someone who looks at cubes, without the key, tell message cubes from
//!    uniformly random cubes (as in competition scrambles)? Compare simple visible features
//!    with a two-sample chi-square: message cubes, random cubes, and, to show the test has
//!    teeth, cubes made by k random turns from solved.
//! 2. One-time pad. With a secret uniform key K in [0, N), the cube at (x + K) mod N carries x
//!    with perfect secrecy, and for any cover text t that fits, K' = (cube - x(t)) mod N opens
//!    the same cube as t. Shown on an example.
use babel::cube::{moves, Cube, SOLVED};
use babel::facelets::to_facelets;
use babel::rank::{address_of, cube_at, N};
use babel::text::{inscribe, normalise_inscription, numeral, read_inscription, spell};

fn features(c: &Cube) -> [usize; 4] {
    let corners_home = (0..8).filter(|&i| c.cp[i] as usize == i && c.co[i] == 0).count();
    let edges_home = (0..12).filter(|&i| c.ep[i] as usize == i && c.eo[i] == 0).count();
    let f = to_facelets(c);
    // stickers matching their face's centre; adjacent same-colour pairs on faces
    let mut centre = 0;
    let mut pairs = 0;
    for face in 0..6 {
        let s = &f[face * 9..face * 9 + 9];
        centre += s.iter().filter(|&&x| x == s[4]).count() - 1;
        for r in 0..3 { for k in 0..2 { if s[r * 3 + k] == s[r * 3 + k + 1] { pairs += 1; } if s[k * 3 + r] == s[(k + 1) * 3 + r] { pairs += 1; } } }
    }
    [corners_home, edges_home, centre, pairs]
}

fn hist(cs: &[Cube], k: usize, bins: usize) -> Vec<f64> {
    let mut h = vec![0.0; bins];
    for c in cs { h[features(c)[k].min(bins - 1)] += 1.0; }
    h
}

/// Two-sample chi-square over bins with enough counts; returns (statistic, degrees of freedom).
fn chi2(a: &[f64], b: &[f64]) -> (f64, usize) {
    let (na, nb): (f64, f64) = (a.iter().sum(), b.iter().sum());
    let (mut x, mut d) = (0.0f64, 0usize);
    // merge sparse bins
    let (mut sa, mut sb) = (0.0, 0.0);
    for i in 0..a.len() {
        sa += a[i]; sb += b[i];
        if sa + sb >= 40.0 || i == a.len() - 1 {
            let e = sa + sb;
            let (ea, eb) = (e * na / (na + nb), e * nb / (na + nb));
            if ea > 0.0 && eb > 0.0 { x += (sa - ea).powi(2) / ea + (sb - eb).powi(2) / eb; d += 1; }
            sa = 0.0; sb = 0.0;
        }
    }
    (x, d.saturating_sub(1))
}

fn main() {
    let path = std::env::args().nth(1).expect("usage: secret <sentences.txt>");
    let text = std::fs::read_to_string(path).unwrap();
    let msgs: Vec<Cube> = text.lines().map(|l| normalise_inscription(l.trim()))
        .filter_map(|t| inscribe(&t).ok()).take(20_000).map(cube_at).collect();
    let n = msgs.len();
    let mut x: u64 = 0x1234_5678_9abc_def1;
    let mut rnd = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; x };
    let mut uniform = Vec::new();
    for _ in 0..n { let a = ((rnd() as u128) << 64 | rnd() as u128) % N; uniform.push(cube_at(a)); }
    let turns = |k: usize, rnd: &mut dyn FnMut() -> u64| -> Vec<Cube> {
        (0..n).map(|_| {
            let mut c = SOLVED; let mut last = 99;
            for _ in 0..k { let mut m; loop { m = (rnd() % 18) as usize; if m / 3 != last { break; } } last = m / 3; c = c.mul(&moves()[m]); }
            c
        }).collect()
    };
    let names = ["corners home", "edges home", "stickers matching centre", "same-colour neighbour pairs"];
    let bins = [9, 13, 49, 73];
    println!("WARDEN TEST: {n} message cubes (public scatter) vs {n} uniform random cubes");
    println!("chi-square (dof); 99.9% critical value is about dof + 3.1 sqrt(2 dof)");
    for k in 0..4 {
        let (c, d) = chi2(&hist(&msgs, k, bins[k]), &hist(&uniform, k, bins[k]));
        let mean = |cs: &[Cube]| cs.iter().map(|c| features(c)[k] as f64).sum::<f64>() / cs.len() as f64;
        println!("  {:<28} messages mean {:6.3}, uniform mean {:6.3}, chi2 {:8.2} ({d})", names[k], mean(&msgs), mean(&uniform), c);
    }
    for k in [5usize, 10, 15, 20, 25, 30] {
        let t = turns(k, &mut rnd);
        let (c, d) = chi2(&hist(&t, 3, 73), &hist(&uniform, 3, 73));
        let (c2, d2) = chi2(&hist(&t, 2, 49), &hist(&uniform, 2, 49));
        println!("  {k:>2} random turns vs uniform: neighbour pairs chi2 {c:10.2} ({d}), centre matches chi2 {c2:10.2} ({d2})");
    }

    // one-time pad and deniability
    println!("\nONE-TIME PAD");
    let secret = "meet me at the old bridge";
    let x = numeral(secret).unwrap();
    let k = ((rnd() as u128) << 64 | rnd() as u128) % N;
    let cube_number = (x + k) % N;
    println!("  secret {secret:?}, number {x}");
    println!("  key {k}");
    println!("  cube {cube_number}; read without the key it says {:?}", spell(cube_number));
    let cover = "happy birthday mom!";
    let k2 = (cube_number + N - numeral(cover).unwrap()) % N;
    println!("  a second key {k2} opens the same cube as {:?}", spell((cube_number + N - k2) % N));
    println!("  check: real key opens {:?}", spell((cube_number + N - k) % N));
    // sanity: the public reading of a message cube is its text
    let a = inscribe(secret).unwrap();
    assert_eq!(read_inscription(address_of(&cube_at(a))), secret);
}
