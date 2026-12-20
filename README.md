# Scrambles of Babel

**Live: [vishmayraj.github.io/ScramblesOfBabel](https://vishmayraj.github.io/ScramblesOfBabel/)**

Paper (preprint): [doi:10.5281/zenodo.25456906](https://doi.org/10.5281/zenodo.25456906)
Code, models and papers on Zenodo: [doi:10.5281/zenodo.25456158](https://doi.org/10.5281/zenodo.25456158)

A Rubik's Cube can be arranged in exactly **43,252,003,274,489,856,000** ways. This site gives every one of them a permanent number, from Cube №0 (solved) to Cube №43,252,003,274,489,855,999, and shows any of them as a real 3D cube you can turn, scrub back to solved and share.

Nothing is stored. There is no server, database or account. Every cube is computed from its number, and every number from its cube, in your browser. A link like `#k=47553` will open the same cube on any device, forever.

It is a cousin of Jorge Luis Borges' *Library of Babel* and Jonathan Basile's online version of it: a library holding every possible book, almost all of them nonsense. Here, the library holds every possible cube.

---

## Contents

1. [What you can do](#what-you-can-do)
2. [How the numbers work](#how-the-numbers-work)
3. [Words into cubes](#words-into-cubes)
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
| **Type a name** | Anything you can type on a keyboard becomes a cube that *spells* it. Any 9 characters always fit, and plain English goes much further. Share the number and whoever opens it reads the words back, exactly. Text that can't fit is refused with the reason. |
| **The rail** (0 -> 20) | Scrub, play or step the cube's way home. Every cube is at most 20 turns from solved. |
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

## Words into cubes

Text becomes a cube in one of two ways.

### Spells (reversible)

Any printable ASCII text can be spelled: letters in both cases, digits, space and the usual keyboard symbols, 95 signs in all. Every text that fits has exactly one cube, and every cube reads back as exactly one text.

A flat code would cost log₂ 95 ≈ 6.6 bits a character, and a cube holds about 65.2 bits (log₂ N), so only 9 characters would fit. Instead the cube's numbers are split in two:

- **Numbers below F = 95⁰ + 95¹ + … + 95⁹** hold every text of up to 9 characters as a bijective base-95 numeral. So **any 9 characters always fit**, whatever they are.
- **Numbers from F up** hold texts of 10 characters or more, *arithmetic-coded* with a small neural network. Each character gets a share of the remaining numbers in proportion to how likely it is to come next. After the tenth character, exactly one number at each step means "the text ends here". Common English takes big shares and costs few bits; odd strings take small shares and run out sooner.

Decoding walks the same splits, so a number names one text and nothing else, and every number spells something. No character may take more than 80% of a step, so no number spells more than about 200 characters.

The model is a one-layer GRU over characters with 256 hidden units (`engine/src/gru.sbn`, 332 KB, 204 KB gzipped). It is trained in floating point by `paper/scripts/train-char.py` and exported by `paper/scripts/export-char.py` as 8-bit weights with power-of-two scales, a fixed-point hidden state and lookup tables for the activations. Every step is whole-number arithmetic, so the Rust engine (`engine/src/neural.rs`) and the JavaScript in the browser (`src/engine/gru.js`) agree exactly. It learned from public-domain books from Project Gutenberg, English sentences from Tatoeba, film dialogue, tweets, text messages and news headlines, with every test line kept out.

Until December 2026 the site used a letter table instead (`engine/src/model.bin`, built by `scripts/build-model.mjs`; still in `engine/src/text.rs` and `src/engine/letters.js` for the paper's measurements). The network fits nearly twice as many sentences at the same size. Switching changed what every number past F spells.

**How much fits.** On 22,927 Tatoeba sentences held out from training (`paper/results/site-gru-stats.txt`):

| Length | Fit in one cube |
|---|---|
| 1-9 | 100% (always) |
| 10-19 | 99% |
| 20-24 | 98% |
| 25-29 | 94% |
| 30-34 | 85% |
| 35-39 | 65% |
| 40 and up | 20% |

Overall 61% fit, against 33% for the old letter table. The model averages 1.78 bits a character on those sentences. The longest that fit was 74 characters. As you type, a thin line under the field shows how much of the cube the text uses. It starts to glitch as it fills and breaks apart when the text no longer fits.

Then a second keyed Feistel permutation of [1, N) scatters the number. Short words land on big, arbitrary-looking numbers: "anna" is Cube №24,614,554,465,845,098,430, and "a" is somewhere in the quintillions.

Random cubes read like English gone slightly wrong ("Doing that yow frencts k"), as in any honest library. Paint a cube into *Find my cube* and its words come back out.

Curly quotes are straightened and long dashes become "-". Case and spaces count: "anna", "Anna" and "anna " are three different cubes.

### What can't be spelled

Text longer than a cube can hold, or with characters that are not on a keyboard (accents, emoji), is not turned into a cube: the field says why ("Too long for one cube", "Can’t spell “é”") and the cube stays put. The site never gives you a cube that won't read your words back.

The engine still has a one-way fingerprint (SHA-256 of text, mod N) for old `#seed=` links and the `babel seed` command; typing never uses it.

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
| `#ink=anna` | The cube that spells "anna" (accepted, then rewritten to `#k=`) |
| `#seed=…`, `#k=…&sealed` | Older sealed-cube links: still open, rewritten to `#k=` |
| `#moves=R.U.R'.U'` | The cube made by those moves |
| `#p=…` | A pattern search |
| `#about` | The About page |
| *(none)* | The front page |

---

## Keyboard

| Key | Does |
|---|---|
| `←` `->` (`⇧` for ends), `Home` `End`, `Space` | Step, jump or play along the rail |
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

### The engine (Rust -> WebAssembly)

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

### The model

The network is committed twice, as `engine/src/gru.sbn` (read by Rust) and `src/engine/gru-model.js` (the same bytes in base64). Retraining it changes what every number spells, so only do it on purpose. Training needs Python with PyTorch (CPU is enough, about 4 hours) and the data below plus the cleaned informal sets from `paper/scripts/prep-mixed.mjs`:

```powershell
python paper/scripts/train-char.py --books <books-folder> --sentences eng_sentences.tsv --extra movie-lines.txt --extra tweets.txt --extra sms-nus.txt --extra headlines.txt --hidden 256 --steps 30000 --out char.pt --test paper/data/heldout.txt
```

```powershell
python paper/scripts/export-char.py char.pt engine/src/gru.sbn --hidden 256
```

```powershell
node scripts/gru-to-js.mjs
```

Then `npm run engine` and `npm test`. Training is not bit-reproducible across machines, so the committed file is the record (SHA-256 `2b9a26f5...92fd89e9`).

### The letter model

The old letter table is committed twice, as `engine/src/model.bin` (read by Rust) and `src/engine/model.js` (the same bytes in base64, read by the browser). Both are written by `scripts/build-model.mjs`. Rebuilding it changes what every number spells, so only do it on purpose. You need:

- a folder of Project Gutenberg plain-text books (the 49 used are listed in `paper/data/gutenberg-ids.txt`),
- Tatoeba's English sentences, `eng_sentences.tsv` from https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2,
- a list of common English words, most common first (the google-10000-english list).

```powershell
node --max-old-space-size=12000 scripts/build-model.mjs --books <books-folder> --sentences eng_sentences.tsv --words common10k.txt --holdout paper/data/chat.txt --buckets 16384 --keep 6 --heldfile heldout.txt --out
```

It holds back every 100th sentence and writes those to `--heldfile`, scores them, and prints the model size. `--holdout` keeps any sentence matching the given test messages out of training. Then run `npm run engine` so the wasm and the CLI pick up the new model, and `npm test`.

To measure capacity on sentences the model never saw:

```powershell
cd engine; cargo run --release --example capacity -- ../paper/data/heldout.txt
```

Other research probes live in `engine/examples/` (`fit`, `words`, `mirrors`, `ideas`, `physical`); each says what it does at the top.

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

**GitHub Pages (current).** `.github/workflows/pages.yml` runs on every push to `main`: install, test, build, publish `dist/`. Turn it on once under *Settings -> Pages -> Source: GitHub Actions*.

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
  engine/gru.js         the integer GRU coder (matches engine/src/neural.rs)
  engine/gru-model.js   the GRU model (base64), written by scripts/gru-to-js.mjs
  engine/letters.js     the old letter-table coder, for the paper's measurements
  engine/model.js       the letter model (base64), written by scripts/build-model.mjs
  styles.css
engine/                 Rust engine
  src/rank.rs           cube ↔ number bijection, Feistel
  src/solver.rs         two-phase solver, deterministic budget
  src/neural.rs         spells: the integer GRU coder the site uses
  src/gru.sbn           the GRU model (SBN1 format)
  src/text.rs           fingerprints, the Feistel scatter, and the old letter-table coder
  src/model.bin         the letter model, written by scripts/build-model.mjs
  src/antipodes.rs      proven depth-20 positions
  src/symmetry.rs       48 symmetries
  src/pattern.rs        exact partial-pattern counting and stepping
  src/wasm.rs           browser bindings
  src/bin/babel.rs      the CLI
  examples/             research probes: capacity, fit, words, mirrors, ideas, physical
public/
  engine/               prebuilt wasm (committed)
  fonts/                Martian Mono, Source Serif 4 (OFL)
  og.png, icons, manifest.webmanifest
test/engine.test.js     JS ↔ Rust cross-checks and round trips
scripts/build-engine.mjs
scripts/build-model.mjs builds the letter model from books, sentences and a word list
paper/                  notes and data for writing this up as a paper
BIBLE.md                the concept
DESIGN.md               the design system: colour, type, layout, motion, sound, copy, the cube
```

---

## Credits

- God's number 20: Tomas Rokicki, Herbert Kociemba, Morley Davidson and John Dethridge, *cube20.org*, 2010.
- Two-phase algorithm: Herbert Kociemba.
- Superflip as a depth-20 position: Michael Reid, 1995. Superflip with Fourspot: Jaap Scherphuis's puzzle pages.
- Model data: public-domain books from Project Gutenberg; English sentences from Tatoeba (tatoeba.org), CC BY 2.0 FR; the Cornell Movie-Dialogs Corpus; Sentiment140 tweets; the NUS SMS Corpus; UCI News Aggregator headlines.
- Pricing letters by how often they come: Claude Shannon, *Prediction and Entropy of Printed English*, 1951.
- The idea: Jorge Luis Borges, *The Library of Babel* (1941), and Jonathan Basile's *libraryofbabel.info*.
- Fonts: Martian Mono and Source Serif 4, under the SIL Open Font License.

## License

Code and models: MIT (`LICENSE`). Paper text and figures in `paper/tex/`: CC BY 4.0. The training and test data keep their own licenses.
