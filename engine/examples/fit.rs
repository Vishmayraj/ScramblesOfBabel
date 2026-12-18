//! How full a cube each text makes, and what random cubes spell.
use babel::text::{cost, inscribe, read_inscription};
fn main() {
    for t in ["i love you", "i love you so much", "happy birthday mom!", "see you at 9pm!", "Meet me at the station.", "Merry Christmas!", "the quick brown fox jumps", "can't wait to see you tomorrow", "vishmayraj", "qzxj vkpw", "XKCD 936"] {
        println!("{:5.1} bits {:>6}  {t:?}", cost(t).unwrap(), if inscribe(t).is_ok() { "fits" } else { "no" });
    }
    let mut x: u64 = 0x1234567;
    for _ in 0..15 { x ^= x << 13; x ^= x >> 7; x ^= x << 17; println!("random: {:?}", read_inscription((((x as u128) << 64) | x.rotate_left(31) as u128) % babel::rank::N)); }
}
