//! Words to cubes, two ways.
//!
//! Fingerprint (one-way): address = SHA-256(utf-8 bytes of the text) mod N. Anyone can check it
//! with `sha256sum`; nobody can walk it back.
//!
//! Inscription (readable): the text is read as a bijective base-32 numeral over
//! "abcdefghijklmnopqrstuvwxyz .,'!?" (digit values 1..32), and the numeral is passed through a
//! fixed keyed permutation of [0, N) (a Feistel network with cycle-walking on [1, N); 0 stays put).
//! Every string of up to 13 characters has exactly one cube, a 14-character string has one if its
//! numeral is below N, the empty string is Cube #0 (solved), and every address reads back as
//! exactly one string of at most 14 characters. Short words land on big, arbitrary-looking numbers.

use crate::rank::N;

pub const ALPHABET: &str = "abcdefghijklmnopqrstuvwxyz .,'!?";
/// Every string this long or shorter is inscribable.
pub const MAX_INSCRIPTION: usize = 13;
/// The longest inscription: some (not all) 14-character strings fit below N.
pub const LONGEST_INSCRIPTION: usize = 14;

/// Fingerprint address of a phrase.
pub fn fingerprint(text: &str) -> u128 {
    let h = sha256(text.as_bytes());
    let mut r: u128 = 0;
    for b in h {
        r = ((r << 8) | b as u128) % N;
    }
    r
}

/// Normalise free text toward the inscription alphabet (lowercase, curly quotes to straight).
pub fn normalise_inscription(text: &str) -> String {
    text.chars()
        .flat_map(|c| c.to_lowercase())
        .map(|c| match c {
            '’' | '‘' | '`' => '\'',
            c => c,
        })
        .collect()
}

#[derive(Debug, PartialEq)]
pub enum InscriptionError {
    BadChar(char),
    TooLong,
}

/// The address an inscription is written at.
pub fn inscribe(text: &str) -> Result<u128, InscriptionError> {
    numeral(text).map(scatter)
}

/// The inscription carried by an address (every address has exactly one, at most 14 long).
pub fn read_inscription(addr: u128) -> String {
    spell(gather(addr))
}

/// The bare bijective base-32 numeral of a string (before scattering).
pub fn numeral(text: &str) -> Result<u128, InscriptionError> {
    let mut v: u128 = 0;
    for c in text.chars() {
        let d = ALPHABET.chars().position(|a| a == c).ok_or(InscriptionError::BadChar(c))? as u128 + 1;
        v = v.checked_mul(32).and_then(|x| x.checked_add(d)).ok_or(InscriptionError::TooLong)?;
        if v >= N {
            return Err(InscriptionError::TooLong);
        }
    }
    Ok(v)
}

/// The string whose bare numeral is `addr`.
pub fn spell(mut addr: u128) -> String {
    let alphabet: Vec<char> = ALPHABET.chars().collect();
    let mut out = Vec::new();
    while addr > 0 {
        let d = (addr - 1) % 32;
        out.push(alphabet[d as usize]);
        addr = (addr - 1) / 32;
    }
    out.reverse();
    out.into_iter().collect()
}

// ---------- Scatter: a keyed permutation of [0, N) that fixes 0 ----------
// x in [1, N) is shifted to [0, N - 1), run through a balanced 8-round Feistel network on 66-bit
// blocks (two 33-bit halves), cycle-walked back inside [0, N - 1), and shifted back up.
// Same construction as rank.rs, different keys: the first 64 bits of the fractional parts of the
// cube roots of the first 8 primes (SHA-512's first round constants).

const HALF_BITS: u32 = 33;
const HALF_MASK: u64 = (1 << HALF_BITS) - 1;
const M: u128 = N - 1;
const KEYS: [u64; 8] = [
    0x428a2f98d728ae22, 0x7137449123ef65cd, 0xb5c0fbcfec4d3b2f, 0xe9b5dba58189dbbc,
    0x3956c25bf348b538, 0x59f111f1b605d019, 0x923f82a4af194f9b, 0xab1c5ed5da6d8118,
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
        if x < M {
            return x;
        }
    }
}

/// numeral -> address (0 stays 0)
pub fn scatter(x: u128) -> u128 {
    assert!(x < N);
    if x == 0 { 0 } else { walk(x - 1, forward) + 1 }
}

/// address -> numeral
pub fn gather(a: u128) -> u128 {
    assert!(a < N);
    if a == 0 { 0 } else { walk(a - 1, backward) + 1 }
}

// ---------- SHA-256 (FIPS 180-4), dependency-free ----------
const K: [u32; 64] = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

pub fn sha256(data: &[u8]) -> [u8; 32] {
    let mut h: [u32; 8] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    let mut msg = data.to_vec();
    let bitlen = (data.len() as u64).wrapping_mul(8);
    msg.push(0x80);
    while msg.len() % 64 != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bitlen.to_be_bytes());
    for chunk in msg.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([chunk[4 * i], chunk[4 * i + 1], chunk[4 * i + 2], chunk[4 * i + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let mut v = h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7].wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [t1.wrapping_add(t2), v[0], v[1], v[2], v[3].wrapping_add(t1), v[4], v[5], v[6]];
        }
        for i in 0..8 {
            h[i] = h[i].wrapping_add(v[i]);
        }
    }
    let mut out = [0u8; 32];
    for i in 0..8 {
        out[4 * i..4 * i + 4].copy_from_slice(&h[i].to_be_bytes());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hex(b: &[u8]) -> String {
        b.iter().map(|x| format!("{x:02x}")).collect()
    }

    #[test]
    fn sha256_vectors() {
        assert_eq!(hex(&sha256(b"")), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
        assert_eq!(hex(&sha256(b"abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        assert_eq!(hex(&sha256(&[b'a'; 1000])), "41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3");
    }

    #[test]
    fn inscription_roundtrip() {
        for s in ["", "a", "cat", "anna", "hello, world!", "?????????????", "zzzzzzzzzzzzz", "i love you.", "it's you"] {
            let a = inscribe(s).unwrap();
            assert!(a < N);
            assert_eq!(read_inscription(a), s);
        }
        assert_eq!(inscribe(""), Ok(0));
        assert_eq!(inscribe("abcdefghijklmn").is_err() || inscribe("abcdefghijklmn").unwrap() < N, true);
        assert_eq!(inscribe("Cat"), Err(InscriptionError::BadChar('C')));
        assert_eq!(inscribe("??????????????"), Err(InscriptionError::TooLong));
    }

    #[test]
    fn every_address_reads_back() {
        for a in [0u128, 1, 2, 31, 32, 33, 1023, 1024, 1056, N - 3, N - 2, N - 1, N / 3] {
            let t = read_inscription(a);
            assert!(t.chars().count() <= LONGEST_INSCRIPTION);
            assert_eq!(inscribe(&t), Ok(a));
            assert_eq!(scatter(gather(a)), a);
            assert_eq!(gather(scatter(a)), a);
        }
        let mut x: u64 = 0x5eed;
        for _ in 0..2000 {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            let a = (((x as u128) << 64) | x.rotate_left(29) as u128) % N;
            assert_eq!(inscribe(&read_inscription(a)), Ok(a));
        }
    }

    #[test]
    fn short_words_land_far() {
        assert_eq!(scatter(0), 0);
        assert_eq!(numeral("anna"), Ok(47_553));
        for s in ["a", "b", "?", "anna"] {
            assert!(inscribe(s).unwrap() > 1_000_000_000_000, "{s}");
        }
    }

    #[test]
    fn fingerprints_spread() {
        assert_ne!(fingerprint("cat"), fingerprint("cats"));
        assert!(fingerprint("cat") < N);
    }
}
