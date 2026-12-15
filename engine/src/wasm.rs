//! WebAssembly surface. Every function takes and returns strings (JSON), so the JS side
//! needs no bindings beyond wasm-bindgen's string glue. Addresses travel as decimal strings.

use crate::cube::{format_moves, parse_moves};
use crate::facelets::{from_facelets, parse_facelet_string};
use crate::pattern::Pattern;
use crate::rank::{address_of, parse_address, N};
use crate::text::{fingerprint, inscribe, normalise_inscription, InscriptionError, MAX_INSCRIPTION};
use crate::{antipodes, json_str, symmetry, Entry};
use wasm_bindgen::prelude::*;

fn err(code: &str, message: &str) -> String {
    format!("{{\"error\":{},\"message\":{}}}", json_str(code), json_str(message))
}

fn err_stickers(code: &str, message: &str, stickers: &[u8]) -> String {
    let s: Vec<String> = stickers.iter().map(|x| x.to_string()).collect();
    format!("{{\"error\":{},\"message\":{},\"stickers\":[{}]}}", json_str(code), json_str(message), s.join(","))
}

/// Build the solver tables (about a second). Call once, in a worker.
#[wasm_bindgen]
pub fn init() -> String {
    let d = crate::solver::table_depths();
    format!("{{\"ok\":true,\"n\":\"{}\",\"depths\":{:?}}}", N, d)
}

#[wasm_bindgen]
pub fn at_address(text: &str) -> String {
    match parse_address(text) {
        Some(a) => Entry::at(a).to_json(),
        None => err("ADDRESS", "Addresses run from 0 to 43,252,003,274,489,855,999."),
    }
}

#[wasm_bindgen]
pub fn from_seed(text: &str) -> String {
    Entry::at(fingerprint(text)).to_json()
}

#[wasm_bindgen]
pub fn from_inscription(text: &str) -> String {
    let t = normalise_inscription(text);
    match inscribe(&t) {
        Ok(a) => Entry::at(a).to_json(),
        Err(InscriptionError::BadChar(c)) => err("INK_CHAR", &format!("“{c}” is not in the inscription alphabet: a–z, space, and . , ' ! ?")),
        Err(InscriptionError::TooLong) => err("INK_LONG", &format!("An inscription holds {MAX_INSCRIPTION} characters.")),
    }
}

#[wasm_bindgen]
pub fn from_moves(text: &str) -> String {
    match parse_moves(text) {
        Ok(ms) => {
            let j = Entry::of(crate::cube::Cube::from_moves(&ms)).to_json();
            format!("{},\"input\":{}}}", &j[..j.len() - 1], json_str(&format_moves(&ms)))
        }
        Err(m) => err("NOTATION", &m),
    }
}

/// 54 chars in URFDLB order; any other char is an unpainted sticker.
#[wasm_bindgen]
pub fn from_stickers(text: &str) -> String {
    let a = match parse_facelet_string(text) {
        Ok(a) => a,
        Err(e) => return err_stickers(e.code, &e.message, &e.stickers),
    };
    match from_facelets(&a) {
        Ok(c) => Entry::of(c).to_json(),
        Err(e) => err_stickers(e.code, &e.message, &e.stickers),
    }
}

#[wasm_bindgen]
pub fn inverse(address: &str) -> String {
    match parse_address(address) {
        Some(a) => Entry::of(crate::rank::cube_at(a).inverse()).to_json(),
        None => err("ADDRESS", "bad address"),
    }
}

/// Symmetry twin k (0..47) of the cube at `address`.
#[wasm_bindgen]
pub fn twin(address: &str, k: u32) -> String {
    match parse_address(address) {
        Some(a) => Entry::of(symmetry::twin(&crate::rank::cube_at(a), k as usize)).to_json(),
        None => err("ADDRESS", "bad address"),
    }
}

/// Number of distinct symmetry twins (1..48) and which k give distinct cubes.
#[wasm_bindgen]
pub fn twin_classes(address: &str) -> String {
    let Some(a) = parse_address(address) else { return err("ADDRESS", "bad address") };
    let c = crate::rank::cube_at(a);
    let mut seen = Vec::new();
    let mut ks = Vec::new();
    for k in 0..48 {
        let v = symmetry::twin(&c, k);
        if !seen.contains(&v) {
            seen.push(v);
            ks.push(k.to_string());
        }
    }
    format!("{{\"distinct\":[{}]}}", ks.join(","))
}

#[wasm_bindgen]
pub fn antipode_count() -> u32 {
    antipodes::all().len() as u32
}

#[wasm_bindgen]
pub fn antipode(n: u32) -> String {
    let all = antipodes::all();
    let (seed, c, _) = &all[n as usize % all.len()];
    let (seed, e) = (*seed, Entry::of(*c));
    let j = e.to_json();
    let s = &antipodes::SEEDS[seed];
    format!("{},\"antipode\":{{\"index\":{},\"of\":{},\"name\":{},\"source\":{}}}}}", &j[..j.len() - 1], n as usize % all.len(), all.len(), json_str(s.name), json_str(s.source))
}

/// The fingerprint address of a phrase, without solving (for "guess the phrase" checks).
#[wasm_bindgen]
pub fn fingerprint_address(text: &str) -> String {
    fingerprint(text).to_string()
}

#[wasm_bindgen]
pub fn address_of_stickers(text: &str) -> String {
    match parse_facelet_string(text).and_then(|a| from_facelets(&a)) {
        Ok(c) => address_of(&c).to_string(),
        Err(e) => err_stickers(e.code, &e.message, &e.stickers),
    }
}

/// Count the cubes bearing a partial pattern (54 chars; non-URFDLB = wildcard).
#[wasm_bindgen]
pub fn pattern_count(text: &str) -> String {
    let a = match parse_facelet_string(text) {
        Ok(a) => a,
        Err(e) => return err(e.code, &e.message),
    };
    match Pattern::new(&a) {
        Ok(p) => format!("{{\"count\":\"{}\"}}", p.count),
        Err(e) => err(e.code, &e.message),
    }
}

/// Match number n (decimal string, 0-based) of a pattern.
#[wasm_bindgen]
pub fn pattern_match(text: &str, n: &str) -> String {
    let a = match parse_facelet_string(text) {
        Ok(a) => a,
        Err(e) => return err(e.code, &e.message),
    };
    let p = match Pattern::new(&a) {
        Ok(p) => p,
        Err(e) => return err(e.code, &e.message),
    };
    let Ok(n) = n.parse::<u128>() else { return err("INDEX", "bad index") };
    let n = n % p.count;
    let j = Entry::of(p.nth(n)).to_json();
    format!("{},\"match\":\"{}\",\"count\":\"{}\"}}", &j[..j.len() - 1], n, p.count)
}
