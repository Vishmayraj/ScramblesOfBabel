# Models behind the paper

Integer GRU models in the SBN1 format written by `paper/scripts/export-char.py`. Training is not bit-reproducible across machines, so these files are the record.

| File | What | SHA-256 |
|---|---|---|
| gru-256-mixed.sbn | 256 hidden units, books + sentences + informal text; the site's model (same bytes as `engine/src/gru.sbn`) | `2b9a26f5679242190b4bcd1f53f4f1a8645b2d9e97493ddfffd0f20f92fd89e9` |
| gru-256-books.sbn | 256 hidden units, books + sentences only | `4317a1ffe83ce4384d874d3b780dce509d35643101893df3c01d99dda1068946` |
| gru-512-books.sbn | 512 hidden units, books + sentences only | `19d572bf0341e0a8bb25d84f951a02b6367e12de9f6e881b156cb85a5b5e7687` |

The old letter table is `engine/src/model.bin` (SHA-256 `d8f63157ebd44373002909a51aed3bf3c1d7f330d6614c0dbcd2289565f77816`); it rebuilds byte for byte with `scripts/build-model.mjs`.

Measure any of them: `cargo run --release --example neural -- <model.sbn> <sentences.txt>` (in `engine/`).
