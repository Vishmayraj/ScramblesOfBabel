// Scrambles of Babel: the desk.
// First paint is synchronous: the hash is turned into an address and a cube by arithmetic before
// three.js or the wasm engine load (DESIGN.md › Zero-layout-shift contract).

import { solved, applyMoves, parseMoves, MOVE_NAMES } from './engine/cube.js';
import { N, parseAddress, addressToState, stateToAddress, formatAddress } from './engine/rank.js';
import { toFaceletArray, fromFacelets, SYMMETRIES } from './engine/facelets.js';
import { fingerprint, inscribe, readInscription, normaliseInscription, fitsInscription, isInscribable, LONGEST_INSCRIPTION } from './engine/text.js';
import { Coordinate, Rail, Feedback, decode, toast, bindTooltips, pad20, groupDigits, prettyMove } from './ui.js';
import { NetPainter, COLOR_NAMES } from './net.js';

const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FIGSP = ' ';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SOLVED_FACELETS = toFaceletArray(solved());
const facesOf = (addr) => toFaceletArray(addressToState(BigInt(addr)));
const COLOR_WORDS = ['white', 'red', 'green', 'yellow', 'orange', 'blue'];

// ---------- state ----------
const S = {
  address: 0n,
  facelets: SOLVED_FACELETS,
  scramble: null,      // canonical scramble (moves from Solved to this cube)
  path: null,          // facelet arrays along the scramble, path[k] after k moves
  origin: 'random',    // random | seed | ink | moves | lookup | antipode | twin | inverse | pattern | address
  mode: 'ink',
  token: 0,
  twinBase: null,      // address of Twin 01
  twinIndex: 0,        // 0..47
  inverted: false,
  invertBase: null,
  antipode: false,
  pos: 0,
  playing: false,
  beforeTyping: null,  // address to restore when the fingerprint field empties
  painting: false,
};
let scene = null;
let engine = null;
const fb = new Feedback();
const coord = new Coordinate($('coordinate'));

// ---------- hash ----------
function parseHash() {
  const h = location.hash.replace(/^#/, '');
  if (!h || h === 'about') return null;
  const params = new URLSearchParams(h.replace(/\+/g, '%2B'));
  const mods = { t: params.get('t'), tw: params.get('tw'), inv: params.get('inv') };
  try {
    if (params.has('k')) {
      if (!/^[\d,]+$/.test(params.get('k'))) return { error: 'smudged' };
      const a = parseAddress(params.get('k'));
      if (a == null) return { error: 'range' };
      return { kind: 'k', address: a, sealed: params.has('sealed'), mods };
    }
    if (params.has('seed')) {
      if (!params.get('seed').trim()) return { error: 'smudged' };
      return { kind: 'seed', text: params.get('seed'), address: fingerprint(params.get('seed')), mods };
    }
    if (params.has('ink')) {
      const t = normaliseInscription(params.get('ink'));
      return { kind: 'ink', text: t, address: inscribe(t), mods };
    }
    if (params.has('moves')) {
      const text = params.get('moves').replace(/[.]/g, ' ');
      const moves = parseMoves(text);
      return { kind: 'moves', moves, address: stateToAddress(applyMoves(solved(), moves)), mods };
    }
    if (params.has('p')) return { kind: 'p', pattern: params.get('p'), address: 0n, mods };
  } catch {
    return { error: 'smudged' };
  }
  return { error: 'smudged' };
}

function randomAddress() {
  const b = new BigUint64Array(2);
  crypto.getRandomValues(b);
  return ((b[0] << 64n) | b[1]) % N;
}

function writeHash() {
  if (pageOn()) return; // the front page and About have no cube of their own
  let h;
  // words never travel in the address: the number is the link (the cube spells its own words),
  // and a sealed cube says only that it was sealed, so nobody mistakes its letters for the message
  h = `k=${S.address}${S.origin === 'seed' ? '&sealed' : ''}`;
  if (S.scramble && !S.building && Math.round(S.pos) !== S.scramble.length) h += `&t=${Math.round(S.pos)}`;
  if (`#${h}` !== location.hash) {
    if (S.pushNext) history.pushState(null, '', `#${h}`);
    else history.replaceState(null, '', `#${h}`);
  }
  S.pushNext = false;
  document.title = `Cube №${formatAddress(S.address)} · Scrambles of Babel`;
}

// ---------- register ----------
function showInscription(addr, { pace = 'ambient', bright = false } = {}) {
  const el = $('ink');
  const label = $('ink-label');
  el.classList.remove('none');
  clearInterval(el._timer);
  el.removeAttribute('title');
  if (S.origin === 'seed') {
    label.textContent = 'Sealed';
    el.classList.add('none'); el.classList.remove('bright');
    el.textContent = 'only the words find it';
    el.title = 'Sealed from words. Only someone who knows them can find this cube.';
    el.removeAttribute('data-tip');
    return;
  }
  label.textContent = 'Spells';
  if (addr === 0n) {
    el.classList.add('none'); el.classList.remove('bright');
    el.textContent = 'nothing: the blank page';
    el.removeAttribute('data-tip');
    return;
  }
  const text = readInscription(addr);
  el.dataset.tip = addr === 0n ? 'Solved spells nothing: the blank page.'
    : 'This number spells these letters. Most numbers spell nonsense, as in any honest library. Click to write it in the field.';
  el.title = readInscription(addr);
  decode(el, text, {
    pace, bright,
    onLock: pace === 'reveal' ? () => fb.letter() : null,
    onDone: pace === 'reveal' ? () => { fb.thunk(); fb.vibrate([10, 30, 10]); } : null,
  });
}

function showDepth(d, { pending = false } = {}) {
  $('depth-text').textContent = pending ? 'finding the way home…' : turnsText(d);
  $('depth-text').classList.toggle('muted', pending);
  const el = $('depth');
  el.dataset.tip = pending ? 'Working out a way home.'
    : d === 0 ? 'Solved. Cube №0 is where the shelves begin.'
    : S.antipode ? 'One of the most scrambled cubes: it needs all 20 turns, proven. No cube needs more.'
    : `A way home in ${d} turns. No cube needs more than 20.`;
}

function turnsText(d) { return d === 0 ? 'Solved' : S.antipode ? '20 turns · as scrambled as it gets' : `${d} turn${d === 1 ? '' : 's'} from solved`; }
function describeCube() {
  const f = S.facelets;
  const words = (face) => f.slice(face * 9, face * 9 + 9).map((c) => COLOR_WORDS[c] || 'unknown').join(', ');
  return { short: `Cube ${formatAddress(S.address)}, ${S.scramble ? turnsText(S.scramble.length) : ''}. Up face: ${words(0)}. Front face: ${words(2)}.`, full: ['Up', 'Right', 'Front', 'Down', 'Left', 'Back'].map((n, i) => `${n}: ${words(i)}.`).join(' ') };
}

// ---------- the path ----------
function setPath(scramble) {
  S.scramble = scramble;
  S.path = [SOLVED_FACELETS];
  let st = solved();
  for (const m of scramble || []) { st = applyMoves(st, [m]); S.path.push(toFaceletArray(st)); }
  rail.setPath(scramble);
}
function showAt(p) {
  if (!S.path || !scene) return;
  const k = Math.min(S.path.length - 1, Math.floor(p));
  const frac = p - k;
  scene.setFacelets(S.path[k]);
  if (frac > 1e-4 && k < S.scramble.length) scene.setTurn(S.scramble[k], easeTurn(frac));
  else scene.clearTurn();
}
let easeTurn = (x) => x;

const rail = new Rail($('rail'), {
  feedback: fb,
  onScrub: (p) => { stopPlay(); S.pos = p; showAt(p); },
  onRelease: () => writeHash(),
  onSeek: (k) => seek(k),
});

async function seek(target, perMove = 260) {
  if (!S.scramble || !scene) return;
  stopPlay();
  const token = ++S.seekToken;
  let p = Math.round(S.pos);
  showAt(p);
  const dir = Math.sign(target - p);
  const each = Math.max(60, perMove / Math.max(1, Math.abs(target - p)));
  while (p !== target && token === S.seekToken) {
    const k = dir > 0 ? p : p - 1;
    const m = S.scramble[k];
    const after = S.path[dir > 0 ? p + 1 : p - 1];
    const mv = dir > 0 ? m : m - (m % 3) + (2 - (m % 3));
    await scene.animateMove(mv, after, { duration: each, settle: false, onLand: () => fb.turn(mv, 0.6) });
    p += dir;
    S.pos = p;
    rail.setPos(p, { silent: true });
  }
  writeHash();
}
S.seekToken = 0;

async function play() {
  if (!S.scramble || !scene) return;
  if (S.playing) { stopPlay(); return; }
  S.playing = true;
  playState(true);
  let p = Math.round(S.pos);
  const d = S.scramble.length;
  const dir = p >= d ? -1 : 1;
  const token = ++S.seekToken;
  while (S.playing && token === S.seekToken && (dir > 0 ? p < d : p > 0)) {
    const k = dir > 0 ? p : p - 1;
    const m = S.scramble[k];
    const mv = dir > 0 ? m : m - (m % 3) + (2 - (m % 3));
    const after = S.path[p + dir];
    await scene.animateMove(mv, after, { duration: reduced() ? 0 : (mv % 3 === 1 ? 340 : 300), onLand: () => fb.turn(mv) });
    p += dir;
    S.pos = p;
    rail.setPos(p, { silent: true });
    await sleep(reduced() ? 700 : 120);
  }
  S.playing = false;
  playState(false);
  writeHash();
}
function stopPlay() { S.playing = false; S.seekToken++; playState(false); }
function playState(on) {
  const b = $('play');
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? 'Pause' : 'Play the way home');
}

// ---------- navigation: the Build ----------
// `source` is either { address } (the entry is fetched) or a promise of an engine entry.
async function go(source, { origin = 'random', prelude = null, bright = false, revealInk = false, keepTwin = false, keepInverse = false, keepNear = false, keepAnti = false, initial = false, riffle = false, fromField = false, push = !initial && !fromField } = {}) {
  const token = ++S.token;
  // the field never claims a cube it did not make
  if (!fromField) clearField();
  S.pushNext = push;
  S.building = true;
  stopPlay();
  closePopover();
  if (!keepTwin) { S.twinIndex = 0; S.twinBase = null; updateTwin(); }
  if (!keepNear) { S.nearBase = null; S.nearIndex = -1; updateNear(); }
  if (!keepAnti) { S.antiBase = null; S.antiIndex = -1; updateAnti(); }
  if (!keepInverse) { S.inverted = false; S.invertBase = null; $('inverse').setAttribute('aria-checked', 'false'); }
  S.antipode = origin === 'antipode';
  S.origin = origin;

  // source: { address } | { address, entry: Promise } | Promise<entry>
  let entryP = source.then ? source : source.entry ?? (engine ? engine.call('at_address', String(source.address)) : null);
  const address = source.then ? null : source.address;

  // the prelude (antipode) runs before the lift
  if (prelude) await prelude();

  // 1. Lift, while the number starts rolling (if we already know it)
  if (address != null && !initial) applyAddress(address, { bright, revealInk, initial });
  showDepth(0, { pending: true });
  rail.setPath(null);
  rail.setPos(0, { silent: true });
  const lift = scene && !reduced() && !initial && !riffle ? scene.lift(0.965, 120) : Promise.resolve();
  // typing and first loads never wait on the solver: the cube is shown at once
  if (scene && address != null && (initial || riffle)) {
    scene.clearTurn();
    if (riffle && !reduced()) { scene.flipTo(S.facelets, { duration: 140, stagger: 3, order: RIFFLE_ORDER }); fb.click(0.35); }
    else scene.setFacelets(S.facelets);
  }

  if (!entryP) entryP = engineReady.then(() => engine.call('at_address', String(address)));
  let entry = null;
  const got = entryP.then((e) => (entry = e)).catch((err) => { entry = { error: err.message }; });
  await lift;
  if (token !== S.token) return;
  await Promise.race([got, sleep(initial || riffle ? 0 : 250)]);
  if (token !== S.token) return;

  if (entry?.error) { toast('That cube could not be found. Here is another.'); return go({ address: randomAddress() }); }

  if (!entry && address == null) await got;
  if (token !== S.token) return;
  if (entry?.error) { toast('That cube could not be found. Here is another.'); return go({ address: randomAddress() }); }
  if (!entry) {
    // solver is slow: show the final cube now, fill the rail when it arrives
    const finalFaces = facesOf(address);
    S.facelets = finalFaces;
    if (!riffle && !initial) scene?.setFacelets(finalFaces);
    scene?.lift(1, 220, (x) => x);
    await got;
    if (token !== S.token || entry?.error) return;
    adoptEntry(entry, { bright, revealInk, initial: true });
    S.pos = S.scramble.length;
    rail.setPos(S.pos, { silent: true });
    rail.animateFill?.(260);
    land(token, { quiet: riffle || initial });
    return;
  }
  if (address == null) applyAddress(BigInt(entry.address), { bright, revealInk });
  adoptEntry(entry, { bright, revealInk, skipAddress: true });

  if (!scene) return;
  if (riffle || initial) {
    S.pos = S.scramble.length;
    rail.setPos(S.pos, { silent: true });
    if (address == null) await scene.flipTo(S.facelets, { duration: 160, stagger: 4, order: RIFFLE_ORDER });
    land(token, { quiet: true });
    return;
  }

  // 2. Reset to Solved under a flick of the wrist
  if (!reduced()) {
    scene.clearTurn();
    scene.flick();
    await sleep(60);
    if (token !== S.token) return;
    scene.setFacelets(SOLVED_FACELETS);
    S.pos = 0;
    rail.setPos(0, { silent: true });
    // 3. Twist into existence
    for (let k = 0; k < S.scramble.length; k++) {
      if (token !== S.token) return;
      const m = S.scramble[k];
      const dur = m % 3 === 1 ? 50 : 35;
      const pitch = 2 ** ((k * 12) / 1200);
      await scene.animateMove(m, S.path[k + 1], { duration: dur, settle: k === S.scramble.length - 1, onLand: () => fb.turn(m, 0.55, pitch) });
      S.pos = k + 1;
      rail.setPos(S.pos, { silent: true });
    }
  } else {
    scene.setFacelets(S.facelets);
    S.pos = S.scramble.length;
    rail.setPos(S.pos, { silent: true });
  }
  if (token !== S.token) return;
  land(token);
}

let announceT = null;
function announce() { clearTimeout(announceT); announceT = setTimeout(announceNow, 300); }
function announceNow() {
  const a = S.address;
  const spelled = S.origin === 'seed' ? 'Sealed.' : a > 0n ? `Spells “${readInscription(a)}”.` : '';
  $('live').textContent = `Cube ${formatAddress(a)}. ${S.scramble ? turnsText(S.scramble.length) : ''}. ${spelled}`;
}
function applyAddress(address, { bright, revealInk, initial } = {}) {
  S.address = BigInt(address);
  $('coordinate').setAttribute('aria-label', `Cube number ${formatAddress(S.address)}`);
  announce();
  coord.set(S.address, { animate: !initial });
  showInscription(S.address, { pace: revealInk ? 'reveal' : 'ambient', bright });
  S.facelets = facesOf(S.address);
  writeHash();
}

function adoptEntry(entry, { bright, revealInk, skipAddress, initial } = {}) {
  const a = BigInt(entry.address);
  if (!skipAddress && a !== S.address) applyAddress(a, { bright, revealInk, initial });
  S.address = a;
  S.facelets = facesOf(a);
  const scramble = entry.scramble ? parseMoves(entry.scramble) : [];
  setPath(scramble);
  if (ANTIPODE_SET?.has(String(a))) S.antipode = true;
  showDepth(scramble.length);
  announce();
  writeHash();
}
let ANTIPODE_SET = null;

function land(token, { quiet = false } = {}) {
  if (token !== S.token) return;
  S.building = false;
  scene?.lift(1, 220, (x) => x);
  if (!quiet) {
    fb.thunk();
    fb.vibrate(S.antipode ? [18, 60, 18, 60, 40] : [10, 40, 18]);
  } else fb.vibrate([6]);

  $('stage').setAttribute('aria-label', describeCube().short);
  announce();
  // a #...&t= modifier positions the playhead after the first Build
  if (pendingT != null && S.scramble) {
    const t = Math.max(0, Math.min(S.scramble.length, pendingT));
    pendingT = null;
    S.pos = t;
    rail.setPos(t, { silent: true });
    showAt(t);
  }
  writeHash();
}
let pendingT = null;

const RIFFLE_ORDER = [0, 4, 2, 1, 5, 3].flatMap((f) => Array.from({ length: 9 }, (_, i) => f * 9 + i));

// ---------- actions ----------
function another() { go({ address: randomAddress() }, { origin: 'random' }); }

async function antipode() {
  await engineReady;
  const count = await engine.call('antipode_count');
  const n = Math.floor(Math.random() * count);
  go(engine.call('antipode', n), {
    origin: 'antipode',
    prelude: async () => {
      fb.swell();
      rail.setPath(null);
      rail.animateFill(400);
      if (scene) await scene.spinHalf(520);
    },
  });
}

async function inverse() {
  await engineReady;
  const wasInverted = S.inverted;
  const base = S.invertBase ?? S.address;
  const origin = S.origin;
  const p = engine.call('inverse', String(S.address));
  await go(p, { origin: wasInverted ? (S.invertOrigin ?? 'address') : 'inverse', keepInverse: true });
  S.inverted = !wasInverted;
  S.invertBase = S.inverted ? base : null;
  if (S.inverted) S.invertOrigin = origin;
  $('inverse').setAttribute('aria-checked', String(S.inverted));
  if (S.address === base && S.inverted) toast('This cube is its own reverse.');
}

function matMul(a, b) { return a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])); }
function transpose(a) { return [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[j][i])); }
function symIndex(M) { return SYMMETRIES.findIndex((s) => s.matrix.every((r, i) => r.every((v, j) => v === M[i][j]))); }

// A plain-words name for each of the 48 views.
const AXIS_NAMES = { '1,0,0': 'left–right', '0,1,0': 'up–down', '0,0,1': 'front–back' };
function symName(k) {
  if (k === 0) return 'As it is.';
  const M = SYMMETRIES[k].matrix;
  const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  const R = det < 0 ? M.map((r) => r.map((v) => -v)) : M; // the rotation part
  const tr = R[0][0] + R[1][1] + R[2][2];
  const angle = Math.round((Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2))) * 180) / Math.PI);
  let axis = [R[2][1] - R[1][2], R[0][2] - R[2][0], R[1][0] - R[0][1]];
  if (axis.every((v) => v === 0)) {
    const A = R.map((r, i) => r.map((v, j) => v + (i === j ? 1 : 0)));
    axis = [0, 1, 2].map((j) => [A[0][j], A[1][j], A[2][j]]).find((c) => c.some((v) => v !== 0)) || [0, 1, 0];
  }
  const nz = axis.filter((v) => v !== 0).length;
  const axisKey = axis.map((v) => Math.abs(Math.sign(v))).join(',');
  const kind = nz === 1 ? `the ${AXIS_NAMES[axisKey]} axis` : nz === 2 ? 'an edge-to-edge axis' : 'a corner-to-corner axis';
  const turn = angle === 90 ? 'a quarter turn' : angle === 180 ? 'a half turn' : angle === 120 ? 'a third of a turn' : `${angle}°`;
  if (det > 0) return `Turned ${turn} around ${kind}.`;
  if (angle === 180 && nz === 1) return `Mirrored ${AXIS_NAMES[axisKey]}.`;
  if (angle === 0) return 'Mirrored through its centre.';
  return `Mirrored, then turned ${turn} around ${kind}.`;
}

async function twin(step = 1) {
  await engineReady;
  if (S.twinBase == null) { S.twinBase = S.address; S.twinIndex = 0; }
  const from = S.twinIndex;
  const to = (from + step + 48) % 48;
  const token = ++S.token;
  stopPlay();
  clearField();
  S.nearBase = null; S.nearIndex = -1; updateNear();
  S.antiBase = null; S.antiIndex = -1; updateAnti();
  const entry = await engine.call('twin', String(S.twinBase), to);
  if (token !== S.token) return;
  S.twinIndex = to;
  updateTwin();
  S.origin = 'twin';
  S.antipode = false;
  S.pushNext = true;
  const rel = symIndex(matMul(SYMMETRIES[to].matrix, transpose(SYMMETRIES[from].matrix)));
  applyAddress(BigInt(entry.address), {});
  fb.vibrate([8]);
  if (scene) {
    scene.clearTurn();
    scene.setFacelets(S.path ? S.path[S.path.length - 1] : S.facelets);
    await scene.symmetryMotion(rel, facesOf(BigInt(entry.address)));
  }
  if (token !== S.token) return;
  adoptEntry(entry, { skipAddress: true });
  S.pos = S.scramble.length;
  rail.setPos(S.pos, { silent: true });
  land(token, { quiet: true });
}
function updateTwin() {
  $('twin-n').textContent = `${S.twinIndex + 1} of 48`;
  $('twin-desc').textContent = S.twinIndex === 0 ? 'Turned or reflected: all 48 views.' : symName(S.twinIndex);
}

// ---------- Change ▾ (L2) ----------
const changeBtn = $('change-btn'), changeMenu = $('change-menu');
let changeCloseTimer = null, changeOpenTimer = null;
function openChange({ focus = false } = {}) {
  clearTimeout(changeCloseTimer);
  if (!changeMenu.hidden) return;
  closePopover();
  changeMenu.hidden = false;
  changeBtn.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => changeMenu.classList.add('open'));
  if (focus) $('antipode').focus();
}
function closeChange({ refocus = false } = {}) {
  clearTimeout(changeCloseTimer); clearTimeout(changeOpenTimer);
  if (changeMenu.hidden) return;
  changeMenu.classList.remove('open');
  changeBtn.setAttribute('aria-expanded', 'false');
  setTimeout(() => { if (!changeMenu.classList.contains('open')) changeMenu.hidden = true; }, 120);
  if (refocus) changeBtn.focus();
}
changeBtn.addEventListener('click', () => (changeMenu.hidden ? openChange() : closeChange()));
changeBtn.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' || ((e.key === 'Enter' || e.key === ' ') && changeMenu.hidden)) { e.preventDefault(); openChange({ focus: true }); }
});
const fine = () => matchMedia('(pointer: fine)').matches;
const wrapEl = $('change-wrap');
wrapEl.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || !fine()) return; clearTimeout(changeCloseTimer); changeOpenTimer = setTimeout(openChange, 150); });
wrapEl.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(changeOpenTimer); changeCloseTimer = setTimeout(closeChange, 300); });
changeMenu.addEventListener('keydown', (e) => {
  const items = [...changeMenu.querySelectorAll('#antipode, #opposite, #opposite-prev, #opposite-next, #inverse, #twin, #twin-prev, #twin-next, #near, #near-prev, #near-next')];
  const i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeChange({ refocus: true }); }
  if (e.key === 'Tab') closeChange();
});
document.addEventListener('pointerdown', (e) => { if (!changeMenu.hidden && !wrapEl.contains(e.target)) closeChange(); });
$('antipode').addEventListener('click', () => { closeChange(); antipode(); });
$('inverse').addEventListener('click', () => { closeChange(); inverse(); });
$('opposite').addEventListener('click', (e) => opposite(e.shiftKey ? -1 : 1));
$('opposite-prev').addEventListener('click', () => opposite(-1));
$('opposite-next').addEventListener('click', () => opposite(1));
$('twin').addEventListener('click', (e) => twin(e.shiftKey ? -1 : 1));
$('twin-prev').addEventListener('click', () => twin(-1));
$('twin-next').addEventListener('click', () => twin(1));
// The menu sits over the Spells line, so it carries its own copy while open.
new MutationObserver(() => {
  $('menu-spells').textContent = $('ink').textContent;
  $('menu-spells-label').textContent = $('ink-label').textContent;
  $('menu-spells').classList.toggle('none', $('ink').classList.contains('none'));
}).observe($('ink-line') ?? $('ink').parentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
$('near').addEventListener('click', (e) => near(e.shiftKey ? -1 : 1));
$('near-prev').addEventListener('click', () => near(-1));
$('near-next').addEventListener('click', () => near(1));

// ---------- Nearby: the 18 cubes one turn away ----------
// The base stays put while you step, so "3 of 18" always means "your cube, then the third turn".
async function near(step = 1) {
  if (S.nearBase == null) { S.nearBase = S.address; S.nearIndex = -1; }
  const k = ((S.nearIndex + 1 + step + 19) % 19) - 1; // −1 is your own cube
  S.nearIndex = k;
  const base = S.nearBase;
  if (k < 0) { updateNear(); await go({ address: base }, { origin: 'address', keepNear: true, push: true }); S.nearIndex = -1; updateNear(); return; }
  const a = stateToAddress(applyMoves(addressToState(base), [k]));
  const token = ++S.token;
  stopPlay();
  clearField();
  S.twinBase = null; S.twinIndex = 0; updateTwin();
  S.antiBase = null; S.antiIndex = -1; updateAnti();
  S.inverted = false; S.invertBase = null; $('inverse').setAttribute('aria-checked', 'false');
  S.origin = 'nearby';
  S.antipode = false;
  S.pushNext = true;
  updateNear();
  applyAddress(a, {});
  showDepth(0, { pending: true });
  if (scene) {
    scene.clearTurn();
    scene.setFacelets(facesOf(base));
    await scene.animateMove(k, facesOf(a), { duration: reduced() ? 0 : 300, onLand: () => fb.turn(k) });
  }
  const entry = await engineReady.then(() => engine.call('at_address', String(a)));
  if (token !== S.token || !entry || entry.error) return;
  adoptEntry(entry, { skipAddress: true });
  S.pos = S.scramble.length;
  rail.setPos(S.pos, { silent: true });
  land(token, { quiet: true });
}
function updateNear() {
  const has = S.nearBase != null && S.nearIndex >= 0;
  $('near-n').textContent = has ? `${S.nearIndex + 1} of 18` : S.nearBase != null ? 'yours' : '18';
  $('near-desc').textContent = has ? `Your cube, then ${prettyMove(S.nearIndex)}.` : 'The 18 cubes one turn away.';
}

// ---------- Antipode: cubes a full twenty turns from this one ----------
// Play a known depth-20 antipode's twenty turns after your cube X. The way from X to X·A is A's
// own way, so it is exactly twenty turns: as far from X as any cube can be. "Most scrambled" is
// the same thing with X = Solved. Like Nearby, the base stays put while you step.
async function opposite(step = 1) {
  await engineReady;
  if (!S.antiCount) S.antiCount = await engine.call('antipode_count');
  const n = S.antiCount;
  if (S.antiBase == null) { S.antiBase = S.address; S.antiIndex = -1; }
  const k = ((S.antiIndex + 1 + step + n + 1) % (n + 1)) - 1; // −1 is your own cube
  S.antiIndex = k;
  const base = S.antiBase;
  if (k < 0) { updateAnti(); await go({ address: base }, { origin: 'address', keepAnti: true, push: true }); S.antiIndex = -1; updateAnti(); return; }
  const token = ++S.token;
  const anti = await engine.call('antipode', k);
  if (token !== S.token || !anti || anti.error) return;
  const a = stateToAddress(applyMoves(addressToState(base), parseMoves(anti.scramble)));
  stopPlay();
  clearField();
  closePopover();
  S.twinBase = null; S.twinIndex = 0; updateTwin();
  S.nearBase = null; S.nearIndex = -1; updateNear();
  S.inverted = false; S.invertBase = null; $('inverse').setAttribute('aria-checked', 'false');
  S.origin = 'opposite';
  S.antipode = false;
  S.pushNext = true;
  updateAnti();
  applyAddress(a, {});
  showDepth(0, { pending: true });
  fb.swell?.();
  if (scene) {
    scene.clearTurn();
    scene.setFacelets(facesOf(base));
    await scene.flipTo(facesOf(a), { duration: reduced() ? 0 : 180, stagger: reduced() ? 0 : 4, order: RIFFLE_ORDER });
  }
  const entry = await engine.call('at_address', String(a));
  if (token !== S.token || !entry || entry.error) return;
  adoptEntry(entry, { skipAddress: true });
  S.pos = S.scramble.length;
  rail.setPos(S.pos, { silent: true });
  land(token, { quiet: true });
  toast(base === 0n ? 'Twenty turns from Solved: one of the most scrambled cubes.' : 'Twenty turns from the cube you came from. No cube is farther from it.');
}
function updateAnti() {
  const has = S.antiBase != null && S.antiIndex >= 0;
  $('opposite-n').textContent = has ? `${S.antiIndex + 1} of ${S.antiCount}` : S.antiBase != null ? 'yours' : S.antiCount ? String(S.antiCount) : '';
  $('opposite-desc').textContent = has ? 'Twenty turns from your cube. None is farther.' : 'Twenty turns from this cube, as far as any cube gets.';
}

// ---------- the field: one input (L1) ----------
// Short text (a–z space . , ' ! ?: any 13 characters, and 14 when they fit) is spelled into the number and reads back.
// Anything else is sealed: SHA-256, one-way. "Keep it secret" seals short text too.
const field = $('field');
const fieldBox = $('field-box');
function kindOf(text) {
  return fitsInscription(normaliseInscription(text)) ? 'ink' : 'fp';
}
function effectiveKind(text) { return S.forceSeal ? 'fp' : kindOf(text); }
function addressOfText(text) { return effectiveKind(text) === 'ink' ? inscribe(normaliseInscription(text)) : fingerprint(text); }
function plainLetters(text) { return text.normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function setMode(mode) { S.mode = mode; fieldBox.classList.toggle('ink-mode', mode === 'ink'); }
let statusTimer = null;
function status(html, ms = 2400) {
  clearTimeout(statusTimer);
  $('mode-status').innerHTML = html;
  if (ms) statusTimer = setTimeout(restStatus, ms);
}
function restStatus() {
  const el = $('mode-status');
  const text = field.value;
  if (!text) { el.innerHTML = ''; return; }
  if (S.mode === 'ink') el.innerHTML = `Spells it · <span class="fig">${[...normaliseInscription(text)].length}/${LONGEST_INSCRIPTION}</span>`;
  else el.textContent = 'Sealed';
}
function help(html) { $('field-help').innerHTML = html; }
function numberIn(text) {
  if (!/^[\d,.\s]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, '');
  if (!digits || digits.length > 20) return null;
  const a = BigInt(digits);
  return a < N ? a : null;
}
function restHelp() {
  const text = field.value;
  if (!text) { help(''); return; }
  const num = numberIn(text.trim());
  if (num != null) {
    help(`That looks like a cube number. <button class="textbtn" id="open-num" type="button">Open Cube №${groupDigits(num.toString())}</button>`);
    $('open-num').addEventListener('click', () => go({ address: num }, { origin: 'address' }));
    return;
  }
  const link = text.match(/#((?:k|ink|seed|moves)=\S+)/);
  if (link) {
    help('That looks like a cube link. <button class="textbtn" id="open-link" type="button">Open it</button>');
    $('open-link').addEventListener('click', () => { clearField(); location.hash = link[1]; });
    return;
  }
  if (S.mode === 'ink') {
    help('Anyone who finds this cube can read it. <button class="textbtn" id="keep-secret" type="button">Keep it secret</button>');
    $('keep-secret').addEventListener('click', () => { S.forceSeal = true; setMode('fp'); restStatus(); restHelp(); submitField(true); fb.click?.(0.5); });
    return;
  }
  const norm = [...normaliseInscription(text)];
  if (!S.forceSeal && norm.every(isInscribable)) {
    help('Too long to spell, so this is sealed. Thirteen letters always fit; fourteen only sometimes. Only someone who knows the words can find this cube.');
    return;
  }
  const plain = plainLetters(text);
  if (!S.forceSeal && plain !== text && kindOf(plain) === 'ink') {
    const p = escapeHtml(plain.toLowerCase());
    help(`A letter here can’t be spelled, so this is sealed. <button class="textbtn" id="use-plain" type="button">Use “${p}” to spell it</button>`);
    $('use-plain').addEventListener('click', () => { field.value = plain.toLowerCase(); field.dispatchEvent(new Event('input')); submitField(true); field.focus(); });
    return;
  }
  help(S.forceSeal ? 'Only someone who knows the words can find this cube. <button class="textbtn" id="unseal" type="button">Spell it instead</button>' : 'Only someone who knows the words can find this cube.');
  $('unseal')?.addEventListener('click', () => { S.forceSeal = false; setMode(kindOf(field.value)); restStatus(); restHelp(); submitField(true); });
}
function clearField() {
  if (!field.value && !S.forceSeal) return;
  field.value = '';
  S.beforeTyping = null;
  S.forceSeal = false;
  unmask();
  setMode('ink');
  restStatus();
  help('');
}
function mask() { field.type = 'password'; fieldBox.classList.add('masked'); $('show-btn').hidden = false; $('show-btn').textContent = 'Show'; }
function unmask() { field.type = 'text'; fieldBox.classList.remove('masked'); $('show-btn').hidden = true; }
$('show-btn').addEventListener('click', () => {
  const show = field.type === 'password';
  field.type = show ? 'text' : 'password';
  $('show-btn').textContent = show ? 'Hide' : 'Show';
});

let debounce = null;
function submitField(now = false) {
  clearTimeout(debounce);
  const run = () => {
    const text = field.value;
    if (!text) {
      if (S.beforeTyping != null) { const b = S.beforeTyping; S.beforeTyping = null; go({ address: b }, { origin: 'random', fromField: true }); }
      return;
    }
    if (numberIn(text.trim()) != null || /#(?:k|ink|seed|moves)=\S+/.test(text)) return;
    if (S.beforeTyping == null) S.beforeTyping = S.address;
    const kind = effectiveKind(text);
    const a = addressOfText(text);
    const origin = kind === 'ink' ? 'ink' : 'seed';
    if (a === S.address && S.origin === origin) return;
    // the first keystroke leaves a history entry, so Back returns to the cube before typing
    go({ address: a }, { origin, bright: kind === 'ink', riffle: true, fromField: true, push: !S.typedOnce });
    S.typedOnce = true;
  };
  if (now) run();
  else debounce = setTimeout(run, 280);
}
field.addEventListener('input', () => {
  if (!field.value) { S.forceSeal = false; S.typedOnce = false; }
  setMode(field.value ? effectiveKind(field.value) : 'ink');
  restStatus();
  restHelp();
  submitField();
  seen();
});
field.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); submitField(true); field.blur(); } // Enter means done: commit and put the keyboard away
  if (e.key === 'Escape') field.blur();
});
field.addEventListener('focus', () => {
  if (!field.value && !$('field-help').textContent) help('Worked out on this device. Nothing you type leaves it.');
});
field.addEventListener('blur', () => {
  S.typedOnce = false;
  if (!field.value && $('field-help').textContent.startsWith('Worked out')) help('');
});
$('ink').addEventListener('click', () => {
  if (S.origin === 'seed' || S.address === 0n) return;
  const was = S.origin;
  field.value = readInscription(S.address);
  S.forceSeal = false;
  setMode('ink');
  restStatus();
  restHelp();
  S.origin = 'ink';
  S.beforeTyping = null;
  $('ink').classList.add('bright');
  field.focus();
  if (was !== 'ink') writeHash();
});

// ---------- layout: the stage is whatever the register leaves ----------
let openDrawer = null;
function layoutStage() {
  const w = innerWidth, h = innerHeight;
  const mobile = w < 700;
  const landscape = h < 500 && w > h;
  const top = mobile || landscape ? 48 : 56;
  let cx = 0.5, cy, diag;
  if (landscape) {
    if (coord.cap !== 28) { coord.cap = 28; coord.measure(); }
    cx = 0.25; cy = (top + (h - top) / 2) / h; diag = Math.min(0.46 * w, (h - top) * 0.86) / h;
  } else {
    let reg = $('register').getBoundingClientRect();
    let stageH = reg.top - top - 8;
    // on short screens the number shrinks before the cube does
    const want = mobile && stageH < 220 ? Math.max(30, coord.size - (220 - stageH) / 2) : null;
    if (want !== (coord.cap ?? null)) { coord.cap = want; coord.measure(); reg = $('register').getBoundingClientRect(); stageH = reg.top - top - 8; }
    stageH = Math.max(0, stageH);
    cy = (top + stageH / 2) / h;
    diag = Math.min(mobile ? 0.78 * w : 0.46 * h, stageH * 0.86) / h;
    if (openDrawer && mobile) {
      const free = h * 0.28 - top;
      cy = (top + free / 2) / h;
      diag = Math.max(0.08, Math.min(diag, (free * 0.9) / h));
    } else if (openDrawer && w >= 1024) {
      cx = (w - 420) / 2 / w;
    }
  }
  scene?.place({ cx, cy, diag }, scene && scene.placed ? 380 : 0);
  if (scene) scene.placed = true;
}

// ---------- drawers (L3) ----------
let drawerTrigger = null;
function toggleDrawer(id, { title } = {}) {
  const target = id ? $(id) : null;
  closeChange();
  closePopover();
  if (openDrawer && openDrawer !== target) {
    const d = openDrawer;
    d.classList.remove('open');
    setTimeout(() => { if (!d.classList.contains('open')) d.hidden = true; }, 260);
    onDrawerClose(d.id);
  }
  if (!target || openDrawer === target) {
    if (openDrawer === target && target) { target.classList.remove('open'); setTimeout(() => { if (!target.classList.contains('open')) target.hidden = true; }, 260); onDrawerClose(target.id); }
    openDrawer = null;
    document.body.classList.remove('drawer-open');
    document.querySelector('.controls').inert = false;
    $('menu-btn').setAttribute('aria-expanded', 'false');
    relayout();
    drawerTrigger?.focus?.({ preventScroll: true });
    return;
  }
  if (!openDrawer) drawerTrigger = document.activeElement;
  if (title && id === 'drawer-menu') { $('menu-title').textContent = title; target.setAttribute('aria-label', title); }
  target.hidden = false;
  void target.offsetHeight;
  target.classList.add('open');
  openDrawer = target;
  document.body.classList.add('drawer-open');
  document.querySelector('.controls').inert = true;
  if (id === 'drawer-menu') $('menu-btn').setAttribute('aria-expanded', 'true');
  relayout();
  onDrawerOpen(target.id);
  // on touch, never raise the keyboard by surprise: focus the heading instead
  const coarse = matchMedia('(pointer: coarse)').matches;
  setTimeout(() => {
    const el = coarse ? target.querySelector('h2') : [...target.querySelectorAll('textarea, .net, h2')].find((x) => x.offsetParent !== null);
    el?.focus({ preventScroll: true });
  }, 60);
}
function relayout() { coord.measure(); layoutStage(); setTimeout(() => { coord.measure(); layoutStage(); rail.draw?.(); }, 400); }
document.querySelectorAll('.drawer .close').forEach((b) => b.addEventListener('click', () => toggleDrawer(null)));
// keep focus inside an open drawer
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !openDrawer) return;
  const f = [...openDrawer.querySelectorAll('button:not([disabled]), textarea, input, [tabindex="0"], summary, .net')].filter((el) => el.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (!openDrawer.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
// mobile sheet: drag down to dismiss
document.querySelectorAll('.drawer').forEach((d) => {
  let y0 = null;
  d.addEventListener('pointerdown', (e) => { if (innerWidth < 700 && e.clientY - d.getBoundingClientRect().top < 28) { y0 = e.clientY; d.setPointerCapture(e.pointerId); } });
  d.addEventListener('pointermove', (e) => { if (y0 != null) d.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  d.addEventListener('pointerup', (e) => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; d.style.transform = ''; if (dy > 80) toggleDrawer(null); });
});

// digits spin and lock left to right, like the odometer
function rollDigits(el, text) {
  clearInterval(el._roll);
  const t0 = performance.now();
  el._roll = setInterval(() => {
    const locked = Math.floor((performance.now() - t0 - 120) / 26);
    el.textContent = [...text].map((ch, i) => (ch === ',' || i < locked ? ch : String((Math.random() * 10) | 0))).join('');
    if (locked >= text.length) clearInterval(el._roll);
  }, 30);
}
function onDrawerOpen(id) {
  if (id === 'drawer-lookup') lookupMode(lkMode);
  if (id === 'drawer-pattern') { startPainting(ptNet); patternChanged(); }
  if (id === 'drawer-menu') syncSettings();
}
function onDrawerClose(id) {
  if (id === 'drawer-lookup' || id === 'drawer-pattern') stopPainting();
}
function startPainting(net) {
  S.painting = true;
  document.body.classList.add('painting');
  scene?.clearTurn();
  scene?.setFacelets(net.values);
}
function stopPainting() {
  if (!S.painting) return;
  S.painting = false;
  document.body.classList.remove('painting');
  scene?.highlight([]);
  scene?.showFace(null);
  if (scene) showAt(S.pos);
}
// guided painting: the cube turns to show the face being painted
const GUIDE = [
  'Top: hold the cube with white on top and green facing you.',
  'Right: turn the whole cube so red faces you, white still on top.',
  'Front: green facing you, white on top.',
  'Bottom: tip the cube towards you so yellow faces you.',
  'Left: turn the whole cube so orange faces you, white still on top.',
  'Back: turn the whole cube so blue faces you, white still on top.',
];
function onPaintFace(f) {
  if (!S.painting) return;
  scene?.showFace(f);
  if (openDrawer?.id === 'drawer-lookup') $('lk-guide').textContent = GUIDE[f];
}

// --- Find my cube ---
let lkMode = 'stickers';
let lookupEntry = null;
let lkNet = null, ptNet = null;
function lookupMode(mode) {
  lkMode = mode;
  $('lk-moves-tab').setAttribute('aria-selected', String(mode === 'moves'));
  $('lk-stickers-tab').setAttribute('aria-selected', String(mode === 'stickers'));
  $('lk-moves').hidden = mode !== 'moves';
  $('lk-stickers').hidden = mode !== 'stickers';
  if (mode === 'stickers' && openDrawer?.id === 'drawer-lookup') { startPainting(lkNet); stickersChanged(); }
  else { stopPainting(); movesChanged(); }
}
$('lk-moves-tab').addEventListener('click', () => lookupMode('moves'));
$('lk-stickers-tab').addEventListener('click', () => lookupMode('stickers'));

function clearReveal(msg) {
  lookupEntry = null;
  revealToken++;
  $('reveal').classList.remove('filled');
  $('reveal').querySelector('.reveal-empty').hidden = false;
  if (msg) $('reveal').querySelector('.reveal-empty').textContent = msg;
  $('reveal').querySelector('.reveal-body').hidden = true;
  $('open-cube').disabled = true;
}
let revealToken = 0;
async function reveal(address, entryPromise) {
  const token = ++revealToken;
  $('reveal').classList.add('filled');
  $('reveal').querySelector('.reveal-empty').hidden = true;
  $('reveal').querySelector('.reveal-body').hidden = false;
  $('reveal-coord').textContent = groupDigits(address.toString());
  $('reveal-depth').textContent = 'finding the way home…';
  const inkEl = $('reveal-ink');
  inkEl.classList.remove('none');
  if (address === 0n) { inkEl.classList.add('none'); inkEl.textContent = 'nothing: it is solved'; }
  else decode(inkEl, readInscription(address), { pace: 'reveal', bright: true, onLock: () => fb.letter(), onDone: () => { fb.thunk(); fb.vibrate([10, 30, 10]); } });
  $('guess').hidden = true;
  $('guess-status').innerHTML = '&nbsp;';
  $('open-cube').disabled = false;
  lookupEntry = { address, promise: entryPromise };
  const e = await entryPromise.catch(() => null);
  if (token !== revealToken || !e || e.error) return;
  $('reveal-depth').textContent = turnsText(e.length);
}
$('guess-btn').addEventListener('click', () => { $('guess').hidden = false; $('guess-input').focus(); });
$('guess-input').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !lookupEntry) return;
  const a = fingerprint(e.target.value);
  const st = $('guess-status');
  if (a === lookupEntry.address) { st.className = 'status voice on'; st.textContent = 'Those are the words. They seal this exact cube.'; fb.thunk(); fb.vibrate([10, 40, 18]); }
  else { st.className = 'status voice'; st.textContent = `Not these. Those words seal Cube №…${groupDigits(a.toString()).slice(-7)}.`; }
});
$('open-cube').addEventListener('click', () => {
  if (!lookupEntry) return;
  const { promise } = lookupEntry;
  toggleDrawer(null);
  go(promise, { origin: 'lookup', bright: true, revealInk: true });
});

// Move notation: face turns only. Brackets repeat, // starts a comment.
function expandMoves(text) {
  let t = text.replace(/\/\/.*$/gm, ' ').replace(/[’`´′]/g, "'");
  for (let n = 0; n < 8 && /\(([^()]*)\)\s*(\d*)/.test(t); n++) t = t.replace(/\(([^()]*)\)\s*(\d*)/g, (_, body, k) => ` ${Array(Math.min(12, +k || 1)).fill(body).join(' ')} `);
  const bad = t.match(/(?:^|\s)([udlrfb]w?|[UDLRFB]w|[MESxyz])(?=[2'\s]|$)/);
  if (bad) {
    const tok = bad[1];
    const why = /[xyz]/.test(tok) ? 'turns the whole cube' : /[MES]/.test(tok) ? 'is a middle-slice turn' : 'is a wide turn (two layers)';
    const e = new Error(`“${tok}” ${why}. Only face turns U D L R F B for now.`);
    e.friendly = true;
    throw e;
  }
  return t;
}
function movesChanged() {
  const text = $('moves-input').value;
  const st = $('moves-status');
  try {
    const moves = parseMoves(expandMoves(text));
    const a = stateToAddress(applyMoves(solved(), moves));
    st.className = 'status voice';
    if (!moves.length) { st.textContent = 'No turns yet.'; clearReveal('The number appears when you type some turns.'); return; }
    st.textContent = `${moves.length} turn${moves.length > 1 ? 's' : ''} read.`;
    reveal(a, engineReady.then(() => engine.call('from_moves', moves.map((m) => MOVE_NAMES[m]).join(' '))));
  } catch (err) {
    st.className = 'status voice on';
    if (err.friendly) st.textContent = err.message;
    else {
      const bad = (err.message.match(/“(.*)”/) || [])[1] || '';
      st.innerHTML = `“<span class="bad">${escapeHtml(bad.slice(0, 3))}</span>” isn’t a face turn. Use U D L R F B, with ′ or 2.`;
    }
    clearReveal('The number appears when the turns make sense.');
  }
}
$('moves-input').addEventListener('input', () => { clearTimeout(movesChanged.t); movesChanged.t = setTimeout(movesChanged, 200); });

function stickersChanged(values, changed) {
  const v = lkNet.values;
  if (scene && S.painting) {
    if (changed != null) scene.paint(changed, v[changed]); else scene.setFacelets(v);
  }
  const counts = lkNet.counts();
  const st = $('stickers-status');
  const complete = v.every((c) => c < 6);
  lkNet.markBad([]);
  scene?.highlight([]);
  if (!complete) {
    const left = v.filter((c) => c >= 6).length;
    st.className = 'status voice';
    st.innerHTML = `${left} sticker${left === 1 ? '' : 's'} left to paint. ` + [0, 3, 2, 5, 1, 4].map((c) => `<span class="${counts[c] > 9 ? 'on' : ''}">${COLOR_NAMES[c]} ${counts[c]}</span>`).join(' · ');
    clearReveal('The number appears when the cube is complete.');
    return;
  }
  try {
    const st8 = fromFacelets(v);
    st.className = 'status voice on';
    st.textContent = 'A real cube.';
    const a = stateToAddress(st8);
    reveal(a, engineReady.then(() => engine.call('at_address', a.toString())));
  } catch (err) {
    st.className = 'status voice on';
    st.textContent = friendlyError(err, counts);
    lkNet.markBad(err.stickers);
    scene?.highlight(err.stickers);
    clearReveal('The number appears when the cube is possible.');
  }
}
function friendlyError(err, counts) {
  const names = COLOR_NAMES.map((n) => n.toLowerCase());
  switch (err.code) {
    case 'COUNT': {
      const off = counts.map((n, c) => [n, c]).filter(([n]) => n !== 9).map(([n, c]) => `${n} ${names[c]}`);
      return `Nine of each colour, no more. This net holds ${off.join(' and ')}.`;
    }
    case 'CORNER': case 'EDGE': {
      const cols = [...new Set(err.stickers.map((i) => names[lkNet.values[i]]))];
      return `A${err.code === 'CORNER' ? ' corner' : 'n edge'} shows ${cols.join(' and ')} together. No such piece was ever made.`;
    }
    case 'CORNER_SET': case 'EDGE_SET': return 'Two pieces here are the same piece. Every piece exists once.';
    case 'TWIST': return 'One corner is twisted in place. No sequence of turns makes this cube.';
    case 'FLIP': return 'One edge is flipped. Someone has taken this cube apart.';
    case 'PARITY': return 'Two pieces are swapped. Only a screwdriver gets here.';
    default: return err.message;
  }
}
$('lk-clear').addEventListener('click', () => lkNet.clear());
$('lk-current').addEventListener('click', () => { lkNet.set(S.facelets); stickersChanged(); });

// --- Patterns ---
let ptMatch = 0n, ptCount = 0n, ptString = '';
function paintedCount() { return ptNet.values.filter((c, i) => c < 6 && i % 9 !== 4).length; }
function patternChanged(values, changed) {
  const v = ptNet.values;
  if (scene && S.painting) { if (changed != null) scene.paint(changed, v[changed]); else scene.setFacelets(v); }
  ptString = ptNet.string();
  $('stepper').hidden = true;
  $('pattern-addr').innerHTML = '&nbsp;';
  const painted = paintedCount();
  const st = $('pattern-status');
  if (!painted) { st.textContent = 'Nothing painted yet. Try a cross on top.'; $('pattern-count').innerHTML = '&nbsp;'; $('find-match').disabled = false; return; }
  clearTimeout(patternChanged.t);
  patternChanged.t = setTimeout(async () => {
    await engineReady;
    const r = await engine.call('pattern_count', ptString);
    if (ptNet.string() !== ptString) return;
    if (r.error) {
      st.textContent = r.error === 'CORNER' || r.error === 'EDGE' ? 'No cube wears this pattern. Look for an impossible piece.' : `No cube wears this pattern. ${r.message}`;
      $('pattern-count').innerHTML = '&nbsp;';
      $('find-match').disabled = true;
      fb.vibrate([30, 50, 30]);
      return;
    }
    $('find-match').disabled = false;
    ptCount = BigInt(r.count);
    st.textContent = `${painted} sticker${painted > 1 ? 's' : ''} painted.`;
    $('pattern-count').textContent = `${sci(ptCount)} ${ptCount === 1n ? 'cube wears' : 'cubes wear'} this pattern`;
  }, 150);
}
function sci(n) {
  if (n < 100000n) return groupDigits(n.toString());
  const s = n.toString();
  const exp = s.length - 1;
  const mant = (Number(s.slice(0, 3)) / 100).toFixed(1);
  const sup = String(exp).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).join('');
  return `≈ ${mant} × 10${sup}`;
}
async function showMatch(n) {
  await engineReady;
  const st = $('pattern-status');
  const slow = setTimeout(() => { st.textContent = 'Searching the stacks…'; }, 300);
  const r = await engine.call('pattern_match', ptString, n.toString());
  clearTimeout(slow);
  if (r.error) { st.textContent = 'No cube wears this pattern. Look for an impossible piece.'; fb.refusal(); return; }
  ptMatch = BigInt(r.match);
  ptCount = BigInt(r.count);
  $('stepper').hidden = false;
  $('pt-index').textContent = `${groupDigits((ptMatch + 1n).toString())} of ${sci(ptCount)}`;
  $('pattern-addr').textContent = `Cube №${groupDigits(r.address)}`;
  const painted = paintedCount();
  st.textContent = `${painted} sticker${painted === 1 ? '' : 's'} painted.`;
  fb.vibrate([6]);
  // the painter keeps the pattern; the main cube riffles into the match
  S.painting = false;
  go(Promise.resolve(r), { origin: 'pattern', riffle: true });
  S.painting = true;
}
$('find-match').addEventListener('click', () => showMatch(0n));
$('pt-prev').addEventListener('click', () => showMatch((ptMatch - 1n + ptCount) % ptCount));
$('pt-next').addEventListener('click', () => showMatch((ptMatch + 1n) % ptCount));
$('pt-clear').addEventListener('click', () => ptNet.clear());
$('pt-current').addEventListener('click', () => { ptNet.set(S.facelets); patternChanged(); });

// ---------- share ----------
// Share opens on a live preview of the Story image; Copy and Save confirm in place.
const pop = $('share-pop');
const story = { key: null, canvas: null, blob: null, busy: null };
function storyKey() { return `${S.address}|${document.documentElement.dataset.theme}|${cubeLink()}`; }
function storyCanvas() {
  const k = storyKey();
  if (story.key === k && story.canvas) return Promise.resolve(story.canvas);
  if (story.busy?.key === k) return story.busy.p;
  const p = makeStory().then((c) => { if (c) { story.key = k; story.canvas = c; story.blob = null; } return c; });
  story.busy = { key: k, p };
  return p;
}
async function storyBlob() {
  const c = await storyCanvas();
  if (!c) return null;
  if (!story.blob) story.blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return story.blob;
}
async function refreshPreview() {
  const fig = $('share-preview'), img = $('share-img');
  fig.classList.remove('ready');
  const c = await storyCanvas();
  if (!c || pop.hidden) return;
  const small = document.createElement('canvas');
  small.width = 270; small.height = 480;
  small.getContext('2d').drawImage(c, 0, 0, 270, 480);
  img.src = small.toDataURL('image/jpeg', 0.86);
  await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
  fig.classList.add('ready');
  storyBlob(); // ready before the tap, so Share keeps the gesture
}
function shareText() {
  const n = `Cube №${formatAddress(S.address)}`;
  return S.origin === 'ink' && S.address > 0n ? `${n} spells “${readInscription(S.address)}”.` : `${n}, one of 43,252,003,274,489,856,000.`;
}
function openPopover(anchor) {
  if (!pop.hidden) { closePopover(); return; }
  closeChange();
  $('copy-link-note').textContent = S.origin === 'seed' ? 'Opens this exact cube. Your words stay sealed.' : 'Opens this exact cube.';
  $('native-share').hidden = !navigator.share;
  pop.querySelectorAll('.share-act').forEach((b) => b.classList.remove('done'));
  pop.hidden = false;
  if (innerWidth >= 700) {
    const r = anchor.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight; // unscaled, unlike the rect mid-animation
    pop.style.left = `${Math.max(8, Math.min(innerWidth - pw - 8, r.right - pw))}px`;
    pop.style.top = `${Math.max(8, r.top - ph - 10)}px`;
  }
  requestAnimationFrame(() => pop.classList.add('open'));
  $('copy-link').focus();
  refreshPreview();
}
function closePopover() { pop.classList.remove('open'); pop.hidden = true; $('pop-url').hidden = true; }
function baseUrl() { return `${location.origin}${location.pathname}`; }
// Words that spell the cube travel in the link, so it opens with them showing; sealed words never do.
function cubeLink() { return `${baseUrl()}#k=${S.address}${S.origin === 'seed' ? '&sealed' : ''}`; }
function confirmIn(btn, word) {
  const b = btn.querySelector('b');
  b.dataset.label ??= b.textContent;
  b.textContent = word;
  btn.classList.add('done');
  fb.chime();
  fb.vibrate([12]);
  clearTimeout(btn._t);
  btn._t = setTimeout(() => { b.textContent = b.dataset.label; btn.classList.remove('done'); }, 1600);
}
async function copy(text, msg, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn && !pop.hidden) confirmIn(btn, 'Copied');
    else { toast(msg); fb.chime(); fb.vibrate([12]); }
  } catch {
    if (pop.hidden) openPopover($('share-btn'));
    const u = $('pop-url');
    u.hidden = false;
    u.value = text;
    u.select();
    toast('Copying was blocked. The link is selected; copy it from there.');
  }
}
async function saveStory() {
  const blob = await storyBlob();
  if (!blob) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `cube-${S.address}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  confirmIn($('save-story'), 'Saved');
}
async function nativeShare() {
  const title = `Cube №${formatAddress(S.address)}`, url = cubeLink();
  // Phones allow the share sheet only right after a tap, so never wait here: if the image
  // isn't ready yet, share the link now and let the image come next time.
  const file = story.blob && story.key === storyKey() ? new File([story.blob], `cube-${S.address}.png`, { type: 'image/png' }) : null;
  const withFile = file && navigator.canShare?.({ files: [file] });
  try {
    // many apps drop the url when an image rides along, so the link also goes in the text
    if (withFile) await navigator.share({ title, text: `${shareText()}\n${url}`, files: [file] });
    else await navigator.share({ title, text: shareText(), url });
    closePopover();
  } catch (err) {
    if (err?.name === 'AbortError') return; // the visitor closed the sheet
    try { // some apps refuse files: try the link alone
      if (withFile) { await navigator.share({ title, text: shareText(), url }); closePopover(); return; }
    } catch (e2) { if (e2?.name === 'AbortError') return; }
    copy(url, 'Sharing didn’t open, so the link is copied instead. Save image works too.');
  }
}
$('share-btn').addEventListener('click', (e) => openPopover(e.currentTarget));
$('copy-link').addEventListener('click', (e) => copy(cubeLink(), 'Link copied. It opens this exact cube.', e.currentTarget));
$('save-story').addEventListener('click', () => saveStory());
$('native-share').addEventListener('click', () => nativeShare());
document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('#share-btn')) closePopover(); });

async function makeStory() {
  if (!scene) return null;
  const W = 1080, H = 1920;
  const css = getComputedStyle(document.documentElement);
  const v = (n) => css.getPropertyValue(n).trim();
  const paper = document.documentElement.dataset.theme === 'paper';
  const ink = v('--emulsion'), muted = v('--muted'), faint = v('--faint');
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = paper ? '#FFFFFF' : '#1D1D21';
  g.fillRect(0, 0, W, H);
  // the cube, rendered square at the default view
  scene.clearTurn();
  scene.setFacelets(S.facelets);
  const img = new Image();
  img.src = scene.snapshot(1100);
  showAt(S.pos);
  await img.decode();
  g.drawImage(img, 540 - 550, 780 - 550, 1100, 1100);
  await document.fonts.ready;
  g.textAlign = 'center';
  g.fillStyle = muted;
  g.font = "italic 500 40px 'Source Serif 4'";
  g.fillText('Scrambles of Babel', 540, 180);
  g.textAlign = 'left';
  g.font = "600 30px 'Source Serif 4'";
  g.fillText('CUBE №', 96, 1250);
  const digits = pad20(S.address);
  const full = [2, 3, 3, 3, 3, 3, 3].reduce((acc, n) => { acc.parts.push(digits.slice(acc.at, acc.at + n)); acc.at += n; return acc; }, { parts: [], at: 0 }).parts.join(',');
  const lines = [full.slice(0, 14), full.slice(15)];
  let size = 110;
  g.font = `300 ${size}px 'Martian Mono'`;
  while (g.measureText(lines[0]).width > 888 && size > 40) { size -= 2; g.font = `300 ${size}px 'Martian Mono'`; }
  const lead = digits.search(/[1-9]/) === -1 ? 20 : digits.search(/[1-9]/);
  let digitIndex = 0;
  lines.forEach((line, li) => {
    let x = 96;
    for (const ch of line) {
      const isLead = ch === ',' ? digitIndex <= lead : digitIndex < lead;
      g.fillStyle = isLead ? faint : ch === ',' ? muted : ink;
      g.fillText(ch, x, 1290 + size * 0.85 + li * size * 1.05);
      x += g.measureText(ch).width;
      if (ch !== ',') digitIndex++;
    }
  });
  g.font = "400 34px 'Martian Mono'";
  g.fillStyle = ink;
  g.fillText(S.scramble ? turnsText(S.scramble.length) : '', 96, 1520);
  g.font = "italic 400 34px 'Source Serif 4'";
  if (S.origin === 'seed') { g.fillStyle = ink; g.fillText('Sealed from words. Only they find it.', 96, 1590); }
  else if (S.origin === 'ink' && S.address > 0n) {
    if (true) {
      g.font = "600 30px 'Source Serif 4'"; g.fillStyle = muted; g.fillText('SPELLS', 96, 1590);
      g.font = "400 46px 'Martian Mono'"; g.fillStyle = ink; g.fillText(`“${readInscription(S.address)}”`, 250, 1594);
    } else { g.fillStyle = ink; g.fillText('This cube spells something. Open it to read.', 96, 1590); }
  }
  // a QR code that opens this exact cube, and a link people can read
  const { default: qrcode } = await import('qrcode-generator');
  const qr = qrcode(0, 'M');
  qr.addData(cubeLink());
  qr.make();
  const n = qr.getModuleCount(), box = 220, cell = box / (n + 2), qx = 764, qy = 1600;
  g.fillStyle = '#FFFFFF';
  g.fillRect(qx, qy, box, box);
  g.fillStyle = '#1D1D21';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) g.fillRect(qx + (col + 1) * cell, qy + (r + 1) * cell, Math.ceil(cell), Math.ceil(cell));
  g.font = "400 30px 'Martian Mono'";
  g.fillStyle = muted;
  // this cube's own link, readable: the site on one line, the cube's part on the next
  const site = `${location.host}${location.pathname.replace(/\/$/, '')}/`;
  const tail = cubeLink().slice(baseUrl().length);
  const fit = (t, size) => { g.font = `400 ${size}px 'Martian Mono'`; while (g.measureText(t).width > 640 && size > 14) g.font = `400 ${--size}px 'Martian Mono'`; return size; };
  const ls = Math.min(fit(site, 28), fit(tail, 28));
  g.font = `400 ${ls}px 'Martian Mono'`;
  g.fillText(site, 96, 1668);
  g.fillStyle = ink;
  g.fillText(tail, 96, 1668 + ls + 12);
  g.fillStyle = muted;
  g.font = "italic 400 30px 'Source Serif 4'";
  g.fillText('Scan to open this exact cube.', 96, 1760);
  return c;
}
// No cube has that sticker there: buzz, don't lecture.
function refuseSticker() { fb.refusal(); fb.vibrate([28, 40, 28]); }
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

// ---------- settings: sound, theme, letters, shortcuts, vibration ----------
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const SOUND_LABEL = { touch: 'Off', both: 'Clicks', tune: 'Tune' };
function setSound(m, { say = true } = {}) {
  if (!SOUND_LABEL[m]) m = 'touch';
  fb.mode = m;
  store.set('sob.sound', m);
  $('sound').textContent = `Sound: ${SOUND_LABEL[m]}`;
  syncSettings();
  if (!say) return;
  toast({ both: 'Clicks on. Every turn lands with a click.', tune: 'Tune on. Every cube plays its own melody on its way home.', touch: 'Sound off.' }[m]);
  if (m === 'tune' && S.scramble?.length) S.scramble.slice(0, 5).forEach((mv, i) => setTimeout(() => fb.turn(mv), i * 140));
}
function cycleSound() { setSound({ touch: 'both', both: 'tune', tune: 'touch' }[fb.mode] || 'touch'); }
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const pref = store.get('sob.theme', 'auto');
  const t = pref === 'auto' ? (darkQuery.matches ? 'night' : 'paper') : pref;
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t === 'paper' ? '#FFFFFF' : '#1D1D21';
  scene?.setTheme(t);
  rail.draw?.();
}
darkQuery.addEventListener('change', applyTheme);
function setLetters(on) {
  document.documentElement.dataset.letters = on ? 'on' : 'off';
  store.set('sob.letters', on ? '1' : '0');
  scene?.setLetters(on);
}
function syncSettings() {
  document.querySelectorAll('#set-sound [data-v]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === fb.mode)));
  const pref = store.get('sob.theme', 'auto');
  document.querySelectorAll('#set-theme [data-v]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === pref)));
  $('set-letters').checked = document.documentElement.dataset.letters === 'on';
  $('set-keys').checked = store.get('sob.keys', '1') === '1';
  $('set-vibe').checked = store.get('sob.vibe', '1') === '1';
  $('set-vibe-row').hidden = !navigator.vibrate;
}
document.querySelectorAll('#set-sound [data-v]').forEach((b) => b.addEventListener('click', () => setSound(b.dataset.v)));
document.querySelectorAll('#set-theme [data-v]').forEach((b) => b.addEventListener('click', () => { store.set('sob.theme', b.dataset.v); applyTheme(); syncSettings(); }));
$('set-letters').addEventListener('change', (e) => setLetters(e.target.checked));
$('set-keys').addEventListener('change', (e) => store.set('sob.keys', e.target.checked ? '1' : '0'));
$('set-vibe').addEventListener('change', (e) => { store.set('sob.vibe', e.target.checked ? '1' : '0'); fb.vibe = e.target.checked; });

// ---------- buttons ----------
$('sound').addEventListener('click', cycleSound);
$('about-btn').addEventListener('click', () => showAbout());
$('wordmark').addEventListener('click', () => { history.pushState(null, '', location.pathname + location.search); showFront(); });
$('keys-btn').addEventListener('click', () => { openArchive(); setTimeout(() => toggleDrawer('drawer-keys'), 60); });
$('keys-top').addEventListener('click', () => toggleDrawer('drawer-keys'));
$('settings-btn').addEventListener('click', () => { openArchive(); setTimeout(() => toggleDrawer('drawer-menu', { title: 'Settings' }), 60); });
$('keys-settings').addEventListener('click', () => toggleDrawer('drawer-menu', { title: 'Settings' }));
$('menu-btn').addEventListener('click', () => toggleDrawer('drawer-menu', { title: 'Menu' }));
$('m-lookup').addEventListener('click', () => toggleDrawer('drawer-lookup'));
$('m-pattern').addEventListener('click', () => toggleDrawer('drawer-pattern'));
$('m-about').addEventListener('click', () => showAbout());
$('describe').addEventListener('click', () => { $('describe-out').textContent = describeCube().full; });
$('another').addEventListener('click', another);
$('lookup-btn').addEventListener('click', () => toggleDrawer('drawer-lookup'));
$('pattern-btn').addEventListener('click', () => toggleDrawer('drawer-pattern'));
$('play').addEventListener('click', () => play());

$('rail').addEventListener('keydown', (e) => {
  if (!S.scramble) return;
  const d = S.scramble.length;
  const p = Math.round(S.pos);
  let t = null;
  if (e.key === 'ArrowRight') t = e.shiftKey ? d : p + 1;
  if (e.key === 'ArrowLeft') t = e.shiftKey ? 0 : p - 1;
  if (e.key === 'Home') t = 0;
  if (e.key === 'End') t = d;
  if (e.key === 'PageUp') t = p + 5;
  if (e.key === 'PageDown') t = p - 5;
  if (t == null) return;
  e.preventDefault();
  e.stopPropagation();
  seek(Math.max(0, Math.min(d, t)), Math.abs(t - p) > 1 ? 400 : 240);
});

document.addEventListener('keydown', (e) => {
  if (aboutOn() && e.key === 'Escape') { leaveAbout(); return; }
  if (pageOn()) return;
  const typing = e.target.closest?.('input, textarea, [contenteditable]');
  if (e.key === 'Escape') {
    if (!changeMenu.hidden) closeChange({ refocus: true });
    else if (!pop.hidden) closePopover();
    else if (openDrawer) toggleDrawer(null);
    else if (typing) e.target.blur();
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('.net') && /^[0-6 ]$|^Arrow|^Enter$/.test(e.key)) return;
  if (e.target.closest?.('button, summary, [role=menu], [role=slider]') && (e.key === ' ' || e.key === 'Enter')) return;
  if (changeMenu.contains(e.target) && e.key.startsWith('Arrow')) return;
  const k = e.key;
  const d = S.scramble?.length ?? 0;
  const p = Math.round(S.pos);
  const always = {
    ArrowRight: () => seek(Math.min(d, e.shiftKey ? d : p + 1)),
    ArrowLeft: () => seek(Math.max(0, e.shiftKey ? 0 : p - 1)),
    Home: () => seek(0, 400), End: () => seek(d, 400),
    ' ': () => play(),
  };
  // single-character shortcuts can be switched off (WCAG 2.1.4)
  const single = {
    '/': () => field.focus(),
    r: another, a: antipode, i: inverse,
    o: () => opposite(1), O: () => opposite(-1),
    s: () => twin(1), S: () => twin(-1),
    n: () => near(1), N: () => near(-1),
    l: () => toggleDrawer('drawer-lookup'),
    p: () => toggleDrawer('drawer-pattern'),
    c: () => copy(cubeLink(), 'Link copied. It opens this exact cube.'),
    m: cycleSound,
    0: () => scene?.resetView(),
    '?': () => toggleDrawer('drawer-keys'),
  };
  const keysOn = store.get('sob.keys', '1') === '1';
  const fn = always[k] || (keysOn ? single[k] || single[k.toLowerCase?.()] : null);
  if (fn) { e.preventDefault(); fn(); }
});

// ---------- first visit: one line, in the help slot under the field ----------
function seen() { if (S.firstVisit) { S.firstVisit = false; store.set('sob.seen', '1'); } }
function firstVisitLine(kind) {
  const lines = {
    k: 'Someone sent you this cube. Every arrangement of a Rubik’s Cube has its own number; this is one.',
    ink: 'Someone wrote words into this cube. They’re spelled under the number.',
    seed: 'Someone sealed words into this cube. Only they know them.',
    none: 'Every arrangement of a Rubik’s Cube has a permanent number. Type a name to find yours.',
  };
  return lines[kind] || lines.none;
}


// ---------- front page ----------
// A bare address opens a quiet index. Pointing at a link sharpens it, softens the rest, and the
// emblem (the cube drawn as line art) fills a pattern that belongs to that link.
const frontEl = $('front');
function buildEmblem(svg) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = 52, c = Math.cos(Math.PI / 6) * s;
  const faces = [
    { o: [0, -s], a: [c / 3, s / 6], b: [-c / 3, s / 6] },   // top
    { o: [-c, -s / 2], a: [c / 3, s / 6], b: [0, s / 3] },  // left
    { o: [0, 0], a: [c / 3, -s / 6], b: [0, s / 3] },       // right
  ];
  const cells = [];
  faces.forEach(({ o, a, b }, f) => {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p = [o[0] + j * a[0] + i * b[0], o[1] + j * a[1] + i * b[1]];
      const q = [p, [p[0] + a[0], p[1] + a[1]], [p[0] + a[0] + b[0], p[1] + a[1] + b[1]], [p[0] + b[0], p[1] + b[1]]];
      const m = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
      const poly = document.createElementNS(NS, 'polygon');
      poly.setAttribute('points', q.map(([x, y]) => `${(m[0] + (x - m[0]) * 0.78).toFixed(2)},${(m[1] + (y - m[1]) * 0.78).toFixed(2)}`).join(' '));
      poly.setAttribute('class', 'f');
      poly.style.setProperty('--d', `${(f * 9 + i * 3 + j) * 11}ms`);
      svg.appendChild(poly);
      cells.push(poly);
    }
  });
  const rim = document.createElementNS(NS, 'polygon');
  rim.setAttribute('class', 'rim');
  rim.setAttribute('points', [[0, -s], [c, -s / 2], [c, s / 2], [0, s], [-c, s / 2], [-c, -s / 2]].map((v) => v.join(',')).join(' '));
  svg.appendChild(rim);
  return cells;
}
const emblemCells = buildEmblem($('emblem'));
const perFace = (k) => [0, 1, 2].flatMap((f) => k.map((x) => f * 9 + x));
const FRONT_PATTERNS = {
  name: perFace([0, 1, 2, 6, 7, 8]),   // lines of writing
  find: perFace([1, 3, 4, 5, 7]),      // a cross on every face
  patterns: perFace([0, 2, 4, 6, 8]),  // a checkerboard
  farthest: perFace([1, 3, 5, 7]),     // edges only, like the superflip
  about: perFace([4]),                 // just the centres
  sample: perFace([0, 1, 2, 6, 7, 8]),
};
function emblem(go) {
  let on = FRONT_PATTERNS[go] || [];
  if (go === 'random') on = emblemCells.map((_, i) => i).filter(() => Math.random() < 0.5);
  const set = new Set(on);
  emblemCells.forEach((el, i) => el.classList.toggle('on', set.has(i)));
}
function frontOn() { return document.documentElement.dataset.front === 'on'; }
function deskInert(on) { for (const el of document.body.children) if (el !== frontEl && el !== aboutEl && el.tagName !== 'SCRIPT') el.inert = on; }
function showFront() {
  closeChange();
  closePopover();
  if (openDrawer) toggleDrawer(null);
  stopPlay();
  delete document.documentElement.dataset.page;
  document.documentElement.dataset.front = 'on';
  frontEl.classList.remove('leaving');
  deskInert(true);
  emblem(null);
  document.title = 'Scrambles of Babel';
  if (!reduced()) rollDigits($('front-total'), '43,252,003,274,489,856,000');
}
function leaveFront() {
  delete document.documentElement.dataset.front;
  deskInert(false);
  if (!reduced()) {
    frontEl.classList.add('leaving');
    setTimeout(() => frontEl.classList.remove('leaving'), 280);
  }
  relayout();
}
function enter(choice) {
  leaveFront();
  const keep = () => { S.pushNext = true; writeHash(); };
  switch (choice) {
    // focus inside the tap, so phones raise the keyboard; start from the blank page, Solved
    case 'name': field.focus({ preventScroll: true }); go({ address: 0n }, { origin: 'address', push: false }); break;
    case 'sample': location.hash = 'ink=anna'; break;
    case 'random': another(); break;
    case 'find': keep(); toggleDrawer('drawer-lookup'); break;
    case 'patterns': keep(); toggleDrawer('drawer-pattern'); break;
    case 'farthest': antipode(); break;
    case 'about': showAbout(); break;
    default: keep();
  }
}
frontEl.querySelectorAll('[data-go]').forEach((b) => {
  b.addEventListener('pointerenter', () => emblem(b.dataset.go));
  b.addEventListener('focus', () => emblem(b.dataset.go));
  b.addEventListener('click', () => enter(b.dataset.go));
});
frontEl.querySelector('.front-links').addEventListener('pointerleave', () => { if (!frontEl.contains(document.activeElement)) emblem(null); });
frontEl.addEventListener('focusout', (e) => { if (!frontEl.contains(e.relatedTarget)) emblem(null); });

// ---------- About: its own page ----------
const aboutEl = $('about-page');
let aboutTrigger = null;
const aboutEmblem = buildEmblem($('about-emblem'));
function aboutOn() { return document.documentElement.dataset.page === 'about'; }
function pageOn() { return frontOn() || aboutOn(); }
let revealObs = null;
function showAbout({ push = true } = {}) {
  closeChange();
  closePopover();
  if (openDrawer) toggleDrawer(null);
  stopPlay();
  const from = frontOn() ? 'front' : 'desk';
  if (from === 'desk') aboutTrigger = document.activeElement;
  if (push && location.hash !== '#about') history.pushState({ sob: 1, from }, '', '#about');
  if (frontOn()) { delete document.documentElement.dataset.front; if (!reduced()) { frontEl.classList.add('leaving'); setTimeout(() => frontEl.classList.remove('leaving'), 280); } }
  document.documentElement.dataset.page = 'about';
  deskInert(true);
  aboutEl.scrollTop = 0;
  document.title = 'About · Scrambles of Babel';
  aboutEmblem.forEach((el, i) => el.classList.toggle('on', i % 9 === 4));
  const items = [...aboutEl.querySelectorAll('[data-reveal]')];
  revealObs?.disconnect();
  if (reduced() || !('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
  else {
    items.forEach((el) => el.classList.remove('in'));
    revealObs = new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((e, k) => {
        e.target.style.setProperty('--rd', `${Math.min(k, 3) * 80}ms`);
        e.target.classList.add('in');
        revealObs.unobserve(e.target);
      });
    }, { root: aboutEl, threshold: 0.12 });
    items.forEach((el) => revealObs.observe(el));
    // a jump (End, a fling, find-in-page) reveals everything scrolled past at once
    aboutEl.onscroll = () => {
      const vh = aboutEl.clientHeight;
      for (const el of items) if (!el.classList.contains('in') && el.getBoundingClientRect().top < vh) { el.style.setProperty('--rd', '0ms'); el.classList.add('in'); }
    };
    // the first screen never waits on the observer
    requestAnimationFrame(() => {
      const vh = aboutEl.clientHeight;
      items.filter((el) => el.getBoundingClientRect().top < vh).forEach((el, k) => { el.style.setProperty('--rd', `${Math.min(k, 3) * 80}ms`); el.classList.add('in'); });
    });
    rollDigits($('about-total'), '43,252,003,274,489,856,000');
  }
  setTimeout(() => $('about-title').focus({ preventScroll: true }), 40);
}
function hideAbout() {
  delete document.documentElement.dataset.page;
  revealObs?.disconnect();
  if (!frontOn()) deskInert(false);
  relayout();
}
// Back: to wherever the visitor came from; a direct #about link goes back to the front page.
function leaveAbout() {
  if (history.state?.sob) { history.back(); return; }
  history.replaceState(null, '', location.pathname + location.search);
  hideAbout();
  showFront();
}
// Open the archive: the desk, on the cube that was there.
function openArchive() {
  if (history.state?.sob && history.state.from === 'desk') history.back();
  else { hideAbout(); history.pushState(null, '', `#k=${S.address}`); writeHash(); }
  setTimeout(() => {
    const t = aboutTrigger?.isConnected && aboutTrigger.offsetParent ? aboutTrigger : $('coordinate');
    t.focus({ preventScroll: true });
  }, 80);
}
$('about-back').addEventListener('click', leaveAbout);
$('about-open').addEventListener('click', openArchive);
$('about-home').addEventListener('click', () => { hideAbout(); history.pushState(null, '', location.pathname + location.search); showFront(); });

// ---------- boot ----------
let engineReadyResolve;
const engineReady = new Promise((r) => { engineReadyResolve = r; });

function loadFromHash(h) {
  let origin = 'random';
  S.forceSeal = false;
  S.beforeTyping = null;
  unmask();
  if (h?.kind === 'seed') {
    origin = 'seed';
    field.value = h.text;
    S.forceSeal = kindOf(h.text) === 'ink';
    setMode('fp');
    mask();
  } else if (h?.kind === 'ink') {
    origin = 'ink';
    field.value = h.text;
    setMode('ink');
  } else if (field.value) { field.value = ''; setMode('ink'); }
  if (h?.kind === 'moves') origin = 'moves';
  if (h?.kind === 'k') origin = h.sealed ? 'seed' : 'address';
  restStatus();
  return origin;
}

function boot() {
  bindTooltips();
  coord.measure();
  fb.vibe = store.get('sob.vibe', '1') === '1';
  setSound(store.get('sob.sound', 'touch'), { say: false });
  // 1. synchronous first paint: the hash becomes an address and a cube by arithmetic alone
  let h = parseHash();
  if (h?.error === 'range') { toast('That number is past the last shelf. The archive ends at Cube №43,252,003,274,489,855,999.'); h = null; }
  if (h?.error === 'smudged') { toast('That link is smudged. Here is another cube instead.'); h = null; }
  const start = h?.address ?? randomAddress();
  const origin = loadFromHash(h);
  if (h?.mods?.t != null) pendingT = Number(h.mods.t);
  S.origin = origin;
  applyAddress(start, { initial: true, bright: origin === 'ink' });
  showDepth(0, { pending: true });
  S.firstVisit = store.get('sob.seen', '') !== '1';
  if (S.firstVisit) {
    help(firstVisitLine(h?.kind === 'k' || h?.kind === 'moves' ? 'k' : h?.kind || 'none'));
    // a returning visitor is one who has used the page for a while
    setTimeout(seen, 20000);
  } else if (field.value) restHelp();
  if (frontOn()) showFront();
  if (aboutOn()) showAbout({ push: false });
  layoutStage();
  let rz = null;
  const relayoutAll = () => { coord.measure(); layoutStage(); rail.draw?.(); };
  const onResize = () => { relayoutAll(); clearTimeout(rz); rz = setTimeout(relayoutAll, 160); };
  addEventListener('resize', onResize);
  addEventListener('orientationchange', () => setTimeout(relayoutAll, 250));
  if ('ResizeObserver' in window) { let last = 0; new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== last) { last = w; requestAnimationFrame(relayoutAll); } }).observe($('register')); }
  document.fonts?.ready.then(() => { coord.measure(); layoutStage(); });

  // 2. the engine (wasm, in a worker)
  import('./engine-client.js').then((m) => {
    engine = m;
    m.ready.then(() => engineReadyResolve());
  });

  engineReady.then(async () => {
    const n = await engine.call('antipode_count');
    S.antiCount = n; updateAnti();
    const list = await Promise.all(Array.from({ length: n }, (_, i) => engine.call('antipode', i)));
    ANTIPODE_SET = new Set(list.filter((e) => e && !e.error).map((e) => String(e.address)));
    if (ANTIPODE_SET.has(String(S.address)) && !S.antipode && S.scramble) { S.antipode = true; showDepth(S.scramble.length); }
  });

  // 3. the plate (three.js)
  import('./scene.js').then(({ CubeScene, webglAvailable, EASE }) => {
    easeTurn = EASE.turn;
    if (!webglAvailable()) return fallback2D();
    scene = new CubeScene($('stage'));
    scene.setTheme(document.documentElement.dataset.theme);
    if (document.documentElement.dataset.letters === 'on') scene.setLetters(true);
    scene.setFacelets(S.facelets);
    scene.onFirstFrame = () => $('stage').classList.add('ready');
    scene.onTap = () => { if (openDrawer) toggleDrawer(null); };
    layoutStage();
    lkNet = new NetPainter($('lk-net'), { onChange: stickersChanged, onFace: onPaintFace, onRefuse: refuseSticker });
    ptNet = new NetPainter($('pt-net'), { allowUnexposed: true, onChange: patternChanged, onFace: onPaintFace, onRefuse: refuseSticker });
    go({ address: start, entry: engineReady.then(() => engine.call('at_address', String(start))) }, { origin, initial: true, fromField: true, bright: origin === 'ink', revealInk: origin === 'ink' }).then(() => {
      if (h?.kind === 'p') { toggleDrawer('drawer-pattern'); ptNet.set([...h.pattern].map((ch) => 'URFDLB'.indexOf(ch.toUpperCase()))); patternChanged(); }
    });
    S.address = start;
  }).catch((err) => { console.error(err); fallback2D(); });

  // Back and Forward walk between cubes
  addEventListener('popstate', () => {
    if (location.hash === '#about') { showAbout({ push: false }); return; }
    if (aboutOn()) hideAbout();
    if (!location.hash) { showFront(); return; }
    if (frontOn()) leaveFront();
    const n = parseHash();
    if (!n) return;
    if (n.error) {
      toast(n.error === 'range' ? 'That number is past the last shelf. The archive ends at Cube №43,252,003,274,489,855,999.' : 'That link is smudged. Here is the cube you were on.');
      history.replaceState(null, '', `#k=${S.address}`);
      return;
    }
    if (n.kind === 'p') {
      const vals = [...n.pattern].map((ch) => 'URFDLB'.indexOf(ch.toUpperCase()));
      history.replaceState(null, '', `#k=${S.address}`);
      if (vals.length !== 54) { toast('That pattern link is smudged.'); return; }
      if (openDrawer?.id !== 'drawer-pattern') toggleDrawer('drawer-pattern');
      ptNet.set(vals);
      patternChanged();
      return;
    }
    if (n.address === S.address && !(n.kind === 'k' && n.sealed !== (S.origin === 'seed'))) { writeHash(); return; }
    const o = loadFromHash(n);
    restHelp();
    go({ address: n.address }, { origin: o, fromField: true, push: false, bright: o === 'ink' });
  });

  if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('sw.js').catch(() => {});
}

function fallback2D() {
  const host = document.createElement('div');
  host.className = 'fallback';
  document.body.appendChild(host);
  const net = new NetPainter(host, { readOnly: true });
  net.set(S.facelets);
  const p = document.createElement('p');
  p.className = 'voice muted';
  p.textContent = 'This browser cannot draw the cube in three dimensions. The number still holds.';
  host.appendChild(p);
  lkNet = new NetPainter($('lk-net'), { onChange: stickersChanged, onRefuse: refuseSticker });
  ptNet = new NetPainter($('pt-net'), { allowUnexposed: true, onChange: patternChanged, onRefuse: refuseSticker });
  engineReady.then(() => engine.call('at_address', String(S.address))).then((e) => { adoptEntry(e, {}); S.pos = S.scramble.length; rail.setPos(S.pos, { silent: true }); });
  rail.onScrub = (pp) => { S.pos = pp; net.set(S.path[Math.round(pp)]); };
}

boot();
