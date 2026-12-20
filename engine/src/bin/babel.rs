//! `babel`: the archive on the command line.

use babel::cube::{format_moves, parse_moves, Cube};
use babel::facelets::{from_facelets, parse_facelet_string, to_facelets};
use babel::pattern::Pattern;
use babel::rank::{address_of, cube_at, format_address, parse_address, N};
use babel::neural::{inscribe, read_inscription};
use babel::text::{fingerprint, normalise_inscription};
use babel::{antipodes, solver, symmetry, Entry};
use std::process::exit;
use std::time::Instant;

const HELP: &str = "\
babel: Scrambles of Babel, the archive of all 43,252,003,274,489,856,000 cubes

USAGE
  babel k <address>              the cube at an address
  babel seed <phrase>            fingerprint: SHA-256(phrase) mod N  (one-way)
  babel ink <text>               inscription: up to 13 chars of a-z .,'!? (some 14s fit; reads back)
  babel moves \"<sequence>\"       where a scramble lands
  babel stickers <54 chars>      read a painted cube (URFDLB order, faces U R F D L B)
  babel pattern <54 chars> [n]   count / show cubes bearing a partial pattern (. = wild)
  babel inverse <address>        the cube that undoes it
  babel twin <address> <0-47>    a symmetry twin
  babel antipode [n]             a proven depth-20 cube
  babel verify [count]           round-trip and solver self-test
  babel bench [count]            solver timing
  --json                         machine-readable output
";

fn main() {
    let mut args: Vec<String> = std::env::args().skip(1).collect();
    let json = args.iter().any(|a| a == "--json");
    args.retain(|a| a != "--json");
    if args.is_empty() || args[0] == "-h" || args[0] == "--help" {
        print!("{HELP}");
        return;
    }
    let rest = args[1..].join(" ");
    let entry = match args[0].as_str() {
        "k" | "at" | "address" => Entry::at(parse_address(&rest).unwrap_or_else(|| fail("Addresses run from 0 to 43,252,003,274,489,855,999."))),
        "seed" | "fingerprint" => Entry::at(fingerprint(&rest)),
        "ink" | "inscribe" => {
            let t = normalise_inscription(&rest);
            Entry::at(inscribe(&t).unwrap_or_else(|e| fail(&format!("cannot inscribe: {e:?}"))))
        }
        "moves" => {
            let ms = parse_moves(&rest).unwrap_or_else(|e| fail(&e));
            Entry::of(Cube::from_moves(&ms))
        }
        "stickers" => {
            let a = parse_facelet_string(&rest).unwrap_or_else(|e| fail(&e.message));
            Entry::of(from_facelets(&a).unwrap_or_else(|e| fail(&format!("{} ({})", e.message, e.code))))
        }
        "inverse" => Entry::of(cube_at(parse_address(&rest).unwrap_or_else(|| fail("bad address"))).inverse()),
        "twin" => {
            let a = parse_address(args.get(1).map(String::as_str).unwrap_or("")).unwrap_or_else(|| fail("bad address"));
            let k: usize = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(1);
            Entry::of(symmetry::twin(&cube_at(a), k))
        }
        "antipode" => {
            let all = antipodes::all();
            let n: usize = args.get(1).and_then(|s| s.parse().ok()).unwrap_or(0) % all.len();
            eprintln!("antipode {} of {} ({})", n, all.len(), antipodes::SEEDS[all[n].0].name);
            Entry::of(all[n].1)
        }
        "pattern" => {
            let a = parse_facelet_string(args.get(1).map(String::as_str).unwrap_or("")).unwrap_or_else(|e| fail(&e.message));
            let p = Pattern::new(&a).unwrap_or_else(|e| fail(&e.message));
            let n: u128 = args.get(2).and_then(|s| s.parse().ok()).unwrap_or(0) % p.count;
            println!("{} cubes bear this pattern (1 in {:.3e} of the archive). Match #{}:", format_address(p.count), N as f64 / p.count as f64, n);
            Entry::of(p.nth(n))
        }
        "facelets" => {
            // batch, no solving: one facelet string per address (used by the JS cross-check)
            for a in &args[1..] {
                let addr = parse_address(a).unwrap_or_else(|| fail("bad address"));
                println!("{}", babel::facelets::facelets_to_string(&to_facelets(&cube_at(addr))));
            }
            return;
        }
        "spell" | "spell-letters" => {
            // inscription address per text, and the text per address (used by the JS cross-checks);
            // spell-letters uses the old letter-table coder, for paper/scripts/parity-table.mjs
            let table = args[0] == "spell-letters";
            for a in &args[1..] {
                match parse_address(a) {
                    Some(addr) if a.chars().all(|c| c.is_ascii_digit()) => println!("{}",
                        if table { babel::text::read_inscription(addr) } else { read_inscription(addr) }),
                    _ => {
                        let t = normalise_inscription(a);
                        let r = if table { babel::text::inscribe(&t) } else { inscribe(&t) };
                        println!("{}", r.map(|v| v.to_string()).unwrap_or_else(|e| format!("{e:?}")))
                    }
                }
            }
            return;
        }
        "fp" => {
            // fingerprint address only, no solving (used by the JS cross-check)
            println!("{}", fingerprint(&rest));
            return;
        }
        "verify" => {
            verify(rest.trim().parse().unwrap_or(10_000));
            return;
        }
        "bench" => {
            bench(rest.trim().parse().unwrap_or(100));
            return;
        }
        other => fail(&format!("unknown command “{other}”. Try babel --help")),
    };
    if json {
        println!("{}", entry.to_json());
    } else {
        show(&entry);
    }
}

fn fail(msg: &str) -> ! {
    eprintln!("babel: {msg}");
    exit(1)
}

fn show(e: &Entry) {
    println!();
    println!("  Cube #{}", format_address(e.address));
    let ink = e.inscription();
    if ink.chars().count() <= 13 {
        println!("  inscription  “{}”", ink);
    }
    println!("  path home    {} ({} moves)", if e.solution.is_empty() { "—".into() } else { format_moves(&e.solution) }, e.solution.len());
    println!("  scramble     {}", format_moves(&e.scramble()));
    println!();
    print_net(&to_facelets(&e.cube));
}

fn print_net(f: &[u8; 54]) {
    let colour = std::env::var_os("NO_COLOR").is_none();
    // U white, R red, F green, D yellow, L orange, B blue
    let rgb = [(240, 238, 230), (200, 40, 40), (30, 150, 70), (240, 200, 40), (240, 120, 30), (30, 80, 190)];
    let cell = |c: u8| {
        if colour {
            let (r, g, b) = rgb[c as usize];
            format!("\x1b[48;2;{r};{g};{b}m  \x1b[0m")
        } else {
            format!("{} ", babel::cube::FACES[c as usize])
        }
    };
    let row = |face: usize, r: usize| (0..3).map(|c| cell(f[face * 9 + r * 3 + c])).collect::<String>();
    for r in 0..3 {
        println!("        {}", row(0, r));
    }
    for r in 0..3 {
        println!("  {}{}{}{}", row(4, r), row(2, r), row(1, r), row(5, r));
    }
    for r in 0..3 {
        println!("        {}", row(3, r));
    }
    println!();
}

// xorshift for test sampling (not used for anything in the archive itself)
struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
    fn address(&mut self) -> u128 {
        (((self.next() as u128) << 64) | self.next() as u128) % N
    }
}

fn verify(count: usize) {
    let t = Instant::now();
    let mut rng = Rng(0x5eed_babe_1_u64);
    for _ in 0..count {
        let a = rng.address();
        let c = cube_at(a);
        assert!(c.verify().is_ok());
        assert_eq!(address_of(&c), a);
        assert_eq!(inscribe(&read_inscription(a)), Ok(a));
    }
    println!("round-trip ok: {count} random addresses ({:.0?})", t.elapsed());
    let n = count.min(200);
    let t = Instant::now();
    let mut hist = [0usize; 21];
    for _ in 0..n {
        let c = cube_at(rng.address());
        let s = solver::solve(&c);
        assert!(c.apply_all(&s.moves).is_solved() && s.moves.len() <= 20);
        hist[s.moves.len()] += 1;
    }
    println!("solver ok: {n} cubes, all ≤ 20 ({:.0?}); lengths {:?}", t.elapsed(), &hist[14..]);
}

fn bench(count: usize) {
    let t = Instant::now();
    solver::tables();
    println!("tables: {:.0?}", t.elapsed());
    let mut rng = Rng(42);
    let mut times = Vec::new();
    let mut lens = [0usize; 21];
    for _ in 0..count {
        let c = cube_at(rng.address());
        let t = Instant::now();
        let s = solver::solve(&c);
        times.push(t.elapsed().as_secs_f64() * 1000.0);
        lens[s.moves.len()] += 1;
    }
    times.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let mean = times.iter().sum::<f64>() / times.len() as f64;
    println!("solve ms: mean {:.1}  median {:.1}  p95 {:.1}  max {:.1}", mean, times[times.len() / 2], times[times.len() * 95 / 100], times[times.len() - 1]);
    println!("lengths 14..20: {:?}", &lens[14..]);
    for (i, (_, c, _)) in antipodes::all().iter().take(1).enumerate() {
        let t = Instant::now();
        let s = solver::solve(c);
        println!("antipode {i}: {} moves in {:.0?}", s.moves.len(), t.elapsed());
    }
}
