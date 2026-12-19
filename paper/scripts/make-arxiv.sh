#!/bin/sh
# Builds the arXiv source bundle for the full paper: main.tex, net.tex and the generated main.bbl
# (arXiv does not run BibTeX). Needs tectonic on PATH or TECTONIC set.
#   sh paper/scripts/make-arxiv.sh <out dir>
set -e
out=${1:-arxiv}
T=${TECTONIC:-tectonic}
src=$(cd "$(dirname "$0")/../tex" && pwd)
tmp=$(mktemp -d)
cp "$src/main.tex" "$src/net.tex" "$src/refs.bib" "$tmp/"
(cd "$tmp" && "$T" -X compile main.tex --keep-intermediates >/dev/null)
mkdir -p "$out"
cp "$tmp/main.tex" "$tmp/net.tex" "$tmp/main.bbl" "$out/"
(cd "$out" && tar -czf ../arxiv-source.tar.gz main.tex net.tex main.bbl)
echo "wrote $out and arxiv-source.tar.gz"
