# Results: how many words fit in a cube

Every number here has its raw output in `paper/results/` and the command that made it below. Data that is not in the repo (training books and sentences, out-of-domain sets) is fetched and cleaned as described in "Data".

## Headline

- One cube holds the **first 5.05 words** of a held-out sentence on average (flat ASCII: 1.69). A third of sentences (33.18%) fit whole, against 1.86% for 32-symbol lowercase and 1.16% for flat ASCII.
- Measured along running text, so that sentences do not run out: **5.4 words, 25 characters per cube**.
- A 2048-word dictionary code also gives 5 words, but only 14.5% of sentences are inside its vocabulary.

## 1. Exactness costs nothing (`gap.rs`)

`cargo run --release --example gap -- ../paper/data/heldout.txt` -> `results/gap.txt`

- On the 7,341 held-out sentences of 10+ characters that fit, bits used minus ideal price: mean 0.0144, median 0.000, 99th percentile 0.709, max 1.901.
- The ideal code would fit 7,269; the real coder fits 7,341 (65 only ideal, 137 only real).

## 2. Out of domain (`capacity.rs`, `lexicon.rs`)

`results/ood-capacity.txt`, `results/lexicon.txt`

| Set | texts | b/ch | fit (priced) | fit (flat ASCII) | words from the front |
|---|---|---|---|---|---|
| Held-out (Tatoeba and books) | 22,927 | 2.36 | 33.18% | 1.16% | 5.05 |
| Movie lines (Cornell) | 19,833 | 2.70 | 26.46% | 3.20% | 4.22 |
| SMS, NUS (Singapore) | 19,567 | 3.75 | 19.0% | 6.7% | 3.25 |
| SMS, UCI (ham) | 4,325 | 3.31 | 6.0% | 0.7% | 4.11 |
| Tweets (Sentiment140) | 19,833 | 3.53 | 4.1% | 0.3% | 2.31 |
| News headlines (UCI) | 19,805 | 3.94 | 0.5% | 0.0% | 2.16 |
| Film titles | 616 | 3.38 | 82.3% | 29.5% | 2.20 |
| First names | 4,945 | 4.92 | 100% | 97.9% | - |
| Passwords (top 10k) | 10,001 | 5.01 | 100% | 99.5% | - |
| French (ASCII-only lines; 62% refused) | 7,681 | 4.85 | 2.7% | 0.5% | - |
| German (ASCII-only; 45% refused) | 10,993 | 5.09 | 1.4% | 0.3% | - |

Headlines: lowercasing them gives 3.44 b/ch; adding Title Case training copies (`--title`) gives at best 3.67 and costs held-out fit (33.2% -> 30.6%). The cost is vocabulary, not case (`results/titlecase.txt`).

## 3. Model size (`build-model.mjs --buckets --keep --save`, `BABEL_RESEARCH_MODEL`)

`results/sizecurve-build.txt`, `results/sizecurve.txt`. Rebuilding with the shipped settings gives the shipped file byte for byte: SHA-256 `d8f63157ebd44373002909a51aed3bf3c1d7f330d6614c0dbcd2289565f77816`.

| buckets x keep | gzip KB | held-out b/ch | fit | words from front | Zipf word strings |
|---|---|---|---|---|---|
| 1 x 0 (no word table) | 47 | 2.846 | 17.1% | 4.32 | 3.78 |
| 256 x 6 | 50 | 3.183 | 11.3% | 3.92 | 3.43 |
| 1024 x 6 | 57 | 2.902 | 17.0% | 4.29 | 3.64 |
| 4096 x 6 | 86 | 2.587 | 25.4% | 4.72 | 3.91 |
| 8192 x 6 | 126 | 2.444 | 29.9% | 4.92 | 4.09 |
| **16384 x 6 (shipped)** | **206** | **2.338** | **33.2%** | **5.05** | **4.29** |
| 32768 x 6 | 366 | 2.256 | 35.9% | 5.16 | 4.45 |
| 65536 x 6 | 652 | 2.195 | 37.8% | 5.24 | 4.58 |
| 131072 x 6 | 998 | 2.157 | 39.2% | 5.29 | 4.67 |
| 262144 x 6 | 1289 | 2.133 | 39.9% | 5.33 | 4.74 |
| 65536 x 12 | 1260 | 2.149 | 40.5% | 5.32 | 4.62 |
| 262144 x 12 | 2440 | 2.082 | 42.7% | 5.41 | 4.79 |

(b/ch in this table is the builder's held-out figure over both cases; capacity.rs reports 2.358 on heldout.txt as written.)

## 4. Neural ceiling (`paper/scripts/neural-ceiling.mjs`, transformers.js, ideal prices)

`results/neural.txt`. 1,000 texts per set.

| Model | set | b/ch | fit | words from front |
|---|---|---|---|---|
| GPT-2 124M | held-out | 1.464 | 72.5% | 6.53 |
| GPT-2 124M | movie lines | 1.565 | 47.1% | 5.99 |
| GPT-2 124M | NUS SMS | 2.564 | 25.8% | 4.27 |
| GPT-2 124M | tweets | 2.047 | 10.9% | 3.99 |
| GPT-2 124M | headlines | 1.688 | 17.3% | 5.56 |

Caveats: GPT-2 may have seen Tatoeba. Neural prices are floats, so a bit-exact neural bijection across devices is open work. "Words from the front" is capped by sentence length (held-out median is 35 characters).

## 5. Other objects (`objects.rs`)

`results/objects-heldout.txt`, `results/objects-movie.txt`. Ideal prices along a stream of held-out sentences (917 start points); any text of up to floor(log95 states) characters counts as fitting.

| Object | bits | words (held-out) | chars | words (movie lines) |
|---|---|---|---|---|
| 2x2x2 cube | 21.8 | 1.84 | 7.1 | 1.38 |
| 15-puzzle | 43.3 | 3.62 | 16.2 | 2.94 |
| Cube, one photo (3 faces) | 52.6 | 4.39 | 20.2 | - |
| Rubik's Cube | 65.2 | 5.37 | 25.4 | 4.49 |
| Solved Sudoku grid | 72.5 | 5.98 | 28.7 | 5.00 |
| Double-six dominoes in a row | 118.9 | 9.77 | 48.6 | 8.32 |
| Two cubes | 130.5 | 10.67 | 53.5 | - |
| QR code version 1-L | 152.0 | 12.41 | 62.7 | - |
| 4x4x4 cube | 152.4 | 12.44 | 62.9 | 10.69 |
| Deck of 52 cards | 225.6 | 18.36 | 94.1 | 15.79 |
| 5x5x5 cube | 247.3 | 20.15 | 103.6 | 17.32 |
| 7x7x7 cube | 532.5 | 43.20 | 225.3 | 37.22 |

About one word per 12 bits.

## 6. Hiding (`secret.rs`)

`results/secret.txt`

- Warden test, 7,608 message cubes vs 7,608 uniform cubes, chi-square on visible features: corners home 5.4 (4 dof), edges home 0.6 (4), stickers matching centre 7.6 (16), same-colour neighbour pairs 20.0 (19). No difference.
- The test has power: cubes made by k random turns vs uniform, neighbour pairs chi-square 13,641 (k=5), 4,852 (10), 1,039 (15), 224 (20), 82 (25), 38.6 (30, borderline).
- One-time pad on Z_N with a deniable second key: "meet me at the old bridge" and "happy birthday mom!" from the same cube.

## 7. Physical and fun (`physical.rs`, `ideas.rs`)

`results/physical.txt`, `results/ideas.txt`

- One photo pins 52.6 of 65.2 bits. 192,000 of 192,000 sticker swaps caught. Slips: 99.4% recovered, none wrong.
- Chain by whole words: a 134-character message in 7 cubes (19 chars per cube, because every cube restarts the model).
- Orders of word cubes match random cubes (mean 120.3 vs 121.0). One-turn cubes: R' spells "You seemmerfor you wine is n". love -> hate is now 17 turns.

## Data

- Training: the 49 Gutenberg books (`paper/data/gutenberg-ids.txt`), Tatoeba English export, `google-10000-english-no-swears.txt`. Command: `node scripts/build-model.mjs --books <dir> --sentences eng_sentences.tsv --words words.txt --buckets 16384 --keep 6 --holdout paper/data/chat.txt --save model.bin`.
- Out of domain, cleaned by `node paper/scripts/prep-ood.mjs <downloads> <out>`: UCI SMS Spam Collection (ham), NUS SMS corpus (English XML, 2015.03.09), UCI News Aggregator titles, Cornell Movie-Dialogs lines and titles, Sentiment140 training tweets, first names (dominictarr/random-name), SecLists 10k common passwords, Tatoeba French and German. At most 20,000 evenly spaced, deduplicated lines each.

## 8. Big n-gram ceiling (`paper/scripts/ppm-ceiling.mjs`)

`results/ppm.txt`. Interpolated Witten-Bell, hashed counts (2^27 pair slots), same training data, test lines removed from training.

| order | held-out b/ch, fit, words | movie lines | tweets | NUS SMS |
|---|---|---|---|---|
| 3 | 2.238, 38.1%, 5.26 | 2.598, 28.3% | 4.044, 3.9% | 4.122, 17.1% |
| 5 | 1.754, 62.4%, 6.05 | 2.317, 34.4% | 4.314, 5.2% | 4.536, 16.4% |
| 7 | 1.608, 70.3%, 6.25 | 2.358, 34.9% | 4.705, 5.1% | 4.787, 15.9% |

Big tables memorise the training collection (Tatoeba has many near-duplicates) and do not travel: on tweets and SMS they are worse than the 206 KB model (3.53 and 3.75 b/ch). Neural models: GPT-2 1.46 / 1.57 / 2.05 / 2.56.

## 9. Writing for the cube (`results/style.txt`)

| held-out, transformed | b/ch | fit | words |
|---|---|---|---|
| as written | 2.358 | 33.2% | 5.05 |
| lowercase | 2.318 | 34.7% | 5.11 |
| no final . ! ? | 2.329 | 37.4% | 5.10 |
| both | 2.287 | 39.0% | 5.15 |

## 10. Deck of cards, exact (`paper/scripts/deck.mjs`)

`results/deck.txt`. Same coder with range 52!; self-check: with the cube's range it equals text.js on 400 cases. Any 34 characters fit; 2,000 random decks read back; 95.1% of held-out sentences fit whole; longest 110 characters. The always-fits region is 21.9% of decks (1.47% of cubes), so one random deck in five reads as noise; a smaller always-fits length would fix that.

## 11. How English is a random cube (`babel.rs`)

`results/babel.txt`. Share of words in the 9,894-word list: random cubes 64.0%, uniform random text of the same lengths 3.1%, held-out sentences 87.9%. Letters or spaces: 93.8%, 55.8%, 95.7%.

## 12. An exact neural coder (`train-char.py`, `export-char.py`, `engine/examples/neural.rs`, `paper/scripts/neural.mjs`)

A one-layer GRU over characters, exported as integers only: int8 weights with power-of-two scales, Q12 hidden state, sigmoid / tanh / exp tables stored in the file, floor shifts everywhere. Weights per character come from the exp table, then the same cap, length split, cuts and "ends here" number as the letter coder, so the same proof applies.

- Smoke model (500 steps on 50k sentences): 309 numbers (boundaries and random) read back exactly in Rust; the JavaScript port spells all 309 identically and encodes them back (0 differ). About 10 ms per number in Rust, 19 ms in JavaScript.
- Full models (hidden 256, 272 KB of weights; hidden 512, 921 KB) training; results to follow here.
- **Hidden 256 at step 5,000 of 30,000 (272 KB of int8 weights, 196 KB gzipped with its tables; the letter model is 281 KB, 206 KB gzipped): exact integer coder, ~2,000 texts per set** (`results/neural-exact-h256-step5000.txt`)

  | set | b/ch | fit | words from front | letter tables |
  |---|---|---|---|---|
  | held-out | 1.857 | 58.3% | 5.84 | 2.36, 33.2%, 5.05 |
  | movie lines | 2.318 | 33.1% | 4.78 | 2.70, 26.5%, 4.22 |
  | tweets | 3.340 | 5.1% | 2.45 | 3.53, 4.1%, 2.31 |

  Bijection checks pass (309 numbers); 20 ms per number in Rust. Random cubes read e.g. "I'll take skura worse." "That mr.". Already beats the tables at the same size, everywhere.
- **Same model at step 10,000** (`results/neural-exact-h256-step10000.txt`): held-out 1.830 b/ch, 59.0% fit, 5.88 words; movie 2.306, 33.3%, 4.77; tweets 3.344, 5.1%, 2.44. Gains from 5k to 10k are small, so the 30k result should be close.

## 13. Where the remaining paper numbers come from

- Qwen2.5-0.5B (1,000 texts per set, `results/neural.txt`): held-out 1.506 b/ch, 71.1% fit, 6.46 words; movie 1.626, 43.0%; SMS-NUS 2.589, 23.2%; tweets 2.124, 8.7%; headlines 1.812, 10.7%.
- 32-sign flat code 1.86%, length breakdown (96% / 90% / two in three / under a third), longest fit 43 chars: `results/ood-capacity.txt` (heldout section). 200,000 random cubes (mean 24.55, median 25, 99th pct 34, longest 46): `results/random-lengths.txt`.
- One photo: `results/physical.txt` E, median over 2,000 random cubes of log2(cubes consistent with the U, R, F faces) = 12.7, so 65.2 - 12.7 = 52.6 bits. Information count only, no coder.
- Words list for section 7: 9,894 words (`results/babel.txt`).
- Standard errors quoted in Limits: sqrt(p(1-p)/n), e.g. 0.33 at n = 22,927 gives 0.3 points; 0.59 at n = 2,000 gives 1.1 points.
- **Hidden 256, final (step 30,000), floating point, full test sets** (`results/neural-h256-float-final.txt`): held-out (22,927) 1.677 b/ch, 66.5% fit, 6.13 words; movie 2.260, 35.1%, 4.89; tweets 3.427, 5.3%, 2.50; SMS-NUS 3.847, 18.5%, 3.23 (slightly worse than the tables' 3.75 / 19.0%). The in-training "eval (1000 each)" lines use the first 1,000 lines of each file; for heldout.txt those are book sentences, so they read lower (2.05 b/ch, 32.6%) and are not comparable.
- **Hidden 256, final, exact integer coder** (`results/neural-exact-h256-final.txt`; same ~2,000 evenly spaced lines per set as the rows above): held-out 1.783 b/ch, 61.3% fit, 5.95 words; movie 2.260, 34.7%, 4.87; tweets 3.337, 5.4%, 2.48; SMS-NUS 3.734, 20.2%, 3.25. Bijection checks pass (309 numbers); JavaScript agrees on all 309. Model file 198 KB gzipped, SHA-256 4317a1ffe83ce4384d874d3b780dce509d35643101893df3c01d99dda1068946 (not committed; rebuild with train-char.py + export-char.py, torch training is not bit-reproducible across machines).
- **Same lines, floating point** (train-char.py --eval-only on the sampled files): held-out 1.685, 65.9%, 6.11; movie 2.292, 34.8%; tweets 3.382, 5.6%; SMS-NUS 3.833, 19.9%. Quantization costs ~0.1 b/ch in domain; out of domain the integer model is slightly cheaper (cause not isolated; cap and exp-table floor are candidates).

## 14. Two decimals and non-ASCII text

Every printed rate now has two decimals; the experiments were rerun with the same data and models and give the same values to the old precision (`ood-capacity.txt`, `babel.txt`, `lexicon.txt`, `secret.txt`, `objects-heldout.txt`, `physical.txt`, `sizecurve-2dp.txt`, `neural-exact-h256-final.txt`, `neural-h256-float-sameLines.txt`; the order-7 n-gram gives 70.25 / 34.89 / 5.12 / 15.88% fit). Table II bits are exact log2 of the state counts.

Texts with any character outside printable ASCII have no state. Share of lines excluded (raw cleaned sets): tweets 0.84%, Singapore SMS 2.17%, UK SMS 4.27%, headlines 0.97%, movie lines 0.84%, French 61.60%, German 45.03%. Emoji are in 10 of 20,000 tweets (Sentiment140, 2009), 2 headlines, none of the SMS.

## 15. Integer GRU with 512 hidden units

`results/neural-exact-h512-final.txt`, `results/neural-exact-h512-parity.txt`, `results/neural-h512-float-final.txt`. Same training data, 30,000 steps. Model file 1,001,870 bytes (633,267 gzip), SHA-256 `19d572bf0341e0a8bb25d84f951a02b6367e12de9f6e881b156cb85a5b5e7687`. 309 numbers read back exactly; JavaScript and Rust agree on all 309. 33.7 ms per number (Rust).

| Set | exact b/ch | fit | words | float (full set) |
|---|---|---|---|---|
| Held-out | 1.658 | 66.62% | 6.12 | 1.556, 71.1% |
| Movie lines | 2.141 | 36.75% | 5.03 | 2.148, 37.4% |
| Tweets | 3.191 | 5.44% | 2.56 | 3.287, 5.6% |
| SMS (NUS) | 3.624 | 20.84% | 3.32 | 3.745, 19.0% |

## 16. More checks: round trips at scale and a trained detector

- `babel verify 100000`: 100,000 random numbers round-trip; 200 solver runs all within 20 moves. Boundary numbers 0, 1, F-1, F, F+1 and N-1 spell and encode back.
- `node paper/scripts/parity-table.mjs 3000` -> `results/parity-table.txt`: JavaScript and Rust spell the same text for 3,000 random numbers with the table model, and each text encodes back.
- `node paper/scripts/steganalysis.mjs paper/data/heldout.txt` -> `results/steganalysis.txt`: logistic regression on all 54 sticker colours, 5-fold CV. Message cubes vs uniform: 49.45% accuracy, AUC 0.496 (chance). Controls, k random turns (never the same face twice in a row) vs uniform: k=5 91.37% (AUC 0.975), 10 62.36% (0.678), 15 53.20%, 20 50.95%, 25 49.99%.

## 17. Integer GRU-256 trained on mixed text

`paper/scripts/prep-mixed.mjs` -> `.work/mixed` (movie 240k lines, tweets 300k, NUS SMS 25k, headlines 300k; test lines excluded; UCI SMS left out entirely). Same books + sentences plus these, 30,000 steps (steps 20,000 to 30,000 resumed from a checkpoint after a restart; Adam moments restarted). `results/neural-exact-mix256-final.txt`, `results/neural-exact-mix256-parity.txt`. Model file 332,174 bytes (204,080 gzip), SHA-256 `2b9a26f5679242190b4bcd1f53f4f1a8645b2d9e97493ddfffd0f20f92fd89e9`. 309 numbers read back exactly; JavaScript and Rust agree on all 309.

| Set | mixed exact b/ch | fit | words | books-only GRU-256 exact | table model |
|---|---|---|---|---|---|
| Held-out | 1.784 | 60.96% | 5.95 | 1.783, 61.3% | 2.36, 33.18% |
| Movie lines | 2.064 | 38.11% | 5.16 | 2.260, 34.7% | 2.70, 26.46% |
| Tweets | 2.488 | 7.94% | 3.51 | 3.337, 5.4% | 3.53, 4.06% |
| SMS (NUS) | 2.893 | 27.60% | 4.05 | 3.734, 20.2% | 3.75, 19.03% |
| SMS (UCI, not in training) | 2.619 | 12.95% | 4.98 | -- | 3.31, 6.01% |
| Headlines | 2.443 | 2.69% | 3.79 | -- | 3.94, 0.49% |

Adding informal text costs nothing on held-out sentences and lowers every other set by 0.2 to 0.8 b/ch. UCI SMS, which the model never saw, drops from 3.31 (table) to 2.62. Float final (log): held-out 1.693, movie 2.028, tweets 2.488, sms-nus 2.918, uci 2.597, headlines 2.400.

## 18. The site switches to the integer GRU (mixed text, 256 units)

The website and the CLI now spell with the mixed-text GRU-256 (`engine/src/gru.sbn`, SHA-256 `2b9a26f5679242190b4bcd1f53f4f1a8645b2d9e97493ddfffd0f20f92fd89e9`; Rust `engine/src/neural.rs`, JavaScript `src/engine/gru.js` + `src/engine/text.js`). The letter-table coder stays as `engine/src/text.rs` and `src/engine/letters.js` for the measurements above. Every cube number now spells different text than before the switch; texts of up to 9 characters keep their numbers. Tests: cargo 32 pass, npm 13 pass (JS vs Rust on words and 65 addresses).

- **Coding overhead with the GRU** (`results/neural-mix256-overhead.txt`, real minus ideal bits for texts over 9 characters that fit): held-out 0.0269 mean over 1,250 (median 0, max 1.89); movie 0.0087; tweets 0.0364; SMS-NUS 0.0082; SMS-UCI 0.0410; headlines 0.0748.
- **Table model on the GRU's exact samples** (`paper/scripts/table-same-lines.mjs`, `results/table-same-lines.txt`): held-out 2.370 b/ch, 32.42% fit (flat 1.01%); movie 2.724, 26.18% (3.54%); tweets 3.505, 3.86% (0.27%); SMS-NUS 3.733, 20.65% (6.81%); SMS-UCI 3.316, 6.29% (0.61%); headlines 3.907, 0.32% (0.00%).
- **Deck with the GRU** (`paper/scripts/deck-gru.mjs`, `results/deck-gru.txt`): range 52!, K = 34. 206 of 206 random and boundary decks read back; 97.70% of 2,085 held-out sentences fit in one deck (table model: 95.1%), longest 130 characters; 91 ms per deck in JavaScript.
- **Figures in the letter** use GRU costs: `i love you` 14.29 bits, `Meet me at the station.` 39.69, `qzxj vkpw` 92.70; `meet me at the old bridge` is cube 37030824378131959151, scramble `R L U2 F U2 L B U' D2 L2 B' R2 U2 F L2 F2 U2 L2 D2 L2`.
- GRU weight bounds: exp table max 2^20, min 1, so T < 2^27 per row.
