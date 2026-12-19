# paper/

| File | What it is |
|---|---|
| `HANDOVER.md` | The original handover: method, proof, prior work, weak spots, plan |
| `RESULTS.md` | Every measured number, with the command that made it |
| `NIGHTLOG.md` | Running log of the overnight work on branch `paper-lexicon` |
| `tex/` | The paper, *Lexical Capacity of a Rubik's Cube: Packing Natural Language into 3x3x3 Permutation States* (formerly "How Many Words Fit in a Rubik's Cube?") (`main.tex`, `refs.bib`, `net.tex`) |
| `results/` | Raw outputs of every run |
| `notes/prior-work-raw.md` | Related-work search (Gemini); verify before citing |
| `notes/review-gemini.md` | A reviewer-style critique of an earlier draft |
| `data/` | Held-out sentences and the chat set (see its README) |
| `scripts/prep-ood.mjs` | Cleans the out-of-domain corpora |
| `scripts/neural-ceiling.mjs` | Prices text with GPT-2 / SmolLM2 / Qwen (transformers.js) |
| `scripts/ppm-ceiling.mjs` | Big hashed n-gram model, as a ceiling for table models |
| `scripts/deck.mjs` | The exact coder on a 52-card deck |
| `scripts/train-char.py`, `export-char.py` | Train a small char GRU and export it as integers (SBN1) |
| `scripts/neural.mjs` | The integer neural coder in JavaScript (matches `engine/examples/neural.rs`) |
| `scripts/model-experiments.mjs` | Older table-model experiments |

New Rust examples in `engine/examples/`: `gap`, `lexicon`, `objects`, `secret`, `trace`, `net`, `babel`, `neural`.

Research hooks added to the engine (the shipped behaviour is unchanged; `cargo test` and `npm test` pass):
- `text::final_width`, `text::next_probs` (measurement only)
- `BABEL_RESEARCH_MODEL=<path>` makes research runs load another model file
- `scripts/build-model.mjs --save <path>` and `--title <k>` (research only; default build is byte-identical to the shipped model)
