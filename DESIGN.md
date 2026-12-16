---
name: Scrambles of Babel
description: Every one of the 43,252,003,274,489,856,000 Rubik's Cube states, each at a permanent address. Nothing stored; everything found.
colors:
  # Theme "Paper" (default when the OS is light; the design lead, used in README and og image)
  paper: "#EFEBE3"
  paper-top: "#F4F1EA"
  paper-sweep: "#E2DCCF"
  paper-surface: "#F8F6F1"
  paper-pressed: "#E9E4DA"
  paper-hairline: "#D6CFC2"
  paper-edge: "#8A8478"
  ink: "#1A1916"
  ink-muted: "#59554D"
  ink-faint: "#8A8478"
  # Theme "Night" (default when the OS is dark). Flat, neutral; no amber glow, no brown vignette.
  plate-black: "#121310"
  plate-pool: "#1A1B17"
  plate-edge: "#0C0D0B"
  sleeve: "#1A1B18"
  sleeve-pressed: "#22231F"
  hairline: "#2E2F2A"
  hairline-strong: "#6E6B62"
  emulsion: "#ECE7DA"
  emulsion-muted: "#A39F93"
  emulsion-faint: "#6E6B62"
  sticker-white: "#FFFFFF"
  sticker-yellow: "#FFD500"
  sticker-green: "#009B48"
  sticker-blue: "#0046AD"
  sticker-red: "#B71234"
  sticker-orange: "#FF5800"
  sticker-unexposed: "#1E1F1B"
  sticker-unexposed-hatch: "#3A3B34"
  cubie-inner: "#FFFFFF"
  crevice: "#0B0B0D"
typography:
  coordinate:
    fontFamily: "'Martian Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "clamp(26px, 3.6vw, 56px)"
    fontWeight: 300
    lineHeight: 1
    letterSpacing: "-0.02em"
    fontFeature: "'tnum' 1, 'zero' 0"
    fontVariation: "'wdth' 87.5"
  figure:
    fontFamily: "'Martian Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0em"
    fontFeature: "'tnum' 1"
    fontVariation: "'wdth' 87.5"
  notation:
    fontFamily: "'Martian Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.01em"
    fontVariation: "'wdth' 75"
  inscription:
    fontFamily: "'Martian Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.12em"
    fontVariation: "'wdth' 87.5"
  body:
    fontFamily: "'Source Serif 4', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
    fontVariation: "'opsz' 16"
  voice:
    fontFamily: "'Source Serif 4', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0.005em"
    fontVariation: "'opsz' 14"
  label:
    fontFamily: "'Source Serif 4', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.08em"
    fontFeature: "'c2sc' 1, 'smcp' 1, 'lnum' 1"
  button:
    fontFamily: "'Source Serif 4', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.06em"
    fontFeature: "'c2sc' 1, 'smcp' 1, 'lnum' 1"
  wordmark:
    fontFamily: "'Source Serif 4', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif"
    fontSize: "17px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.01em"
    fontVariation: "'opsz' 20"
rounded:
  none: "0px"
  hair: "2px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
components:
  button-sleeve:
    backgroundColor: "{colors.plate-black}"
    textColor: "{colors.emulsion-muted}"
    typography: "{typography.button}"
    rounded: "{rounded.hair}"
    padding: "0 16px"
    height: "40px"
  button-sleeve-hover:
    backgroundColor: "{colors.sleeve}"
    textColor: "{colors.emulsion}"
  button-sleeve-pressed:
    backgroundColor: "{colors.emulsion}"
    textColor: "{colors.plate-black}"
  input-fingerprint:
    backgroundColor: "{colors.plate-black}"
    textColor: "{colors.emulsion}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 0 8px 0"
    height: "44px"
  drawer:
    backgroundColor: "{colors.sleeve}"
    textColor: "{colors.emulsion}"
    rounded: "{rounded.none}"
    padding: "24px"
    width: "420px"
  toast:
    backgroundColor: "{colors.sleeve-pressed}"
    textColor: "{colors.emulsion}"
    typography: "{typography.voice}"
    rounded: "{rounded.hair}"
    padding: "10px 16px"
  chip-sticker:
    rounded: "{rounded.hair}"
    size: "32px"
---

# Design System: Scrambles of Babel

> **Revision 2 (UX round 1, ux/REPORT-1.md).** Two themes now (Paper and Night, following the OS, overridable in Settings), and a new **Control System** section that supersedes the old control row, top bar, mobile button rows and the Fingerprint/Inscription switch. Where an older section below conflicts with *Themes* or *Control System*, those two win. Copy in *Control System › Labels* replaces the older button labels and tooltips.
>
> Spec written before implementation. Every value here is a decision, not a suggestion. Where a value must be measured at runtime (font advance widths), the spec says how to measure it. The engine/frontend agent implements this file as written; if something proves impossible, change the smallest thing and note it in a comment at the top of the stylesheet.

## Overview

**Creative North Star: "The Plate Stack"**

The archive is a vault of glass negatives. Harvard kept half a million glass plates of the night sky in paper sleeves, each with a catalogue number inked on the envelope; nobody could look at all of them, so the number *was* the star. Scrambles of Babel treats every cube state the same way: a single exposed plate held up to a lamp in a dark room, its catalogue number written underneath in a register hand. The room is dark, the lamp is warm, the plate (the cube) is the only colour in the room. Everything else is emulsion-white on plate-black, set in a quiet serif voice and a measured monospace for figures.

The interface is a *desk*, not an app: one object, one number, one timeline, one field you can type into. The field has two nibs: **Fingerprint** seals any text into a cube one-way (the cube keeps the secret), **Inscription** spells up to 13 letters (14 when they fit) into the address so anyone holding the cube can read them back. Every cube in the archive already carries an inscription, almost always nonsense, the way almost every book in Borges' library is. Five deeper instruments (lookup by moves, lookup by stickers, pattern search, symmetry, share) are put away in drawers and on keys, the way a catalogue's apparatus sits behind the counter. Scale is made quiet by refusing to dramatize it: the 20-digit number is set large, flat, fixed-width and unadorned, its leading zeros printed in faint ink so the register is always full. The awe comes from the number being plain.

Mood: 2 AM, lamp on, phone held close. Hushed, exact, tactile, slightly uncanny. Things have weight: turns click into detents, numbers roll like an odometer, the playhead has inertia-free precision. Nothing glows, nothing floats, nothing sells.

**What it must never look like:** a SaaS landing page; a crypto dashboard; a speedcubing timer; a three.js demo with a gradient sky. No accent hue: the interface is White and Soft black only (Colors › revision 5). No gradient text, no glassmorphism or backdrop blur, no neon edge glow, no emoji, no confetti, no rounded pill buttons, no card grids, no eyebrow/kicker labels above headings, no "AI sparkle" iconography, no drop-shadowed floating panels, no stock "space" starfields.

**Key Characteristics:**
- A flat white ground by day (Paper) or a flat soft-black ground by night (Night); the lit cube is the only colour on screen.
- A fixed-width, zero-padded 20-digit catalogue number as the headline. Always 26 characters wide.
- A 0–20 rail (God's number) that never changes length; unreachable moves are drawn as unexposed.
- One signature motion, **The Build**: every new cube is twisted into existence from Solved, move by move, never cut or faded in.
- Serif voice for words, monospace only for figures and move notation (data, not costume).
- Panels slide over the stage; the stage never reflows.

## Front page (revision 3)
A bare address (no `#`) opens a quiet index before the desk. Any `#k=`, `#ink=`, `#seed=` or `#moves=` link skips it, because a shared cube should open on that cube.
- **Order, centred, top to bottom:** the emblem, the italic wordmark, six links, the total (mono, faint) and one italic line: "Every way a cube can be turned already has a number."
- **The links:** Type a name · A random cube · Find my cube · Patterns · The most scrambled cubes · About. Each one enters the desk already doing that thing, so the visitor never lands and then has to look for it.
- **The emblem:** the cube as line art. It is an isometric hexagon whose three visible faces each hold nine facelet outlines, drawn by script (27 polygons plus a rim, about 1 KB).
- **Hover, the one effect:** the link under the pointer (or keyboard focus) turns solid ink, and a 28 px ink rule grows beneath it. The other links blur by 1.6 px and drop to 50% opacity, like a lens pulling focus. The emblem fills the pattern that belongs to that link:
  - Type a name: lines of writing (rows 1 and 3).
  - A random cube: a new random fill on each hover.
  - Find my cube: a cross.
  - Patterns: a checkerboard.
  - The most scrambled cube: edges only.
  - About: centres only.
  Fills are staggered 11 ms per facelet. With reduced motion there is no blur, no stagger and no fade.
- **Coming back:** the wordmark in the top bar returns to the front page and adds a history entry, so Back returns to the cube. While the front page is up, the desk is inert and single-key shortcuts are off. The desk still loads behind it, so entering is instant.

## About page (revision 3)
About is its own page at `#about`, not a drawer, so it can be linked, read at length and left with Back.
- **Bar (64 px, sticky):** "← Back" on the left, the small line-art emblem in the centre (it goes to the front page), and "Open the archive" on the right.
  - Back returns to wherever the visitor came from; a direct `#about` link goes back to the front page.
  - Open the archive goes to the desk, on the cube that was there.
- **Column (640 px max):**
  - the italic title;
  - the total, large (up to 44 px), rolling in;
  - a one-sentence lede;
  - four numbered steps, each with a short ink rule that draws in;
  - "What the buttons mean" as an open glossary;
  - "How the numbers work" behind a disclosure;
  - the coda;
  - Keyboard keys and Settings, each of which opens the desk with that sheet.
- **Motion:** blocks write themselves in as they scroll into view (opacity and 14 px rise, 640 ms, up to 80 ms apart). With reduced motion, everything is simply there.
- **Naming:** the antipodes of Solved are **Most scrambled** in the interface ("Needs all 20 turns. No cube needs more."), and **The most scrambled cube** on the front page. **Antipode** (Change menu, `O`) is the general move: a cube exactly twenty turns from *this* cube, made by playing a known depth-20 antipode's twenty turns after it; steppable `1 of 4` like Nearby. Most scrambled is the antipode of Solved.

## Cube, Nearby and Share (revision 5)
- **Two colours only:** White and Soft black, solid; the Lavender accent is retired (primary fills are ink: Soft black on paper, White at night). Nothing floats as glass: menus and Share are solid surfaces.
- **The Change menu carries the Spells line** at its top (it covers the page's own), and on wide screens lays out 2 × 2 so it stays short.
- **The cube (revision 6):** a stickerless speed cube modelled on the owner's own cube: coloured shells over white plastic, no gaps, squircle centres in dark crevices, the logo printed on the white centre, glossy clearcoat. See *3D Cube: Geometry, Materials, Lighting*. (The classic stickered cube is in history at 234fe8d.)
- **Nearby (Change menu):** the 18 cubes one turn away from the cube you started on; "n of 18", "Your cube, then R′." Mirror stays at 48: every way to turn or reflect a cube.
- **Share** holds only what people use: a live preview of the Story image, **Copy link** (the number alone, `#k=`; sealed cubes add `&sealed`, never the words), **Save image**, and **Share…** where the device supports it. Copy and Save confirm in place. The image always prints the spelled words.
- **About › Things you might not know:** eight short facts.

## Colors

### Two colours, all solid (revision 5: Lavender retired; supersedes the hex values, sweep, pool and grain below)
The page uses exactly two colours, all flat. There are no gradients, no grain and no vignette.

| Name | Hex | Paper | Night |
|---|---|---|---|
| **White** | `#FFFFFF` | ground, surfaces | ink (text, lines) |
| **Soft black** | `#1D1D21` | ink (text, lines) | ground, surfaces |

- **Pure white and a soft black.** The black is softened (`#1D1D21`, never `#000`), so text reads ink-dark without the glare of pure black on pure white.
- **Greys are White and Soft black mixed, never new hues.** Paper: muted `#656568` (68% black), faint and edge `#99999B` (45%), hairline `#DDDDDE` (15%), pressed `#EFEFEF` (7%). Night: muted `#B7B7B8`, faint and edge `#838385`, hairline `#3F3F42`, pressed `#2D2D30`.
- **The accent is ink.** Primary fills (Share, the play button, a selected segment, a switched-on toggle, text selection) are Soft black with White on Paper, and White with Soft black at Night.
- **No gradient anywhere:** not on the page, not in the story image, and not behind the cube. The cube's own lighting and contact shadow give it depth. The cube body is Soft black, and its outline is White.
- The six sticker colours are unchanged; they are the cube, not the interface.

Restrained strategy: the interface is two neutrals; every other colour belongs to the six piece colours.

### Themes (revision 2)
Two themes, one system. Tokens are CSS custom properties on `:root[data-theme="paper"]` and `:root[data-theme="night"]`; components use only the role names below, never hex.

| Role (CSS var) | Paper | Night | Use |
|---|---|---|---|
| `--ground` | `#EFEBE3` | `#121310` | page ground |
| `--ground-top` / `--ground-sweep` | `#F4F1EA` / `#E2DCCF` | `#121310` / `#0C0D0B` | the sweep (below) |
| `--surface` | `#F8F6F1` | `#1A1B18` | drawers, sheets, popovers, menus, tooltips |
| `--surface-pressed` | `#E9E4DA` | `#22231F` | press fill, toast |
| `--hairline` | `#D6CFC2` | `#2E2F2A` | dividers, rail beyond depth (decorative) |
| `--edge` | `#8A8478` (3.1:1) | `#6E6B62` (3.5:1) | field underline, button borders, chip outlines: every control boundary (WCAG 1.4.11) |
| `--ink` | `#1A1916` (14.8:1) | `#ECE7DA` (15.1:1) | text, digits, playhead, focus ring, primary button fill |
| `--ink-muted` | `#59554D` (6.2:1) | `#A39F93` (7.1:1) | secondary text, labels, placeholders |
| `--ink-faint` | `#8A8478` (3.1:1) | `#6E6B62` (3.5:1) | leading zeros, tick indices only (decorative or redundant) |
| `--on-ink` | `#F8F6F1` | `#121310` | text on a primary (ink-filled) button |
| `--shadow-opacity` (WebGL ShadowMaterial) | 0.22 | 0.42 | cube floor shadow |

- **Choosing:** `data-theme` = the stored preference (`sob.theme` in localStorage: `auto` | `paper` | `night`, default `auto`); `auto` follows `prefers-color-scheme` live. Set it in a blocking inline `<script>` in `<head>` before CSS paints (no flash). `<meta name="theme-color">` is updated to `--ground`. `color-scheme` follows the theme.
- **Why Paper leads:** daytime readers, older eyes, glare, and colour-blind users all read ink on paper better; a black-bodied cube on a paper sweep reads like a product photograph, which stands out in a feed of dark Stories. **Why Night stays:** 2 AM, phones in OS dark mode. Both are crafted, neither is a fallback.
- **The sweep (Paper):** `body { background: linear-gradient(180deg, var(--ground-top) 0%, var(--ground) 58%, var(--ground-sweep) 100%) }`: a photographer's seamless paper, lighter above, falling into a soft floor where the cube's shadow lands. Grain: the existing tile, `mix-blend-mode: multiply`, opacity 0.05.
- **Night:** flat `--ground` plus one neutral pool, `radial-gradient(60% 50% at var(--pool-x) var(--pool-y), #1A1B17 0%, #121310 70%)`. No amber tint, no brown vignette, no second gradient. Grain overlay 0.04.
- The 3D scene is unchanged across themes except `--shadow-opacity` and `toneMappingExposure` (Paper 1.05, Night 1.0). The canvas clears to alpha 0 so the CSS ground shows.
- Piece white (#FFFFFF) sits on a white page: the dark crevices, seam shading and contact shadow separate the cube from the ground. In 2D nets every cell carries a 1px inset `rgba(0,0,0,0.28)` edge.

The names below (Emulsion, Plate Black, …) are the Night values; read "Emulsion" as `--ink`, "Plate Black" as `--ground`, "Sleeve" as `--surface`, "Hairline Strong" as `--edge` wherever older sections use them.

### Primary
- **Emulsion** (#E8E3D6): all primary text, the coordinate digits, the playhead, focus rings, the pressed state of toggles. 14.9:1 on Plate Black. It is the "accent" of this system: the brightest non-sticker value on screen marks what is active.

### Neutral
- **Plate Black** (#0D0E0C): the page ground and canvas clear colour.
- **Plate Pool** (#1A1B17): centre of the radial lamp pool behind the cube (ellipse 70% × 60% at 50% / 46% of the stage, fading to Plate Black at 100%). It exists so the cube's contact shadow is readable.
- **Plate Edge** (#080907): vignette corners.
- **Sleeve** (#141512): drawers, bottom sheets, hover fill of buttons, the share popover.
- **Sleeve Pressed** (#1C1D19): button active (mouse-down) fill, toast ground.
- **Hairline** (#2A2B26): 1px rules, button borders, drawer edge, the scrubber rail beyond the cube's depth.
- **Hairline Strong** (#46463F): button border on hover, input underline at rest.
- **Emulsion Muted** (#9A968A): secondary text, labels, digit-group commas, inactive move labels. 6.5:1 on Plate Black.
- **Emulsion Faint** (#67655C): leading zeros of the coordinate, tick indices, unreachable segments. 3.3:1; used only for large text or redundant/decorative marks, never for information that exists nowhere else.

### Piece colours (the only hues in the system; revision 6)
The widely published Rubik's reference palette (`src/colors.js`, `STICKER_HEX`, order U R F D L B). Values are sRGB albedo for the 3D plastic and literal fills for the 2D net and chips.
- **U — White** (#FFFFFF)
- **D — Yellow** (#FFD500)
- **F — Green** (#009B48)
- **B — Blue** (#0046AD)
- **R — Red** (#B71234)
- **L — Orange** (#FF5800)

Canonical orientation for every view, paint guide and story card: **White on top (U), Green facing (F), Red on the right (R).**

### Unexposed (wildcard / unknown)
- **Unexposed** (#1E1F1B) with **Unexposed Hatch** (#3A3B34): a sticker whose colour is unknown or unconstrained. 2D: `background: #1E1F1B repeating-linear-gradient(135deg, #3A3B34 0 1px, transparent 1px 5px)`. 3D: same pattern baked into a 64×64 CanvasTexture (hatch at 135°, 1px line every 5px scaled to the sticker), roughness 0.9, no clearcoat. Reads as "film not yet exposed," never as grey plastic.
- **Inner plastic** (#FFFFFF, matte, woven) and **crevice floor** (#0B0B0D): see the 3D cube section.

### Named Rules
**The Only Colour Rule.** Hue appears on stickers and nowhere else: not in buttons, links, focus rings, errors, the scrubber, or the background. If a UI element needs emphasis, it gets Emulsion, weight, or size.

**The No Glow Rule.** No coloured shadow, bloom, halo, or outer glow, in DOM or WebGL. Light comes from the lamp rig only.

**The Selection Rule.** Browser surfaces are themed: `::selection { background: #E8E3D6; color: #0D0E0C }`, `caret-color: #E8E3D6`, `accent-color: #E8E3D6`, scrollbars `scrollbar-color: #2A2B26 transparent; scrollbar-width: thin`, `color-scheme: dark`, `<meta name="theme-color" content="#0D0E0C">`.

## Typography

**Figure Font:** Martian Mono (Google Fonts, variable: wght 100–800, wdth 75–112.5; OFL). Fallback `ui-monospace, 'SF Mono', Menlo, Consolas, monospace`.
**Voice Font:** Source Serif 4 (Google Fonts, variable: wght 200–900, opsz 8–60, italics; OFL). Fallback `'Iowan Old Style', 'Palatino Linotype', Georgia, serif`.

**Character:** Martian Mono is a register stamp: wide, flat, precise, used only for things that are measured (the coordinate, depth, move notation, counts). Source Serif 4 is the cataloguer's hand: calm, literate, with real small caps for labels and a gentle italic for the archive's voice. The pairing reads "observatory ledger," not "terminal."

Self-host both as woff2 (Latin subset plus №, ⁻, ¹, ′, ·, –, —, ×, ‹, ›, “ ”). Preload the two roman files. `font-display: swap` with metric-matched fallbacks to avoid shift:
```css
@font-face { font-family: 'Martian Mono Fallback'; src: local('Consolas'), local('Menlo'); size-adjust: 104%; ascent-override: 88%; descent-override: 22%; }
@font-face { font-family: 'Source Serif 4 Fallback'; src: local('Georgia'); size-adjust: 97%; ascent-override: 92%; descent-override: 29%; }
```
(Tune the percentages once against the real files with a capsize-style check; the rule is "fallback and webfont occupy the same box".)

### Hierarchy
- **Coordinate** (Martian Mono 300, wdth 87.5, `clamp(26px, 3.6vw, 56px)` desktop / two-line mobile size below, line-height 1, tracking -0.02em): the catalogue number only.
- **Figure** (Martian Mono 400, wdth 87.5, 15px, tnum): depth readout, match counter, twin index, the 43-sextillion total.
- **Notation** (Martian Mono 500, wdth 75, 11px desktop / 10px mobile, tracking 0.01em): move labels on the scrubber, move list in the lookup field (15px there), scramble line on the story card.
- **Tick index** (Martian Mono 400, wdth 75, 9px, Emulsion Faint): 0–20 above scrubber ticks.
- **Inscription** (Martian Mono 400, wdth 87.5, 18px, tracking 0.12em, always lowercase): text typed in Inscription mode, and the cube's inscription line under the coordinate (15px there, tracking 0.1em). The reveal in the lookup drawer sets it at 28px. Wide tracking makes it read as letters stamped one per slot, not as prose.
- **Body** (Source Serif 4 400, opsz 16, 16px/1.5, max 60ch): About text, drawer explanations.
- **Voice** (Source Serif 4 400 *italic*, opsz 14, 15px/1.45): intro line, helper text under the input, toasts, validation messages, empty states. The archive speaks in italic.
- **Label** (Source Serif 4 600, all small caps via `font-variant-caps: all-small-caps`, 13px, tracking 0.08em, Emulsion Muted): "Cube №", "Depth", drawer titles, section names inside drawers.
- **Button** (Source Serif 4 600, all small caps, 14px, tracking 0.06em).
- **Wordmark** (Source Serif 4 500 italic, opsz 20, 17px, tracking 0.01em): "Scrambles of Babel" top-left. No logo mark.

### The coordinate, exactly
- Always render **20 digits**, zero-padded on the left, grouped from the right in threes: `2-3-3-3-3-3-3` → 26 characters. Example: `31,904,812,004,192,881,029`; low example `00,000,000,000,000,000,417`.
- Leading zeros (and the commas between them) are Emulsion Faint; significant digits Emulsion; commas inside the significant run Emulsion Muted.
- Commas are real U+002C in the DOM (copyable), wrapped in `<span class="sep">`. `aria-label` on the number gives the plain unpadded digits ("31904812004192881029") so screen readers do not read zeros.
- Prefix label **Cube №** (Label style) sits on the line above, never inline with the digits. In running text and titles: `Cube №31,904,812,004,192,881,029` (no space after №, padded form never used in running text).
- **Sizing by measurement, not guesswork.** On font load, measure Martian Mono's advance at wdth 87.5 (`ctx.measureText('0').width / fontSize`, expect ≈0.6). Desktop single line: `fontSize = min(56, columnWidth / (26 × advance))`. Mobile (column < 560px): two lines split after the 4th group, `43,252,003,274` / `489,855,999` (14 + 11 chars), left aligned, `fontSize = min(48, columnWidth / (14 × advance))`, line-height 1.05. Store as a CSS var `--coord-size`; set once per resize, never per value change.

### Named Rules
**The Fixed Register Rule.** Every number that changes has a fixed width: the coordinate is always 26 characters, depth is always two columns (`Depth 07 / 20` uses a figure space U+2007 instead of 0: `Depth  7 / 20`), the twin index is `Twin 07 / 48` with figure-space padding, match counters reserve 6 digits. Changing state never moves a pixel of layout.

**The Mono Is Measurement Rule.** Martian Mono is used only for figures and move notation. Words are never set in mono, buttons are never mono.

## Layout

The page is a single fixed stage. No document scroll on the main view (`html, body { height: 100%; overflow: hidden }`; drawers scroll internally). The WebGL canvas is `position: fixed; inset: 0` behind a DOM overlay. The DOM overlay is a CSS grid that never reflows after first paint.

### Desktop (≥ 1024px wide), reference 1440 × 900
```
┌───────────────────────────────────────────────────────────────────────────┐
│ Scrambles of Babel                    43,252,003,274,489,856,000 · Sound off · About │  top bar 56px, 32px side margins
│                                                                           │
│                                ▣  cube                                    │  stage: cube centred in the space
│                                                                           │  between top bar and the register
│                                                                           │
│   CUBE №                                                 DEPTH 18 / 20    │  label row 20px
│   31,904,812,004,192,881,029                                              │  coordinate 56px
│   INSCRIBED  “qx'vbn ,ozt!a”                                              │  inscription line 22px
│   0  1  2  3 … 20   ─────────────■──────────── · · · · ·                  │  scrubber 64px
│   Type anything. It is sealed, one-way.___ │ Another │ Antipode │ Inverse │ Twin 01/48 │ Look up │ Pattern │ Share │   control row 44px
│   FINGERPRINT · Inscription                         one-way               │  mode row 20px
└───────────────────────────────────────────────────────────────────────────┘  32px bottom margin + safe area
```
- **Register column:** centred, `width: min(880px, 100vw - 64px)`. Stack from bottom: 32px margin, mode row 20px, 4px gap, control row 44px, 20px gap, scrubber 64px, 16px gap, inscription line 22px, 8px gap, coordinate 56px, 8px gap, label row 20px. Total ≈ 314px.
- **Cube:** centred horizontally; vertical centre at the midpoint between the top bar's bottom (56px) and the register's top. At 1440×900 that is y ≈ 344px. The cube's on-screen diagonal is 46vh (≈ 414px at 900 tall). Achieve via camera `setViewOffset`, never by resizing the canvas.
- **Control row:** fingerprint input takes the remaining width (min 240px) on the left; then a 1px Hairline vertical divider 24px tall; then the buttons, 8px apart, each 40px tall with 16px side padding. Group dividers (1px Hairline) between {Another, Antipode, Inverse, Twin} | {Look up, Pattern} | {Share}.
- **Top bar:** wordmark left; right cluster: the total `43,252,003,274,489,856,000` in Figure 13px Emulsion Faint followed by Voice italic "cubes, none stored" in Emulsion Muted; then text buttons "Sound off" and "About" (Button style, no borders), 24px apart.

### Tablet (700–1023px)
Same as desktop with the register column at `100vw - 48px`, side margins 24px. Control row wraps into two rows: row 1 is the fingerprint input full width; row 2 the seven buttons, distributed `justify-content: space-between`. Register height becomes ≈ 366px (including the inscription line and mode row); reserve it from first paint.

### Mobile portrait (< 700px), designed as a 9:16 Story frame (reference 390 × 844)
```
┌──────────────────────────────┐  safe-area-inset-top
│ Scrambles of Babel     Share │  top bar 48px, 20px margins
│                              │
│             ▣                │  stage: flex, min 300px; cube diagonal = min(78vw, stage height × 0.86)
│                              │
│ CUBE №          DEPTH 18/20  │  20px
│ 31,904,812,004               │  coordinate, 2 lines
│ 192,881,029                  │
│ INSCRIBED “qx'vbn ,ozt!a”    │  inscription line 22px
│ ─────────■──────── · · ·     │  scrubber 64px
│ Type anything. It is sealed… │  input 48px
│ FINGERPRINT · Inscription  ⋯ │  mode row 20px (switch left, status right)
│ Another Antipode Inverse Twin│  row of 4, each (100% - 24px)/4 wide, 44px tall
│ Look up      Pattern   Sound │  row of 3, 44px tall
└──────────────────────────────┘  16px + safe-area-inset-bottom
```
- Side margins 20px plus `env(safe-area-inset-left/right)`. Use `100dvh` for the stage height; never `100vh`.
- Vertical rhythm: 12px between every register element, except 4px between the input and its mode row (they are one control). The cube stage absorbs the remaining height (min 280px at 390×844).
- The first viewport at 390×844 contains wordmark, cube, number, depth and scrubber with no overlap: this exact frame is what people screenshot for Stories, so nothing transient (toasts, tooltips, intro line) may sit over the cube or the number. Toasts on mobile appear in the top bar area, replacing the wordmark for their duration.
- "Share" lives in the mobile top bar (right); "Sound" moves into the second button row; "About" is reached from the wordmark (tap the wordmark).

### Phone landscape (height < 500px)
Two columns: stage (cube) occupies the left 50%; register stacks in the right 50% with the same order. Two-line coordinate rule applies when the column < 560px.

### Drawers (Look up, Pattern, About, keyboard sheet)
- **Desktop/tablet:** right-side drawer, width 420px, top 56px to bottom 0, Sleeve ground, 1px Hairline left edge, 24px padding, internal scroll. Opening it **does not reflow anything**: the register column and the cube translate left by `min(210px, (100vw - 880px)/2 + 210px - 32px)` using `transform: translateX()` on the column and an animated camera view offset on the cube (same duration and curve as the drawer). Only one drawer open at a time.
- **Mobile:** bottom sheet, height 64dvh, Sleeve ground, 1px Hairline top edge, 24px grabber bar (32×3px, Hairline Strong) centred 8px from the top, then 20px padding. Behind it the cube animates up into the visible top 36% (camera view offset + 0.82 zoom). The coordinate and scrubber are covered; the sheet's header row repeats them compactly: `№…192,881,029 · Depth 18/20` in Figure 13px.
- Closing: Esc, the "Close" text button top-right of the drawer, a tap on the stage, or a downward drag > 80px on the mobile sheet.

### Zero-layout-shift contract
1. The hash is parsed and the coordinate rendered **synchronously** in the first script, before fonts or WebGL load. Ranking is pure arithmetic; it must not wait for the solver.
2. Every region has a fixed reserved height from first paint (values above). Nothing is inserted into the flow later; status lines, errors and helper text live in reserved lines (the input's helper line is always present, empty = `&nbsp;`).
3. Fixed-width figures everywhere (Fixed Register Rule).
4. The scrubber always draws all 21 ticks; before the solver returns, move labels show `·` in Emulsion Faint and the rail reads unexposed; when the solution arrives the labels fill in with a 160ms opacity fade. No height change.
5. The canvas is fixed-position and full-viewport; it fades from 0 to 1 opacity over 400ms when the first frame is rendered. Until then the CSS lamp pool and vignette are already visible, so there is no flash.
6. Drawers, sheets, toasts, tooltips and popovers are `position: fixed` overlays. Movement of the stage uses transforms only.
7. Font fallbacks are metric-matched (Typography section). Target: CLS = 0.00 on a cold load of a shared URL.

## Control System (revision 2: supersedes the control row, top bar, mobile rows and mode switch above)

One rule decides where everything lives: **things that act on this cube sit with the cube; things that bring you a cube from elsewhere sit in the bar; things about the app sit behind Menu.** Four levels, each quieter than the last.

| Level | What | Where | Visibility |
|---|---|---|---|
| L0 Object | cube (drag to orbit), number, "Spells" line, path rail | stage + register | always |
| L1 Primary | the text field; **Share** (filled); **New cube** | register, bottom | always |
| L2 This cube | **Change ▾**: Most scrambled · Antipode · Reverse · Mirror · Nearby | one disclosure next to New cube | on click/hover/focus |
| L3 Tools & app | Find my cube · Patterns (drawers); Sound; About; Keys; Settings (theme, sticker letters, single-key shortcuts) | desktop: top bar · mobile: Menu sheet | on demand |

### Labels (plain words; the maths words live in descriptions and About)
| id | Old face | New face | Description (menu row / tooltip) | Key |
|---|---|---|---|---|
| `#another` | Another | **New cube** | A cube from anywhere in the archive. | R |
| `#change-btn` (new) | – | **Change ▾** | Make a related cube from this one. | – |
| `#antipode` | Antipode | **Most scrambled** | A cube 20 turns from solved, as scrambled as a cube can be. Mathematicians call it an antipode. | A |
| `#opposite` | – | **Antipode** ‹ 1 of 4 › | *Twenty turns from this cube, as far as any cube gets.* Toast on landing: *Twenty turns from the cube you came from. No cube is farther from it.* | O ⇧O |
| `#inverse` | Inverse S⁻¹ | **Reverse** (pressed: **Reversed ✓**) | The cube that undoes this one: its turns, played backwards. | I |
| `#twin` | Twin 01 / 48 | **Mirror** `1 of 48` | The same cube turned or seen in a mirror. 48 views, each with its own number. | S, ⇧S |
| `#lookup-btn` | Look up | **Find my cube** | Paint the cube in your hands, or type its moves, to get its number. | L |
| `#pattern-btn` | Pattern | **Patterns** | Paint a few stickers and find every cube that wears them. | P |
| `#share-btn` | Share | **Share** | Send this exact cube, as a link or a Story image. | C |
| `#sound` | Sound off / Sound: clicks / Sound: tune / Silent | **Sound: Off** / **Sound: Clicks** / **Sound: Tune** | Off, a click per turn, or a note per turn. | M |
| depth label | Path 17 / 20 · Depth 20 / 20 | `17 turns from solved` · antipode: `20 turns · as scrambled as it gets` · Solved: `Solved` | A way home in 17 turns. No cube needs more than 20. | – |
| `#ink-label` | Reads | **Spells** · sealed: **Sealed** | This number spells these letters. Most numbers spell nonsense. | – |
| field label (new, visible) | – | `Make a cube from words` (Label style, above the field) | – | / |
| field placeholder | Type a name, a date, anything… | `Type a name…` (colour `--ink-muted`) | – | – |

Buttons use sentence case, Source Serif 4 600, **15px**, tracking 0.01em (no small caps on controls: they read as shouting jargon to older and non-native readers). Small caps stay for data labels only (`Cube №`, `Spells`).

### Desktop (≥ 1024 px wide), reference 1440 × 900
```
┌───────────────────────────────────────────────────────────────────────────────┐
│ Scrambles of Babel              Find my cube   Patterns   Sound: Off   About   ? │ 56px bar, 32px margins
│                                                                               │
│                                   ▣ cube                                      │
│                                                                               │
│            CUBE №                                    17 turns from solved     │ register: width min(760px, 100vw − 64px), centred
│            31,904,812,004,192,881,029                                         │
│            SPELLS “qx'vbn ,ozt!a”                                             │
│            ▶  0 1 2 … 20  ─────────■──────── · · ·                            │ play button 44×44 hit, rail starts at x = 48px
│            MAKE A CUBE FROM WORDS                                             │ 16px label
│            Type a name…_______________________________________  Spells it · 4/13 │ field 52px, full register width
│            [ New cube ] [ Change ▾ ]                              [ Share ]   │ action row 44px
└───────────────────────────────────────────────────────────────────────────────┘ 32px + safe area
```
- **Register stack (bottom up):** 32px margin · action row 44 · 12 gap · field 52 · 4 gap · field label 16 · 20 gap · rail 64 · 12 gap · spells line 24 · 8 gap · coordinate · 8 gap · label row 20. The field and action row are never wider than the register; nothing in the register extends past its edges at any width ≥ 1024.
- **Top bar (right cluster, 24px apart, text buttons 15px sentence case, `--ink-muted`, hover `--ink` + underline draw 160ms):** `Find my cube` `Patterns` `Sound: Off` `About` `?` (the `?` opens Keys; 44×44 hit area). The total `43,252,003,274,489,856,000 cubes` moves into About; the bar never shows the intro and the total at once.
- **Field:** full register width, 52px tall, 18px Source Serif 4 (Inscription text in Martian Mono 18px as before), 1px `--edge` underline (2px `--ink` on focus). Right end, inside the field, the live status in 13px `--ink-muted`: empty → nothing; readable → `Spells it · 4/13`; sealed → `Sealed`; plus `↵` 13px faint when typing. Under the field (reserved 18px helper line, Voice 13px): readable → *Anyone who looks this cube up can read it.* `Keep it secret` (text button: forces sealing for this text, URL `#seed=`); sealed → *Only someone who knows the words can find this cube.* For a `#seed=` load the text is masked with `Show` (spec above).
- **Action row:** left `New cube` (secondary), `Change ▾` (secondary, 8px gap); right `Share` (primary). Secondary: 44px, 1px `--edge` border, 2px radius, `--ink` text 15px, 16px side padding; hover fill `--surface-pressed` 120ms; press translateY(1px) 60ms. Primary: fill `--ink`, text `--on-ink`, border `--ink`; hover opacity 0.88; press translateY(1px).
- **Change ▾ menu:** a disclosure (`button aria-expanded aria-controls="change-menu"`), panel `#change-menu` anchored 8px above the button, width 320px, `--surface`, 1px `--hairline`, 2px radius, drawer ambient shadow, 6px padding. Three rows, each 60px: title 15px `--ink` + description 13px `--ink-muted` (the descriptions in the table above, shortened to one line at 320px: Farthest *20 turns from solved, as scrambled as it gets.* · Reverse *The cube that undoes this one.* · Mirror *Turned or reflected; 48 views.*) and the key hint (Figure 11px `--ink-faint`) right-aligned. The Mirror row has `‹` `›` 44×44 buttons and `1 of 48` between them; clicking the row title steps forward. Reverse shows `✓` when on.
  - Opens on click, Enter, Space or ArrowDown; on pointer hover after 150ms intent delay (pointer: fine only); closes 300ms after the pointer leaves both button and panel, on Esc (focus returns to `#change-btn`), on outside pointerdown, and after a row is chosen (except Mirror ‹ ›, which keep it open). Arrow keys move between rows. Enter 160ms opacity + 6px rise; exit 120ms.
  - Keyboard shortcuts A, I, S work without opening it.
- **Tooltips:** only on L1–L3 controls whose description is not already visible. 400ms hover delay (pointer: fine), immediate on keyboard focus, hidden on pointerdown and on scroll; one sentence + key chip; positioned above, flipped below if it would cover the number or leave the viewport; never over the rail while the rail is being dragged. Never on touch.
- **Drawers open:** the field, helper line and action row fade to opacity 0 and become `inert` (160ms); the number, spells line and rail stay, translated so the register's right edge is ≤ `100vw − 420px − 32px` (shrink the register width, re-measure `--coord-size`). Nothing is ever hidden under a drawer while interactive.

### Mobile portrait (< 700 px), reference 390 × 844 and 375 × 812, minimum 320 × 568
```
┌──────────────────────────────┐
│ Scrambles of Babel      Menu │ 48px bar; Menu is 44×44
│                              │
│              ▣               │ stage = space left above the register (no minimum that can overlap)
│ CUBE №     17 turns from solved │
│ 31,904,812,004               │
│ 192,881,029                  │
│ SPELLS “qx'vbn ,ozt!a”       │ one line, ellipsis
│ ▶ ──────────■────── · · ·    │ rail: ticks 0 5 10 15 20 only
│      Move 12 of 17 · F2      │ one readout line replaces the 20 per-segment labels
│ Type a name…        Spells it │ 48px field, 17px text (no iOS zoom)
│ [New cube] [Change ▾] [Share]│ three equal 48px buttons, 8px gaps, thumb zone
└──────────────────────────────┘ 16px + safe area
```
- **Menu sheet** (`#menu-sheet`, bottom sheet, auto height, rows 56px): `Find my cube` · `Patterns` · `Sound` (segmented Off / Clicks / Tune) · `Vibration` (on/off, Android only) · `Theme` (Auto / Paper / Night) · `Sticker letters` (on/off) · `About`. Desktop shows the same Settings rows in a `Settings` popover reached from About's footer and from Keys.
- **Change ▾** on mobile opens a bottom sheet with the same three rows (64px each, descriptions visible). Mirror ‹ › stay in the sheet.
- No intro or toast may cover the cube, the number or the rail (toasts replace the bar's contents; the first-visit line sits in the helper line under the field).
- If the space above the register is under 220px (e.g. 320 × 568), the coordinate shrinks (`--coord-size` min 30px) before the cube does; the cube's diagonal is `min(0.78 × vw, available × 0.86)` with **no minimum**, so the two can never overlap.

### Phone landscape (height < 500 px)
Stage left 50%, register right 50% from `top: 56px` to the bottom; the register scrolls internally if it must (`overflow-y: auto`); action row is the three buttons; the top bar right cluster collapses to `Menu`. Nothing overlaps the bar; every button is on screen.

### History and the field
- Every user-initiated new cube (New cube, Most scrambled, Reverse, Mirror, Open this cube, pattern match, typing that rests 1.5s or Enter) does `history.pushState`; rail scrubbing and keystrokes use `replaceState`. Browser Back returns to the previous cube (and its field text).
- When the cube changes by anything other than the field, the field empties and its status clears, so it never claims a cube it did not make.

### Colour without colour
`Sticker letters` (Settings; default off; also turned on automatically for `prefers-contrast: more`): each sticker in 3D and in every net shows its face letter (W Y G B R O for colours, centred, Martian Mono 500, 34% of the sticker, `rgba(0,0,0,0.55)` on light stickers and `rgba(255,255,255,0.7)` on blue/red/green). Palette chips always read `White`, `Red`, `Green`, `Yellow`, `Orange`, `Blue` (12px under the swatch; the face letter U R F D L B only in their tooltip). Net cells have `aria-label="Up face, row 1, column 2: red"` (unpainted: `unknown`).

## Elevation & Depth

The DOM is flat. Depth belongs to the 3D scene and to light, not to UI chrome. There are no box-shadows on buttons, inputs or cards. Drawers are distinguished by a tonal step (Sleeve on Plate Black) and a 1px Hairline edge; the only DOM shadow in the system is on the drawer/sheet, a single dark ambient one so it separates from the lit cube:

- **Drawer ambient** (`box-shadow: -24px 0 48px -16px rgba(0, 0, 0, 0.55)`; mobile sheet: `0 -24px 48px -16px rgba(0, 0, 0, 0.55)`): drawers and the share popover only.

### Background treatment (behind the canvas, CSS)
- *(Revision 2: replaced by Colors › Themes: the Paper sweep and the flat Night pool. The pool centre still tracks the cube via `--pool-x/--pool-y`.)*
- **Grain:** a fixed full-viewport overlay above the canvas and below the DOM text: an SVG `feTurbulence` (`baseFrequency 0.9`, `numOctaves 2`, `stitchTiles stitch`) rendered once to a 256×256 PNG data URI and tiled, `opacity: 0.06`, `mix-blend-mode: overlay`, `pointer-events: none`. Static; it re-seeds (new offset) only at the moment a new cube finishes building, so each plate has its own grain.
- No fog in the 3D scene. No starfield, no particles.

### Named Rules
**The Lamp Rule.** One light source is implied everywhere: upper right front, warm. The cube's highlights, the floor shadow, the lamp pool and the story card all agree on it.

## Shapes

Rectangles with a hairline. Corners on DOM elements are 0px (inputs, drawers, sheets, scrubber, net faces) or 2px (buttons, chips, toast). Nothing is pill-shaped, nothing is circular except the sound of the clicks. The cube carries all the softness in the system: rounded cubies, rounded sticker corners. The net painter and chips echo the sticker: 2px corners on stickers.

The playhead is a vertical bar with a square cap, like a plate-measuring crosshair. Icons are avoided; where a glyph is unavoidable (Close ×, prev/next ‹ ›) use the Source Serif 4 glyph as text, not an icon library. No emoji.

## Components

### Buttons (button-sleeve)
Quiet, archival, tactile.
- **Shape:** 2px corners (`{rounded.hair}`), 1px Hairline border, 40px tall (44px on touch, `@media (pointer: coarse)`), 16px horizontal padding, Button type, Emulsion Muted text on Plate Black.
- **Hover (pointer: fine):** border Hairline Strong, fill Sleeve, text Emulsion, 120ms `cubic-bezier(0.2, 0, 0, 1)`.
- **Active (press):** fill Sleeve Pressed, `transform: translateY(1px)`, 60ms. Release returns over 160ms.
- **Toggle on (aria-pressed="true"):** fill Emulsion, text Plate Black, border Emulsion. Inverse is the only true toggle. Another/Antipode/Twin are actions.
- **Focus-visible:** 2px solid Emulsion outline, 3px offset, no radius change, no glow.
- **Disabled:** text Emulsion Faint, border Hairline, `cursor: default`, no hover response.
- **Text buttons** (top bar, drawer "Close"): no border, no fill; hover = Emulsion text plus 1px underline at 4px offset drawn left-to-right over 160ms.
- Each action button carries its key hint in its tooltip, not on its face.

Labels and order: **Another** · **Antipode** · **Inverse** (renders as `Inverse S⁻¹` with the S⁻¹ in Figure 12px muted) · **Twin 01 / 48** (index in Figure) · **Look up** · **Pattern** · **Share**.

### The text field: two nibs (input-fingerprint)
The front door. Always visible, never in a drawer. One field, two modes, one switch. The two modes must *look* different at a glance, because they promise different things: Fingerprint is sealed (serif, free-length, nothing can be read back); Inscription is stamped (mono, 13 visible slots, readable by anyone).

**Shared:** borderless field, 44px tall (48px mobile), `autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"`, `aria-describedby` the mode row's status. Focus: the underline becomes 1px Emulsion; keyboard focus via Tab also shows the 2px outline at 3px offset. Navigates after a **320ms debounce** on change, immediately on Enter. Empty field restores the previously viewed cube (Fingerprint) or goes to Cube №0, Solved (Inscription, only after the user has typed and deleted; focusing an empty field does nothing).

**Fingerprint mode (default):**
- Text in Body 16px Emulsion, any length (no counter, no limit shown; the field scrolls horizontally past its width). 1px Hairline Strong continuous underline.
- Placeholder (Voice italic, Emulsion Faint): *Type anything. It is sealed, one-way.*
- **Hide phrase:** a text button `Hide` at the field's right end appears when the field is non-empty; it masks the value as `•` (type="password" swap) so the phrase is not in a screenshot. Default for a loaded `#seed=` URL: masked, with `Show` available.

**Inscription mode:**
- Text in the Inscription style (Martian Mono 18px, tracking 0.12em), forced lowercase (`text-transform` is not enough: lowercase the value on input). The underline is replaced by **13 slot ticks**: 13 short 1px underlines, each exactly one character advance wide (measure `1ch + 0.12em`), 3px apart via the tracking, Hairline Strong when empty, Emulsion when filled. The text is left-aligned so each character sits on its tick. Field width is fixed to 13 slots; the remaining width of the control row stays empty (do not stretch the slots).
- Placeholder: *Write up to 13 letters (14 when they fit). They can be read back.* (in Voice italic, laid over the empty slots).
- **Alphabet:** a–z, space, and `. , ' ! ?` (32 symbols). Uppercase is accepted and lowercased. Curly `’` is accepted and stored as `'`. Any other character is refused at keystroke: it does not appear, the slot where it would have gone flashes its tick to Emulsion for 160ms, and the mode-row status reads *a–z, space and . , ' ! ? only* for 2.4s. Typed text is used exactly as typed (spaces count; inscriptions are lowercased and curly quotes straightened, nothing else). Text that leaves the alphabet, or is too long, is sealed instead.
- **Length:** every text of 13 characters or fewer spells into a cube; a 14-character text does when its numeral fits below N; anything longer is sealed. The mode status counts `n/14`.
- **Scattering:** the numeral (bijective base 32) is passed through a fixed keyed Feistel permutation of [1, N) (0 stays Solved), so "a" lands somewhere in the quintillions, not on Cube №1. "anna" is Cube №19,938,318,478,259,433,793.
- Leading and trailing spaces are significant (they change the address): in the field and everywhere an inscription is displayed, a space at either end is drawn as a faint `␣`-like mark: a 1px Emulsion Faint bracket under the slot (just the tick, brightened to Emulsion Muted). Interior spaces are plain gaps.

**Mode row (the switch), reserved 20px directly under the field:**
- Left: a two-option switch `Fingerprint · Inscription` in Label style (small caps 12px). The selected word is Emulsion with a 1px Emulsion underline at 4px offset; the other is Emulsion Muted, hover Emulsion. The middle dot is Emulsion Faint. `role="radiogroup"` with two `role="radio"`, arrow keys move between them; key `T` (outside text fields) toggles.
- Right, right-aligned, Figure 12px: in Fingerprint mode the word `one-way` in Voice italic Emulsion Muted (tooltip explains); in Inscription mode the live counter `07 / 13` (current count Emulsion, `/ 13` Muted; figure-space padded; at 13 the whole counter is Emulsion). Status messages temporarily replace this right side, never wrap.
- **Switching with text present:** the text is kept and re-read in the new mode. Fingerprint → Inscription: the text is lowercased, filtered to the alphabet and cut to 13; if anything was dropped the status says *Inscriptions keep a–z, space and . , ' ! ? only. 4 characters left out.* Inscription → Fingerprint: kept verbatim. Either way, the new mode's cube is built immediately (the same words land somewhere completely different; that difference is the lesson). The field's typography crossfades between serif and mono over 160ms (opacity on two stacked layers; no width change because the field's box is fixed).

### Inscription line (under the coordinate)
Every cube page shows the cube's own inscription, if its address has one. Reserved 22px line between the coordinate and the rail.
- Left: `Inscribed` (Label, Emulsion Muted), 16px gap, then the inscription in curly quotes, Inscription style at 15px, tracking 0.1em: `“qx'vbn ,ozt!a”`. Quotes are Source Serif 4 in Emulsion Faint.
- **Colour encodes how you got here, not whether it is "meaningful":** when the cube was reached by Inscription mode, an `#ink=` link, or any reverse lookup, the inscription is Emulsion. On every other cube (random, antipode, twin, fingerprint, moves) it is Emulsion Muted, read as the archive's ambient nonsense. No dictionary heuristics, no highlighting of accidental words.
- Inscriptions shorter than 13 are shown at their length; the line does not pad them.
- **Every address spells something** (at most 14 characters). Only Cube №0 is blank: *nothing: the blank page*.
- Cube №0 (Solved): `Inscribed  “”` with the tooltip *The empty inscription. Solved is the blank page.*
- Click/tap the inscription: switches the field to Inscription mode and puts the text in it (so a visitor can edit one letter and watch the cube leap away).
- Changes with the **Decode** motion (see Motion). Tooltip: *This number spells these letters. Most numbers spell nonsense, as in any honest library.*

### Scrubber (signature component: "the rail")
The canonical path, drawn as a ruler you can drag.
- **Geometry:** full register width, 64px tall: 12px tick-index row (0–20 in Tick style above the rail), 1px rail at y=24, 8px ticks (1px wide) at the 21 integer positions spaced `width / 20`, 20px move-label row centred on each *segment* (segment k spans tick k−1 to k), 12px spare.
- **Meaning:** position 0 = **Solved**; position d = **this cube** (d = depth). Moving right twists the cube *into existence* from Solved; moving left untangles it. Segment k is labelled with the k-th move of the canonical scramble (the inverse of the solver's solution), e.g. `R`, `U′`, `F2` (use the true prime U+2032 in display; accept `'` on input).
- **Reached segments** (k ≤ d): rail 2px Emulsion Muted, labels Notation Emulsion Muted. **Unreachable segments** (k > d): rail drawn as 1px dotted Emulsion Faint (`2px` dash, `4px` gap), labels replaced by `·` in Emulsion Faint. An antipode fills the whole rail; that fullness is the reward.
- **Playhead:** 2px × 28px Emulsion bar centred on the rail, with a 10×10px square cap of Emulsion at the top. Hit area 44×64px. Over the cap while dragging: a floating Figure 11px readout `12 / 18` (move / depth), Emulsion, 8px above.
- **Interaction:** drag anywhere on the rail (pointer capture). Position is continuous: the cube renders the fractional turn (pausing mid-turn is allowed and expected). **Magnetic detents:** within ±0.07 of an integer the playhead holds on the integer; crossing an integer fires the detent click and haptic. No inertia, no throw: the playhead goes exactly where the finger is and stays on release. Click on a segment label jumps to that segment's end with a 260ms ease (playing the turns between). Labels "Solved" (Label style) under tick 0 and "This cube" under tick d only when the playhead is at 0 or d respectively, in the move-label row; otherwise hidden.
- **Active segment:** the label of the turn currently in progress (or just completed) is Emulsion and 1.15× scale, transition 120ms.
- **Playback:** Space plays from the playhead toward d (or toward 0 if at d) at one move per 420ms (300ms turn + 120ms rest); Space again pauses. On reaching an end it stops; it never loops.
- **ARIA:** `role="slider"`, `aria-valuemin="0"`, `aria-valuemax="{d}"`, `aria-valuenow`, `aria-valuetext="Move 12 of 18: F2"` / `"Solved"` / `"This cube, depth 18"`. Arrow keys step one move; Shift+Arrow or Home/End jump to 0/d; PageUp/PageDown step 5.

### Coordinate block
- Label row: `Cube №` left, `Depth 18 / 20` right (Label for words, Figure for numbers: `18` Emulsion, `/ 20` Emulsion Muted).
- Number per Typography. Click/tap on the number selects it entirely (`user-select: all`) so it can be copied by hand; a native copy event still yields the comma form.
- Tooltip on depth (hover 500ms delay, or long-press on touch): *18 turns from Solved. No cube is more than 20.* For depth 20: *An antipode: as far from Solved as anything can be.* For depth 0: *Solved. Cube №… is where the shelves begin.* (whatever coordinate Solved maps to after the Feistel shuffle).

### Cube-net painter (Look up › By stickers, and Pattern)
A flat cross-shaped net (Western layout): U on top of F; L, F, R, B in a row; D below F.
- **Sticker cell:** 24px desktop, `min(26px, (column − 11×2px − 3×6px)/12)` mobile; 2px gap between stickers of one face, 6px gap between faces; 2px corner radius; fill = sticker colour or Unexposed hatch. Hairline 1px inset border on every cell (`box-shadow: inset 0 0 0 1px rgba(0,0,0,0.35)`), so white reads against the light ink.
- **Centres** are fixed (they define orientation) and not paintable; they carry the face letter (U, F, R, D, L, B) in Notation 9px at `rgba(13,14,12,0.55)`.
- **Palette chips** (chip-sticker): a row of 32×32 swatches, 8px apart, each with its face letter below in Notation 10px Emulsion Muted: `U R F D L B`, then (Pattern only, and default selected there) the **Unexposed** chip labelled `?`. Selected chip: 2px Emulsion outline at 2px offset. Keys `1`–`6` select colours in that order, `0` selects Unexposed.
- **Painting:** click or drag across cells paints with the selected chip; right-click or Alt-click paints Unexposed; on touch, drag paints (the sheet does not scroll while a stroke is active). Keyboard: the net is a grid (`role="grid"`), arrows move a visible 2px Emulsion cursor, Space/Enter paints.
- **Live mirror:** every change updates the 3D cube in place (no Build animation; just the sticker swap with a 90ms flip, see Motion), unknown stickers in Unexposed hatch.
- **Starting state:** Look up › By stickers starts from the current cube's colours; Pattern starts all Unexposed except centres. A `Clear` text button resets; `Use current cube` copies the current state in.
- **Status line** (reserved, Voice 14px) under the net: counts and validity, live (see Copy).

### Moves field (Look up › By moves)
Textarea, 3 rows, Martian Mono 15px wdth 87.5, Emulsion on Plate Black, 1px Hairline border, 0px corners, 12px padding. Accepts `U D L R F B` with `'`, `’`, `′`, `2`, spaces optional (`RUR'U'` is valid), HTM. Invalid tokens are underlined with a 1px dotted Emulsion underline (not red: Only Colour Rule) and the status line names the first one. Result row below: `Cube №31,904,… · Depth 14 / 20` in Figure, plus button **Open this cube**.

### Lookup drawer
Title "Look up a cube" (Label). Two-way segmented switch directly under the title: **By moves** | **By stickers** (Button type, the selected segment uses the Toggle-on treatment; 1px Hairline outer border, 0 corners, 36px tall). Content below per mode. Primary action **Open this cube** (button-sleeve, full width of the drawer, enabled only for a valid complete cube) sits at the bottom of the drawer content, not sticky.

**The reveal (result block).** As soon as the painted or typed cube is valid and complete, a result block (reserved 168px, empty until then with a faint 1px dotted Hairline outline and the Voice line *The address appears when the cube is complete.*) fills in:
1. `Cube №` label + the coordinate in Figure 17px, rolling in with the odometer.
2. `Depth 14 / 20`.
3. `It reads` (Label), then the inscription at **28px** Inscription style, Emulsion, decoded with the Decode motion at reveal pace (slower, below). For an uninscribed cube: *It carries no inscription.* in Voice italic.
4. Under it, Voice 13px Emulsion Muted, always: *Inscriptions can be read back. Fingerprints cannot.*
5. **Guess the phrase**: a text button that expands (in place; the block's reserved height already includes this 44px row) into a Fingerprint-style field, placeholder *Test a guess.* Each guess is hashed on Enter and answered in the status line beneath: match → *That is the phrase. It lands on this exact cube.* (Emulsion, landing haptic and settle thunk); miss → *Not this one. That phrase lives at Cube №…481,207.* (Muted, last 6 digits only). Guesses are never written to the URL.
The reveal is the emotional peak of the product (someone painted a cube from a Story and the text surfaces letter by letter), so it gets the slow Decode and the only sustained sound cue.

### Pattern drawer
Title "Search by pattern". Net painter with Unexposed default. Under it: **Find a match** (full-width button). After a search: a stepper row `‹ Earlier` · `Match 0003` · `Later ›` (text buttons + Figure counter, 6-digit reserved) and the found coordinate in Figure 13px. Stepping loads matches into the main cube with the Riffle (Motion). Optional when the engine provides it: a Figure line `≈ 2.6 × 10¹⁴ cubes share this pattern`.

### Share popover
Anchored above the Share button (desktop) or a bottom sheet of auto height (mobile). Sleeve ground, 1px Hairline, 2px corners, drawer ambient shadow, 8px padding, items 44px tall, Button type left-aligned:
1. **Copy cube link** (default focus; Enter) → `#k=` URL. Reveals no fingerprint phrase. (An inscription is still readable by anyone who looks the cube up; the line under it says so in Inscription mode: *The inscription travels with the cube.*)
2. **Copy phrase link** (only when the current cube came from a fingerprint) → `#seed=` URL, with the Voice 13px warning under it: *Anyone who opens this link can read your phrase.*
   **Copy inscription link** (only in Inscription mode) → `#ink=` URL, no warning needed.
3. **Save story image** → downloads/Web-Shares a 1080×1920 PNG (see Share & Story). Under it a checkbox (default off) *Print the inscription on the image* (Inscription mode only); the fingerprint phrase can never be printed.
4. On devices with `navigator.share`, item 1 becomes **Share cube link…** and invokes the native sheet; "Copy" moves to item 2 position.

### Toast
Single line, Voice italic 14px Emulsion on Sleeve Pressed, 1px Hairline, 2px corners, 10px 16px padding. Desktop: centred 16px above the register column. Mobile: replaces the top bar's contents (wordmark fades out 120ms, toast fades in). Visible 2400ms, enter 180ms / exit 220ms opacity + 4px translateY. `role="status"`, `aria-live="polite"`. One toast at a time; a new one replaces the old immediately.

### Tooltips
Voice italic 13px Emulsion on Sleeve, 1px Hairline, 2px corners, 6px 10px padding, max 260px. Appear after 500ms hover or on keyboard focus, 120ms fade, positioned above the target with 8px gap. Key hint at the end in Figure 11px Emulsion Muted: `A`. Not shown on touch except via long-press on the depth readout.

### Intro line (first visit only)
On the first ever visit (localStorage flag `sob.seen`; this is the only thing ever stored), a single Voice italic 15px line in Emulsion Muted, centred in the top bar's empty middle on desktop, or replacing the coordinate label row's middle on mobile: *Every arrangement of a Rubik's Cube has a permanent address. You have been handed one.* It fades out (600ms) on the first interaction of any kind, and is never shown again. It never overlaps cube or number.

### About drawer
Body text, 60ch, in the drawer. Ends with the epigraph in Voice italic, Emulsion Muted: *By this art you may contemplate the variation of the 54 stickers.* (a direct nod to libraryofbabel.info's homepage line).

### WebGL fallback
If WebGL2 is unavailable, render the current cube as the static 2D net (net painter in read-only mode, 32px cells) centred on the stage with Voice line: *This browser cannot draw the cube in three dimensions. The address still holds.* Scrubber steps the net through the moves with the 90ms flip.

## Do's and Don'ts

### Do:
- **Do** keep the cube the only chromatic object (The Only Colour Rule). Every UI emphasis is Emulsion, weight, or size.
- **Do** zero-pad the coordinate to 20 digits and render leading zeros in Emulsion Faint (#67655C).
- **Do** deliver every new cube through The Build (twisted into existence from Solved); match-stepping uses the Riffle.
- **Do** keep the rail at 0–20 for every cube; draw unreachable segments dotted.
- **Do** use transforms and camera view offsets to make room for drawers; never reflow the stage.
- **Do** keep the 390×844 first viewport clean for screenshots: cube, number, depth, rail; no transient overlays on them.
- **Do** default sharing to the coordinate link, which reveals no fingerprint phrase.
- **Do** make the two text modes look different at a glance: serif and a continuous underline for Fingerprint (sealed), mono on 13 slot ticks for Inscription (readable).
- **Do** theme selection, caret, scrollbars and focus rings from the palette.

### Don't:
- **Don't** use purple, violet, gradients on text or buttons, glassmorphism, backdrop blur, glows, or neon edges.
- **Don't** use emoji, icon-library pictograms, illustrated empty states, or confetti.
- **Don't** use pill buttons, rounded cards, card grids, or eyebrow labels above titles.
- **Don't** set words in monospace or numbers in the serif.
- **Don't** fade or cut between cubes; don't auto-play turns while idle; don't loop playback.
- **Don't** let the user turn individual faces by dragging the 3D cube: this is a record you consult, not a puzzle you solve. Dragging orbits.
- **Don't** colour errors red. Errors are calm italic sentences, optionally with a dotted underline on the offending token or a 2px Emulsion outline on the offending stickers.
- **Don't** add a third theme, a loading spinner, or a splash screen.

---

## 3D Cube: Geometry, Materials, Lighting

Renderer: three.js r16x+, `WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })`, `setPixelRatio(Math.min(devicePixelRatio, 2))`, `outputColorSpace = SRGBColorSpace`, `toneMapping = ACESFilmicToneMapping`, `toneMappingExposure = 1.0`, `shadowMap.enabled = true`, `shadowMap.type = PCFSoftShadowMap`. Clear alpha 0 (the CSS ground shows through).

### Geometry (revision 6: a stickerless speed cube, `src/scene.js`)
Modelled on the owner's own stickerless cube and the GAN 12 exploded view. Every number below is a named constant at the top of `scene.js`.
- **Cell:** pitch 1.0; 26 cubies plus a fixed, non-turning white core so the cube never shows through.
- **Shells, not stickers:** each outer face of a piece is a coloured tile (`tileGeometry`) that fills its whole 1×1 cell, `SHELL` 0.16 deep, over a white inner body. Pieces touch: there is **no gap** anywhere. Seams are only where two rounded edges meet.
- **Roundings:** `BEV_SEAM` 0.036 where two pieces meet; `BEV_EDGE` 0.085 on the cube's own edges (half per tile, mitred); `R_CUBE` 0.085 at outer corners, `R_MIX` 0.06 where an outer edge meets a seam.
- **Carving around the centres:** a tile corner between two seams is a superellipse (`R_INNER` / `SQUIRCLE`): corner pieces 0.12 at exponent 2.2, edges 0.23 at 2.5, centres 0.4 at 2.7. So centres read as squircles, edges curve around them on their centre-facing side and stay crisp outside, and corners are plain.
- **Centre cap:** a gentle `DOME` of 0.016 up to its middle.
- **Crevices:** the body's outer face is a dark floor set `BODY_TOP` 0.15 below the surface, running right to each piece's edge so neighbours meet with no slit. Tiles carry baked darkening toward their seams (strongest around centres, lighter between edges and corners, none on the cube's outer edges). Where a centre, two edges and a corner meet, the pocket drops into shadow.
- **Insides (mid-turn only):** body faces sit `BODY_IN` 0.4985 from the cell centre and wear one shared texture (`mechanismTextures`): white plastic with a fine weave, a raised rim, a slot toward the core and two pin holes per piece, the turning track, and a ribbed hub with its screw, with bump relief.
- **Sharing:** 9 tile shapes for 54 tiles; textures are drawn once; about 37k triangles a pass. `paint()` never allocates.

### Materials
- **Tiles and logo:** `plastic()` = `MeshPhysicalMaterial({ roughness 0.2, metalness 0, clearcoat 1, clearcoatRoughness 0.035, specularIntensity 0.75, envMapIntensity 1.0, vertexColors })`. Vertex colours carry the seam darkening, and a shader tweak dims the gloss with it so crevices never mirror the room. One material per colour, shared.
- **Inner body:** `MeshStandardMaterial({ map, bumpMap (scale 1.2), color #FFFFFF, roughness 0.58 })`. Matte.
- **Crevice floor:** `MeshStandardMaterial({ color #0B0B0D, roughness 0.95 })`.
- **Logo:** the line-art isometric cube (hexagon split into three 3×3 rhombi), printed in ink `#1D1D21` at about 57% of the white centre cap. It stays on any centre painted white (index 4, colour 0). In letters mode the cap shows "W" instead.
- **Unexposed (painting):** the hatch texture, roughness 0.9, unchanged.
- **Highlight (validation):** a thin ring following each tile's outline, white with dark edges, so it reads on white pieces too. It replaces the old quad behind the sticker.
- **Letters mode:** letter textures cover each tile edge to edge.

### Light rig (The Lamp Rule)
- **Environment:** RoomEnvironment through PMREM, `environmentIntensity` 0.35; exposure 1.05 on Paper, 1.0 on Night.
- **Key:** `DirectionalLight(#FFF1DE, 1.55)` at (3.0, 7.5, 3.4), nearly overhead so the shadow sits under the cube. Casts the shadow; the shadow camera spans ±5.
- **Lamp:** `PointLight(#FFF3E4, 6)` at (2.2, 4.6, 3.4). A desk lamp: a small crisp highlight near the back-right top, never a wash.
- **Fill:** `DirectionalLight(#DCE4F2, 0.45)` at (−6, 2, 3), plus a soft cool front-left fill `DirectionalLight(#E6EEFC, 0.5)` at (−3.5, 1.5, 6) so the left face has shape.
- **Rim:** `DirectionalLight(#FFFFFF, 1.3)` at (−2.5, 4, −6).

### Ground and shadow
- Invisible shadow catcher: `PlaneGeometry(14, 14)` flat at **y = −2.9** (lowered so the cube reads as floating), `ShadowMaterial({ opacity 0.42 })`.
- No reflective floor, no visible horizon.

### Camera
- `PerspectiveCamera(fov 30, aspect, near 0.1, far 100)`.
- Distance 10.5 from origin on desktop, 11.5 on mobile portrait (compensates aspect), looking at origin.
- Default view: azimuth 35° (between F and R), elevation 27°. Shows U, F, R.
- Cube placement on screen via `camera.setViewOffset(...)` so the cube can sit above the register and slide aside for drawers without resizing the canvas.

### Idle life
- **Idle rotation:** the cube group rotates about world Y at **0.075 rad/s** (one revolution ≈ 84s), so the back faces come around slowly. Plus a breathing tilt about X: amplitude 1.5°, period 14s, sine.
- **Pointer parallax (pointer: fine):** the cube tilts toward the cursor, max ±4° yaw / ±3° pitch, critically damped follow (lerp factor 0.05 per frame at 60fps; use dt-corrected `1 − exp(−3·dt)`).
- **Orbit by drag:** pointer drag on the canvas rotates the cube (yaw unlimited, pitch clamped to −15°…+70° of elevation). On release: angular velocity decays with friction `v *= exp(−4.2·dt)`. After 3.0s without input, yaw speed eases back to the idle 0.075 rad/s over 1.5s and pitch returns to 27° over 1.2s with `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Double-click / double-tap** the cube: returns to the default view over 600ms `cubic-bezier(0.22, 1, 0.36, 1)`.
- Render loop pauses when the tab is hidden; at rest with idle rotation it still renders (that is the point), but cap at the display refresh and skip shadow-map updates on frames where the cube has not turned a layer (rotation of the whole group still needs the shadow update; acceptable).

---

## Motion

One motion grammar: **mechanical weight**. Layer turns accelerate hard and land with a tiny settle like a real detent; UI eases out exponentially; nothing bounces except the cube's detent.

### Curves
| Token | Value | Use |
|---|---|---|
| `--ease-turn` | `cubic-bezier(0.65, 0, 0.25, 1)` | single layer turns |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | drawers in, camera moves, view resets |
| `--ease-in` | `cubic-bezier(0.55, 0, 1, 0.45)` | drawers out, exits |
| `--ease-ui` | `cubic-bezier(0.2, 0, 0, 1)` | hovers, small state changes |
| `--ease-roll` | `cubic-bezier(0.12, 0.8, 0.2, 1)` | coordinate digit landing |

### Layer turns
- **Quarter turn:** 240ms `--ease-turn`, then a **detent settle**: overshoot 1.2° past the target, return over 80ms `--ease-out`. The click sound and haptic fire at the moment of reaching target (before the settle).
- **Half turn:** 340ms `--ease-turn` + the same settle.
- During scrubbing the turn angle is driven directly by the fractional playhead (linear mapping within a segment, then the turn easing curve applied to the fraction so dragging feels like it has mass: `angle = target × easeTurn(frac)`), no settle while the pointer is down. On release mid-segment, nothing moves.

### The Build (signature)
Every new cube (Another, Antipode, Inverse, Twin via random/next, fingerprint result, Open this cube, initial load of a URL) arrives the same way:
1. **Lift** (0–120ms): the current cube scales to 0.965 with `--ease-in`; the coordinate starts rolling (below).
2. **Reset** (120–180ms): stickers snap to Solved in one frame, hidden by a fast 60ms whole-cube yaw of 12° (a "flick of the wrist"). The scrubber playhead jumps to 0.
3. **Twist into existence** (from 180ms): the canonical scramble plays from Solved, **55ms per quarter turn, 75ms per half turn**, `--ease-turn`, no settle between moves. The playhead rides the rail, segment labels brighten as they pass. Each move fires the click (sound on) with pitch rising +12 cents per move.
4. **Land** (after the last move): scale returns 0.965 → 1.0 over 220ms `--ease-out` with the full detent settle on the last move, the grain re-seeds, the "settle" thunk plays, haptic landing pattern fires.
- Total for depth 18 ≈ 180 + 18×~62 + 220 ≈ 1.5s. Inputs during a Build: a new request cancels the current one and starts at step 2 (no queue).
- **Initial page load:** the Build plays once after the first frame, *slower*: 110ms per move, so the first thing a visitor sees is a solved cube being twisted into its address. If the solver is not ready within 1.2s, show the cube in its final state immediately (no Build) and fill the rail when the solution arrives.

### Antipode
Antipode is the Build with a prelude: before step 1 the whole cube performs a slow 180° yaw over 520ms `--ease-out` while the rail's dotted segments fill from left to right (a 1px Emulsion line drawing across the rail over 400ms). The scramble then plays at the normal Build rate; with 20 moves it is visibly the longest Build, which is the point.

### Inverse
The Build, but the scramble played is the inverse cube's. Additionally, the Inverse button flips to its pressed state at step 1.

### Symmetry twin
Twins are the same cube seen through one of 48 symmetries.
- **Rotational (24):** the whole cube rotates by that symmetry's rotation over 520ms `--ease-out`; then stickers recolour to the canonical orientation (each sticker flips through 90° on its own normal axis and back, 160ms, staggered 3ms by index; colour swaps at the midpoint).
- **Reflective (24):** the whole cube squashes along the mirror axis scale 1 → 0 → −1 → restored as the recoloured state, 420ms total `--ease-turn`, then the same sticker recolour flip.
- The coordinate rolls; the rail re-solves (labels fill in when ready).
- S = next twin, Shift+S = previous; the counter shows `Twin 07 / 48`; Twin 01 is the original.

### The Riffle (pattern matches, painter mirror)
Stepping between pattern matches: only stickers that differ change, each flipping through 90° on its normal axis and back (160ms total, colour swap at 80ms), staggered 4ms in reading order (U, L, F, R, B, D). Painted constraint stickers do not move: the pattern holds still while the rest of the cube reshuffles around it. The painter's live mirror uses a single-sticker 90ms flip.

### Coordinate roll (odometer)
- Each of the 20 digit columns is an overflow-hidden 1ch × 1em window with a vertical strip of digits. On change, each column spins downward through at least 8 digits and lands on the new digit with `--ease-roll`. Duration 520ms for the rightmost column; columns are staggered **right-to-left, 18ms each** (the leftmost lands last, ≈ 860ms) so the number "settles" like a mechanical counter. Columns whose digit does not change still spin one full revolution (keeps the whole register feeling live); leading-zero colour transitions over the same duration.
- Commas never move.
- Depth figure changes with a single 240ms vertical roll.

### Decode (inscriptions)
The inscription line never cross-fades; its letters are *found*. On every cube change each of the new inscription's character slots cycles through random symbols of the 32-symbol alphabet (in Emulsion Faint) and locks on its true character (switching to the line's colour) **left to right**.
- **Ambient pace** (every Build, random cubes): runs in parallel with the odometer; each slot cycles every 30ms, slot n locks at `240 + n × 28ms`; 13 slots done ≈ 600ms. No sound.
- **Reveal pace** (lookup result block, `#ink=` load, and Inscription-mode typing is *not* included): each slot cycles every 45ms, slot n locks at `400 + n × 90ms`; 13 slots ≈ 1.6s. Each lock fires the **letter tick** (sound on) and nothing else; the last lock fires the settle thunk and haptic `[10, 30, 10]`.
- **Typing in Inscription mode:** no decode on the field itself (what you type is what you see); the inscription line under the coordinate shows the typed text immediately in Emulsion, and only the Build plays.
- Old and new inscriptions of different lengths: slots beyond the new length cycle for 120ms then blank out.
- Reduced motion: text swaps instantly.

### Panels and chrome
- **Drawer in:** `translateX(100%) → 0`, 380ms `--ease-out`; stage translate and camera offset run in parallel with the same curve. **Out:** 240ms `--ease-in`.
- **Mobile sheet in:** `translateY(100%) → 0`, 420ms `--ease-out`; out 260ms `--ease-in`. Drag-to-dismiss follows the finger 1:1; on release with velocity > 0.5px/ms or offset > 80px it closes.
- **Share popover:** opacity 0 → 1 and translateY 6px → 0, 160ms `--ease-out`.
- **Hover:** 120ms `--ease-ui`. **Press:** 60ms in, 160ms out.
- **Canvas first frame:** opacity 0 → 1, 400ms linear.

### Reduced motion (`prefers-reduced-motion: reduce`)
- No idle rotation, no breathing tilt, no pointer parallax. The cube sits still at the default view. Drag-to-orbit still works (user-initiated) but without inertia.
- Layer turns are instantaneous; the Build, Antipode and Twin show the final state immediately with a 120ms opacity cross-dissolve of the canvas (render old frame to an overlay image, fade it out).
- Playback via Space steps one move per 700ms with instant turns.
- Coordinate changes with a 120ms opacity cross-fade, no roll.
- Drawers and sheets fade (opacity, 160ms) instead of sliding; the stage does not slide, the drawer simply overlays.
- Validation highlights are static outlines, no pulse.

---

## Sound & Haptics

### Sound
**Off by default.** Three states, `Sound: Off` → `Sound: Clicks` → `Sound: Tune` (key M cycles; the top-bar button cycles on desktop; the Menu sheet shows them as a segmented control). Vibration is a separate on/off in Settings (Android only), not a sound state. The choice is remembered in `localStorage` as `sob.sound` (a preference, not a cube; the archive still stores nothing). The AudioContext is created on the first user gesture after the toggle is turned on. Master gain 0.5, through a `DynamicsCompressorNode` (threshold −18dB, ratio 4) to keep stacked clicks from clipping. All cues are synthesized; no audio files.

| Cue | When | Synthesis |
|---|---|---|
| **Detent click** | each completed quarter turn; each integer crossed while scrubbing (at 0.6 gain) | Layer A: white-noise buffer → `BiquadFilter` bandpass 2400Hz, Q 1.4 → gain envelope 0 → 0.22 in 1ms, exponential decay to 0.001 over 22ms. Layer B: sine 190Hz, gain 0 → 0.12 in 2ms, exp decay over 45ms. Randomize both frequencies ±4% per event. |
| **Half-turn** | each half turn | two detent clicks, the first at 50% of the turn at 0.7 gain, the second at the end. |
| **Build rise** | each move inside the Build | detent click at 0.55 gain, pitch multiplied by 2^(n×12/1200) for move n. |
| **Settle thunk** | end of every Build | sine 92Hz → 70Hz pitch glide over 140ms, gain 0 → 0.25 in 4ms, exp decay over 180ms; plus a single detent click at 0.8 gain. |
| **Antipode swell** | start of an Antipode prelude | sine 55Hz + sine 82.5Hz (fifth), each gain 0 → 0.08 over 300ms, hold 100ms, release over 400ms; lowpass 400Hz. |
| **Letter tick** | each slot locking during a reveal-pace Decode | white-noise → bandpass 3400Hz, Q 2 → gain 0 → 0.09 in 1ms, exp decay over 9ms; pitch ±6% random. Like a typebar striking far away. |
| **Copy** | link copied / image saved | sine 1318Hz, gain 0 → 0.05 in 3ms, exp decay 90ms; then sine 1760Hz 40ms later, same envelope at 0.04. |
| **Refusal** | impossible cube / invalid moves on submit | sine 140Hz, two pulses of 60ms with 50ms gap, gain 0.08, lowpass 600Hz. |

No sound on hover, focus, drawer open, or idle. Never play sound while the toggle is off, even after interaction.

### Haptics
`navigator.vibrate` where supported (Android Chrome; iOS ignores it, which is fine). **On by default**, suppressed when `prefers-reduced-motion: reduce`, and suppressed entirely if the user turns Sound *and* touch off: the toggle on mobile reads `Sound off · Touch on` cycling through three states: touch only (default) → sound + touch → silent.
| Event | Pattern (ms) |
|---|---|
| Scrubber detent crossed | `[6]` (throttled to ≥ 40ms apart) |
| Build landed | `[10, 40, 18]` |
| Antipode landed | `[18, 60, 18, 60, 40]` |
| Twin step | `[8]` |
| Link copied / image saved | `[12]` |
| Impossible cube / refusal | `[30, 50, 30]` |
| Pattern match step | `[6]` |
No vibration per Build move (too noisy).

---

## Copy & Voice

**Voice:** a night-shift cataloguer. Precise, unhurried, faintly amused by the size of the collection, never cute, never selling. Sentences are short and declarative. Uses "cube" not "state" in the UI (the math words live in About). Uses "Solved" capitalized as a proper place. Uses № for catalogue numbers. British-neutral spelling is fine either way but be consistent: **US spelling, "color" in code, "colour" never appears in UI copy** (UI avoids the word where possible: "stickers").

### Fixed labels
- Page `<title>`: `Cube №31,904,812,004,192,881,029 · Scrambles of Babel` (updates on every cube; unpadded).
- Meta description: `Every one of the 43,252,003,274,489,856,000 Rubik's Cube arrangements, each at a permanent address. Nothing is stored; everything is found.`
- Wordmark: *Scrambles of Babel*
- Top-bar total: `43,252,003,274,489,856,000` + *cubes, none stored*
- Coordinate label: `Cube №` · Depth label: `Depth 18 / 20`
- Rail ends: `Solved` · `This cube`
- Field placeholders: Fingerprint *Type anything. It is sealed, one-way.* · Inscription *Write up to 13 letters (14 when they fit). They can be read back.*
- Mode switch: `Fingerprint · Inscription`; status `one-way` / `07 / 13`
- Inscription line: `Spells “…”` · Cube №0: *nothing: the blank page*
- Buttons: `Another` · `Antipode` · `Inverse S⁻¹` · `Twin 01 / 48` · `Look up` · `Pattern` · `Share` · `Sound off`/`Sound on` · `About` · `Close` · `Hide`/`Show`

### Tooltips (with key)
- Another: *A cube pulled from anywhere in the archive.* `R`
- Most scrambled: *A random cube twenty turns from Solved, as far as the archive goes.* `A`
- Antipode: *Twenty turns from this cube, as far as any cube gets.* `O`
- Inverse: *The cube that undoes this one.* `I`
- Twin: *This cube seen through one of its 48 symmetries.* `S`
- Look up: *Find the address of a cube you are holding.* `L`
- Pattern: *Paint a few stickers; find cubes that wear them.* `P`
- Share: *Copy a link to exactly this cube.* `C`
- Rail: *Drag toward Solved to watch it come undone.* `← →`
- Number: *This cube's permanent address. It was here before you arrived.*
- Fingerprint (switch): *One-way. Any text, any length, sealed with SHA-256. The cube keeps the secret; only someone who guesses the words can prove them.* `T`
- Inscription (switch): *Readable. Up to 13 letters (14 when they fit) spelled into the address. Anyone who holds the cube can read them back.* `T`
- `one-way` status: *Looking this cube up gives its number, never your words.*

### Helper and status lines
- Field focus tooltip (both modes, shown once per session on first focus, as the mode-row status for 3s): *Worked out on this device. Nothing you type leaves it.*
- Fingerprint result (mode-row status, 2.4s): *Sealed. 5 characters.* (count only, never the text)
- Inscription refused key: *a–z, space and . , ' ! ? only* · too long: the text is sealed instead · switch filtered: *Inscriptions keep a–z, space and . , ' ! ? only. 4 characters left out.*
- Empty inscription (after deleting): *The empty inscription is Cube №0. Solved is the blank page.*
- Lookup reveal: `It reads` + inscription · *It carries no inscription.* · always beneath: *Inscriptions can be read back. Fingerprints cannot.*
- Guess: placeholder *Test a guess.* · match *That is the phrase. It lands on this exact cube.* · miss *Not this one. That phrase lives at Cube №…481,207.*
- Fingerprint, one character changed: (no extra copy; the distance is shown by the Build)
- Solver pending (rail): labels `·`; tooltip on rail *Finding the shortest way home…*
- Moves field helper: *Faces U D L R F B. Add ′ for counter-clockwise, 2 for a half turn.*
- Moves result: `Found.` + `Cube №… · Depth 14 / 20`
- Moves empty: *An empty sequence is Solved. Cube №… sits at the start of nothing in particular.*
- Moves invalid token: *“X” isn’t a face. Use U D L R F B, with ′ or 2.*
- Painter helper: *Hold your cube with white on top and green facing you. Paint what you see.*
- Painter counts (live, while incomplete): *White 9 · Yellow 8 · Green 9 · Blue 10 · Red 9 · Orange 9.* (counts off from 9 are in Emulsion, the rest Muted)
- Pattern empty: *Nothing painted yet. Every cube matches an empty pattern. Try a cross on top.*
- Pattern searching: *Searching the stacks…* (shown only if > 300ms)
- Pattern found: `Match 0001` + the coordinate
- Pattern none: *No cube in the archive wears this pattern. Look for an impossible piece.*

### Impossible-cube messages (validation, in this order of precedence)
- **Counts:** *Nine of each sticker, no more. This net holds 11 white and 7 blue.*
- **Impossible piece:** *A corner shows white and yellow together. No such piece was ever made.* (generalize: names the two or three colours)
- **Duplicate piece:** *Two pieces here are the same white-red-green corner. Every piece exists once.*
- **Twisted corner:** *One corner is twisted in place. No sequence of turns makes this cube; it is not in the archive.*
- **Flipped edge:** *One edge is flipped. Someone has taken this cube apart.*
- **Parity (swapped pair):** *Two pieces are swapped. Only a screwdriver gets here; the archive does not.*
- The offending stickers get the Emulsion outline in both the net and the 3D cube. Refusal cue/haptic fires only on an explicit submit, never while painting.

### Errors and edges
- Address out of range: *That address is past the last shelf. The archive ends at Cube №43,252,003,274,489,855,999.*
- Malformed hash: *That link is smudged. Here is another cube instead.* (then Another)
- WebGL missing: *This browser cannot draw the cube in three dimensions. The address still holds.*
- Clipboard blocked: *Copying was blocked. The link is selected; press Ctrl+C.* (select the URL in a read-only field in the popover)
- Toasts: *Link copied. It opens on exactly this cube.* · *Phrase link copied. Anyone can read the phrase in it.* · *Story image saved.*

### About (body, ≤ 120 words)
*There are 43,252,003,274,489,856,000 ways to arrange a Rubik's Cube. Each has a number here, from 0 to the last. Nothing is stored: the number is turned into the cube, and the cube back into the number, by arithmetic, on your device. No cube is more than twenty turns from Solved; the rail beneath it shows the shortest way there. Type anything as a fingerprint and it is sealed into a cube: the cube can be found again, but the words cannot be read from it. Write thirteen letters or fewer as an inscription (fourteen when they fit) and they are spelled into the address: anyone who paints that cube reads them back. Every cube already carries an inscription, almost all of it nonsense. Every cube also has antipodes, cubes a full twenty turns away; Most scrambled is the antipode of Solved. Paint a cube you are holding and it gives up its address. The addresses were always here.*
Epigraph: *By this art you may contemplate the variation of the 54 stickers.*

### Keyboard sheet (opened with ?)
Title "Keys". Two-column table, keys in Figure, actions in Body.

---

## Share & Story

### URLs (fragment only; nothing reaches a server)
- Address: `/#k=31904812004192881029` (unpadded digits, no commas). Canonical form; this is what "Copy cube link" produces.
- Fingerprint: `/#seed=<encodeURIComponent(text)>`. Loads in Fingerprint mode with the phrase masked in the field.
- Inscription: `/#ink=<encodeURIComponent(text)>` (e.g. `#ink=hello%20world`). Loads in Inscription mode, text visible in the field, inscription line in Emulsion, reveal-pace Decode after the Build.
- Moves: `/#moves=R.U2.F'.L` (dot-separated; `'` literal; also accept `%20`/`+` separators on input).
- Pattern: `/#p=<54 chars of U R F D L B and ?>` in URFDLB facelet order.
- Optional modifiers appended with `&`: `t=12` (playhead at move 12; default = depth), `tw=7` (twin index; default 1), `inv=1`.
- On every cube change, `history.replaceState` writes the canonical `#k=` (plus modifiers) so the address bar is always a valid permalink; a `#seed=` or `#ink=` session keeps its form only while the field still holds that text.

### Open Graph (static; crawlers do not run JS)
One static image `og.png`, 1200×630: Plate Black ground with the lamp pool; a rendered cube (Solved twisted into a mid-depth scramble, default view, lamp lighting) centred at x=360, diagonal 430px; on the right, Martian Mono 300 wdth 87.5 at 44px the number `43,252,003,274,489,856,000` in Emulsion, beneath it Voice italic 30px Emulsion Muted *cubes. Each has an address.*; wordmark bottom-left at 32px margins. `og:title` "Scrambles of Babel", `og:description` = meta description, `twitter:card` summary_large_image.

### Story card (Save story image), 1080 × 1920 PNG
Rendered client-side from an offscreen canvas at the current cube and view (default azimuth/elevation, idle tilt removed), DPR-independent.
- Ground: Plate Black with the lamp pool centred at (540, 780), grain at 0.06.
- Top margin 160px (clears Instagram's top UI): wordmark *Scrambles of Babel*, Source Serif 4 italic 500, 40px, Emulsion Muted, centred.
- Cube: centred at (540, 800), diagonal 760px, with its floor shadow.
- At y=1260: `CUBE №` Label 30px Emulsion Muted, left at x=96.
- y=1300–1440: the coordinate in two lines (14 + 11 chars), Martian Mono 300 wdth 87.5, size fit to 888px width (≈ 104px), Emulsion, leading zeros Faint.
- y=1500: `Depth 18 / 20` Figure 34px.
- y=1560: the scramble in Notation 26px wdth 75, Emulsion Muted, wrapped to 888px, e.g. `F U′ R2 D B′ …` (so the recipient can twist it on a real cube).
- If the cube came from a fingerprint, at y=1680: Voice italic 32px Emulsion: *The fingerprint of a phrase. Paint it and find its number.* (Never the phrase itself.)
- If it came from an inscription, at y=1680: Voice italic 32px Emulsion: *This cube carries an inscription. Paint it to read it.*; or, when *Print the inscription on the image* is checked, `Inscribed` Label 30px + the inscription in Inscription style 48px Emulsion.
- Bottom margin 220px (clears the reply bar). At y=1760: `<location.host>/#k=…` in Figure 24px Emulsion Faint, truncated with … if needed; below it nothing.
- Mobile: offered via `navigator.share({ files: [png] })` when `canShare` with files is true; otherwise downloaded as `cube-31904812004192881029.png`.

---

## Accessibility

- **Contrast:** Emulsion 14.9:1, Emulsion Muted 6.5:1 on Plate Black; both ≥ 13:1 / 5.9:1 on Sleeve. Emulsion Faint (3.3:1) only for large or redundant content (leading zeros, tick indices, dotted rail). Placeholder text uses Emulsion Faint at 16px: acceptable only because the helper line and label repeat the meaning; if an audit flags it, raise placeholder to Emulsion Muted.
- **Focus:** every interactive element shows `outline: 2px solid #E8E3D6; outline-offset: 3px` on `:focus-visible`. Never removed. Focus order: skip link (*Skip to the controls*) → wordmark/About → text field → mode switch → action buttons → rail → number → inscription line → top-bar controls. Drawers trap focus while open and return it to their trigger on close.
- **Targets:** all buttons ≥ 44×44 on coarse pointers; net stickers ≥ 24×24 (WCAG 2.5.8 AA), with keyboard grid navigation as the alternative.
- **The cube for non-visual users:** canvas has `role="img"` and an `aria-label` updated after each Build: `Cube 31,904,812,004,192,881,029, depth 18. Up face: white, white, red, …` (truncated to the U and F faces; a "Describe all faces" button in About reads the full 54 facelets in a live region). The rail's `aria-valuetext` names the current move.
- **Live regions:** one polite region for toasts and lookup results; validation messages are in the reserved status line with `aria-live="polite"`.
- **Language:** `<html lang="en">`. Move notation has `aria-label`s spelled out on the rail ("R prime" for R′).
- **Reduced motion:** per Motion section; also stops the grain re-seed.
- **Keyboard map** (ignored while typing in an input, except Esc and Enter):

| Key | Action |
|---|---|
| `←` / `→` | step one move along the rail |
| `Shift + ←` / `Shift + →`, `Home` / `End` | jump to Solved / this cube |
| `Space` | play / pause along the rail |
| `/` | focus the text field |
| `T` | switch Fingerprint / Inscription |
| `R` | Another (random cube) |
| `A` | Most scrambled |
| `O` / `⇧O` | Antipode of this cube, next / previous |
| `I` | Inverse |
| `S` / `Shift + S` | next / previous symmetry twin |
| `L` | open Look up |
| `P` | open Pattern |
| `C` | copy cube link |
| `M` | cycle sound / touch |
| `0` | reset the view |
| `?` | keys sheet |
| `Esc` | close drawer / popover / sheet; blur input |
| In the painter: `1`–`6` colours U R F D L B, `0` unexposed, arrows move, `Space` paints |

---

## References & lessons

Studied: libraryofbabel.info (home, a book page, Browse), the Babel Image Archives (slideshow, About), neal.fun (The Size of Space, The Deep Sea), Harvard's StarGlass / Plate Stacks portal, and from memory the conventions of NGC/Messier tables, museum collection records and library card catalogues. (Cooper Hewitt's collection pages were behind a bot check and the SEDS Messier site failed TLS here; neither was needed for the lessons below.)

- **Library of Babel:** the home page is a stacked list of text links between two hexagon glyphs on white, with one small italic line at the bottom. Its address is the content (hex, wall, shelf, volume, page) and the page itself is an unbroken block of monospace text with a single "page 1 of 410" line. **Lesson:** the location string is the hero and needs no decoration; one italic sentence of voice is enough to make it mythic. We keep the plainness and the epigraph, not the 2000s chrome.
- **Babel Image Archives:** a single image on a dark field, a row of tiny controls beneath, a one-word status ("loading."). **Lesson:** a dark ground with one object and controls held below it is the right monument layout; status words can be as short as one word.
- **neal.fun (Size of Space, Deep Sea):** a title, a byline, one control; scale is communicated by a single persistent measuring readout (the depth in metres) while you move, and by letting the subject be photographic and the UI tiny. Deep Sea turns scrolling into descent. **Lesson:** make the one gesture (here, the rail) physically map to the dimension (distance from Solved), keep a live readout of where you are, and keep chrome small and quiet. Avoid its friendliness: our voice is an archive's, not a host's.
- **Harvard Plate Stacks / astronomical catalogues:** glass negatives in paper sleeves with inked catalogue numbers; NGC/Messier tables set designations in plain figures in fixed columns. **Lesson:** dark glass + warm emulsion is a real, non-sci-fi way to do "dark"; fixed-width figures in fixed columns make huge numbers feel administrative rather than dramatic, and that administrative calm is what makes scale uncanny.
- **Museum records & card catalogues:** a record is a stack of labelled fields (accession number, dimensions, provenance) in small caps over plain values. **Lesson:** small-caps labels over measured values; the accession number appears verbatim in the URL. Our `#k=` link is the accession number.

**Distilled:** quiet comes from plainness and fixed measure; mystery comes from one line of voice and from what is withheld (the phrase is never shown); iconic comes from one object, one number, and one repeatable motion (The Build) that every screenshot captures mid-gesture or at rest.

**Assets offered from the owner's cube-timer site (C:\Yolo\site):** its fonts (Archivo, Big Shoulders, JetBrains Mono) are not used; they belong to that site's identity, and this archive's voice is Source Serif 4 + Martian Mono. Its `src/cube3d.js` renderer (RoundedBoxGeometry body, rounded-square stickers, MeshStandardMaterial) is structurally compatible and may be reused as a starting point, provided every value is replaced with the geometry, materials, light rig and camera specified above (body 0.98 / radius 0.085, stickers 0.84 / radius 0.11 extruded, MeshPhysicalMaterial with clearcoat, lamp rig, shadow catcher).
