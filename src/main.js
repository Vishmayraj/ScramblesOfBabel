// Scrambles of Babel: the desk.
// First paint is synchronous: the hash is turned into an address and a cube by arithmetic before
// three.js or the wasm engine load (DESIGN.md › Zero-layout-shift contract).

import { solved, applyMoves, parseMoves, MOVE_NAMES } from './engine/cube.js';
import { N, parseAddress, addressToState, stateToAddress, formatAddress } from './engine/rank.js';
import { toFaceletArray, fromFacelets, SYMMETRIES } from './engine/facelets.js';
import { fingerprint, inscribe, readInscription, normaliseInscription, isInscribable, INSCRIPTION_LIMIT, MAX_INSCRIPTION } from './engine/text.js';
import { Coordinate, Rail, Feedback, decode, toast, bindTooltips, pad20, groupDigits, prettyMove } from './ui.js';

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
  mode: 'fp',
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
  if (!h) return null;
  const params = new URLSearchParams(h.replace(/\+/g, '%2B'));
  const mods = { t: params.get('t'), tw: params.get('tw'), inv: params.get('inv') };
  try {
    if (params.has('k')) {
      const a = parseAddress(params.get('k'));
      if (a == null) return { error: 'range' };
      return { kind: 'k', address: a, mods };
    }
    if (params.has('seed')) return { kind: 'seed', text: params.get('seed'), address: fingerprint(params.get('seed')), mods };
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

let writingHash = false;
function writeHash() {
  let h;
  const fieldText = $('field').value;
  if (S.origin === 'seed' && S.mode === 'fp' && fieldText && fingerprint(fieldText) === S.address) h = `seed=${encodeURIComponent(fieldText)}`;
  else if (S.origin === 'ink' && S.mode === 'ink' && inscribeSafe(fieldText) === S.address) h = `ink=${encodeURIComponent(fieldText)}`;
  else h = `k=${S.address}`;
  if (S.scramble && !S.building && Math.round(S.pos) !== S.scramble.length) h += `&t=${Math.round(S.pos)}`;
  writingHash = true;
  history.replaceState(null, '', `#${h}`);
  setTimeout(() => { writingHash = false; });
  document.title = `Cube №${formatAddress(S.address)} · Scrambles of Babel`;
}
function inscribeSafe(t) { try { return inscribe(t); } catch { return -1n; } }

// ---------- register ----------
function showInscription(addr, { pace = 'ambient', bright = false } = {}) {
  const el = $('ink');
  const label = $('ink-label');
  el.classList.remove('none');
  if (addr > INSCRIPTION_LIMIT) {
    clearInterval(el._timer);
    label.textContent = 'Uninscribed';
    el.classList.add('none');
    el.classList.remove('bright');
    el.textContent = 'This number is too large to spell in thirteen letters.';
    el.removeAttribute('data-tip');
    return;
  }
  label.textContent = 'Inscribed';
  const text = readInscription(addr);
  el.dataset.tip = addr === 0n ? 'The empty inscription. Solved is the blank page.'
    : `Every address up to Cube №${formatAddress(INSCRIPTION_LIMIT)} spells something in thirteen letters or fewer. Most of it is nonsense, as in any honest library.`;
  decode(el, text, {
    pace, bright,
    onLock: pace === 'reveal' ? () => fb.letter() : null,
    onDone: pace === 'reveal' ? () => { fb.thunk(); fb.vibrate([10, 30, 10]); } : null,
  });
}

function showDepth(d, { pending = false } = {}) {
  $('depth-n').textContent = pending ? `${FIGSP}·` : String(d).padStart(2, FIGSP);
  // "Depth" only where it is proven (antipodes, Solved); otherwise it is the length of the path home
  $('depth-label').textContent = S.antipode || d === 0 ? 'Depth' : 'Path';
  const el = $('depth');
  el.dataset.tip = pending ? 'Finding the way home…'
    : d === 0 ? 'Solved. Cube №0 is where the shelves begin.'
    : S.antipode ? 'An antipode: as far from Solved as anything can be. Twenty turns, proven.'
    : `A way home in ${d} turns. No cube is more than 20 from Solved, and only antipodes need all 20.`;
}

function describeCube() {
  const f = S.facelets;
  const words = (face) => f.slice(face * 9, face * 9 + 9).map((c) => COLOR_WORDS[c] || 'unknown').join(', ');
  return { short: `Cube ${formatAddress(S.address)}, depth ${S.scramble ? S.scramble.length : 'unknown'}. Up face: ${words(0)}. Front face: ${words(2)}.`, full: ['Up', 'Right', 'Front', 'Down', 'Left', 'Back'].map((n, i) => `${n}: ${words(i)}.`).join(' ') };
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
    if (dir > 0) await scene.animateMove(m, after, { duration: each, settle: false, onLand: () => fb.click(0.6) });
    else await scene.animateMove(m - (m % 3) + (2 - (m % 3)), after, { duration: each, settle: false, onLand: () => fb.click(0.6) });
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
  let p = Math.round(S.pos);
  const d = S.scramble.length;
  const dir = p >= d ? -1 : 1;
  const token = ++S.seekToken;
  while (S.playing && token === S.seekToken && (dir > 0 ? p < d : p > 0)) {
    const k = dir > 0 ? p : p - 1;
    const m = S.scramble[k];
    const mv = dir > 0 ? m : m - (m % 3) + (2 - (m % 3));
    const after = S.path[p + dir];
    await scene.animateMove(mv, after, { duration: reduced() ? 0 : (mv % 3 === 1 ? 340 : 300), onLand: () => (mv % 3 === 1 ? fb.click() : fb.click()) });
    p += dir;
    S.pos = p;
    rail.setPos(p, { silent: true });
    await sleep(reduced() ? 700 : 120);
  }
  S.playing = false;
  writeHash();
}
function stopPlay() { S.playing = false; S.seekToken++; }

// ---------- navigation: the Build ----------
// `source` is either { address } (the entry is fetched) or a promise of an engine entry.
async function go(source, { origin = 'random', prelude = null, bright = false, revealInk = false, keepTwin = false, keepInverse = false, initial = false, riffle = false } = {}) {
  const token = ++S.token;
  S.building = true;
  stopPlay();
  closePopover();
  if (!keepTwin) { S.twinIndex = 0; S.twinBase = null; updateTwin(); }
  if (!keepInverse) { S.inverted = false; S.invertBase = null; $('inverse').setAttribute('aria-pressed', 'false'); }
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

  if (!entryP && !engine) { await engineReady; entryP = engine.call('at_address', String(address)); }
  let entry = null;
  const got = entryP.then((e) => (entry = e)).catch((err) => { entry = { error: err.message }; });
  await lift;
  if (token !== S.token) return;
  await Promise.race([got, sleep(initial ? 1200 : 1200)]);
  if (token !== S.token) return;

  if (entry?.error) { toast('That cube could not be found. Here is another.'); return go({ address: randomAddress() }); }

  if (!entry && address == null) await got;
  if (token !== S.token) return;
  if (entry?.error) { toast('That cube could not be found. Here is another.'); return go({ address: randomAddress() }); }
  if (!entry) {
    // solver is slow: show the final cube now, fill the rail when it arrives
    const finalFaces = facesOf(address);
    S.facelets = finalFaces;
    scene?.setFacelets(finalFaces);
    scene?.lift(1, 220, (x) => x);
    await got;
    if (token !== S.token || entry?.error) return;
    adoptEntry(entry, { bright, revealInk, initial: true });
    S.pos = S.scramble.length;
    rail.setPos(S.pos, { silent: true });
    land(token);
    return;
  }
  if (address == null) applyAddress(BigInt(entry.address), { bright, revealInk });
  adoptEntry(entry, { bright, revealInk, skipAddress: true });

  if (!scene) return;
  if (riffle) {
    S.pos = S.scramble.length;
    rail.setPos(S.pos, { silent: true });
    await scene.flipTo(S.facelets, { duration: 160, stagger: 4, order: RIFFLE_ORDER });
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
    const slow = initial;
    for (let k = 0; k < S.scramble.length; k++) {
      if (token !== S.token) return;
      const m = S.scramble[k];
      const dur = (m % 3 === 1 ? 75 : 55) * (slow ? 2 : 1);
      const pitch = 2 ** ((k * 12) / 1200);
      await scene.animateMove(m, S.path[k + 1], { duration: dur, settle: k === S.scramble.length - 1, onLand: () => fb.click(0.55, pitch) });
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

function applyAddress(address, { bright, revealInk, initial } = {}) {
  S.address = BigInt(address);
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
  showDepth(scramble.length);
  writeHash();
}

function land(token, { quiet = false } = {}) {
  if (token !== S.token) return;
  S.building = false;
  scene?.lift(1, 220, (x) => x);
  if (!quiet) {
    fb.thunk();
    fb.vibrate(S.antipode ? [18, 60, 18, 60, 40] : [10, 40, 18]);
  } else fb.vibrate([6]);
  reseedGrain();
  $('stage').setAttribute('aria-label', describeCube().short);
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

// ---------- actions ----------
const RIFFLE_ORDER = [...[0, 4, 2, 1, 5, 3].flatMap((f) => Array.from({ length: 9 }, (_, i) => f * 9 + i))];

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
  const p = engine.call('inverse', String(S.address));
  $('inverse').setAttribute('aria-pressed', String(!wasInverted));
  await go(p, { origin: wasInverted ? S.origin : 'inverse', keepInverse: true, keepTwin: false });
  S.inverted = !wasInverted;
  S.invertBase = S.inverted ? base : null;
  $('inverse').setAttribute('aria-pressed', String(S.inverted));
}

function matMul(a, b) { return a.map((r, i) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])); }
function transpose(a) { return [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[j][i])); }
function symIndex(M) { return SYMMETRIES.findIndex((s) => s.matrix.every((r, i) => r.every((v, j) => v === M[i][j]))); }

async function twin(step = 1) {
  await engineReady;
  if (S.twinBase == null) { S.twinBase = S.address; S.twinIndex = 0; }
  const from = S.twinIndex;
  const to = (from + step + 48) % 48;
  const token = ++S.token;
  stopPlay();
  const entry = await engine.call('twin', String(S.twinBase), to);
  if (token !== S.token) return;
  S.twinIndex = to;
  updateTwin();
  S.origin = 'twin';
  S.antipode = false;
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
  $('twin-n').textContent = `${String(S.twinIndex + 1).padStart(2, '0')} / 48`;
}

// ---------- the field: two nibs ----------
const field = $('field');
const fieldBox = $('field-box');
let slotAdvance = 18 * 0.72;
function measureSlots() {
  const c = document.createElement('canvas').getContext('2d');
  c.font = `400 18px 'Martian Mono'`;
  slotAdvance = c.measureText('0').width + 18 * 0.12;
  document.documentElement.style.setProperty('--slot', `${slotAdvance}px`);
  $('slots').innerHTML = Array.from({ length: 13 }, (_, i) => `<span style="left:${i * slotAdvance}px;width:${slotAdvance - 3}px"></span>`).join('');
  drawSlots();
}
function drawSlots() {
  const v = field.value;
  $('slots').querySelectorAll('span').forEach((s, i) => {
    s.classList.toggle('filled', i < v.length);
    s.classList.toggle('edge', i < v.length && v[i] === ' ' && (i === 0 || i === v.length - 1));
  });
}
function flashSlot(i) {
  const s = $('slots').children[Math.min(12, i)];
  if (!s) return;
  s.classList.add('flash');
  setTimeout(() => s.classList.remove('flash'), 160);
}
let statusTimer = null;
function status(html, ms = 2400) {
  const el = $('mode-status');
  clearTimeout(statusTimer);
  el.innerHTML = html;
  if (ms) statusTimer = setTimeout(restStatus, ms);
}
function restStatus() {
  const el = $('mode-status');
  if (S.mode === 'fp') el.innerHTML = '<i data-tip="Looking this cube up gives its number, never your words.">one-way</i>';
  else {
    const n = [...field.value].length;
    el.innerHTML = `<span class="fig ${n === 13 ? 'on' : ''}"><span class="on">${String(n).padStart(2, '0')}</span> / 13</span>`;
  }
}

function setMode(mode, { rebuild = true } = {}) {
  if (mode === S.mode) return;
  S.mode = mode;
  $('mode-fp').setAttribute('aria-checked', String(mode === 'fp'));
  $('mode-ink').setAttribute('aria-checked', String(mode === 'ink'));
  fieldBox.classList.toggle('ink-mode', mode === 'ink');
  field.placeholder = mode === 'fp' ? 'Type anything. It is sealed, one-way.' : 'Write up to 13 letters. They can be read back.';
  if (mode === 'ink') {
    field.type = 'text';
    $('hide').hidden = true;
    const before = field.value;
    const kept = [...normaliseInscription(before)].filter(isInscribable).slice(0, 13).join('');
    const dropped = [...before].length - [...kept].length;
    field.value = kept;
    drawSlots();
    restStatus();
    if (dropped > 0) status(`<i>Inscriptions keep a–z, space and . , ' ! ? only. ${dropped} character${dropped > 1 ? 's' : ''} left out.</i>`);
  } else {
    restStatus();
    updateHide();
  }
  if (rebuild && field.value) submitField(true);
}

let debounce = null;
function submitField(now = false) {
  clearTimeout(debounce);
  const run = () => {
    const text = field.value;
    if (S.mode === 'fp') {
      if (!text) { if (S.beforeTyping != null) go({ address: S.beforeTyping }, { origin: 'random' }); return; }
      if (S.beforeTyping == null) S.beforeTyping = S.address;
      const a = fingerprint(text);
      if (a === S.address && S.origin === 'seed') return;
      go({ address: a }, { origin: 'seed' });
      status(`<i>Sealed. ${[...text].length} character${[...text].length === 1 ? '' : 's'}.</i>`);
    } else {
      if (!text) {
        if (S.inkTyped) { go({ address: 0n }, { origin: 'ink', bright: true }); status('<i>The empty inscription is Cube №0. Solved is the blank page.</i>', 3000); }
        return;
      }
      S.inkTyped = true;
      const a = inscribeSafe(text);
      if (a < 0n || (a === S.address && S.origin === 'ink')) return;
      go({ address: a }, { origin: 'ink', bright: true });
    }
  };
  if (now) run();
  else debounce = setTimeout(run, 320);
}

field.addEventListener('beforeinput', (e) => {
  if (S.mode !== 'ink' || !e.data || e.inputType.startsWith('delete')) return;
  const incoming = normaliseInscription(e.data);
  const sel = field.selectionEnd - field.selectionStart;
  const room = MAX_INSCRIPTION - [...field.value].length + sel;
  const ok = [...incoming].filter(isInscribable);
  if (ok.length !== [...incoming].length || ok.length > room || incoming !== e.data) {
    e.preventDefault();
    const accepted = ok.slice(0, Math.max(0, room)).join('');
    if (accepted) {
      const s = field.selectionStart, en = field.selectionEnd;
      field.value = field.value.slice(0, s) + accepted + field.value.slice(en);
      field.setSelectionRange(s + accepted.length, s + accepted.length);
      field.dispatchEvent(new Event('input'));
    }
    const pos = field.selectionStart;
    if (e.inputType === 'insertFromPaste') {
      const left = [...incoming].length - accepted.length;
      if (left > 0) status(`<i>Thirteen is all a cube can carry. ${left} character${left > 1 ? 's were' : ' was'} left out.</i>`);
    } else if (ok.length !== [...incoming].length) { flashSlot(pos); status("<i>a–z, space and . , ' ! ? only</i>"); }
    else if (ok.length > room) { flashSlot(12); status('<i>Thirteen is all a cube can carry.</i>'); }
  }
});
field.addEventListener('input', () => {
  if (S.mode === 'ink') { drawSlots(); restStatus(); }
  updateHide();
  submitField();
});
field.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); submitField(true); }
  if (e.key === 'Escape') field.blur();
});
let firstFocus = true;
field.addEventListener('focus', () => {
  if (firstFocus) { firstFocus = false; status('<i>Worked out on this device. Nothing you type leaves it.</i>', 3000); }
});
function updateHide() {
  const show = S.mode === 'fp' && field.value.length > 0;
  $('hide').hidden = !show;
  $('hide').textContent = field.type === 'password' ? 'Show' : 'Hide';
}
$('hide').addEventListener('click', () => {
  field.type = field.type === 'password' ? 'text' : 'password';
  updateHide();
});
$('mode-fp').addEventListener('click', () => setMode('fp'));
$('mode-ink').addEventListener('click', () => setMode('ink'));
$('mode-fp').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { setMode('ink'); $('mode-ink').focus(); } });
$('mode-ink').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { setMode('fp'); $('mode-fp').focus(); } });
$('ink').addEventListener('click', () => {
  if (S.address > INSCRIPTION_LIMIT) return;
  setMode('ink', { rebuild: false });
  field.value = readInscription(S.address);
  drawSlots();
  restStatus();
  S.origin = 'ink';
  $('ink').classList.add('bright');
  field.focus();
  writeHash();
});

// ---------- drawers ----------
let openDrawer = null;
function layoutStage() {
  const w = innerWidth, h = innerHeight;
  const mobile = w < 700;
  const reg = $('register').getBoundingClientRect();
  const top = mobile ? 48 : 56;
  let cx = 0.5, cy, diag;
  if (h < 500 && w > h) { cx = 0.25; cy = 0.5; diag = 0.7; }
  else if (mobile) {
    const stageH = Math.max(280, reg.top - top);
    cy = (top + stageH / 2) / h;
    diag = Math.min(0.78 * w, stageH * 0.86) / h;
  } else {
    cy = (top + reg.top) / 2 / h;
    diag = Math.min(0.46, ((reg.top - top) * 0.92) / h);
  }
  let shift = 0;
  if (openDrawer && !reduced()) {
    if (mobile) { cy = 0.36 * 0.5 + 0.02; diag = Math.min(diag, 0.3) * 0.82 / 0.82; }
    else {
      shift = -Math.min(210, Math.max(0, (w - 880) / 2 + 210 - 32));
      cx = Math.max(0.2, (w - 420) / 2 / w);
    }
  }
  document.documentElement.style.setProperty('--stage-shift', `${shift}px`);
  document.documentElement.style.setProperty('--toast-bottom', `${h - reg.top + 16}px`);
  scene?.place({ cx, cy, diag }, scene && scene.placed ? 380 : 0);
  if (scene) scene.placed = true;
}
function toggleDrawer(id) {
  const target = id ? $(id) : null;
  if (openDrawer && openDrawer !== target) {
    openDrawer.classList.remove('open');
    const d = openDrawer;
    setTimeout(() => { if (!d.classList.contains('open')) d.hidden = true; }, 260);
    onDrawerClose(d.id);
  }
  if (!target || openDrawer === target) {
    if (openDrawer === target && target) { target.classList.remove('open'); setTimeout(() => { if (!target.classList.contains('open')) target.hidden = true; }, 260); onDrawerClose(target.id); }
    openDrawer = null;
    layoutStage();
    drawerTrigger?.focus?.();
    return;
  }
  drawerTrigger = document.activeElement;
  target.hidden = false;
  void target.offsetHeight;
  target.classList.add('open');
  openDrawer = target;
  const sum = target.querySelector('.sheet-summary');
  if (sum) sum.textContent = `№…${groupDigits(S.address.toString()).slice(-11)} · Depth ${S.scramble ? S.scramble.length : '·'}/20`;
  layoutStage();
  onDrawerOpen(target.id);
  setTimeout(() => target.querySelector('textarea, .net, button.close')?.focus(), 50);
}
let drawerTrigger = null;
document.querySelectorAll('.drawer .close').forEach((b) => b.addEventListener('click', () => toggleDrawer(null)));
// mobile sheet: drag down to dismiss
document.querySelectorAll('.drawer').forEach((d) => {
  let y0 = null;
  d.addEventListener('pointerdown', (e) => { if (innerWidth < 700 && e.clientY - d.getBoundingClientRect().top < 28) { y0 = e.clientY; d.setPointerCapture(e.pointerId); } });
  d.addEventListener('pointermove', (e) => { if (y0 != null) d.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  d.addEventListener('pointerup', (e) => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; d.style.transform = ''; if (dy > 80) toggleDrawer(null); });
});

function onDrawerOpen(id) {
  if (id === 'drawer-lookup') { lookupMode(lkMode); }
  if (id === 'drawer-pattern') { S.painting = true; scene?.clearTurn(); scene?.setFacelets(ptNet.values); patternChanged(); }
}
function onDrawerClose(id) {
  if (id === 'drawer-lookup' || id === 'drawer-pattern') {
    S.painting = false;
    scene?.highlight([]);
    if (scene) showAt(S.pos);
  }
}

// --- Look up ---
let lkMode = 'moves';
let lookupEntry = null;
let lkNet = null, ptNet = null;
function lookupMode(mode) {
  lkMode = mode;
  $('lk-moves-tab').setAttribute('aria-selected', String(mode === 'moves'));
  $('lk-stickers-tab').setAttribute('aria-selected', String(mode === 'stickers'));
  $('lk-moves').hidden = mode !== 'moves';
  $('lk-stickers').hidden = mode !== 'stickers';
  S.painting = mode === 'stickers' && openDrawer?.id === 'drawer-lookup';
  if (S.painting) {
    if (!lkNet.touched) { lkNet.set(S.facelets); lkNet.touched = true; }
    scene?.clearTurn(); scene?.setFacelets(lkNet.values); stickersChanged();
  }
  else { scene?.highlight([]); if (scene && openDrawer) showAt(S.pos); movesChanged(); }
}
$('lk-moves-tab').addEventListener('click', () => lookupMode('moves'));
$('lk-stickers-tab').addEventListener('click', () => lookupMode('stickers'));

function clearReveal(msg) {
  lookupEntry = null;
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
  $('reveal-depth').innerHTML = `Path ${FIGSP}· / 20`;
  const inkEl = $('reveal-ink');
  inkEl.classList.remove('none');
  if (address > INSCRIPTION_LIMIT) { inkEl.classList.add('none'); inkEl.textContent = 'It carries no inscription.'; }
  else decode(inkEl, readInscription(address), { pace: 'reveal', bright: true, onLock: () => fb.letter(), onDone: () => { fb.thunk(); fb.vibrate([10, 30, 10]); } });
  $('guess').hidden = true;
  $('guess-status').innerHTML = '&nbsp;';
  $('open-cube').disabled = false;
  lookupEntry = { address, promise: entryPromise };
  const e = await entryPromise.catch(() => null);
  if (token !== revealToken || !e || e.error) return;
  $('reveal-depth').innerHTML = `${e.length === 0 ? 'Depth' : 'Path'} ${String(e.length).padStart(2, FIGSP)} <span class="muted">/ 20</span>`;
}
$('guess-btn').addEventListener('click', () => { $('guess').hidden = false; $('guess-input').focus(); });
$('guess-input').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !lookupEntry) return;
  const a = fingerprint(e.target.value);
  const st = $('guess-status');
  if (a === lookupEntry.address) { st.className = 'status voice on'; st.textContent = 'That is the phrase. It lands on this exact cube.'; fb.thunk(); fb.vibrate([10, 40, 18]); }
  else { st.className = 'status voice'; st.textContent = `Not this one. That phrase lives at Cube №…${groupDigits(a.toString()).slice(-7)}.`; }
});
$('open-cube').addEventListener('click', () => {
  if (!lookupEntry) return;
  const { address, promise } = lookupEntry;
  toggleDrawer(null);
  go(promise, { origin: 'lookup', bright: true, revealInk: true });
  void address;
});

function movesChanged() {
  const text = $('moves-input').value;
  const st = $('moves-status');
  try {
    const moves = parseMoves(text);
    const a = stateToAddress(applyMoves(solved(), moves));
    st.className = 'status voice';
    if (!moves.length) { st.textContent = 'An empty sequence is Solved. Cube №0 sits at the start of nothing in particular.'; }
    else st.innerHTML = 'Found.';
    reveal(a, engineReady.then(() => engine.call('from_moves', moves.map((m) => MOVE_NAMES[m]).join(' '))));
  } catch (err) {
    const bad = (err.message.match(/“(.*)”/) || [])[1] || '';
    st.className = 'status voice';
    st.innerHTML = `“<span class="bad">${escapeHtml(bad.slice(0, 1))}</span>” isn’t a face. Use U D L R F B, with ′ or 2.`;
    clearReveal('The address appears when the cube is complete.');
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
    const names = ['White', 'Red', 'Green', 'Yellow', 'Orange', 'Blue'];
    st.className = 'status voice';
    st.innerHTML = [0, 3, 2, 5, 1, 4].map((c) => `<span class="${counts[c] !== 9 ? 'on' : ''}">${names[c]} ${counts[c]}</span>`).join(' · ') + '.';
    clearReveal('The address appears when the cube is complete.');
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
    clearReveal('The address appears when the cube is complete.');
  }
}
function friendlyError(err, counts) {
  const names = ['white', 'red', 'green', 'yellow', 'orange', 'blue'];
  switch (err.code) {
    case 'COUNT': {
      const over = counts.map((n, c) => [n, c]).filter(([n]) => n > 9).map(([n, c]) => `${n} ${names[c]}`);
      const under = counts.map((n, c) => [n, c]).filter(([n]) => n < 9).map(([n, c]) => `${n} ${names[c]}`);
      return `Nine of each sticker, no more. This net holds ${[...over, ...under].join(' and ')}.`;
    }
    case 'CORNER': case 'EDGE': {
      const cols = [...new Set(err.stickers.map((i) => names[lkNet.values[i]]))];
      return `A${err.code === 'CORNER' ? ' corner' : 'n edge'} shows ${cols.join(' and ')} together. No such piece was ever made.`;
    }
    case 'CORNER_SET': case 'EDGE_SET': return 'Two pieces here are the same piece. Every piece exists once.';
    case 'TWIST': return 'One corner is twisted in place. No sequence of turns makes this cube; it is not in the archive.';
    case 'FLIP': return 'One edge is flipped. Someone has taken this cube apart.';
    case 'PARITY': return 'Two pieces are swapped. Only a screwdriver gets here; the archive does not.';
    default: return err.message;
  }
}
$('lk-clear').addEventListener('click', () => lkNet.clear());
$('lk-current').addEventListener('click', () => { lkNet.set(S.facelets); stickersChanged(); });

// --- Pattern ---
let ptMatch = 0n, ptCount = 0n, ptString = '';
function patternChanged(values, changed) {
  const v = ptNet.values;
  if (scene && S.painting) { if (changed != null) scene.paint(changed, v[changed]); else scene.setFacelets(v); }
  ptString = ptNet.string();
  $('stepper').hidden = true;
  $('pattern-addr').innerHTML = '&nbsp;';
  const painted = v.filter((c, i) => c < 6 && i % 9 !== 4).length;
  const st = $('pattern-status');
  if (!painted) { st.textContent = 'Nothing painted yet. Every cube matches an empty pattern. Try a cross on top.'; $('pattern-count').innerHTML = '&nbsp;'; return; }
  clearTimeout(patternChanged.t);
  patternChanged.t = setTimeout(async () => {
    await engineReady;
    const r = await engine.call('pattern_count', ptString);
    if (ptNet.string() !== ptString) return;
    if (r.error) {
      st.textContent = r.error === 'CORNER' || r.error === 'EDGE' ? 'No cube in the archive wears this pattern. Look for an impossible piece.' : `No cube in the archive wears this pattern. ${r.message}`;
      $('pattern-count').innerHTML = '&nbsp;';
      $('find-match').disabled = true;
      fb.vibrate([30, 50, 30]);
      return;
    }
    $('find-match').disabled = false;
    ptCount = BigInt(r.count);
    st.textContent = `${painted} sticker${painted > 1 ? 's' : ''} painted.`;
    $('pattern-count').textContent = `${sci(ptCount)} ${ptCount === 1n ? 'cube wears' : 'cubes share'} this pattern`;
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
  if (r.error) { st.textContent = 'No cube in the archive wears this pattern. Look for an impossible piece.'; fb.refusal(); return; }
  ptMatch = BigInt(r.match);
  ptCount = BigInt(r.count);
  $('stepper').hidden = false;
  $('pt-index').textContent = `Match ${String(ptMatch + 1n).padStart(6, '0')}`;
  $('pattern-addr').textContent = `Cube №${groupDigits(r.address)}`;
  st.textContent = `Match ${groupDigits((ptMatch + 1n).toString())} of ${groupDigits(ptCount.toString())}.`;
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
const pop = $('share-pop');
function openPopover(anchor) {
  if (!pop.hidden) { closePopover(); return; }
  $('copy-seed').hidden = !(S.origin === 'seed' && S.mode === 'fp' && field.value);
  $('seed-warn').hidden = $('copy-seed').hidden;
  $('copy-ink').hidden = S.mode !== 'ink';
  $('print-ink-row').hidden = S.mode !== 'ink';
  $('copy-link').textContent = navigator.share && matchMedia('(pointer: coarse)').matches ? 'Share cube link…' : 'Copy cube link';
  pop.hidden = false;
  const r = anchor.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  pop.style.left = `${Math.max(8, Math.min(innerWidth - pr.width - 8, r.right - pr.width))}px`;
  pop.style.top = `${r.top - pr.height - 8}px`;
  requestAnimationFrame(() => pop.classList.add('open'));
  $('copy-link').focus();
}
function closePopover() { pop.classList.remove('open'); pop.hidden = true; $('pop-url').hidden = true; }
function cubeLink() { return `${location.origin}${location.pathname}#k=${S.address}`; }
async function copy(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
    fb.chime();
    fb.vibrate([12]);
    closePopover();
  } catch {
    const u = $('pop-url');
    u.hidden = false;
    u.value = text;
    u.select();
    toast('Copying was blocked. The link is selected; press Ctrl+C.');
  }
}
$('share-btn').addEventListener('click', (e) => openPopover(e.currentTarget));
$('share-top').addEventListener('click', (e) => openPopover(e.currentTarget));
$('copy-link').addEventListener('click', async () => {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ url: cubeLink(), title: `Cube №${formatAddress(S.address)}` }); closePopover(); return; } catch { /* fall through */ }
  }
  copy(cubeLink(), 'Link copied. It opens on exactly this cube.');
});
$('copy-seed').addEventListener('click', () => copy(`${location.origin}${location.pathname}#seed=${encodeURIComponent(field.value)}`, 'Phrase link copied. Anyone can read the phrase in it.'));
$('copy-ink').addEventListener('click', () => copy(`${location.origin}${location.pathname}#ink=${encodeURIComponent(field.value)}`, 'Link copied. It opens on exactly this cube.'));
$('save-story').addEventListener('click', () => saveStory());
document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('#share-btn, #share-top')) closePopover(); });

async function saveStory() {
  if (!scene) return;
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const pool = g.createRadialGradient(540, 780, 0, 540, 780, 1100);
  pool.addColorStop(0, '#1A1B17'); pool.addColorStop(0.62, '#0D0E0C'); pool.addColorStop(1, '#080907');
  g.fillStyle = pool; g.fillRect(0, 0, W, H);
  // the cube, rendered square at the default view
  scene.clearTurn();
  scene.setFacelets(S.facelets);
  const img = new Image();
  img.src = scene.snapshot(1100);
  showAt(S.pos);
  await img.decode();
  g.drawImage(img, 540 - 550, 800 - 550, 1100, 1100);
  await document.fonts.ready;
  g.textAlign = 'center';
  g.fillStyle = '#9A968A';
  g.font = "italic 500 40px 'Source Serif 4'";
  g.fillText('Scrambles of Babel', 540, 200);
  g.textAlign = 'left';
  g.font = "600 30px 'Source Serif 4'";
  g.fillStyle = '#9A968A';
  g.fillText('CUBE №', 96, 1260);
  const digits = pad20(S.address);
  const grouped = groupDigits(digits.replace(/^0+/, '') || '0').padStart(26, ' ');
  const full = [2, 3, 3, 3, 3, 3, 3].reduce((acc, n, i) => { acc.parts.push(digits.slice(acc.at, acc.at + n)); acc.at += n; return acc; }, { parts: [], at: 0 }).parts.join(',');
  void grouped;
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
      g.fillStyle = isLead ? '#67655C' : ch === ',' ? '#9A968A' : '#E8E3D6';
      g.fillText(ch, x, 1300 + size * 0.85 + li * size * 1.05);
      x += g.measureText(ch).width;
      if (ch !== ',') digitIndex++;
    }
  });
  g.font = "400 34px 'Martian Mono'";
  g.fillStyle = '#E8E3D6';
  g.fillText(`Depth ${S.scramble ? S.scramble.length : '–'} / 20`, 96, 1530);
  g.font = "500 26px 'Martian Mono'";
  g.fillStyle = '#9A968A';
  wrap(g, (S.scramble || []).map(prettyMove).join(' '), 96, 1590, 888, 36);
  g.font = "italic 400 32px 'Source Serif 4'";
  g.fillStyle = '#E8E3D6';
  if (S.origin === 'seed') g.fillText('The fingerprint of a phrase. Paint it and find its number.', 96, 1700);
  else if (S.origin === 'ink' || S.mode === 'ink') {
    if ($('print-ink').checked && S.address <= INSCRIPTION_LIMIT) {
      g.font = "600 30px 'Source Serif 4'"; g.fillStyle = '#9A968A'; g.fillText('INSCRIBED', 96, 1700);
      g.font = "400 48px 'Martian Mono'"; g.fillStyle = '#E8E3D6'; g.fillText(`“${readInscription(S.address)}”`, 300, 1704);
    } else g.fillText('This cube carries an inscription. Paint it to read it.', 96, 1700);
  }
  g.font = "400 24px 'Martian Mono'";
  g.fillStyle = '#67655C';
  const link = `${location.host}/#k=${S.address}`;
  g.fillText(link.length > 60 ? `${link.slice(0, 59)}…` : link, 96, 1760);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], `cube-${S.address}.png`, { type: 'image/png' });
  closePopover();
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file] }); return; } catch { /* fall back to download */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Story image saved.');
  fb.chime();
  fb.vibrate([12]);
}
function wrap(g, text, x, y, max, lh) {
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max) { g.fillText(line, x, y); y += lh; line = w; } else line = t;
  }
  if (line) g.fillText(line, x, y);
}
function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

// ---------- sound / about / keys ----------
function cycleSound() {
  const m = fb.cycle();
  const label = m === 'both' ? 'Sound on' : 'Sound off';
  $('sound').textContent = label;
  $('sound-m').textContent = m === 'both' ? 'Sound on' : m === 'touch' ? 'Touch on' : 'Silent';
  toast(m === 'both' ? 'Sound and touch on.' : m === 'touch' ? 'Sound off. Touch on.' : 'Silent.');
}
$('sound').addEventListener('click', cycleSound);
$('sound-m').addEventListener('click', cycleSound);
$('about-btn').addEventListener('click', () => toggleDrawer('drawer-about'));
$('wordmark').addEventListener('click', () => toggleDrawer('drawer-about'));
$('keys-btn').addEventListener('click', () => toggleDrawer('drawer-keys'));
$('describe').addEventListener('click', () => { $('describe-out').textContent = describeCube().full; });
$('another').addEventListener('click', another);
$('antipode').addEventListener('click', antipode);
$('inverse').addEventListener('click', inverse);
$('twin').addEventListener('click', (e) => twin(e.shiftKey ? -1 : 1));
$('lookup-btn').addEventListener('click', () => toggleDrawer('drawer-lookup'));
$('pattern-btn').addEventListener('click', () => toggleDrawer('drawer-pattern'));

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
  const typing = e.target.closest?.('input, textarea, [contenteditable]');
  if (e.key === 'Escape') {
    if (!pop.hidden) closePopover();
    else if (openDrawer) toggleDrawer(null);
    else if (typing) e.target.blur();
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest?.('.net') && /^[0-6 ]$|^Arrow|^Enter$/.test(e.key)) return;
  dismissIntro();
  const k = e.key;
  const d = S.scramble?.length ?? 0;
  const p = Math.round(S.pos);
  const map = {
    ArrowRight: () => seek(Math.min(d, e.shiftKey ? d : p + 1)),
    ArrowLeft: () => seek(Math.max(0, e.shiftKey ? 0 : p - 1)),
    Home: () => seek(0, 400), End: () => seek(d, 400),
    ' ': () => play(),
    '/': () => field.focus(),
    t: () => setMode(S.mode === 'fp' ? 'ink' : 'fp'),
    r: another, a: antipode, i: inverse,
    s: () => twin(1), S: () => twin(-1),
    l: () => toggleDrawer('drawer-lookup'),
    p: () => toggleDrawer('drawer-pattern'),
    c: () => copy(cubeLink(), 'Link copied. It opens on exactly this cube.'),
    m: cycleSound,
    0: () => scene?.resetView(),
    '?': () => toggleDrawer('drawer-keys'),
  };
  const fn = map[k] || map[k.toLowerCase?.()];
  if (fn) { e.preventDefault(); fn(); }
});

// ---------- intro, grain ----------
function dismissIntro() {
  const el = $('intro');
  if (el.hidden || el.classList.contains('gone')) return;
  el.classList.add('gone');
  document.body.classList.remove('intro-on');
  setTimeout(() => { el.hidden = true; }, 600);
}
['pointerdown', 'keydown', 'wheel'].forEach((ev) => addEventListener(ev, dismissIntro, { once: false, passive: true }));
try {
  if (!localStorage.getItem('sob.seen')) {
    $('intro').hidden = false;
    document.body.classList.add('intro-on');
    localStorage.setItem('sob.seen', '1');
  }
} catch { /* storage blocked: no intro */ }

function makeGrain() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='256' height='256' filter='url(%23n)'/></svg>`;
  document.querySelector('.grain').style.backgroundImage = `url("data:image/svg+xml;utf8,${svg}")`;
}
function reseedGrain() {
  if (reduced()) return;
  document.querySelector('.grain').style.backgroundPosition = `${(Math.random() * 256) | 0}px ${(Math.random() * 256) | 0}px`;
}

// ---------- boot ----------
let engineReadyResolve;
const engineReady = new Promise((r) => { engineReadyResolve = r; });

function boot() {
  bindTooltips();
  makeGrain();
  measureSlots();
  restStatus();
  coord.measure();
  // 1. synchronous first paint: the hash becomes an address and a cube by arithmetic alone
  let h = parseHash();
  if (h?.error === 'range') { toast('That address is past the last shelf. The archive ends at Cube №43,252,003,274,489,855,999.'); h = null; }
  if (h?.error === 'smudged') { toast('That link is smudged. Here is another cube instead.'); h = null; }
  const start = h?.address ?? randomAddress();
  let origin = 'random';
  if (h?.kind === 'seed') { origin = 'seed'; field.value = h.text; field.type = 'password'; S.beforeTyping = null; }
  if (h?.kind === 'ink') { setMode('ink', { rebuild: false }); field.value = h.text; S.inkTyped = true; drawSlots(); restStatus(); origin = 'ink'; }
  if (h?.kind === 'moves') origin = 'moves';
  if (h?.kind === 'k') origin = 'address';
  if (h?.mods?.t != null) pendingT = Number(h.mods.t);
  updateHide();
  applyAddress(start, { initial: true, bright: origin === 'ink', revealInk: false });
  S.origin = origin;
  showDepth(0, { pending: true });
  layoutStage();
  addEventListener('resize', layoutStage);
  document.fonts?.ready.then(() => { measureSlots(); coord.measure(); layoutStage(); });

  // 2. the engine (wasm, in a worker)
  import('./engine-client.js').then((m) => {
    engine = m;
    m.ready.then(() => engineReadyResolve());
  });

  // 3. the plate (three.js)
  import('./scene.js').then(({ CubeScene, webglAvailable, EASE }) => {
    easeTurn = EASE.turn;
    if (!webglAvailable()) return fallback2D();
    scene = new CubeScene($('stage'));
    scene.setFacelets(S.facelets);
    scene.onFirstFrame = () => $('stage').classList.add('ready');
    scene.onUserInput = dismissIntro;
    scene.onTap = () => { if (openDrawer) toggleDrawer(null); };
    layoutStage();
    lkNet = new NetPainter($('lk-net'), { onChange: stickersChanged });
    ptNet = new NetPainter($('pt-net'), { allowUnexposed: true, onChange: patternChanged });
    // initial Build: slower, from Solved into the address
    go({ address: start, entry: engineReady.then(() => engine.call('at_address', String(start))) }, { origin, initial: true, bright: origin === 'ink', revealInk: origin === 'ink' }).then(() => {
      if (h?.kind === 'p') { toggleDrawer('drawer-pattern'); ptNet.set([...h.pattern].map((ch) => 'URFDLB'.indexOf(ch.toUpperCase()))); patternChanged(); }
    });
    S.address = start;
  }).catch((err) => { console.error(err); fallback2D(); });

  addEventListener('hashchange', () => {
    if (writingHash) return;
    const n = parseHash();
    if (!n || n.error) return;
    if (n.kind === 'seed') { setMode('fp', { rebuild: false }); field.value = n.text; field.type = 'password'; updateHide(); }
    if (n.kind === 'ink') { setMode('ink', { rebuild: false }); field.value = n.text; S.inkTyped = true; drawSlots(); restStatus(); }
    go({ address: n.address }, { origin: n.kind === 'seed' ? 'seed' : n.kind === 'ink' ? 'ink' : 'address', bright: n.kind === 'ink' });
  });
}
import { NetPainter } from './net.js';

function fallback2D() {
  const host = document.createElement('div');
  host.className = 'fallback';
  document.body.appendChild(host);
  const net = new NetPainter(host, { readOnly: true });
  net.set(S.facelets);
  const p = document.createElement('p');
  p.className = 'voice muted';
  p.textContent = 'This browser cannot draw the cube in three dimensions. The address still holds.';
  host.appendChild(p);
  lkNet = new NetPainter($('lk-net'), { onChange: stickersChanged });
  ptNet = new NetPainter($('pt-net'), { allowUnexposed: true, onChange: patternChanged });
  engineReady.then(() => engine.call('at_address', String(S.address))).then((e) => { adoptEntry(e, {}); S.pos = S.scramble.length; rail.setPos(S.pos, { silent: true }); });
  // the rail steps the net
  const origShow = showAt;
  void origShow;
  rail.onScrub = (p) => { S.pos = p; net.set(S.path[Math.round(p)]); };
}

boot();
