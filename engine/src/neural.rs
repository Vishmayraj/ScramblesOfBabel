//! The site's text coder: an exact bijection between texts and cube numbers, priced by a small
//! recurrent network (a one-layer GRU, 256 hidden units) in integer arithmetic only.
//!
//! The model is int8 weights with power-of-two scales, a Q12 hidden state, and sigmoid / tanh /
//! exp tables stored in the file (gru.sbn, SBN1 format from paper/scripts/export-char.py). Every
//! step is integer arithmetic with floor shifts, so every program that follows these rules gets
//! the same weights, and src/engine/gru.js matches this file bit for bit. The length split, cuts,
//! "ends here" number and cap are those of text.rs, so the same proof makes it a bijection on
//! [0, N). text.rs keeps the earlier letter-table coder for the paper's measurements.
use crate::rank::N;
use crate::text::{gather, scatter, InscriptionError, F};
use std::sync::OnceLock;

pub const K: usize = 9; // any 9 characters fit, as for the letter model
pub const SYM: usize = 95;

pub struct Net {
    pub v: usize, pub e: usize, pub h: usize,
    pub emb: Vec<i8>, pub s_emb: u32,
    pub wih: Vec<i8>, pub s_ih: u32,
    pub whh: Vec<i8>, pub s_hh: u32,
    pub wo: Vec<i8>, pub s_o: u32,
    pub bih: Vec<i64>, pub bhh: Vec<i64>, pub bo: Vec<i64>,
    pub sig: Vec<i64>, pub tanh: Vec<i64>, pub exp: Vec<i64>,
}

impl Net {
/// Read a model in the SBN1 format written by paper/scripts/export-char.py.
pub fn from_bytes(b: &[u8]) -> Net {
    assert_eq!(&b[0..4], b"SBN1");
    let u16at = |i: usize| u16::from_le_bytes([b[i], b[i + 1]]) as usize;
    let (v, e, h) = (u16at(4), u16at(6), u16at(8));
    let mut at = 10;
    let mut mat = |n: usize| { let s = b[at] as u32; let m: Vec<i8> = b[at + 1..at + 1 + n].iter().map(|&x| x as i8).collect(); at += 1 + n; (s, m) };
    let (s_emb, emb) = mat(v * e);
    let (s_ih, wih) = mat(3 * h * e);
    let (s_hh, whh) = mat(3 * h * h);
    let (s_o, wo) = mat(v * h);
    let mut ints = |n: usize| { let r: Vec<i64> = (0..n).map(|k| i32::from_le_bytes(b[at + 4 * k..at + 4 * k + 4].try_into().unwrap()) as i64).collect(); at += 4 * n; r };
    let bih = ints(3 * h); let bhh = ints(3 * h); let bo = ints(v);
    let sig = ints(4096); let tanh = ints(4096); let exp = ints(4096);
    assert_eq!(at, b.len(), "model file size");
    Net { v, e, h, emb, s_emb, wih, s_ih, whh, s_hh, wo, s_o, bih, bhh, bo, sig, tanh, exp }
}
}

/// floor(x * 2^-k) for k >= 0, x * 2^-k for k < 0
#[inline] fn sh(x: i64, k: i32) -> i64 { if k >= 0 { x >> k } else { x << -k } }
#[inline] fn lut(t: &[i64], q8: i64) -> i64 { t[(q8.clamp(-2048, 2047) + 2048) as usize] }

#[derive(Clone)]
pub struct State { pub h: Vec<i64> }

impl Net {
    pub fn start(&self) -> State { let mut s = State { h: vec![0; self.h] }; self.feed(&mut s, 0); s }
    /// Advance the hidden state by one symbol (0 = start of text, 1..=95 = ' '..='~').
    pub fn feed(&self, st: &mut State, sym: usize) {
        let (e, h) = (self.e, self.h);
        let x = &self.emb[sym * e..sym * e + e];
        let mut gi = vec![0i64; 3 * h];
        let mut gh = vec![0i64; 3 * h];
        let si = (self.s_ih + self.s_emb) as i32 - 8;
        let shh = self.s_hh as i32 + 12 - 8;
        for j in 0..3 * h {
            let w = &self.wih[j * e..j * e + e];
            let mut acc = 0i64;
            for k in 0..e { acc += w[k] as i64 * x[k] as i64; }
            gi[j] = sh(acc, si) + self.bih[j];
            let w = &self.whh[j * h..j * h + h];
            let mut acc = 0i64;
            for k in 0..h { acc += w[k] as i64 * st.h[k]; }
            gh[j] = sh(acc, shh) + self.bhh[j];
        }
        for k in 0..h {
            let r = lut(&self.sig, gi[k] + gh[k]);
            let z = lut(&self.sig, gi[h + k] + gh[h + k]);
            let n = lut(&self.tanh, gi[2 * h + k] + ((r * gh[2 * h + k]) >> 12));
            st.h[k] = ((4096 - z) * n + z * st.h[k]) >> 12;
        }
    }
    /// Cumulative integer weights of the 95 characters, in coding order, after the cap.
    pub fn row(&self, st: &State, order: &[usize; SYM]) -> [u128; SYM + 1] {
        let h = self.h;
        let so = self.s_o as i32 + 12 - 8;
        let mut lo = [0i64; SYM];
        for s in 0..SYM {
            let w = &self.wo[(s + 1) * h..(s + 2) * h];
            let mut acc = 0i64;
            for k in 0..h { acc += w[k] as i64 * st.h[k]; }
            lo[s] = sh(acc, so) + self.bo[s + 1];
        }
        let m = *lo.iter().max().unwrap();
        let mut w = [0u128; SYM];
        for s in 0..SYM { w[s] = self.exp[((m - lo[s]).min(4095)) as usize] as u128; }
        let mut top = 0;
        for s in 1..SYM { if w[s] > w[top] { top = s; } }
        let rest: u128 = w.iter().sum::<u128>() - w[top];
        if w[top] > 4 * rest { w[top] = 4 * rest; }
        let mut cum = [0u128; SYM + 1];
        for i in 0..SYM { cum[i + 1] = cum[i] + w[order[i]]; }
        cum
    }
}

#[inline]
fn split(size: u128, cum: &[u128; SYM + 1], p: usize, may_end: bool) -> u128 {
    if may_end { 1 + (size - 1) * cum[p] / cum[SYM] } else { size * cum[p] / cum[SYM] }
}

pub struct Coder { pub net: Net, order: [usize; SYM], pos: [usize; SYM] }

impl Coder {
    pub fn new(net: Net) -> Self {
        // coding order: ASCII order with 'e' last (the last place always keeps a number)
        let mut order = [0usize; SYM];
        let mut i = 0;
        for s in 0..SYM { if s != (b'e' - 32) as usize { order[i] = s; i += 1; } }
        order[SYM - 1] = (b'e' - 32) as usize;
        let mut pos = [0usize; SYM];
        for (i, &s) in order.iter().enumerate() { pos[s] = i; }
        Coder { net, order, pos }
    }
    pub fn numeral(&self, t: &[u8]) -> Option<u128> {
        if t.len() <= K { return Some(t.iter().fold(0u128, |v, &c| v * 95 + (c - 31) as u128)); }
        self.section(t).map(|(lo, _)| lo)
    }
    /// start and width of the final section of a long text (None if it has no number)
    pub fn section(&self, t: &[u8]) -> Option<(u128, u128)> {
        let (mut lo, mut size) = (F, N - F);
        let mut st = self.net.start();
        for (i, &c) in t.iter().enumerate() {
            let cum = self.net.row(&st, &self.order);
            let p = self.pos[(c - 32) as usize];
            let (from, to) = (split(size, &cum, p, i > K), split(size, &cum, p + 1, i > K));
            if to == from { return None; }
            lo += from; size = to - from;
            self.net.feed(&mut st, (c - 31) as usize);
        }
        Some((lo, size))
    }
    pub fn spell(&self, n: u128) -> Vec<u8> {
        let mut out = Vec::new();
        if n < F {
            let mut v = n;
            while v > 0 { out.push(((v - 1) % 95) as u8 + 32); v = (v - 1) / 95; }
            out.reverse();
            return out;
        }
        let (mut lo, mut size) = (F, N - F);
        let mut st = self.net.start();
        loop {
            let may_end = out.len() > K;
            if may_end && n == lo { return out; }
            let cum = self.net.row(&st, &self.order);
            let off = n - lo;
            let (mut l, mut h) = (0usize, SYM);
            while h - l > 1 { let mid = (l + h) / 2; if split(size, &cum, mid, may_end) <= off { l = mid; } else { h = mid; } }
            let (from, to) = (split(size, &cum, l, may_end), split(size, &cum, l + 1, may_end));
            let c = self.order[l] as u8 + 32;
            out.push(c);
            lo += from; size = to - from;
            self.net.feed(&mut st, (c - 31) as usize);
        }
    }
    /// ideal price in bits under the integer weights
    pub fn price(&self, t: &[u8]) -> f64 {
        let mut st = self.net.start();
        let mut bits = 0.0;
        for &c in t {
            let cum = self.net.row(&st, &self.order);
            let p = self.pos[(c - 32) as usize];
            bits += (cum[SYM] as f64 / (cum[p + 1] - cum[p]) as f64).log2();
            self.net.feed(&mut st, (c - 31) as usize);
        }
        bits
    }
}


static MODEL: &[u8] = include_bytes!("gru.sbn");

/// The shipped coder.
pub fn coder() -> &'static Coder {
    static C: OnceLock<Coder> = OnceLock::new();
    C.get_or_init(|| Coder::new(Net::from_bytes(MODEL)))
}

fn symbols(text: &str) -> Result<Vec<u8>, InscriptionError> {
    text.chars()
        .map(|ch| if (' '..='~').contains(&ch) { Ok(ch as u8) } else { Err(InscriptionError::BadChar(ch)) })
        .collect()
}

/// The bare number of a text (before scattering).
pub fn numeral(text: &str) -> Result<u128, InscriptionError> {
    coder().numeral(&symbols(text)?).ok_or(InscriptionError::TooLong)
}

/// The text whose bare number is n.
pub fn spell(n: u128) -> String {
    String::from_utf8(coder().spell(n)).expect("printable ASCII")
}

/// Ideal cost of a text under the network, in bits (a cube holds about 65.2).
pub fn cost(text: &str) -> Result<f64, InscriptionError> {
    Ok(coder().price(&symbols(text)?))
}

/// The address an inscription is written at.
pub fn inscribe(text: &str) -> Result<u128, InscriptionError> {
    numeral(text).map(scatter)
}

/// The inscription carried by an address (every address has exactly one).
pub fn read_inscription(addr: u128) -> String {
    spell(gather(addr))
}
