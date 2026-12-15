# Scrambles of Babel

Every one of the 43,252,003,274,489,856,000 arrangements of a Rubik's Cube has a permanent address. Nothing is stored. Each cube is computed from its number, and each number from its cube.

- **Address ↔ cube** is an exact bijection: Lehmer ranks of the pieces, mixed radix, and an 8-round Feistel shuffle so neighbouring numbers look unrelated. Solved is Cube №0.
- **Path home**: a two-phase (Kociemba) solver finds at most 20 face turns for every cube. Its search budget is deterministic, so a cube always gets the same path.
- **Fingerprint** (one-way): SHA-256 of any text, reduced mod N.
- **Inscription** (reversible): up to 13 characters of `a–z space . , ' ! ?` in bijective base 32. Paint the cube into *Look up* and the words read back.
- **Pattern search**: paint some stickers. It counts every cube that matches exactly and steps through them one by one.
- **Inverse, antipodes, 48 symmetry twins.** The antipodes come only from published distance-20 positions (the superflip, and the superflip with fourspot).

## Run the site

```powershell
npm install
npm run dev
```

The engine is Rust, compiled to WebAssembly and run in a Web Worker. The built wasm is committed in `public/engine/`. To rebuild it you need the `wasm32-unknown-unknown` target and `wasm-bindgen-cli` 0.2.130:

```powershell
npm run engine
```

## The `babel` CLI

`npm run engine` also builds a native binary at `engine/target/release/babel`.

```powershell
babel k 123456789
```

```powershell
babel seed "a crush's name"
```

```powershell
babel ink "hello, anna!"
```

```powershell
babel moves "R U R' U'"
```

```powershell
babel stickers UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB
```

Other commands: `pattern`, `inverse`, `twin <addr> <k>`, `antipode [n]`, `facelets`, `fp`, `verify [count]`, `bench [count]`. Add `--json` for machine output.

## Tests

```powershell
npm test
```

```powershell
cd engine; cargo test --release
```

The JS tests round-trip Solved, the superflip and 10,000 random states. They also check that the JS reference engine and the Rust engine agree on addresses and fingerprints.
