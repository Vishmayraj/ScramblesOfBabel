//! Cubie-level model of the 3x3x3 cube (Kociemba conventions).
//!
//! Corners: URF UFL ULB UBR DFR DLF DBL DRB (0..7)
//! Edges:   UR UF UL UB DR DF DL DB FR FL BL BR (0..11)
//!
//! `cp[i]` is the corner piece in position `i`, `co[i]` its twist; same for edges with flip.
//! `a.mul(&b)` means "do a, then b".

use std::sync::OnceLock;

pub const FACES: [char; 6] = ['U', 'R', 'F', 'D', 'L', 'B'];
pub const CORNER_NAMES: [&str; 8] = ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"];
pub const EDGE_NAMES: [&str; 12] = ["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB", "FR", "FL", "BL", "BR"];

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub struct Cube {
    pub cp: [u8; 8],
    pub co: [u8; 8],
    pub ep: [u8; 12],
    pub eo: [u8; 12],
}

pub const SOLVED: Cube = Cube {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0; 8],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0; 12],
};

const BASIC: [Cube; 6] = [
    // U
    Cube { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0; 8], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0; 12] },
    // R
    Cube { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0; 12] },
    // F
    Cube { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
    // D
    Cube { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0; 8], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0; 12] },
    // L
    Cube { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0; 12] },
    // B
    Cube { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

/// Move index m = face*3 + (power-1); face order U R F D L B; power 1, 2, 3 = X, X2, X'.
pub type Move = u8;

pub fn moves() -> &'static [Cube; 18] {
    static M: OnceLock<[Cube; 18]> = OnceLock::new();
    M.get_or_init(|| {
        let mut out = [SOLVED; 18];
        for f in 0..6 {
            let mut m = BASIC[f];
            for p in 0..3 {
                out[f * 3 + p] = m;
                m = m.mul(&BASIC[f]);
            }
        }
        out
    })
}

pub fn move_name(m: Move) -> String {
    let f = FACES[(m / 3) as usize];
    match m % 3 {
        0 => f.to_string(),
        1 => format!("{f}2"),
        _ => format!("{f}'"),
    }
}

pub fn format_moves(ms: &[Move]) -> String {
    ms.iter().map(|&m| move_name(m)).collect::<Vec<_>>().join(" ")
}

pub fn invert_moves(ms: &[Move]) -> Vec<Move> {
    ms.iter().rev().map(|&m| m - m % 3 + (2 - m % 3)).collect()
}

/// Parse "R U2 F' ..." — tolerant of lowercase, commas, typographic quotes, R2', R3, Ri.
pub fn parse_moves(text: &str) -> Result<Vec<Move>, String> {
    let chars: Vec<char> = text
        .chars()
        .map(|c| match c {
            '’' | '‘' | '`' | '´' => '\'',
            c => c,
        })
        .collect();
    let mut out = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() || matches!(c, ',' | ';' | '.' | '(' | ')') {
            i += 1;
            continue;
        }
        let face = match FACES.iter().position(|&f| f == c.to_ascii_uppercase()) {
            Some(f) => f as u8,
            None => return Err(format!("Unrecognised notation at “{}”", chars[i..].iter().take(8).collect::<String>())),
        };
        i += 1;
        while i < chars.len() && chars[i] == ' ' && i + 1 < chars.len() && matches!(chars[i + 1], '\'' | '2') {
            i += 1;
        }
        let mut power = 1u8;
        if i < chars.len() {
            match chars[i] {
                '2' => {
                    power = 2;
                    i += 1;
                    if i < chars.len() && chars[i] == '\'' {
                        i += 1;
                    }
                }
                '3' | '\'' | 'i' => {
                    power = 3;
                    i += 1;
                    if chars[i - 1] == '\'' && i < chars.len() && chars[i] == '2' {
                        power = 2;
                        i += 1;
                    }
                }
                _ => {}
            }
        }
        out.push(face * 3 + power - 1);
    }
    Ok(out)
}

impl Cube {
    #[inline]
    pub fn mul(&self, b: &Cube) -> Cube {
        let mut r = SOLVED;
        for i in 0..8 {
            let j = b.cp[i] as usize;
            r.cp[i] = self.cp[j];
            r.co[i] = (self.co[j] + b.co[i]) % 3;
        }
        for i in 0..12 {
            let j = b.ep[i] as usize;
            r.ep[i] = self.ep[j];
            r.eo[i] = (self.eo[j] + b.eo[i]) & 1;
        }
        r
    }

    pub fn inverse(&self) -> Cube {
        let mut r = SOLVED;
        for i in 0..8 {
            let p = self.cp[i] as usize;
            r.cp[p] = i as u8;
            r.co[p] = (3 - self.co[i]) % 3;
        }
        for i in 0..12 {
            let p = self.ep[i] as usize;
            r.ep[p] = i as u8;
            r.eo[p] = self.eo[i];
        }
        r
    }

    pub fn apply(&self, m: Move) -> Cube {
        self.mul(&moves()[m as usize])
    }

    pub fn apply_all(&self, ms: &[Move]) -> Cube {
        ms.iter().fold(*self, |c, &m| c.apply(m))
    }

    pub fn from_moves(ms: &[Move]) -> Cube {
        SOLVED.apply_all(ms)
    }

    pub fn is_solved(&self) -> bool {
        *self == SOLVED
    }

    /// Ok if the state is reachable by turning faces.
    pub fn verify(&self) -> Result<(), Invalid> {
        let mut seen = 0u32;
        for &p in &self.cp {
            if p > 7 || seen & (1 << p) != 0 {
                return Err(Invalid::CornerSet);
            }
            seen |= 1 << p;
        }
        seen = 0;
        for &p in &self.ep {
            if p > 11 || seen & (1 << p) != 0 {
                return Err(Invalid::EdgeSet);
            }
            seen |= 1 << p;
        }
        if self.co.iter().any(|&o| o > 2) || self.co.iter().map(|&x| x as u32).sum::<u32>() % 3 != 0 {
            return Err(Invalid::Twist);
        }
        if self.eo.iter().any(|&o| o > 1) || self.eo.iter().map(|&x| x as u32).sum::<u32>() % 2 != 0 {
            return Err(Invalid::Flip);
        }
        if parity(&self.cp) != parity(&self.ep) {
            return Err(Invalid::Parity);
        }
        Ok(())
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Invalid {
    CornerSet,
    EdgeSet,
    Twist,
    Flip,
    Parity,
}

pub fn parity(p: &[u8]) -> u8 {
    let mut x = 0;
    for i in 0..p.len() {
        for j in i + 1..p.len() {
            if p[i] > p[j] {
                x ^= 1;
            }
        }
    }
    x
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn move_orders() {
        for m in 0..18u8 {
            let mut c = SOLVED;
            let order = if m % 3 == 1 { 2 } else { 4 };
            for k in 1..=order {
                c = c.apply(m);
                assert_eq!(c.is_solved(), k == order, "move {}", move_name(m));
            }
        }
    }

    #[test]
    fn sexy_move_order_six() {
        let seq = parse_moves("R U R' U'").unwrap();
        let mut c = SOLVED;
        for k in 1..=6 {
            c = c.apply_all(&seq);
            assert_eq!(c.is_solved(), k == 6);
        }
    }

    #[test]
    fn parse_variants() {
        assert_eq!(parse_moves("R U2 F' r2' Bi L3, d").unwrap(), vec![3, 1, 8, 4, 17, 14, 9]);
        assert!(parse_moves("R X").is_err());
        assert_eq!(format_moves(&parse_moves("R U2 F'").unwrap()), "R U2 F'");
    }

    #[test]
    fn inverse_undoes() {
        let c = Cube::from_moves(&parse_moves("R U F' L2 D B'").unwrap());
        assert!(c.mul(&c.inverse()).is_solved());
        assert!(c.inverse().mul(&c).is_solved());
        assert_eq!(c.inverse(), Cube::from_moves(&invert_moves(&parse_moves("R U F' L2 D B'").unwrap())));
    }
}
