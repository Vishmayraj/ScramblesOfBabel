//! An exact bijection between cubes and texts priced by a small neural model, in integers only.
//!
//!   cargo run --release --example neural -- <model.sbn> <sentences.txt> [more.txt ...]
//!
//! The model is a one-layer GRU exported by paper/scripts/export-char.py: int8 weights with
//! power-of-two scales, a Q12 hidden state, and sigmoid / tanh / exp tables stored in the file.
//! Every step is integer arithmetic with floor shifts, so any program that follows these rules
//! gets the same weights, and the coder below (the same length split, cuts, "ends here" number and
//! cap as engine/src/text.rs) is a bijection on [0, N) by the same proof. Research only: the site
//! still uses the letter tables.
use babel::rank::N;
use babel::text::F;

const K: usize = 9; // any 9 characters fit, as for the letter model
const SYM: usize = 95;

struct Net {
    v: usize, e: usize, h: usize,
    emb: Vec<i8>, s_emb: u32,
    wih: Vec<i8>, s_ih: u32,
    whh: Vec<i8>, s_hh: u32,
    wo: Vec<i8>, s_o: u32,
    bih: Vec<i64>, bhh: Vec<i64>, bo: Vec<i64>,
    sig: Vec<i64>, tanh: Vec<i64>, exp: Vec<i64>,
}

fn load(path: &str) -> Net {
    let b = std::fs::read(path).unwrap();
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

/// floor(x * 2^-k) for k >= 0, x * 2^-k for k < 0
#[inline] fn sh(x: i64, k: i32) -> i64 { if k >= 0 { x >> k } else { x << -k } }
#[inline] fn lut(t: &[i64], q8: i64) -> i64 { t[(q8.clamp(-2048, 2047) + 2048) as usize] }

#[derive(Clone)]
struct State { h: Vec<i64> }

impl Net {
    fn start(&self) -> State { let mut s = State { h: vec![0; self.h] }; self.feed(&mut s, 0); s }
    /// Advance the hidden state by one symbol (0 = start of text, 1..=95 = ' '..='~').
    fn feed(&self, st: &mut State, sym: usize) {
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
    fn row(&self, st: &State, order: &[usize; SYM]) -> [u128; SYM + 1] {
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

struct Coder { net: Net, order: [usize; SYM], pos: [usize; SYM] }

impl Coder {
    fn new(net: Net) -> Self {
        // coding order: ASCII order with 'e' last (the last place always keeps a number)
        let mut order = [0usize; SYM];
        let mut i = 0;
        for s in 0..SYM { if s != (b'e' - 32) as usize { order[i] = s; i += 1; } }
        order[SYM - 1] = (b'e' - 32) as usize;
        let mut pos = [0usize; SYM];
        for (i, &s) in order.iter().enumerate() { pos[s] = i; }
        Coder { net, order, pos }
    }
    fn numeral(&self, t: &[u8]) -> Option<u128> {
        if t.len() <= K { return Some(t.iter().fold(0u128, |v, &c| v * 95 + (c - 31) as u128)); }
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
        Some(lo)
    }
    fn spell(&self, n: u128) -> Vec<u8> {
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
    fn price(&self, t: &[u8]) -> f64 {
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

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let net = load(&a[1]);
    println!("model: V {} E {} H {}, {} weight bytes", net.v, net.e, net.h, net.emb.len() + net.wih.len() + net.whh.len() + net.wo.len());
    let coder = Coder::new(net);
    // bijection checks on random numbers and on the boundaries
    let mut x: u64 = 0x0123_4567_89ab_cdef;
    let mut rnd = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; x };
    let t0 = std::time::Instant::now();
    let mut lens = 0usize;
    let mut nums: Vec<u128> = vec![0, 1, 94, 95, 96, F - 1, F, F + 1, N - 1];
    for _ in 0..300 { nums.push(((rnd() as u128) << 64 | rnd() as u128) % N); }
    for &n in &nums {
        let t = coder.spell(n);
        lens += t.len();
        assert_eq!(coder.numeral(&t), Some(n), "round trip failed at {n}: {:?}", String::from_utf8_lossy(&t));
    }
    println!("{} numbers read back exactly; mean text {:.1} chars; {:.1} ms per number",
        nums.len(), lens as f64 / nums.len() as f64, t0.elapsed().as_secs_f64() * 1e3 / nums.len() as f64);
    if let Ok(path) = std::env::var("NEURAL_DUMP") {
        // numbers and their texts (hex of the bytes), for the JavaScript cross-check
        let lines: Vec<String> = nums.iter().map(|&n| { let t = coder.spell(n); format!("{n}\t{}", t.iter().map(|b| format!("{b:02x}")).collect::<String>()) }).collect();
        std::fs::write(&path, lines.join("\n") + "\n").unwrap();
        println!("wrote {path}");
    }
    for &n in nums.iter().skip(9).take(6) { println!("  random cube says {:?}", String::from_utf8_lossy(&coder.spell(n))); }
    let budget = ((N - F) as f64).log2();
    for path in &a[2..] {
        let text = std::fs::read_to_string(path).unwrap();
        let lines: Vec<&str> = text.lines().map(|l| l.trim()).filter(|l| !l.is_empty() && l.bytes().all(|b| (32..=126).contains(&b))).collect();
        let lines: Vec<&str> = lines.iter().step_by((lines.len() / 2000).max(1)).cloned().collect();
        let (mut bits, mut chars, mut fit, mut front) = (0.0, 0usize, 0usize, 0usize);
        for l in &lines {
            let t = l.as_bytes();
            bits += coder.price(t); chars += t.len();
            if coder.numeral(t).is_some() { fit += 1; }
            let ws: Vec<&str> = l.split(' ').filter(|w| !w.is_empty()).collect();
            let mut k = 0;
            while k < ws.len() && coder.numeral(ws[..=k].join(" ").as_bytes()).is_some() { k += 1; }
            front += k;
        }
        let _ = budget;
        println!("{path}: {} texts, {:.3} bits/char, fit {:.1}%, words from the front {:.2}",
            lines.len(), bits / chars as f64, 100.0 * fit as f64 / lines.len() as f64, front as f64 / lines.len() as f64);
    }
}
