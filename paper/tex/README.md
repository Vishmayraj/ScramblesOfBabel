# Building the paper

`main.tex` (IEEEtran conference class), `refs.bib`, and `net.tex` (the cube picture, made by `cargo run --release --example net -- "meet me at the old bridge"` in `engine/`).

With a full TeX Live or MiKTeX:

```
pdflatex main
bibtex main
pdflatex main
pdflatex main
```

or `latexmk -pdf main`, or `tectonic main.tex`. Overleaf works too: upload the three files.

Needs: IEEEtran, amsmath, amssymb, amsthm, booktabs, pgfplots (1.18), tikz, url, cite, microtype.

Every number in the paper comes from `paper/RESULTS.md`, which lists the command for each.

Before submitting: entries marked CHECK in `refs.bib`, the author block, and the acknowledgments (AI-use disclosure, as the venue requires).
