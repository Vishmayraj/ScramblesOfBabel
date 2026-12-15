//! Conjugation by the 48 cube symmetries, and how moves transform under them.

use crate::cube::{moves, Cube, Move, SOLVED};
use crate::facelets::{apply_symmetry_facelets, from_facelets, symmetries, to_facelets};
use std::sync::OnceLock;

/// M S M^-1: the same physical pattern seen through rotation/reflection k.
pub fn conjugate(c: &Cube, k: usize) -> Cube {
    if k == 0 {
        return *c;
    }
    from_facelets(&apply_symmetry_facelets(&to_facelets(c), k)).expect("conjugate of a legal cube is legal")
}

/// move_map()[k][m] = m' such that conjugate(c * m, k) == conjugate(c, k) * m'.
pub fn move_map() -> &'static Vec<[Move; 18]> {
    static T: OnceLock<Vec<[Move; 18]>> = OnceLock::new();
    T.get_or_init(|| {
        let probe = SOLVED.apply_all(&[0, 4, 7, 9, 13, 16, 2, 5, 8, 10]);
        (0..48)
            .map(|k| {
                let base = conjugate(&probe, k);
                let mut row = [0u8; 18];
                for m in 0..18u8 {
                    let target = conjugate(&probe.apply(m), k);
                    row[m as usize] = (0..18u8).find(|&m2| base.mul(&moves()[m2 as usize]) == target).expect("move image");
                }
                row
            })
            .collect()
    })
}

pub fn sym_inverse(k: usize) -> usize {
    let s = symmetries();
    let a = s[k].matrix;
    (0..48)
        .find(|&j| {
            let b = s[j].matrix;
            (0..3).all(|i| (0..3).all(|l| (0..3).map(|t| b[i][t] * a[t][l]).sum::<i8>() == if i == l { 1 } else { 0 }))
        })
        .unwrap()
}

/// The 120-degree rotation about the URF-DBL diagonal (x -> y -> z -> x).
pub fn urf3() -> usize {
    symmetries().iter().position(|s| s.matrix[1][0] == 1 && s.matrix[2][1] == 1 && s.matrix[0][2] == 1).unwrap()
}

pub fn map_moves(ms: &[Move], k: usize) -> Vec<Move> {
    let t = &move_map()[k];
    ms.iter().map(|&m| t[m as usize]).collect()
}

/// The canonical twin index cycle: symmetry k applied to a cube.
pub fn twin(c: &Cube, k: usize) -> Cube {
    conjugate(c, k % 48)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::cube::parse_moves;
    use crate::facelets::{stickers, sticker_at};

    #[test]
    fn conjugation_is_a_homomorphism() {
        let a = Cube::from_moves(&parse_moves("R U F' L2 D").unwrap());
        let b = Cube::from_moves(&parse_moves("B2 U' R L'").unwrap());
        for k in 0..48 {
            assert_eq!(conjugate(&a.mul(&b), k), conjugate(&a, k).mul(&conjugate(&b, k)));
            let back = conjugate(&conjugate(&a, k), sym_inverse(k));
            assert_eq!(back, a);
        }
    }

    #[test]
    fn mirrors_reverse_turn_direction() {
        let s = symmetries();
        for k in 0..48 {
            for m in 0..18u8 {
                let m2 = move_map()[k][m as usize];
                if m % 3 == 1 {
                    assert_eq!(m2 % 3, 1);
                } else if s[k].mirror {
                    assert_eq!(m2 % 3, 2 - m % 3, "mirror keeps quarter turns quarter but flips direction");
                } else {
                    assert_eq!(m2 % 3, m % 3);
                }
            }
        }
    }

    #[test]
    fn moves_match_geometry() {
        // A clockwise quarter turn of face X rotates the stickers of that layer by -90 degrees
        // about X's outward normal. Check the cubie move tables against pure geometry.
        let st = stickers();
        for face in 0..6u8 {
            let n = st[face as usize * 9 + 4].normal;
            let c = Cube::from_moves(&[face * 3]);
            let fl = crate::facelets::to_facelets(&c);
            let solved = crate::facelets::to_facelets(&SOLVED);
            for i in 0..54 {
                let s = st[i];
                let dot: i8 = (0..3).map(|k| s.pos[k] * n[k]).sum();
                if dot != 1 {
                    continue;
                }
                // rotate p and normal clockwise about n (looking at the face): v' = v x n ... (right-hand: -90deg)
                let rot = |v: [i8; 3]| -> [i8; 3] {
                    let cross = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]];
                    let d: i8 = (0..3).map(|k| v[k] * n[k]).sum();
                    [cross[0] + d * n[0], cross[1] + d * n[1], cross[2] + d * n[2]]
                };
                let j = sticker_at(rot(s.pos), rot(s.normal)).unwrap();
                assert_eq!(fl[j], solved[i], "face {face} sticker {i} -> {j}");
            }
        }
    }
}
