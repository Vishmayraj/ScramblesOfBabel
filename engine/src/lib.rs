//! Scrambles of Babel: a stateless archive of all 43,252,003,274,489,856,000 cube states.
//!
//! address  <->  raw index (Feistel)  <->  cube state (Lehmer + mixed radix)  ->  canonical path

pub mod antipodes;
pub mod cube;
pub mod facelets;
pub mod neural;
pub mod pattern;
pub mod rank;
pub mod solver;
pub mod symmetry;
pub mod text;

#[cfg(feature = "wasm")]
pub mod wasm;

use cube::{format_moves, Cube};
use facelets::{facelets_to_string, to_facelets};

/// Everything the archive says about one cube.
pub struct Entry {
    pub address: u128,
    pub cube: Cube,
    pub solution: Vec<cube::Move>,
}

impl Entry {
    pub fn at(address: u128) -> Entry {
        let cube = rank::cube_at(address);
        Entry { address, cube, solution: path_home(&cube) }
    }
    pub fn of(cube: Cube) -> Entry {
        Entry { address: rank::address_of(&cube), cube, solution: path_home(&cube) }
    }
    /// The scramble that builds this cube from solved (the inverse of the path home).
    pub fn scramble(&self) -> Vec<cube::Move> {
        cube::invert_moves(&self.solution)
    }
    pub fn inscription(&self) -> String {
        neural::read_inscription(self.address)
    }
    /// For the browser, which spells the text itself (src/engine/text.js).
    pub fn to_json(&self) -> String {
        format!(
            "{{\"address\":\"{}\",\"facelets\":\"{}\",\"solution\":\"{}\",\"scramble\":\"{}\",\"length\":{}}}",
            self.address,
            facelets_to_string(&to_facelets(&self.cube)),
            format_moves(&self.solution),
            format_moves(&self.scramble()),
            self.solution.len(),
        )
    }
}

/// The canonical path home: a listed antipode's known 20 moves, otherwise the two-phase solver.
pub fn path_home(cube: &Cube) -> Vec<cube::Move> {
    antipodes::known(cube).unwrap_or_else(|| solver::solve(cube).moves)
}

pub fn json_str(s: &str) -> String {
    let mut out = String::from("\"");
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}
