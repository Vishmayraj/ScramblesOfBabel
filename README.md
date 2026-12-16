# Scrambles of Babel

**Live: [vishmayraj.github.io/ScramblesOfBabel](https://vishmayraj.github.io/ScramblesOfBabel/)**

A Rubik's Cube can be arranged in exactly **43,252,003,274,489,856,000** ways. This site gives every one of them a permanent number, from Cube №0 (solved) to Cube №43,252,003,274,489,855,999, and shows any of them as a real 3D cube you can turn, scrub back to solved and share.

Nothing is stored. There is no server, database or account. Every cube is computed from its number, and every number from its cube, in your browser. A link like `#k=47553` will open the same cube on any device, forever.

It is a cousin of Jorge Luis Borges' *Library of Babel* and Jonathan Basile's online version of it: a library holding every possible book, almost all of them nonsense. Here, the library holds every possible cube.

---

## Contents

1. [What you can do](#what-you-can-do)
2. [How the numbers work](#how-the-numbers-work)
3. [Words into cubes: Spells and sealed words](#words-into-cubes-spells-and-sealed-words)
4. [The way home: the solver](#the-way-home-the-solver)
5. [Antipodes, Most scrambled, Mirror and Nearby](#antipodes-most-scrambled-mirror-and-nearby)
6. [Finding a real cube and pattern search](#finding-a-real-cube-and-pattern-search)
7. [Links](#links)
8. [Keyboard](#keyboard)
9. [The 3D cube](#the-3d-cube)
10. [Run it, build it, test it](#run-it-build-it-test-it)
11. [The `babel` command line](#the-babel-command-line)
12. [Deploying](#deploying)
13. [Project layout](#project-layout)
14. [Credits](#credits)

---

## What you can do

| On the site | What happens |
|---|---|
| **New cube** | A random cube from anywhere in the archive. |
| **Type a name** | Any text becomes a cube. Short text *spells* its cube and can be read back from it. Longer text is *sealed*: it always gives the same cube, but nobody can read the words back. |
| **The rail** (0 → 20) | Scrub, play or step the cube's way home. Every cube is at most 20 turns from solved. |
| **Change › Most scrambled** | A cube proven to need all 20 turns. No cube needs more. |
| **Change › Antipode** | A cube exactly 20 turns from *the cube you're on*, as far from it as any cube can be. Steps through four. |
| **Change › Reverse** | The inverse cube: the turns that make it, played backwards. |
| **Change › Mirror** | One of the cube's 48 symmetric twins (rotated or reflected). |
| **Change › Nearby** | Cubes a single turn away from yours. |
| **Find my cube** | Paint the stickers of a real cube in your hand, or type the moves you made, and get its number. |
| **Patterns** | Paint some stickers and leave others blank. It counts every cube that matches and steps through them. |
| **Share** | A link to the exact cube, a Story-sized image, or the system share sheet. |
| **About** | The ideas behind it, a glossary and "Things you might not know". |

Everything also works by keyboard, in a Night theme, with colour letters for colour-blind visitors, with reduced motion, and with sound and haptics that can be turned off.

---

## How the numbers work

A cube state is fully described by four things, and each is ranked into one mixed-radix number:

| Part | Choices | How it's ranked |
|---|---|---|
| Where the 8 corners are | 8! = 40,320 | Lehmer code |
| Where the 12 edges are | 12!/2 = 239,500,800 | Lehmer code (only half are reachable: corner and edge parity must agree) |
| How the corners are twisted | 3⁷ = 2,187 | Base 3; the 8th corner's twist is forced |
| How the edges are flipped | 2¹¹ = 2,048 | Base 2; the 12th edge's flip is forced |

40,320 × 239,500,800 × 2,187 × 2,048 = **43,252,003,274,489,856,000 = N**. Every integer below N is exactly one reachable cube, with no gaps and no impossible cubes.

Ranking alone would put similar cubes on neighbouring numbers, so Cube №1 would look almost solved. A fixed **8-round Feistel network** over 66-bit blocks, cycle-walked to stay inside [1, N), shuffles the numbers. Neighbours become strangers, but the map stays an exact, reversible bijection. Solved is fixed at **Cube №0**.

The engine lives in `engine/src/rank.rs`, with a JavaScript mirror in `src/engine/rank.js`. The tests check that the two agree.

---

## Words into cubes: Spells and sealed words

Text becomes a cube in one of two ways.

### Spells (reversible)

The alphabet has 32 signs: `a–z`, space, and `. , ' ! ?`.

- 32 signs means 5 bits per character.
- A cube holds about 65.2 bits (log₂ N).
- So **any 13 characters always fit**, and 14 fit when their numeral is below N.

Text is read as a *bijective base-32 numeral* ("a" = 1, …, "?" = 32, "aa" = 33, …). Then a second keyed Feistel permutation of [1, N) scatters it. Short words land on big, arbitrary-looking numbers ("anna" is Cube №19,938,318,478,259,433,793, "a" is somewhere in the quintillions), yet every number reads back as exactly one text.

So **every cube spells something**, at most 14 characters, almost always nonsense, as in any honest library. Paint a cube into *Find my cube* and its words come back out.

Capitals are lowered and curly quotes straightened. Spaces count: "anna" and "anna " are different cubes.

Why only thirteen? Each extra sign costs bits. 32¹⁴ is already about 17 times more messages than there are cubes, so longer text cannot all be readable: some cubes would have to spell two things at once. Adding digits would make it worse, since 36+ signs need 6 bits each, which leaves about 10 characters.

### Sealed (one-way)

Anything else (longer text, other characters, or a spell you choose to keep secret) is a **fingerprint**: SHA-256 of the exact UTF-8 text, reduced mod N. The same words always give the same cube, but the cube cannot be turned back into words. Only someone who already knows the words can find it. Sealed cubes share as `#k=<number>&sealed`, so the words never appear in the link. Opened from a link, a sealed cube shows *Sealed* rather than the letters its number happens to spell, which are not the message.

Sealed text is exact: "Im just better" and "im just better" are different cubes.

The code is in `engine/src/text.rs` and `src/engine/text.js`. They are mirrored and cross-checked in the tests.

---

## The way home: the solver

Each cube shows a path home of at most 20 face turns (half-turn metric). The path comes from a **two-phase solver** (Kociemba's algorithm, IDA* with pruning tables) in the Rust engine, compiled to WebAssembly and run in a Web Worker so the page never stalls.

- The search uses a fixed **node budget**, never a clock. The same cube always gets the same path, on every device.
- Paths are short but not always the shortest. Most cubes are actually 18 turns from solved, but the paths shown often read 19 or 20.
- God's number is 20: every cube can be solved in 20 turns or fewer (Rokicki, Kociemba, Davidson and Dethridge, 2010).

---

## Antipodes, Most scrambled, Mirror and Nearby

- **Most scrambled**: positions proven to need all 20 turns, the *antipodes of Solved*. The engine knows four, built from two published depth-20 positions and their symmetries and inverses:
  - the **Superflip** (Michael Reid, 1995);
  - the **Superflip with Fourspot** (listed on Jaap Scherphuis's Cayley graph page).

  Their 20-move paths are stored, so no search is needed.
- **Antipode** (of any cube): for the cube X you're on, play a known depth-20 antipode A's twenty turns after it. The distance from X to X·A equals the depth of A, which is 20, so the result is exactly as far from X as any cube can be. "Most scrambled" is just the antipode of Solved.
- **Reverse**: the inverse permutation, X⁻¹.
- **Mirror**: conjugation by one of the cube's 48 symmetries (24 rotations, plus their mirror images). Same difficulty, different look.
- **Nearby**: each of the 18 cubes one face turn away.

---

## Finding a real cube and pattern search

**Find my cube › By stickers** is a 2D net you paint with the six colours. It refuses impossible stickers as you go:
- a tenth of any colour;
- two colours that never share a piece, such as white next to yellow;
- a corner with its colours in the wrong order;
- a piece that's already been used.

A refused sticker shakes and buzzes. When all 54 are painted, the cube's number appears.

**By moves** takes standard notation (`R U R' U' F2 …`).

**Patterns** lets you paint only some stickers. The engine counts every cube that matches exactly and lets you step through them in order. The count is exact, even when it's in the quintillions.

---

## Links

All state lives in the URL fragment, so links work on any static host and never reach a server.

| Link | Opens |
|---|---|
| `#k=47553` | Cube №47,553 (commas allowed). Every shared link is this form: the number alone. A spelled cube reads its own words back, so words never need to travel. |
| `#k=…&sealed` | A cube sealed from words. The words are not in the link; the page just says it was sealed instead of showing the number's own (nonsense) letters. |
| `#ink=anna` | The cube that spells "anna" (accepted, then rewritten to `#k=`) |
| `#seed=…` | A sealed cube from text. It is rewritten to `#k=` once opened, so the words don't stay in the address bar |
| `#moves=R.U.R'.U'` | The cube made by those moves |
| `#p=…` | A pattern search |
| `#about` | The About page |
| *(none)* | The front page |

---

## Keyboard

| Key | Does |
|---|---|
| `←` `→` (`⇧` for ends), `Home` `End`, `Space` | Step, jump or play along the rail |
| `R` | New cube |
| `A` | Most scrambled |
| `O` / `⇧O` | Next / previous antipode of this cube |
| `I` | Reverse |
| `S` / `⇧S` | Next / previous mirror |
| `N` / `⇧N` | Next / previous nearby cube |
| `L` | Find my cube |
| `P` | Patterns |
| `C` | Copy link |
| `M` | Sound |
| `0` | Reset the view |
| `/` | Type a name |
| `?` | All shortcuts |

Single-letter shortcuts can be switched off in settings (WCAG 2.1.4).

---

## The 3D cube

The cube is drawn with three.js and modelled on a modern stickerless speed cube:

- **No stickers.** Each piece is white plastic wearing a coloured shell on each outer face. Pieces touch with no gaps, and the seams are only where rounded edges meet.
- **Squircle centres** with a gentle dome. Edge pieces are curved on the side facing the centre and crisp outside. Corners are plain.
- **Dark crevices** where a centre meets its neighbours, for depth.
- **Our logo**, a line-drawn cube, is printed on the white centre.
- **Glossy clearcoat** on the coloured tiles. The white insides are matte, with a fine weave and moulded relief that you only see mid-turn. A fixed white core means you never see through the cube.
- **Palette**: white `#FFFFFF`, red `#B71234`, green `#009B48`, yellow `#FFD500`, orange `#FF5800`, blue `#0046AD` (`src/colors.js`, shared with the 2D painting nets).
- **About 37k triangles**, smooth on phones.

The full geometry, material and lighting spec is in [DESIGN.md](DESIGN.md#3d-cube-geometry-materials-lighting).

---

## Run it, build it, test it

You need Node 20+ (CI uses 24).

```powershell
npm install
```

```powershell
npm run dev
```

The dev server runs at http://localhost:5180.

```powershell
npm run build
```

This writes a static site to `dist/`.

```powershell
npm test
```

The tests round-trip Solved, the superflip and thousands of random cubes and addresses. They check that every address spells text that leads back to it, and that the JavaScript and Rust engines agree on addresses, inscriptions and fingerprints.

### The engine (Rust → WebAssembly)

The built engine is committed in `public/engine/` (`babel.js` and `babel_bg.wasm`), so **you don't need Rust to run or deploy the site**. To change the engine:

```powershell
rustup target add wasm32-unknown-unknown
```

```powershell
cargo install wasm-bindgen-cli --version 0.2.130
```

```powershell
npm run engine
```

That rebuilds the wasm and the native `babel` binary. Rust's own tests:

```powershell
cd engine; cargo test --release
```

---

## The `babel` command line

`npm run engine` also builds `engine/target/release/babel`, which can do everything the site can. Add `--json` for machine-readable output.

| Command | Does |
|---|---|
| `babel k 123456789` | Show cube №123,456,789: its stickers, path home and spell |
| `babel seed "a secret"` | Sealed cube from text |
| `babel ink "hello, anna!"` | Cube that spells the text |
| `babel spell 47553` | What a number spells |
| `babel moves "R U R' U'"` | Cube from moves |
| `babel stickers UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB` | Cube from 54 stickers (URFDLB order) |
| `babel pattern …` | Count and list cubes matching a partial pattern |
| `babel inverse <addr>` | The reverse cube |
| `babel twin <addr> <k>` | Mirror twin k of 48 |
| `babel antipode [n]` | Known depth-20 antipodes |
| `babel facelets`, `babel fp` | Sticker layout; raw fingerprint |
| `babel verify [count]` | Round-trip check of random addresses and spells |
| `babel bench [count]` | Solver speed |

---

## Deploying

The site is static, and every link uses `#`, so no rewrite rules are needed. The build uses relative paths (`base: './'`), so it works from any subfolder.

**GitHub Pages (current).** `.github/workflows/pages.yml` runs on every push to `main`: install, test, build, publish `dist/`. Turn it on once under *Settings → Pages → Source: GitHub Actions*.

**Any other static host** (Render, Netlify, Cloudflare Pages…): build command `npm ci && npm run build`, publish directory `dist`. Link previews use absolute URLs in `index.html` (`og:url`, `og:image`), so update those if the site moves.

---

## Project layout

```
index.html              the whole page: front, desk, drawers, About
src/
  main.js               state, URL routes, every interaction
  scene.js              the 3D cube (three.js)
  colors.js             piece colours, shared by 3D and 2D
  net.js                2D cube net painter with live validity checks
  ui.js                 the rail (scrubber) and small UI pieces
  engine-client.js      talks to the worker
  engine.worker.js      runs the wasm engine off the main thread
  engine/               JS reference engine: rank, cube, facelets, text
  styles.css
engine/                 Rust engine
  src/rank.rs           cube ↔ number bijection, Feistel
  src/solver.rs         two-phase solver, deterministic budget
  src/text.rs           spells and fingerprints
  src/antipodes.rs      proven depth-20 positions
  src/symmetry.rs       48 symmetries
  src/pattern.rs        exact partial-pattern counting and stepping
  src/wasm.rs           browser bindings
  src/bin/babel.rs      the CLI
public/
  engine/               prebuilt wasm (committed)
  fonts/                Martian Mono, Source Serif 4 (OFL)
  og.png, icons, manifest.webmanifest
test/engine.test.js     JS ↔ Rust cross-checks and round trips
scripts/build-engine.mjs
BIBLE.md                the concept
DESIGN.md               the design system: colour, type, layout, motion, sound, copy, the cube
ux/                     usability review reports
```

---

## Credits

- God's number 20: Tomas Rokicki, Herbert Kociemba, Morley Davidson and John Dethridge, *cube20.org*, 2010.
- Two-phase algorithm: Herbert Kociemba.
- Superflip as a depth-20 position: Michael Reid, 1995. Superflip with Fourspot: Jaap Scherphuis's puzzle pages.
- The idea: Jorge Luis Borges, *The Library of Babel* (1941), and Jonathan Basile's *libraryofbabel.info*.
- Fonts: Martian Mono and Source Serif 4, under the SIL Open Font License.
