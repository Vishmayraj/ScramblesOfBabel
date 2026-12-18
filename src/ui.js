// Register components: odometer coordinate, inscription decode, the rail, sound & touch, toast, tooltips.
import { ALPHABET } from './engine/text.js';
import { MOVE_NAMES } from './engine/cube.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);
const FIGSP = ' ';

export function pad20(addr) {
  return BigInt(addr).toString().padStart(20, '0');
}
export function groupDigits(s) {
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
export function prettyMove(m) {
  return m == null || !MOVE_NAMES[m] ? '' : MOVE_NAMES[m].replace("'", '′');
}

// ---------- coordinate (odometer) ----------
export class Coordinate {
  constructor(el) {
    this.el = el;
    this.cols = [];
    this.value = null;
    this.two = false;
    this.build();
    addEventListener('resize', () => this.measure());
    document.fonts?.ready.then(() => this.measure());
    el.addEventListener('copy', (e) => {
      e.preventDefault();
      e.clipboardData.setData('text/plain', groupDigits(BigInt(this.value ?? 0).toString()));
    });
  }
  build() {
    this.el.innerHTML = '';
    this.cols = [];
    this.seps = [];
    const lines = this.two ? [document.createElement('div'), document.createElement('div')] : [this.el];
    if (this.two) lines.forEach((l) => { l.className = 'line'; this.el.appendChild(l); });
    // 20 digits grouped 2-3-3-3-3-3-3; mobile splits after the 4th group (14 + 11 chars)
    const groups = [2, 3, 3, 3, 3, 3, 3];
    let digit = 0;
    groups.forEach((g, gi) => {
      const host = this.two && gi >= 4 ? lines[1] : lines[0];
      if (gi > 0 && !(this.two && gi === 4)) {
        const sep = document.createElement('span');
        sep.className = 'sep';
        sep.textContent = ',';
        host.appendChild(sep);
        this.seps.push({ el: sep, before: digit });
      }
      for (let k = 0; k < g; k++, digit++) {
        const col = document.createElement('span');
        col.className = 'col';
        const strip = document.createElement('span');
        strip.className = 'strip';
        col.appendChild(strip);
        host.appendChild(col);
        this.cols.push({ col, strip, digit: 0 });
      }
    });
    this.el.classList.toggle('two', this.two);
    this.cols.forEach((c) => { c.strip.innerHTML = '<span>0</span>'; });
    if (this.value != null) this.set(this.value, { animate: false });
  }
  measure() {
    const columnWidth = this.el.parentElement.getBoundingClientRect().width;
    const two = columnWidth < 560;
    const c = document.createElement('canvas').getContext('2d');
    c.font = `300 100px 'Martian Mono'`;
    const advance = (c.measureText('0').width / 100) || 0.6;
    let size = two ? Math.min(columnWidth < 450 ? 34 : 48, columnWidth / (14 * advance * 0.98)) : Math.min(56, columnWidth / (26 * advance * 0.98));
    this.size = size;
    if (this.cap) size = Math.min(size, this.cap);
    document.documentElement.style.setProperty('--coord-size', `${Math.floor(size)}px`);
    if (two !== this.two) { this.two = two; this.build(); }
  }
  set(addr, { animate = true } = {}) {
    const s = pad20(addr);
    const lead = s.search(/[1-9]/) === -1 ? 20 : s.search(/[1-9]/);
    this.value = BigInt(addr);
    this.el.setAttribute('aria-label', `Cube number ${groupDigits(BigInt(addr).toString())}`);
    const anim = animate && !reduced();
    this.cols.forEach((c, i) => {
      const d = +s[i];
      c.col.classList.toggle('lead', i < lead);
      if (!anim) {
        c.strip.style.transition = 'none';
        c.strip.innerHTML = `<span>${d}</span>`;
        c.strip.style.transform = 'translateY(0)';
        c.digit = d;
        return;
      }
      // spin downward through at least 8 digits, landing on d; right-to-left stagger 18ms
      const from = c.digit;
      let steps = (d - from + 10) % 10;
      while (steps < 8) steps += 10;
      const digits = [];
      for (let k = 0; k <= steps; k++) digits.push((from + k) % 10);
      c.strip.style.transition = 'none';
      c.strip.innerHTML = digits.map((x) => `<span>${x}</span>`).join('');
      c.strip.style.transform = 'translateY(0)';
      void c.strip.offsetHeight;
      const delay = (19 - i) * 9;
      c.strip.style.transition = `transform 380ms var(--ease-roll) ${delay}ms`;
      c.strip.style.transform = `translateY(-${steps}em)`;
      c.digit = d;
      clearTimeout(c.timer);
      c.timer = setTimeout(() => {
        c.strip.style.transition = 'none';
        c.strip.innerHTML = `<span>${d}</span>`;
        c.strip.style.transform = 'translateY(0)';
      }, 400 + delay);
    });
    this.seps.forEach((sp) => sp.el.classList.toggle('lead', sp.before <= lead));
  }
}

// ---------- inscription decode ----------
export function decode(el, text, { pace = 'ambient', bright = false, onLock, onDone } = {}) {
  clearInterval(el._timer);
  const chars = [...text];
  el.classList.toggle('bright', bright);
  const draw = (locked) => {
    const spans = chars.map((ch, i) => {
      const edge = ch === ' ' && (i === 0 || i === chars.length - 1) ? ' edge-space' : '';
      if (i < locked) return `<span class="${edge.trim()}">${esc(ch)}</span>`;
      const r = ALPHABET[(Math.random() * ALPHABET.length) | 0];
      return `<span class="cyc${edge}">${esc(r)}</span>`;
    }).join('');
    el.innerHTML = `<span class="q">“</span>${spans}<span class="q">”</span>`;
  };
  if (reduced() || !chars.length) { draw(chars.length); onDone?.(); return; }
  const [cycle, first, per] = pace === 'reveal' ? [45, 400, 90] : [30, 240, 28];
  const t0 = performance.now();
  let locked = 0;
  draw(0);
  el._timer = setInterval(() => {
    const t = performance.now() - t0;
    const n = Math.min(chars.length, Math.max(0, Math.floor((t - first) / per) + 1));
    while (locked < n) { locked++; onLock?.(locked, chars.length); }
    draw(locked);
    if (locked >= chars.length) { clearInterval(el._timer); onDone?.(); }
  }, cycle);
}
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/ /g, ' ');
}

// ---------- the rail ----------
export class Rail {
  constructor(el, { onScrub, onRelease, onSeek, feedback }) {
    this.el = el;
    this.ticks = $('rail-ticks');
    this.svg = $('rail-svg');
    this.labels = $('rail-labels');
    this.head = $('playhead');
    this.readout = $('readout');
    this.moves = null;
    this.depth = 0;
    this.pos = 0;
    this.onScrub = onScrub;
    this.onRelease = onRelease;
    this.onSeek = onSeek;
    this.feedback = feedback;
    this.ticks.innerHTML = Array.from({ length: 21 }, (_, i) => `<span class="${i % 5 === 0 ? 't5' : ''}" style="left:${(i / 20) * 100}%">${i}</span>`).join('');
    this.labels.innerHTML = Array.from({ length: 20 }, (_, k) => `<span data-k="${k + 1}" style="left:${((k + 0.5) / 20) * 100}%">·</span>`).join('')
      + '<span class="end" data-end="0" style="left:0%">Solved</span><span class="end" data-end="d" style="left:0%">This cube</span>';
    this.mobileReadout = document.getElementById('rail-readout');
    this.bind();
    this.draw();
    addEventListener('resize', () => this.draw());
  }
  setPath(moves) {
    this.moves = moves;
    this.depth = moves ? moves.length : 0;
    this.el.setAttribute('aria-valuemax', String(this.depth));
    const spans = this.labels.querySelectorAll('span[data-k]');
    spans.forEach((s, i) => {
      s.style.opacity = '0';
      const text = moves && i < moves.length ? prettyMove(moves[i]) : '·';
      setTimeout(() => { s.textContent = text; s.style.opacity = '1'; }, 0);
      s.setAttribute('aria-label', moves && i < moves.length ? MOVE_NAMES[moves[i]].replace("'", ' prime') : '');
    });
    this.pos = Math.max(0, Math.min(this.depth || 0, this.pos || 0));
    this.draw();
  }
  setPos(p, { silent = false } = {}) {
    const prev = this.pos;
    this.pos = Math.max(0, Math.min(this.depth, p));
    if (!silent && Math.floor(prev) !== Math.floor(this.pos) || (!silent && Number.isInteger(this.pos) && prev !== this.pos)) {
      // detent crossed
      if (this.dragging) this.feedback?.detent();
    }
    this.draw();
  }
  draw() {
    const w = this.el.clientWidth || 1;
    const d = this.depth;
    const x = (k) => (k / 20) * w;
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--emulsion').trim(), muted = css.getPropertyValue('--muted').trim(), faint = css.getPropertyValue('--faint').trim(), hair = css.getPropertyValue('--hairline').trim();
    const reached = d > 0 ? `<line x1="0" y1="8" x2="${x(d)}" y2="8" stroke="${muted}" stroke-width="2"/>` : '';
    const rest = d < 20 ? `<line x1="${x(d)}" y1="8" x2="${w}" y2="8" stroke="${faint}" stroke-width="1" stroke-dasharray="2 4"/>` : '';
    const ticks = Array.from({ length: 21 }, (_, i) => `<line x1="${x(i) + 0.5}" y1="4" x2="${x(i) + 0.5}" y2="12" stroke="${i <= d ? muted : hair}" stroke-width="1"/>`).join('');
    this.svg.setAttribute('viewBox', `0 0 ${w} 16`);
    this.svg.innerHTML = reached + rest + ticks + (this.fillAnim ? `<line x1="0" y1="8" x2="${x(20) * this.fillAnim}" y2="8" stroke="${ink}" stroke-width="1"/>` : '');
    this.head.style.left = `${(this.pos / 20) * 100}%`;
    const cur = Math.min(d, Math.ceil(this.pos - 1e-6)) || (this.pos > 0 ? 1 : 0);
    this.labels.querySelectorAll('span[data-k]').forEach((s) => {
      const k = +s.dataset.k;
      s.classList.toggle('reached', k <= d);
      s.classList.toggle('active', k === cur && this.pos > 0 && this.pos < d + 1 && !Number.isInteger(this.pos) || (k === Math.round(this.pos) && Number.isInteger(this.pos) && this.pos > 0));
    });
    const atZero = this.pos === 0, atEnd = this.pos === d && d > 0;
    const [solved, here] = this.labels.querySelectorAll('span.end');
    solved.style.display = atZero ? '' : 'none';
    solved.style.left = '0%';
    solved.style.transform = 'translateX(0)';
    here.style.display = atEnd ? '' : 'none';
    here.style.left = `${(d / 20) * 100}%`;
    here.style.transform = d > 15 ? 'translateX(-100%)' : 'translateX(-50%)';
    // hide segment labels under the end labels
    this.labels.querySelectorAll('span[data-k]').forEach((s) => {
      const k = +s.dataset.k;
      s.style.visibility = (atZero && k <= 2) || (atEnd && Math.abs(k - d) < 2 && k <= d) ? 'hidden' : '';
    });
    const i = Math.max(0, Math.min(d, Math.round(this.pos)));
    this.readout.textContent = `${String(i).padStart(2, FIGSP)} / ${d}`;
    const name = this.moves && i > 0 ? prettyMove(this.moves[i - 1]) : '';
    this.el.setAttribute('aria-valuenow', String(i));
    this.el.setAttribute('aria-valuetext', i === 0 ? 'Solved' : i === d ? `This cube, ${d} turns from solved` : `Turn ${i} of ${d}: ${name}`);
    if (this.mobileReadout) this.mobileReadout.textContent = !d ? '' : i === 0 ? `Solved · ${d} turns to this cube` : i === d ? `This cube · ${d} turns from solved` : `Turn ${i} of ${d} · ${name}`;
  }
  posFromEvent(e) {
    const r = this.el.getBoundingClientRect();
    let p = ((e.clientX - r.left) / r.width) * 20;
    p = Math.max(0, Math.min(this.depth, p));
    const near = Math.round(p);
    if (Math.abs(p - near) < 0.07) p = near; // magnetic detent
    return p;
  }
  bind() {
    const el = this.el;
    el.addEventListener('pointerdown', (e) => {
      if (!this.moves) return;
      const label = e.target.closest('span[data-k]');
      if (label && +label.dataset.k <= this.depth) {
        this.onSeek?.(+label.dataset.k);
        return;
      }
      el.setPointerCapture(e.pointerId);
      this.dragging = true;
      el.classList.add('dragging');
      this.scrubTo(this.posFromEvent(e));
    });
    el.addEventListener('pointermove', (e) => { if (this.dragging) this.scrubTo(this.posFromEvent(e)); });
    const up = () => {
      if (!this.dragging) return;
      this.dragging = false;
      el.classList.remove('dragging');
      this.onRelease?.(this.pos);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  scrubTo(p) {
    const prev = this.pos;
    this.pos = p;
    const crossed = Math.floor(prev) !== Math.floor(p) || (Number.isInteger(p) && p !== prev);
    if (crossed) this.feedback?.detent();
    this.draw();
    this.onScrub?.(p);
  }
  animateFill(duration = 400) {
    if (reduced()) return;
    const t0 = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - t0) / duration);
      this.fillAnim = t;
      this.draw();
      if (t < 1) requestAnimationFrame(step);
      else { this.fillAnim = 0; this.draw(); }
    };
    requestAnimationFrame(step);
  }
}

// ---------- sound & touch ----------
export class Feedback {
  constructor() {
    // 'touch' (silent, haptics) -> 'both' (clicks) -> 'tune' (each turn a note) -> 'silent'
    this.mode = 'touch';
    this.ctx = null;
    this.lastVib = 0;
  }
  get sound() { return this.mode === 'both' || this.mode === 'tune'; }
  get tune() { return this.mode === 'tune'; }
  get touch() { return this.mode !== 'silent' && !reduced(); }
  cycle() {
    this.mode = { touch: 'both', both: 'tune', tune: 'silent', silent: 'touch' }[this.mode];
    if (this.sound) this.ensure();
    return this.mode;
  }
  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    const master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(comp).connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    // a small room for the tune: one soft echo, darkened
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.19;
    const fbk = ctx.createGain();
    fbk.gain.value = 0.28;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2200;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    delay.connect(tone).connect(fbk).connect(delay);
    tone.connect(wet).connect(master);
    this.room = delay;
    const len = ctx.sampleRate * 0.1;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + attack + decay);
  }
  click(gain = 1, pitch = 1, when = 0) {
    if (!this.sound || !this.ensure()) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const jitter = () => 1 + (Math.random() * 0.08 - 0.04);
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400 * pitch * jitter();
    bp.Q.value = 1.4;
    const ga = ctx.createGain();
    this.env(ga, t, 0.22 * gain, 0.001, 0.022);
    src.connect(bp).connect(ga).connect(this.master);
    src.start(t);
    src.stop(t + 0.05);
    const osc = ctx.createOscillator();
    osc.frequency.value = 190 * pitch * jitter();
    const gb = ctx.createGain();
    this.env(gb, t, 0.12 * gain, 0.002, 0.045);
    osc.connect(gb).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }
  // One turn: a click, or in tune mode a kalimba note chosen by the move.
  // Faces sit on a pentatonic scale; anticlockwise rises an octave, a half turn drops one.
  turn(m, gain = 1, pitch = 1) {
    if (!this.tune) return this.click(gain, pitch);
    const face = Math.floor(m / 3), pow = m % 3;
    const semis = [0, 2, 4, 7, 9, 12][face] + (pow === 2 ? 12 : pow === 1 ? -12 : 0);
    this.note(261.63 * 2 ** (semis / 12), 0.5 + 0.5 * gain);
  }
  note(f, gain = 1, when = 0) {
    if (!this.sound || !this.ensure()) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const out = ctx.createGain();
    out.connect(this.master);
    out.connect(this.room);
    // fundamental, plus the bright metallic partial of a tine that dies quickly
    [[1, 0.16, 0.9], [5.4, 0.05, 0.09], [2.01, 0.03, 0.3]].forEach(([mult, peak, decay]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * mult;
      const g = ctx.createGain();
      this.env(g, t, peak * gain, 0.002, decay);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + decay + 0.05);
    });
  }
  thunk() {
    if (!this.sound || !this.ensure()) return;
    if (this.tune) { this.note(130.81, 0.9); this.note(196, 0.6, 0.06); this.note(261.63, 0.5, 0.12); return; }
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.linearRampToValueAtTime(70, t + 0.14);
    const g = ctx.createGain();
    this.env(g, t, 0.25, 0.004, 0.18);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.22);
    this.click(0.8);
  }
  swell() {
    if (!this.sound || !this.ensure()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 400;
    lp.connect(this.master);
    for (const f of [55, 82.5]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.3);
      g.gain.setValueAtTime(0.08, t + 0.4);
      g.gain.linearRampToValueAtTime(0, t + 0.8);
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + 0.85);
    }
  }
  letter() {
    if (!this.sound || !this.ensure()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400 * (1 + (Math.random() * 0.12 - 0.06));
    bp.Q.value = 2;
    const g = ctx.createGain();
    this.env(g, t, 0.09, 0.001, 0.009);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 0.03);
  }
  chime() {
    if (!this.sound || !this.ensure()) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [[1318, 0, 0.05], [1760, 0.04, 0.04]].forEach(([f, d, p]) => {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      this.env(g, t + d, p, 0.003, 0.09);
      o.connect(g).connect(this.master);
      o.start(t + d);
      o.stop(t + d + 0.12);
    });
  }
  refusal() {
    if (this.sound && this.ensure()) {
      const ctx = this.ctx, t = ctx.currentTime;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 600;
      lp.connect(this.master);
      [0, 0.11].forEach((d) => {
        const o = ctx.createOscillator();
        o.frequency.value = 140;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(0.08, t + d + 0.005);
        g.gain.setValueAtTime(0.08, t + d + 0.055);
        g.gain.linearRampToValueAtTime(0, t + d + 0.06);
        o.connect(g).connect(lp);
        o.start(t + d);
        o.stop(t + d + 0.07);
      });
    }
    this.vibrate([30, 50, 30]);
  }
  vibrate(p) {
    if (this.touch && this.vibe !== false && navigator.vibrate && navigator.userActivation?.hasBeenActive === true) navigator.vibrate(p);
  }
  detent() {
    this.click(0.6);
    const now = performance.now();
    if (now - this.lastVib >= 40) { this.lastVib = now; this.vibrate([6]); }
  }
}

// ---------- toast ----------
export function toast(text) {
  const el = $('toast');
  clearTimeout(el._t);
  el.textContent = text;
  el.classList.add('show');
  document.body.classList.add('toasting');
  el._t = setTimeout(() => { el.classList.remove('show'); document.body.classList.remove('toasting'); }, 2400);
}

// ---------- tooltips ----------
export function bindTooltips() {
  const tip = $('tooltip');
  let timer = null, target = null;
  const show = (el) => {
    const text = el.dataset.tip;
    if (!text) return;
    tip.innerHTML = `${esc2(text)}${el.dataset.key ? `<span class="k">${esc2(el.dataset.key)}</span>` : ''}`;
    tip.classList.add('show');
    const r = el.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    let x = r.left + r.width / 2 - tr.width / 2;
    x = Math.max(8, Math.min(innerWidth - tr.width - 8, x));
    let y = r.top - tr.height - 8;
    // never cover the number or the rail: flip below if the tip would land on them
    const guard = ['coordinate', 'rail'].map((id) => document.getElementById(id)?.getBoundingClientRect()).filter(Boolean);
    const hits = (yy) => guard.some((g) => yy < g.bottom && yy + tr.height > g.top && x < g.right && x + tr.width > g.left);
    if (y < 8 || hits(y)) y = r.bottom + 8;
    if (hits(y) || y + tr.height > innerHeight - 8) y = Math.max(8, r.top - tr.height - 8);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  };
  const hide = () => { clearTimeout(timer); tip.classList.remove('show'); target = null; };
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-tip]');
    if (el === target) return;
    hide();
    if (!el) return;
    target = el;
    if (document.querySelector('.rail.dragging')) return;
    timer = setTimeout(() => show(el), 400);
  });
  document.addEventListener('pointerdown', hide, true);
  addEventListener('scroll', hide, true);
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest?.('[data-tip]');
    if (el && el.matches(':focus-visible') && !matchMedia('(pointer: coarse)').matches) { target = el; show(el); }
  });
  document.addEventListener('focusout', hide);
}
function esc2(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}
