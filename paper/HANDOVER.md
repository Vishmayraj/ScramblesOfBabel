# Paper handover: fitting English into a Rubik's Cube

Everything needed to write this up, in one place: what was built, the proof, every measurement with the command that reproduces it, prior work, what is new, weak spots, and what to do next. The code lives in this repository. Nothing here depends on any other machine.

Title (decided 2026-12-19): *Lexical Capacity of a Rubik's Cube: Packing Natural Language into 3x3x3 Permutation States* (formerly "How Many Words Fit in a Rubik's Cube?") The paper is about maximising how much of the lexicon one cube stores, measured in words. Earlier working titles, now subtitles at most:
- *Scrambles of Babel: every Rubik's Cube spells something*
- *A language model in your hand: storing English in the 43 quintillion states of a Rubik's Cube*
- *Priced text: a bijective, model-shaped code between English and cube states*

The draft is `paper/tex/main.tex`; the overnight results are in `paper/RESULTS.md` and `paper/results/`.

---

## 1. The one-paragraph version

A 3x3x3 Rubik's Cube has N = 43,252,003,274,489,856,000 states, about 2^65.23. We give every state a number and every number a cube (exact bijection, Lehmer codes and a Feistel shuffle). We then give every number a text, again as an exact bijection: any 9 printable ASCII characters always fit, and longer text is arithmetic-coded with a small n-gram letter model, so plain English is cheap and odd strings are expensive. On 22,927 held-out English sentences, 33.2% fit in one cube, against 1.9% for the best flat code (a 32-sign lowercase alphabet, 13 characters) and 1.2% for flat ASCII (9 characters). 96% of sentences of 10 to 19 characters fit, 90% of 20 to 24, and two in three of 25 to 29. Because the map is a bijection, it also runs backwards: every one of the 43 quintillion cubes reads as exactly one text, and a random cube reads like English gone slightly wrong ("Doing that yow frencts k"). It is Borges's Library of Babel, made of a toy you can hold.

## 2. Where everything is

| Thing | Path |
|---|---|
| Live site | https://vishmayraj.github.io/ScramblesOfBabel/ |
| Text coder, Rust (the reference) | `engine/src/text.rs` |
| Text coder, JavaScript (runs in the browser, must match Rust exactly) | `src/engine/text.js` |
| Letter model (binary) | `engine/src/model.bin` (288,007 bytes; 206 KB gzipped) |
| Letter model (same bytes, base64, for the browser) | `src/engine/model.js` |
| Model builder | `scripts/build-model.mjs` |
| Model experiments harness (unquantised, many context shapes) | `paper/scripts/model-experiments.mjs` |
| Cube to number | `engine/src/rank.rs`, `src/engine/rank.js` |
| Capacity measurement | `engine/examples/capacity.rs` |
| Other probes | `engine/examples/fit.rs`, `words.rs`, `mirrors.rs`, `ideas.rs`, `physical.rs` |
| Tests (Rust) | `cd engine; cargo test --release` (32 tests) |
| Tests (JS, including Rust vs JS cross-checks) | `npm test` (13 tests) |
| Data | `paper/data/` (see its README) |

Building: `npm install`, `npm run dev` (http://localhost:5180), `npm test`, `npm run build`. Rust: `rustup target add wasm32-unknown-unknown`, `cargo install wasm-bindgen-cli --version 0.2.130`, `npm run engine`. No Python is needed anywhere.

## 3. The method, exactly

### 3.1 Cube to number

Corner permutation, edge permutation, corner twists and edge flips are ranked (Lehmer codes, mixed radix) into [0, N). Solved is 0. The rank is passed through an 8-round Feistel network on 66-bit blocks, cycle-walked back into range, so neighbouring numbers are unrelated cubes. All of this is a bijection on [0, N). Paths home come from Kociemba's two-phase solver with fixed budgets, so every device shows the same path (at most 20 moves; often 19 or 20, not always optimal).

### 3.2 Text to number

Alphabet: the 95 printable ASCII characters, space (32) to tilde (126). Curly quotes are straightened, en and em dashes become "-", no-break space becomes space. Anything else is refused.

Let F = 95^0 + 95^1 + ... + 95^9 = (95^10 - 1)/94 = 636,954,190,679,126,496, the number of texts of length 0 to 9. F/N = 1.47%.

**Short texts, [0, F).** A text of length at most 9 is its bijective base-95 numeral: digit value = ASCII code - 31, so "" is 0, " " is 1, "~" is 95, "  " is 96, and "~~~~~~~~~" is F - 1.

**Long texts, [F, N).** Texts of length 10 or more are arithmetic-coded into the interval [lo, lo + size), starting from lo = F, size = N - F. At each character the model gives a row of 95 positive integer weights. They are summed in a fixed coding order into cum[0] = 0 < cum[1] < ... < cum[95] = tot. If the character sits at position p in the coding order:

- For the first 10 characters (i < 10) the text cannot end, so the whole interval goes to characters: from = floor(size * cum[p] / tot), to = floor(size * cum[p+1] / tot).
- From the 11th character on (i >= 10), number lo itself means "the text ends here", and the rest is split: from = 1 + floor((size - 1) * cum[p] / tot), to = 1 + floor((size - 1) * cum[p+1] / tot).
- Then lo += from, size = to - from. If to == from, the text does not fit (TooLong).

The text's number is the final lo. Decoding runs the same splits: at step i >= 10, if n == lo, stop; otherwise binary-search the unique p with from <= n - lo < to, emit that character, narrow, repeat.

**Scatter.** The resulting number x is passed through a second keyed Feistel permutation of [1, N) (cycle-walked; 0 stays 0), so "a" is not Cube 1 but somewhere in the quintillions. The empty text is Solved. "anna" is Cube 24,614,554,465,845,098,430.

### 3.3 The letter model

All integers, so Rust and JavaScript agree bit for bit.

- **Classes.** 31 context classes: a-z case-folded (0-25), space (26), digit (27), `.` `!` `?` (28), any other (29), start of text (30).
- **Base table.** 961 rows (class of the character two back, class of the previous character) by 95 one-byte codes.
- **Word table.** 16,384 hashed buckets, each with 6 overrides (character byte, code byte; 255 means unused). It holds what the base row gets wrong inside particular words and after particular words.
- **Word hashes (uint32).** On each letter, word = ((word XOR (ch OR 32)) * 16777619 + 1) mod 2^32. On any non-letter: if word != 0 then prev = word; word = 0.
- **Bucket.** If word == 0 and the previous character was a space: x = prev * 7 + 12345; otherwise x = word * 31 + c2 * 961 + c1 (all mod 2^32). bucket = ((x * 0x9E3779B1) mod 2^32) mod 16384.
- **Weights.** code byte c gives weight (8 + (c AND 7)) << (c >> 3). That is a log scale with 8 steps per doubling (about 9% apart), codes 0 to 191.
- **Cap.** If the largest weight is more than 4 times the sum of the rest, it is lowered to exactly 4 times the rest (ties go to the lowest index). No character ever takes more than 80% of a step. This is what bounds the length of any spelling (section 4).
- **Coding order.** The 95 characters sorted by training frequency, rarest first, with "e" forced last. The last position in the order always keeps at least one number (see the bijection proof), so putting a common letter there stops random cubes ending in a strange symbol (the first version ended them in "~").
- **File format.** "SBM1", buckets (u32 little-endian), keep (u8), order (95 bytes), base (961 x 95), word (buckets x keep x 2).

**Training.** `scripts/build-model.mjs` counts over:
- the 49 Gutenberg books (37 MB, split into sentences),
- the 2,016,142 Tatoeba English sentences,
- the common-word list, each word weighted by rank.

Every sentence is added twice, as written and lowercased, so both styles are cheap. Every 100th sentence (counter, both copies together) is held out. Probabilities are smoothed: p1 = (c1 + 4 p0)/(T1 + 4) from the base row, then p = (1 - EPS)(c2 + 6 p1)/(T2 + 6) + EPS(0.9 p0 + 0.1/95), with EPS = 0.01, where p0 is the unigram. The code is round(8 log2(p * 2^26 / 8.5)), clamped to 0..191. A word bucket keeps the 6 characters whose code differs most from the base row, weighted by how often they occur.

Build output: 4,560,252 training messages, 45,854 held out (22,927 sentences x 2 cases); 2.338 bits/char held out (both cases); 2.547 bits/char on chat.txt; 49 of 50 chat messages fit.

## 4. The proof (exact bijection)

Claim: let Fit be all texts of length 0 to 9 plus all texts of length >= 10 whose encoding never meets an empty subinterval. Then encode is a bijection from Fit onto [0, N), and decode is its inverse. After scattering (a bijection on [0, N)) and the cube map (a bijection [0, N) to cube states), every text in Fit has exactly one cube and every cube has exactly one text.

1. **Positive weights.** Every code gives weight >= 8. The cap only lowers the top weight to 4 x rest >= 4 x 94 x 8 > 0. So cum is strictly increasing: cum[0] = 0 < ... < cum[95] = tot.
2. **Each step partitions the interval.** For i < 10, the boundaries b_p = floor(size * cum[p] / tot) are non-decreasing with b_0 = 0 and b_95 = size, so the 95 subintervals [lo + b_p, lo + b_{p+1}) partition [lo, lo + size), some possibly empty. For i >= 10, b_p = 1 + floor((size - 1) cum[p] / tot) has b_0 = 1 and b_95 = size, so {lo} plus the 95 subintervals partition the interval.
3. **Prefix invariant.** By induction on the prefix s, the numbers in [F, N) whose decoding starts with s form exactly the interval the encoder reaches after s. Steps 1 and 2 give the induction step: decoding picks the unique non-empty subinterval holding n, and the encoder narrows to the same one.
4. **Encode then decode.** If t is in Fit and has length >= 10, its final interval is non-empty with lo = encode(t). Decoding lo follows t's characters by step 3, and after the last one it finds n == lo with i >= 10, so it stops. decode(encode(t)) = t.
5. **Decode then encode.** Every n in [F, N) decodes to some t of length >= 10 (the first 10 steps never stop, and each later step either stops or picks a non-empty subinterval). Re-encoding t retraces the same intervals and ends at lo = n. encode(decode(n)) = n.
6. **The two ranges never meet.** Short texts live only in [0, F) and long texts only in [F, N). Bijective base-95 is a bijection between texts of length 0 to 9 and [0, F).
7. **Termination and a length bound.** When i >= 10 a subinterval has width w = floor(A + B) - floor(A) < B + 1, where B = (size - 1) * weight / tot <= 0.8 (size - 1) by the cap. So size' - 1 < 0.8 (size - 1): the interval shrinks geometrically and decoding ends. The first 10 steps shrink it too (size' < 0.8 size + 1). So no number spells more than about log(N)/log(1.25), roughly 203 characters, plus a handful. Measured: 200,000 random cubes give mean 24.6 characters, median 25, 99th percentile 34, longest 46.
8. **No overflow, exact on both sides.** tot <= 95 x weight(191) < 2^34 and size < 2^66, so every product is < 2^100. That fits in u128 (Rust) and BigInt (JS). There is no floating point in the coder; floats appear only in the fill meter and in `cost()`.

What the proof does not say: the code is not optimal (the integer floors waste a little, about 0.02 bits per cube for the length split), and "fits" depends on the exact model.

**Checks in the code:**
- Rust round trips 20,000 random cubes plus the boundaries 0, 1, 94, 95, 96, F - 1, F, F + 1, N - 1 (`every_address_reads_back`).
- JS round trips 3,000 more.
- Rust and JS are compared on 69 values on every `npm test`.
- `f_counts_short_texts` checks F.

A mid-project design idea, "try the priced code and the flat code and keep the shorter", was rejected because it breaks the bijection: a number could read as "cat" while "cat" encodes elsewhere. The length split gets the same guarantee (any 9 characters fit) at a cost of about 0.02 bits, with no duplicates.

## 5. Results (all reproducible)

### 5.1 Capacity on held-out sentences (headline)

```
cd engine
cargo run --release --example capacity -- ../paper/data/heldout.txt
```

22,927 sentences, none seen in training, median length 35 characters, mean cost 2.358 bits/char.

| Code | Share of sentences that fit in one cube |
|---|---|
| **Priced (this work)** | **33.2%** |
| 32 signs, a-z . , ' ! ? (13 chars; also needs lowercase-only text) | 1.9% |
| 95 signs flat (9 chars) | 1.2% |
| 7-bit ASCII (9 chars) | 1.2% |
| Bytes (8 chars) | 1.0% |

| Length | Sentences | Priced fit % | 32-sign fit % | 95-flat fit % |
|---|---|---|---|---|
| 1-9 | 267 | 100.0 | 74.2 | 100.0 |
| 10-14 | 429 | 96.0 | 53.4 | 0 |
| 15-19 | 1,300 | 96.2 | 0 | 0 |
| 20-24 | 2,483 | 89.7 | 0 | 0 |
| 25-29 | 3,260 | 65.8 | 0 | 0 |
| 30-34 | 3,439 | 31.1 | 0 | 0 |
| 35-39 | 2,889 | 7.6 | 0 | 0 |
| 40-44 | 2,212 | 0.9 | 0 | 0 |
| 45+ | 6,648 | 0 | 0 | 0 |

- Under half fit from length 30.
- The longest held-out sentence that fit is 43 characters: "I thought you said that you didn't do that."
- On the 50 hand-written chat messages (`paper/data/chat.txt`, median 14 characters) 98% fit, against 42% for the 32-sign code, 10% for flat ASCII and 2% for bytes. Treat this as a tuning set, since it guided design choices.

Sample costs (`cargo run --release --example fit`), out of about 65.2 bits:

| Text | Bits | Fits? |
|---|---|---|
| "i love you" | 18.6 | yes |
| "i love you so much" | 37.5 | yes |
| "Meet me at the station." | 49.6 | yes |
| "Merry Christmas!" | 49.8 | yes |
| "happy birthday mom!" | 55.2 | yes |
| "can't wait to see you tomorrow" | 55.8 | yes |
| "see you at 9pm!" | 57.6 | yes |
| "vishmayraj" | 64.0 | yes |
| "the quick brown fox jumps" | 74.6 | no |
| "qzxj vkpw" | 104.7 | yes (9 chars always fit) |

### 5.2 What random cubes say

200,000 random cubes: mean spelling 24.6 characters, median 25; 1% are 9 or fewer (the flat region is 1.47% of numbers); 99% are 34 or fewer; the longest seen was 46. Examples: "i samfoo?do think my t", "the pain   us want?\" sc", "Doing that yow   frencts k", "Them or cert he My note". This is the Library of Babel property: not uniform noise like Basile's library, but text shaped like English.

### 5.3 Model experiments (bits per character, lower is better)

From `paper/scripts/model-experiments.mjs` (unquantised) and the builder. The "chat" set is the 50 messages.

| Model | Training data | chat bits/char | chars per cube |
|---|---|---|---|
| order-2 classes, EPS 0.1 | 12 books | ~4.0 | ~16 |
| order-2, EPS 0.01 | 49 books | 3.24 | ~20 |
| + word-so-far hash, 8k buckets | 49 books | 2.78 | 23.5 |
| + previous word, 16k buckets | books + Tatoeba | 2.455 | 26.6 |
| final, quantised, 16384 x 6 | books + Tatoeba + words | 2.547 (held-out 2.338) | ~26-28 |

What hardly mattered: the smoothing constants, any EPS at or below 0.02, and the weight given to the word list. What mattered most: everyday sentences (Tatoeba) instead of only 19th-century prose, and the previous word.

Table layout at about the same 206 KB gzipped:

| Buckets x overrides | Held-out bits/char | Chat bits/char |
|---|---|---|
| 8192 x 12 | 2.428 | 2.597 |
| 12288 x 8 | 2.365 | 2.536 |
| **16384 x 6 (chosen)** | **2.338** | 2.547 |
| 24576 x 4 | 2.323 | 2.582 |
| 32768 x 3 | 2.332 | 2.612 |
| 6144 x 16 | 2.499 | - |

### 5.4 Ceilings

- At the measured 2.36 bits/char, one cube is about 65.2 / 2.36 = 27.6 characters on average.
- A strong neural model at about 1 bit/char would give about 65 characters.
- Shannon's 1951 estimate for English, 0.6 to 1.3 bits/char, gives about 50 to 110.

So the remaining headroom is roughly 2x to 4x, and almost all of it needs much more model than 200 KB of tables.

An earlier experiment that explains the model: the greedy cheapest string under the old model was `" and the the the ..."`, 42 characters for 64.9 bits. The model only remembers two characters plus the current and previous word, so greedy choices loop. It is an n-gram table, the family Shannon built in 1948, not a neural network.

### 5.5 Physical probes (`cargo run --release --example physical`)

- **One photo.** A photo shows 3 faces (U, R, F). Over random cubes, the cubes still possible number min 2^8.2, median 2^12.7, max 2^16.0. One photo pins down about 52.6 of the 65.2 bits, so a full read needs two photos (or the hidden faces).
- **Misreads.** Of 192,000 two-sticker swaps of different colours, 100% are caught by the cube's own validity rules (parity, twist and flip sums). The cube is its own checksum against this error.
- **Slips.** Take a 50-bit message with a 15-bit check, then 0, 1 or 2 accidental turns. Searching the 289 nearby states recovers the message exactly in about 99.4% of trials, about 0.6% are ambiguous, and none are wrong or lost.
- **Chains.** Read each cube relative to the previous one, and 8 cubes carry a 97-character sentence. Swapping two cubes garbles only that part. The chain probe still splits text into 13-letter pieces from the old code, so it should be redone with the priced coder.

### 5.6 Other probes (`ideas.rs`, `words.rs`, `mirrors.rs`; run before the priced coder, so rerun before quoting)

- **Order** (how many repeats of a word's scramble bring a cube back to solved): word cubes match random cubes (mean 118 vs 121). 8 common words have order 1260, the maximum.
- **Word to word distances** are 18 to 20 turns. love to hate is 20.
- **Mirror spellings** (the 48 symmetries of a word's cube) look like random spellings, as expected from the Feistel shuffle.

## 6. Prior work

**Verify every one of these before citing; some details came from web search summaries.**

Text into Rubik's Cube states (closest):
- **CubeCode** (github.com/EvanZhouDev/cubecode, cubecode.vercel.app). A small hobby project by one developer, not published research; mention it in one line as related work, nothing more. Encodes messages into cube states with scramble instructions, about 65 bits per cube, a flat character code (8-character limit seen on the site), and multiple cubes for longer text. No language model; random cubes do not read as text.
- **quasar098/rubiks-cube-encoding** (GitHub). Packs bytes into cube coordinates with mixed radix; no model.
- **QBEncode** (Devpost). Three-word phrases into a cube state by word index. Earlier notes credited it to Evan Zhou; that was wrong, it is a different team. Check the authors.
- Other: the DurHack Rubik's encoder, onyxblade/cube-mnemonic (not found by a later search; check it exists), and blindfold-solving letter schemes (Speffz), which are memory aids, not storage.

Other objects:
- Cards: Schneier's Solitaire (1999, a cipher keyed by deck order), DeckCrypt (ashfn/deckcrypt, Lehmer ranking of 52 cards), Tim Warriner's Implied Card Method.
- Chess: Desoky and Younis, "Chestega", *Security and Communication Networks* 2(6), 2009, doi 10.1002/sec.99; James Stanley's chess-steg (incoherency.co.uk/chess-steg).
- Go: Hernandez-Castro et al., "Steganography in games...the game of Go", *Computers & Security*, 2006, doi 10.1016/j.cose.2005.12.001.
- 3D prints: AirCode (Li et al., UIST 2017), LayerCode (Maia et al., SIGGRAPH 2019), InfraredTags (Dogan et al., CHI 2022).
- DNA: DNA-of-Things (Koch et al., *Nature Biotechnology* 2020).
- Text in glyphs: FontCode (Xiao, Zhang, Zheng, *ACM TOG* 2018), about 1.8 bits per character.
- Also mentioned: Bosch and Kreiner's domino mosaics, quipu (Urton), and knitting codes.

Language models as codes:
- Shannon, "A Mathematical Theory of Communication", 1948 (n-gram text); "Prediction and Entropy of Printed English", 1951.
- Witten, Neal, Cleary, "Arithmetic coding for data compression", *CACM* 1987 (cite as the standard reference; check).
- Ziegler, Deng, Rush, "Neural Linguistic Steganography", EMNLP 2019 (arXiv 1909.01496). A language model plus arithmetic coding turns bits into fluent text; ours is the same machine pointed the other way.
- Kaptchuk et al., "Meteor", CCS 2021.
- Schroeder de Witt et al., minimum entropy coupling steganography, ICLR 2023.
- Deletang et al., "Language Modeling Is Compression", 2023 (arXiv 2309.10668).
- Format-transforming encryption (Dyer et al., CCS 2013): rank and unrank over languages, bijective.

The Babel idea:
- Borges, "The Library of Babel", 1941.
- Jonathan Basile, libraryofbabel.info (a bijection between addresses and uniform random pages, not English-shaped).

Nobody found (two separate searches) combines (a) an exact bijection between a physical object's states and text, with (b) a language model shaping that text, so that common English fits more and every state reads as English-like text. That combination is the claim. Say it carefully ("to our knowledge").

## 7. What is new, said plainly

1. **An exact, total, model-shaped bijection on a fixed finite range.** Ordinary arithmetic coding is not a bijection on [0, N). It has end-of-text ambiguity, padding and leftover numbers. The length split plus the one-number "ends here" step makes every integer in [0, N) decode to exactly one text and back, with a proof and a guarantee that any 9 characters fit.
2. **Capacity measured, not claimed.** On held-out sentences, 33.2% fit against 1.9% for the best flat code: about 17 times as many. Most sentences up to 25 characters fit, against 13 or 9 for flat codes.
3. **The reverse direction is a feature.** Every cube reads as English-shaped text, the Library of Babel with an object you can hold. Basile's library is uniform; ours is shaped.
4. **Physical properties of the carrier.** The cube detects 100% of sticker-swap misreads by itself. Small slips can be recovered with a short check. One photo leaves about 13 bits unknown.
5. **Bit-exact across languages.** Integer weights let a 206 KB model run identically in Rust and in the browser, which is what makes a shared link and a physical cube read back the same.

What is not new: ranking cube states (Kociemba; hobby projects such as CubeCode), arithmetic coding with language models (Shannon to Deletang), and the Babel idea (Borges, Basile). The contribution is the combination, the exactness, and the measurements.

## 8. Weak spots a reviewer will find

- **In-distribution test set.** The held-out sentences are Tatoeba, and Tatoeba is in training. Add an out-of-domain test: chat logs, tweets, SMS corpora (the NUS SMS corpus, for example), song titles, names, addresses. Expect lower numbers.
- **The chat set tuned the design**, so do not report it as a test.
- **Names and non-English** cost more. "vishmayraj" uses 64 of 65.2 bits. Report costs by category: names, numbers, other languages, passwords.
- **Model size versus gain.** Show the curve from order-2 (about 30 KB gzipped) to the final 206 KB.
- **No user study.** A small one would help a games venue: can people encode, scramble, hand over and decode? How long does it take? How often do they misread?
- **The model is part of the code.** Change one byte and every cube's text changes. Version the model; say so.
- **Not optimal.** Compare against an ideal code (cost = sum of -log2 p) to show how little the integer floors lose.

## 9. Next experiments, in order of value

1. **Out-of-domain capacity.** Run `capacity` on two or three other sentence sources (each one sentence per line, ASCII after normalising). Cheap and the most important.
2. **Model size curve.** Rebuild with `--buckets` 1024, 4096, 8192 and 16384 and plot held-out bits/char and fit share against gzipped size. `build-model.mjs` already takes `--buckets` and `--keep`.
3. **Other objects with the same coder** (only the state ranking changes). Approximate characters at 2.36 bits/char:

   | Object | States | Bits | ~Chars |
   |---|---|---|---|
   | 15-puzzle (16!/2) | 1.05e13 | 43.25 | 18 |
   | Rubik's Cube | 4.33e19 | 65.23 | 28 |
   | Solved Sudoku grids | 6.67e21 | 72.5 | 31 |
   | Double-six dominoes in a row, with flips (28! x 2^21) | 6.4e35 | 118.9 | 50 |
   | Deck of 52 cards | 8.07e67 | 225.6 | 96 |

   A deck of cards holding a tweet-length sentence is a strong figure. Ranking a deck is plain Lehmer code; Sudoku ranking is hard, so leave it out or cite it.
4. **Stronger models within budget.** Mixing of several contexts (logistic mixing, as in PAQ) or a tiny integer neural net, kept bit-exact in JS. Report the gain against size.
5. **Physical loop.** Photograph a real cube in two shots, read the stickers, decode. Measure the error rate. The 100% swap detection and the slip recovery belong here.
6. **Rerun `ideas.rs` and the chain part of `physical.rs`** with the priced coder before quoting those numbers.

## 10. Venue and shape

- **IEEE Conference on Games (CoG).** A short paper (about 4 pages) or a demo fits well: a playful object, an exact method, a measured result. Check the current call for page limits and dates.
- **IEEE Transactions on Games.** This would need sections 9.1 to 9.5 done: out-of-domain tests, the size curve, at least one other object, the physical loop, and ideally a small user study.
- **Other fits:** FDG (Foundations of Digital Games), CHI Play (with a user study), Bridges (math and art; short, friendly), or arXiv first.

Suggested outline:
1. Introduction: Babel, the cube, the question "how much English fits in a cube?"
2. Related work (section 6).
3. Method: cube ranking, the length-split coder, the model.
4. Proof of bijection (section 4, tightened).
5. Capacity results (section 5.1, plus out-of-domain).
6. The reverse direction: what random cubes say.
7. Physical properties (section 5.5).
8. Other objects (section 9.3).
9. Limits and future work (sections 5.4 and 8).

Figures worth making:
- fit share by length, three codes on one plot;
- the cost meter as a sentence is typed, with bits per character;
- the interval narrowing for one short sentence;
- characters per object (bar chart);
- a photo of a real scrambled cube with the text it spells.

## 11. Working rules for this project

These are the owner's standing preferences.

- **Commits:** one short, plain, human line. Keyboard characters only: no em dashes, curly quotes or ellipsis characters. No trailers. No stock or padded phrasing.
- **The owner's voice only:** no tool names or generated-by credits in commits, code comments, docs or the paper.
- **Links carry only the cube number** (`#k=<number>`), never the words. A typed `#ink=` is rewritten to `#k=` at once.
- **The bijection is sacred.** Never add a scheme where two numbers can spell the same text, or one text has two numbers.
- **Minimal labels in the UI.** Let people discover things, as with the fill meter, which has no label.
- **Plain explanations.** The owner prefers plain words to jargon.
- **Publishing.** The owner does not want to promote this on Reddit, and wants no personal attention. Ask before anything is published or posted anywhere.
- **The cube number has no settled name yet.** Candidates: "Babel number", "Shelf number".

## 12. Advice for writing it

- **Lead with the question, not the novelty:** how much English fits in a Rubik's Cube, exactly? The answer (with proof and measurement) is the paper. Novelty claims invite reviewers to hunt for prior art; a clear question with a clean answer does not.
- **Run the out-of-domain test before writing a word.** The numbers will drop. Report them anyway, next to the Tatoeba ones. Honest drops read better than a reviewer finding them.
- **Add the ideal-code comparison.** For each held-out sentence, sum -log2 p under the same model and compare with what the integer coder actually used. If the gap is tiny, the exactness costs nothing, and that is a result.
- **Do one more object, the deck of cards.** Ranking 52 cards is a Lehmer code, a day's work, and it turns "a cube toy" into "a method for any object".
- **Get one real photo and a tiny study.** Five to ten people encode a sentence, scramble a cube, hand it over, and someone decodes it. Time it and count the errors. Games venues like seeing people use the thing.
- **Freeze what you measure.** Tag the commit the paper's numbers come from (for example `v1.0-paper`) and put the model file's SHA-256 in the paper. Changing the model changes every cube's text. Consider an archived copy with a DOI (Zenodo can archive a GitHub release).
- **Check whether review is double-blind.** If it is, the repo name and site give you away. Use an anonymised mirror (anonymous.4open.science) for the review copy.
- **Read the core papers yourself:** at least Ziegler 2019, Deletang 2023, Witten-Neal-Cleary 1987, and the CubeCode README. Cite only what you have opened.
- **Find one reader in academia** before submitting: a lecturer, a PhD student, anyone who has published at CoG or similar. One honest read saves a rejection cycle. On arXiv, a first submission in a category may need an endorsement from an existing author.
- **Keep it short.** A tight 4-page CoG paper with one strong table and one strong figure beats a sprawling one. The physical probes can be one paragraph.
- **Expect a drop, plan the story around it.** If out-of-domain capacity falls from 33% to, say, 20%, the story is still "about ten times a flat code". The comparison is the headline, not the raw percentage.
- **Mention CubeCode in one line** as related work (it is a hobby project, not research), so no reviewer can say it was missed.

## 13. Remember to (reminders for whoever helps write this)

- **Remember to remind the owner about AI disclosure rules.** IEEE requires that any AI-generated content in a submission (text, figures, code) is disclosed, normally in the acknowledgments, naming the tool and what it did. Other venues have similar rules. Check the current policy of the chosen venue before submitting. The owner should write the paper's prose in their own words; tools are fine for experiments, checking and code, and drafting help must be disclosed. Bring this up early, again before submission, and again if any generated text ends up in the draft.
- Remember to remind the owner to tag the commit the numbers come from and record the model's SHA-256.
- Remember to ask which venue and deadline they are aiming for, and to check the page limit and whether review is double-blind.
- Remember to keep the bijection exact in any new experiment, and to rerun `cargo test --release` and `npm test` after touching the coder or the model.
