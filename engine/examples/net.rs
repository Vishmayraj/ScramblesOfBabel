//! Prints a TikZ picture of the unfolded cube that carries a text, with its scramble, for the
//! paper's first figure.
//!
//!   cargo run --release --example net -- "meet me at the old bridge"
use babel::cube::format_moves;
use babel::facelets::to_facelets;
use babel::neural::inscribe;
use babel::Entry;

fn main() {
    let t = std::env::args().nth(1).expect("usage: net <text>");
    let addr = inscribe(&t).expect("does not fit");
    let e = Entry::at(addr);
    let f = to_facelets(&babel::rank::cube_at(addr));
    // faces U R F D L B; colours white red green yellow orange blue
    let col = ["white", "red!85!black", "green!60!black", "yellow", "orange", "blue!80!black"];
    // where each face sits in the unfolded net (column, row of its top-left square, in squares)
    let at = [(3, 0), (6, 3), (3, 3), (3, 6), (0, 3), (9, 3)];
    println!("% {t:?}, cube number {addr}");
    println!("% scramble from solved: {}", format_moves(&e.scramble()));
    println!("\\begin{{tikzpicture}}[x=2.2mm,y=-2.2mm]");
    for face in 0..6 {
        for i in 0..9 {
            let (x, y) = (at[face].0 + i % 3, at[face].1 + i / 3);
            println!("\\filldraw[fill={},draw=black,line width=0.3pt] ({x},{y}) rectangle +(1,1);", col[f[face * 9 + i] as usize]);
        }
    }
    println!("\\end{{tikzpicture}}");
}
