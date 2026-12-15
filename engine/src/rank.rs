//! Exact bijection between legal cube states and [0, N), N = 8! * 12!/2 * 3^7 * 2^11,
//! plus the fixed-seed format-preserving Feistel permutation from raw index to archive address.
//!
//! raw = ((cornerPermRank * 239500800 + edgePermRank/2) * 2187 + twist) * 2048 + flip
//!
//! Only half the edge permutations are legal for a given corner permutation (their parities must
//! agree). In the Lehmer code, the second-to-last digit is the only one with odd weight, so it
//! alone decides parity: dropping it indexes the legal half with no gaps, and unranking restores
//! it from the corner parity.

use crate::cube::{parity, Cube};

pub const N: u128 = 43_252_003_274_489_856_000;
pub const N_CP: u128 = 40320;
pub const N_EP_HALF: u128 = 239_500_800;
pub const N_CO: u128 = 2187;
pub const N_EO: u128 = 2048;

const FACT: [u64; 13] = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800, 479001600];

pub fn lehmer_rank(p: &[u8]) -> u64 {
    let n = p.len();
    let mut r = 0u64;
    for i in 0..n {
        let smaller = p[i + 1..].iter().filter(|&&x| x < p[i]).count() as u64;
        r += smaller * FACT[n - 1 - i];
    }
    r
}

fn lehmer_digits(mut rank: u64, n: usize) -> Vec<u8> {
    (0..n)
        .map(|i| {
            let f = FACT[n - 1 - i];
            let d = rank / f;
            rank -= d * f;
            d as u8
        })
        .collect()
}

fn perm_from_digits(d: &[u8]) -> Vec<u8> {
    let mut pool: Vec<u8> = (0..d.len() as u8).collect();
    d.iter().map(|&x| pool.remove(x as usize)).collect()
}

pub fn lehmer_unrank(rank: u64, n: usize) -> Vec<u8> {
    perm_from_digits(&lehmer_digits(rank, n))
}

pub fn rank(c: &Cube) -> u128 {
    let cpr = lehmer_rank(&c.cp) as u128;
    let eph = (lehmer_rank(&c.ep) / 2) as u128;
    let twist = c.co[..7].iter().fold(0u128, |t, &x| t * 3 + x as u128);
    let flip = c.eo[..11].iter().fold(0u128, |t, &x| t * 2 + x as u128);
    ((cpr * N_EP_HALF + eph) * N_CO + twist) * N_EO + flip
}

pub fn unrank(mut k: u128) -> Cube {
    assert!(k < N, "index outside the archive");
    let flip = (k % N_EO) as u32;
    k /= N_EO;
    let twist = (k % N_CO) as u32;
    k /= N_CO;
    let eph = (k % N_EP_HALF) as u64;
    k /= N_EP_HALF;
    let cpr = k as u64;

    let mut c = crate::cube::SOLVED;
    c.cp.copy_from_slice(&lehmer_unrank(cpr, 8));
    let par = parity(&c.cp);
    let mut d = lehmer_digits(eph * 2, 12);
    let s: u32 = d[..10].iter().map(|&x| x as u32).sum();
    d[10] = ((s & 1) as u8) ^ par;
    d[11] = 0;
    c.ep.copy_from_slice(&perm_from_digits(&d));

    let (mut t, mut ts) = (twist, 0u32);
    for i in (0..7).rev() {
        c.co[i] = (t % 3) as u8;
        ts += c.co[i] as u32;
        t /= 3;
    }
    c.co[7] = ((3 - ts % 3) % 3) as u8;
    let (mut fl, mut fs) = (flip, 0u32);
    for i in (0..11).rev() {
        c.eo[i] = (fl & 1) as u8;
        fs += c.eo[i] as u32;
        fl >>= 1;
    }
    c.eo[11] = (fs & 1) as u8;
    c
}

// ---------- Feistel ----------
// Balanced 8-round Feistel network on 66-bit blocks (two 33-bit halves) with cycle-walking to stay
// inside [0, N). Composed with the transposition that sends Solved (raw 0) to address 0.
// Round keys: first 64 bits of the fractional parts of the square roots of the first 8 primes.

const HALF_BITS: u32 = 33;
const HALF_MASK: u64 = (1 << HALF_BITS) - 1;
const KEYS: [u64; 8] = [
    0x6a09e667f3bcc908, 0xbb67ae8584caa73b, 0x3c6ef372fe94f82b, 0xa54ff53a5f1d36f1,
    0x510e527fade682d1, 0x9b05688c2b3e6c1f, 0x1f83d9abfb41bd6b, 0x5be0cd19137e2179,
];

#[inline]
fn mix(x: u64, key: u64) -> u64 {
    let mut z = (x ^ key).wrapping_add(0x9e3779b97f4a7c15);
    z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
    z ^= z >> 31;
    z & HALF_MASK
}

fn forward(x: u128) -> u128 {
    let (mut l, mut r) = ((x >> HALF_BITS) as u64, (x as u64) & HALF_MASK);
    for k in KEYS {
        let nl = r;
        r = l ^ mix(r, k);
        l = nl;
    }
    ((l as u128) << HALF_BITS) | r as u128
}

fn backward(y: u128) -> u128 {
    let (mut l, mut r) = ((y >> HALF_BITS) as u64, (y as u64) & HALF_MASK);
    for k in KEYS.iter().rev() {
        let pr = l;
        l = r ^ mix(l, *k);
        r = pr;
    }
    ((l as u128) << HALF_BITS) | r as u128
}

fn walk(mut x: u128, step: fn(u128) -> u128) -> u128 {
    loop {
        x = step(x);
        if x < N {
            return x;
        }
    }
}

fn z() -> (u128, u128) {
    use std::sync::OnceLock;
    static Z: OnceLock<(u128, u128)> = OnceLock::new();
    *Z.get_or_init(|| (walk(0, forward), walk(0, backward)))
}

/// raw index -> archive address
pub fn encrypt(raw: u128) -> u128 {
    assert!(raw < N);
    let (z, zpre) = z();
    if raw == 0 {
        0
    } else if raw == zpre {
        z
    } else {
        walk(raw, forward)
    }
}

/// archive address -> raw index
pub fn decrypt(addr: u128) -> u128 {
    assert!(addr < N);
    let (z, zpre) = z();
    if addr == 0 {
        0
    } else if addr == z {
        zpre
    } else {
        walk(addr, backward)
    }
}

pub fn address_of(c: &Cube) -> u128 {
    encrypt(rank(c))
}

pub fn cube_at(addr: u128) -> Cube {
    unrank(decrypt(addr))
}

pub fn format_address(a: u128) -> String {
    let s = a.to_string();
    let mut out = String::new();
    for (i, ch) in s.chars().enumerate() {
        if i > 0 && (s.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(ch);
    }
    out
}

pub fn parse_address(text: &str) -> Option<u128> {
    let digits: String = text.chars().filter(|c| !matches!(c, ' ' | ',' | '_' | '.' | '#' | '\u{2009}' | '\u{202f}')).collect();
    if digits.is_empty() || !digits.chars().all(|c| c.is_ascii_digit()) || digits.len() > 20 {
        return None;
    }
    digits.parse::<u128>().ok().filter(|&v| v < N)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cube::{parse_moves, SOLVED};

    #[test]
    fn n_is_the_product() {
        assert_eq!(N, N_CP * N_EP_HALF * N_CO * N_EO);
    }

    #[test]
    fn solved_is_zero() {
        assert_eq!(rank(&SOLVED), 0);
        assert_eq!(unrank(0), SOLVED);
        assert_eq!(address_of(&SOLVED), 0);
        assert_eq!(cube_at(0), SOLVED);
    }

    #[test]
    fn extremes() {
        for k in [0, 1, 2, 2047, 2048, N / 2, N - 2, N - 1] {
            let c = unrank(k);
            assert!(c.verify().is_ok());
            assert_eq!(rank(&c), k);
            assert_eq!(decrypt(encrypt(k)), k);
        }
    }

    #[test]
    fn superflip_roundtrip() {
        let sf = Cube::from_moves(&parse_moves("U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2").unwrap());
        assert!(sf.eo.iter().all(|&x| x == 1) && sf.co.iter().all(|&x| x == 0));
        assert_eq!(cube_at(address_of(&sf)), sf);
    }

    #[test]
    fn address_format() {
        assert_eq!(format_address(43252003274489855999), "43,252,003,274,489,855,999");
        assert_eq!(parse_address("43,252,003,274,489,855,999"), Some(N - 1));
        assert_eq!(parse_address("43252003274489856000"), None);
    }
}
