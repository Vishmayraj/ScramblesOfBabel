# Scrambles of Babel

> A stateless, deterministic archive of all 43,252,003,274,489,856,000 valid configurations of the 3×3×3 Rubik's Cube.

---

## 1. Premise & Philosophy

*Scrambles of Babel* is a minimalist, zero-storage interactive monument inspired by Jonathan Basile's *Library of Babel*. Instead of storing data, it uses bijective arithmetic to map every integer in [0, 43,252,003,274,489,855,999] to a unique, physically reachable 3D cube state—and back again.

* **Zero Backend Storage:** Every state, URL, and search result resolves client-side via deterministic math. Nothing is saved on a server.
* **No Scores, No Accounts, No Grind:** It is not a speedcubing trainer or a game with objectives. It is an interactive window into a finite but astronomical combinatorial universe.
* **Physical Reality:** Unlike random text pages that only exist on screen, every single coordinate in this archive represents a physical 3D object that can be twisted into existence on a desk in ≤ 20 turns.

---

## 2. Core Mathematical Architecture

### Bijective State Ranking & Unranking
Every valid cube state is uniquely encoded into a 66-bit integer index k ∈ [0, 4.325 × 10^19) without collisions or invalid parity states:
1. **Corner Permutation (8! = 40,320):** Lehmer code ranking of the 8 corners.
2. **Edge Permutation (12! / 2 = 239,500,800):** Even-parity Lehmer code ranking of the 12 edges.
3. **Corner Orientation (3^7 = 2,187):** Base-3 encoding of the first 7 corners (the 8th is fixed by twist conservation).
4. **Edge Orientation (2^11 = 2,048):** Base-2 encoding of the first 11 edges (the 12th is fixed by flip conservation).
5. **Reversible Scrambling (Feistel Network):** A fixed-seed, format-preserving Feistel cipher shuffles the raw index so adjacent addresses look completely distinct while preserving a strict 1-to-1 inverse mapping.

### God's Number & Canonical Paths
* **Diameter:** Every valid configuration lies within **20 moves** (Half-Turn Metric) or **26 moves** (Quarter-Turn Metric) of the Solved state.
* **Depth Distribution:** Roughly 99% of all states sit at depth **17–19**. Only about 490,000,000 configurations (the *Antipodes*, such as the Superflip) require the full **20** moves.
* **Client-Side Solver:** A WebAssembly Kociemba two-phase (IDA*) solver, with a fixed node budget so the result never depends on the device, computes a ≤ 20-move path (short, not always the shortest) between Solved and any target state on the fly.

---

## 3. Core Interactions (The Desk)

The interface centers on a single, slowly rotating 3D cube on a quiet canvas, paired with stateless interactions:

### I. Word-to-Cube Fingerprint (Text → SHA-256 → Cube)
Type any phrase, name, or date. Short text spells its cube (below); anything else is hashed via SHA-256, mapped into the bijective state space, and solved to produce its canonical ≤ 20-move sequence. Shareable URL (`/#seed=cat`). Two strings differing by a single character land light-years apart.

**Inscriptions ("Spells").** Short text over `a–z space . , ' ! ?` is read as a bijective base-32 numeral and scattered by a fixed keyed Feistel permutation of [1, N) (0 stays Solved, the blank page). Every number reads back as exactly one text of at most 14 characters, so every cube spells something, nearly always nonsense. Any 13 characters fit; 14 fit when their numeral is below N. Short words land on big, arbitrary-looking numbers: "anna" is Cube №19,938,318,478,259,433,793. Text is used exactly as typed (inscriptions lowercased, curly quotes straightened); sealed text is exact.

### II. Reverse Lookup (Cube / Scramble → Exact Address)
Enter a move sequence or paint the colors of a physical cube. The engine computes its exact rank, runs the inverse cipher, and returns its permanent coordinate, distance from solved, and permalink.

### III. Partial Pattern Search ("Anglishize" for Cubes)
Paint only specific stickers and leave the rest as wildcards. The engine counts every cube that matches exactly and steps through them in order.

### IV. The 0 → 20 Time Scrubber
A continuous timeline slider beneath the cube interpolates along its canonical ≤ 20-move solution. Scrub from chaos into order or back, and pause mid-turn.

### V. Antipode, Symmetry & Neighbours
* **Inverse (S⁻¹)**
* **Most scrambled** (an antipode of Solved, from a list of proven depth-20 positions)
* **Antipode of any cube:** play a known depth-20 antipode's twenty turns after the current cube X. The distance from X to X·A is depth(A) = 20, so the result is as far from X as any cube can be. Going from a cube to its antipode takes the maximum number of turns; Most scrambled is just the antipode of Solved.
* **48 Symmetry Twins (Mirror)**
* **Nearby:** the 18 cubes one face turn away

### VI. Why thirteen letters
A cube holds about 65 bits (log₂ N ≈ 65.2). A 32-sign alphabet costs 5 bits a character, so thirteen characters always fit and fourteen only sometimes. There are already about seventeen times more fourteen-character texts than cubes, so longer text can only be sealed (fingerprinted), never read back. A larger alphabet (digits) would cost 6 bits a character and fit fewer.

---

## 4. Why People Visit & What They Do

* **Cubers & Puzzle Enthusiasts:** check how close a physical scramble is to solved, inspect famous scrambles, deterministic "daily scramble" from a date.
* **Math, Crypto & Internet Curio Wanderers:** people drawn to neal.fun, Library of Babel, Scale of the Universe.
* **Quiet Contemplation.**

### Typical 3-Minute Visit
1. Land on a live cube pulled from deep in the archive (e.g., `Cube #31,904,812,004,192,881,029 · Depth 18/20`).
2. Drag the 0–20 scrubber to watch it untangle into Solved.
3. Type a personal word, secret, or date into the Fingerprint box.
4. Open Change › Most scrambled (or Antipode, for a cube twenty turns from theirs), copy the link, and leave.

## 5. Where it lives
Live at https://vishmayraj.github.io/ScramblesOfBabel/ (GitHub Pages, deployed by `.github/workflows/pages.yml` on every push to main). Static files only; all state is in the URL fragment.

## 6. Standard of Craft
* Feels like an artifact someone discovers at 2 AM and cannot stop poking at.
* Effortless to share: type a crush's name, get a hypnotic cube, share the link on a Story as a cryptographic hint; the recipient can paint the stickers into Reverse Lookup and resolve back to the same coordinate.
* Every interaction tactile, weighted, alive — never a sterile CS homework demo.
* 60fps 3D cube modelled on a real stickerless speed cube: glossy shells, squircle centres in dark crevices, moulded white insides mid-turn, crisp turn interpolation. Shareable URLs load with zero layout shift.
