//! Words to cubes, two ways.
//!
//! Fingerprint (one-way): address = SHA-256(utf-8 bytes of the text) mod N. Anyone can check it
//! with `sha256sum`; nobody can walk it back.
//!
//! Inscription (readable): any printable ASCII text. Every text has exactly one number and every
//! number reads back as exactly one text. Numbers [0, F) hold every text of up to 9 characters,
//! in plain base 95, so any 9 characters always fit. Numbers [F, N) hold texts of 10 or more
//! characters, arithmetic-coded with a letter model (model.bin, built by scripts/build-model.mjs):
//! common English is cheap, odd strings cost more. Inside [F, N) the first 10 characters are
//! always there; after that, every step gives "the text ends here" exactly one number and splits
//! the rest between the 95 characters by their weights. The number is then passed through a fixed
//! keyed permutation of [0, N) (a Feistel network with cycle-walking on [1, N); 0 stays put), so
//! the empty text is Cube #0.

use crate::rank::N;
use std::sync::OnceLock;

pub const SYMBOLS: usize = 95; // ' ' (32) to '~' (126)
/// Any text this long or shorter always fits.
pub const ALWAYS_FITS: usize = 9;
/// How many numbers hold the texts of up to 9 characters: 95^0 + ... + 95^9.
pub const F: u128 = 636_954_190_679_126_496;
const CLASSES: usize = 31;
const START: usize = 30;

struct Model {
    buckets: u32,
    keep: usize,
    order: [u8; SYMBOLS],
    pos: [u8; SYMBOLS],
    base: &'static [u8],
    word: &'static [u8],
}

fn model() -> &'static Model {
    static M: OnceLock<Model> = OnceLock::new();
    M.get_or_init(|| {
        // Research builds can measure another model file; the shipped model is the default.
        let b: &'static [u8] = match std::env::var("BABEL_RESEARCH_MODEL") {
            Ok(p) => Box::leak(std::fs::read(p).expect("BABEL_RESEARCH_MODEL").into_boxed_slice()),
            Err(_) => include_bytes!("model.bin"),
        };
        assert_eq!(&b[0..4], b"SBM1", "model.bin: wrong format");
        let buckets = u32::from_le_bytes([b[4], b[5], b[6], b[7]]);
        let keep = b[8] as usize;
        let mut order = [0u8; SYMBOLS];
        order.copy_from_slice(&b[9..9 + SYMBOLS]);
        let mut pos = [0u8; SYMBOLS];
        for (i, &s) in order.iter().enumerate() {
            pos[s as usize] = i as u8;
        }
        let base_at = 9 + SYMBOLS;
        let word_at = base_at + CLASSES * CLASSES * SYMBOLS;
        assert_eq!(b.len(), word_at + buckets as usize * keep * 2, "model.bin: wrong size");
        Model { buckets, keep, order, pos, base: &b[base_at..word_at], word: &b[word_at..] }
    })
}

fn class(c: u8) -> usize {
    match c {
        b'a'..=b'z' => (c - b'a') as usize,
        b'A'..=b'Z' => (c - b'A') as usize,
        b' ' => 26,
        b'0'..=b'9' => 27,
        b'.' | b'!' | b'?' => 28,
        _ => 29,
    }
}

#[inline]
fn weight(code: u8) -> u128 {
    (8 + (code & 7) as u128) << (code >> 3)
}

/// What the model knows at one point of the text.
#[derive(Clone, Copy)]
struct Context {
    a: usize,
    b: usize,
    word: u32, // hash of the letters of the current word (0 between words)
    prev: u32, // hash of the previous word
}

impl Context {
    fn new() -> Self {
        Context { a: START, b: START, word: 0, prev: 0 }
    }
    fn push(&mut self, c: u8) {
        self.a = self.b;
        self.b = class(c);
        if c.is_ascii_alphabetic() {
            self.word = (self.word ^ (c | 32) as u32).wrapping_mul(16_777_619).wrapping_add(1);
        } else {
            if self.word != 0 {
                self.prev = self.word;
            }
            self.word = 0;
        }
    }
    /// Cumulative weights in coding order: cum[i] = weight of the first i characters of `order`.
    fn row(&self) -> [u128; SYMBOLS + 1] {
        let m = model();
        let mut w = [0u128; SYMBOLS];
        let off = (self.a * CLASSES + self.b) * SYMBOLS;
        for s in 0..SYMBOLS {
            w[s] = weight(m.base[off + s]);
        }
        let x = if self.word == 0 && self.b == 26 {
            self.prev.wrapping_mul(7).wrapping_add(12_345)
        } else {
            self.word.wrapping_mul(31).wrapping_add((self.a * 961 + self.b) as u32)
        };
        let k = (x.wrapping_mul(0x9E37_79B1) % m.buckets) as usize;
        for j in 0..m.keep {
            let at = (k * m.keep + j) * 2;
            let s = m.word[at];
            if s != 255 {
                w[s as usize] = weight(m.word[at + 1]);
            }
        }
        // No character may take more than 80% of the row, so a number never spells more than
        // about 200 characters.
        let mut top = 0;
        for s in 1..SYMBOLS {
            if w[s] > w[top] {
                top = s;
            }
        }
        let rest: u128 = w.iter().sum::<u128>() - w[top];
        if w[top] > 4 * rest {
            w[top] = 4 * rest;
        }
        let mut cum = [0u128; SYMBOLS + 1];
        for i in 0..SYMBOLS {
            cum[i + 1] = cum[i] + w[m.order[i] as usize];
        }
        cum
    }
}

/// Where coding position p starts inside a range of `size` numbers. Before the tenth character
/// the text cannot end, so the whole range goes to characters; after it, number 0 of the range
/// means "the text ends here".
#[inline]
fn split(size: u128, cum: &[u128; SYMBOLS + 1], p: usize, may_end: bool) -> u128 {
    if may_end {
        1 + (size - 1) * cum[p] / cum[SYMBOLS]
    } else {
        size * cum[p] / cum[SYMBOLS]
    }
}

/// Fingerprint address of a phrase.
pub fn fingerprint(text: &str) -> u128 {
    let h = sha256(text.as_bytes());
    let mut r: u128 = 0;
    for b in h {
        r = ((r << 8) | b as u128) % N;
    }
    r
}

/// Tidy free text toward printable ASCII (curly quotes to straight, dashes to '-', no-break
/// space to space).
pub fn normalise_inscription(text: &str) -> String {
    text.chars()
        .map(|c| match c {
            '\u{2019}' | '\u{2018}' => '\'',
            '\u{201C}' | '\u{201D}' => '"',
            '\u{2014}' | '\u{2013}' => '-',
            '\u{00A0}' => ' ',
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

/// The inscription carried by an address (every address has exactly one).
pub fn read_inscription(addr: u128) -> String {
    spell(gather(addr))
}

fn symbols(text: &str) -> Result<Vec<u8>, InscriptionError> {
    text.chars()
        .map(|ch| if (' '..='~').contains(&ch) { Ok(ch as u8) } else { Err(InscriptionError::BadChar(ch)) })
        .collect()
}

/// How full a cube the text makes by the letter model, in bits out of about 65.2 (more than
/// that means it does not fit, unless it is 9 characters or fewer).
pub fn cost(text: &str) -> Result<f64, InscriptionError> {
    let mut ctx = Context::new();
    let mut bits = 0.0;
    for c in symbols(text)? {
        let cum = ctx.row();
        let p = model().pos[(c - 32) as usize] as usize;
        bits += (cum[SYMBOLS] as f64 / (cum[p + 1] - cum[p]) as f64).log2();
        ctx.push(c);
    }
    Ok(bits)
}

/// For measurement only: the width of the interval a long text (10 or more characters) leaves
/// after its last character, out of N - F at the start. The bits it really used are
/// log2((N - F) / width).
pub fn final_width(text: &str) -> Result<u128, InscriptionError> {
    let cs = symbols(text)?;
    let mut size = N - F;
    let mut ctx = Context::new();
    for (i, &c) in cs.iter().enumerate() {
        let cum = ctx.row();
        let p = model().pos[(c - 32) as usize] as usize;
        let may_end = i > ALWAYS_FITS;
        let (from, to) = (split(size, &cum, p, may_end), split(size, &cum, p + 1, may_end));
        if to == from {
            return Err(InscriptionError::TooLong);
        }
        size = to - from;
        ctx.push(c);
    }
    Ok(size)
}

/// For measurement only: the model's probability of each character after `prefix`, indexed by
/// ASCII code - 32.
pub fn next_probs(prefix: &str) -> Result<[f64; SYMBOLS], InscriptionError> {
    let mut ctx = Context::new();
    for c in symbols(prefix)? {
        ctx.push(c);
    }
    let cum = ctx.row();
    let tot = cum[SYMBOLS] as f64;
    let mut out = [0.0; SYMBOLS];
    for s in 0..SYMBOLS {
        let p = model().pos[s] as usize;
        out[s] = (cum[p + 1] - cum[p]) as f64 / tot;
    }
    Ok(out)
}

/// The bare number of a text (before scattering).
pub fn numeral(text: &str) -> Result<u128, InscriptionError> {
    let cs = symbols(text)?;
    if cs.len() <= ALWAYS_FITS {
        return Ok(cs.iter().fold(0u128, |v, &c| v * 95 + (c - 31) as u128));
    }
    let (mut lo, mut size) = (F, N - F);
    let mut ctx = Context::new();
    for (i, &c) in cs.iter().enumerate() {
        let cum = ctx.row();
        let p = model().pos[(c - 32) as usize] as usize;
        let may_end = i > ALWAYS_FITS;
        let (from, to) = (split(size, &cum, p, may_end), split(size, &cum, p + 1, may_end));
        if to == from {
            return Err(InscriptionError::TooLong);
        }
        lo += from;
        size = to - from;
        ctx.push(c);
    }
    Ok(lo)
}

/// The text whose bare number is `n`.
pub fn spell(n: u128) -> String {
    let mut out = Vec::new();
    if n < F {
        let mut v = n;
        while v > 0 {
            out.push(((v - 1) % 95) as u8 + 32);
            v = (v - 1) / 95;
        }
        out.reverse();
        return String::from_utf8(out).unwrap();
    }
    let m = model();
    let (mut lo, mut size) = (F, N - F);
    let mut ctx = Context::new();
    loop {
        let may_end = out.len() > ALWAYS_FITS;
        if may_end && n == lo {
            break;
        }
        let cum = ctx.row();
        let off = n - lo;
        // the last coding position whose range starts at or before n
        let (mut l, mut h) = (0usize, SYMBOLS);
        while h - l > 1 {
            let mid = (l + h) / 2;
            if split(size, &cum, mid, may_end) <= off { l = mid } else { h = mid }
        }
        let (from, to) = (split(size, &cum, l, may_end), split(size, &cum, l + 1, may_end));
        let c = m.order[l] + 32;
        out.push(c);
        lo += from;
        size = to - from;
        ctx.push(c);
    }
    String::from_utf8(out).unwrap()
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
        for s in ["", "a", "cat", "anna", "qzxj vkpw", "~~~~~~~~~", "hello, world!", "I love you.", "it's you",
                  "see you at 9pm", "Hi! how are you?", "i love you so much", "happy birthday mom!"] {
            let a = inscribe(s).unwrap_or_else(|e| panic!("{s:?} {e:?}"));
            assert!(a < N);
            assert_eq!(read_inscription(a), s);
        }
        assert_eq!(inscribe(""), Ok(0));
        assert_eq!(inscribe("caf\u{e9}"), Err(InscriptionError::BadChar('\u{e9}')));
        assert_eq!(inscribe(&"q~".repeat(20)), Err(InscriptionError::TooLong));
    }

    #[test]
    fn f_counts_short_texts() {
        let mut f = 0u128;
        let mut p = 1u128;
        for _ in 0..=ALWAYS_FITS {
            f += p;
            p *= 95;
        }
        assert_eq!(f, F);
        assert_eq!(spell(F - 1), "~".repeat(9));
        assert_eq!(numeral(&"~".repeat(9)), Ok(F - 1));
        assert!(spell(F).len() >= 10);
    }

    #[test]
    fn every_address_reads_back() {
        for a in [0u128, 1, 2, 94, 95, 96, F - 2, F - 1, F, F + 1, N - 3, N - 2, N - 1, N / 3] {
            let t = read_inscription(a);
            assert_eq!(inscribe(&t), Ok(a), "{a} {t:?}");
            assert_eq!(spell(numeral(&t).unwrap()), t);
        }
        for n in [F, F + 1, F + 2, N - 2, N - 1] {
            assert_eq!(numeral(&spell(n)), Ok(n));
        }
        let mut x: u64 = 0x5eed;
        let mut longest = 0;
        for _ in 0..20000 {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            let a = (((x as u128) << 64) | x.rotate_left(29) as u128) % N;
            let t = read_inscription(a);
            longest = longest.max(t.len());
            assert_eq!(inscribe(&t), Ok(a), "{t:?}");
        }
        assert!(longest <= 210);
    }

    #[test]
    fn cost_grows() {
        assert_eq!(cost(""), Ok(0.0));
        let (a, b) = (cost("i love").unwrap(), cost("i love you").unwrap());
        assert!(0.0 < a && a < b && b < 65.0);
    }

    #[test]
    fn short_words_land_far() {
        assert_eq!(scatter(0), 0);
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
