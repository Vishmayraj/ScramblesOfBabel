// Cube-net painter (DESIGN.md › Cube-net painter). Western cross: U over F; L F R B; D under F.
// Values: 0..5 = U R F D L B colours, 255 = unexposed.
import { STICKER_HEX, UNEXPOSED } from './colors.js';

const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];
const LETTERS = ['U', 'R', 'F', 'D', 'L', 'B'];
export const COLOR_NAMES = ['White', 'Red', 'Green', 'Yellow', 'Orange', 'Blue'];
export const COLOR_LETTERS = ['W', 'R', 'G', 'Y', 'O', 'B'];
const FACE_NAMES = ['Up', 'Right', 'Front', 'Down', 'Left', 'Back'];

export class NetPainter {
  constructor(host, { allowUnexposed = false, readOnly = false, onChange, onFace } = {}) {
    this.onFace = onFace;
    this.host = host;
    this.values = new Array(54).fill(UNEXPOSED);
    for (let f = 0; f < 6; f++) this.values[f * 9 + 4] = f;
    this.selected = allowUnexposed ? UNEXPOSED : 0;
    this.allowUnexposed = allowUnexposed;
    this.readOnly = readOnly;
    this.onChange = onChange;
    this.cursor = 0;
    this.bad = new Set();
    this.render();
  }
  render() {
    const net = document.createElement('div');
    net.className = 'net';
    net.setAttribute('role', 'grid');
    net.setAttribute('aria-label', 'Cube net');
    if (!this.readOnly) net.tabIndex = 0;
    this.cells = [];
    FACE_ORDER.forEach((name, f) => {
      const face = document.createElement('div');
      face.className = `face ${name}`;
      face.setAttribute('role', 'row');
      for (let i = 0; i < 9; i++) {
        const idx = f * 9 + i;
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.setAttribute('role', 'gridcell');
        cell.dataset.where = `${FACE_NAMES[f]} face, row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}`;
        cell.dataset.idx = idx;
        if (i === 4) cell.classList.add('center');
        face.appendChild(cell);
        this.cells[idx] = cell;
      }
      net.appendChild(face);
    });
    this.host.innerHTML = '';
    this.host.appendChild(net);
    this.net = net;
    if (!this.readOnly) {
      const chips = document.createElement('div');
      chips.className = 'chips';
      const list = [...COLOR_NAMES.map((l, c) => ({ c, l })), ...(this.allowUnexposed ? [{ c: UNEXPOSED, l: 'Any' }] : [])];
      this.chipEls = list.map(({ c, l }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `chip${c === UNEXPOSED ? ' unexposed' : ''}`;
        b.innerHTML = `<span class="sw" style="${c === UNEXPOSED ? '' : `background:${STICKER_HEX[c]}`}"></span>${l}`;
        b.setAttribute('aria-label', c === UNEXPOSED ? 'Any colour (leave unknown)' : l);
        b.title = c === UNEXPOSED ? 'Any colour. Key 0' : `${l} (the ${FACE_NAMES[c].toLowerCase()} face's colour). Key ${c + 1}`;
        b.addEventListener('click', () => this.select(c));
        b.dataset.c = c;
        chips.appendChild(b);
        return b;
      });
      this.host.appendChild(chips);
      this.bindPaint();
    }
    this.select(this.selected);
    this.paintAll();
  }
  select(c) {
    this.selected = c;
    this.chipEls?.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.c === c)));
  }
  paintAll() {
    this.cells.forEach((cell, i) => this.drawCell(i));
  }
  drawCell(i) {
    const v = this.values[i];
    const cell = this.cells[i];
    cell.classList.toggle('unexposed', v === UNEXPOSED);
    cell.style.background = v === UNEXPOSED ? '' : STICKER_HEX[v];
    cell.classList.toggle('bad', this.bad.has(i));
    cell.classList.toggle('cursor', this.focused && i === this.cursor);
    const name = v === UNEXPOSED ? (this.allowUnexposed ? 'any colour' : 'unknown') : COLOR_NAMES[v].toLowerCase();
    cell.setAttribute('aria-label', `${cell.dataset.where}: ${name}`);
    cell.dataset.l = v === UNEXPOSED ? '' : COLOR_LETTERS[v];
    cell.classList.toggle('dark-letter', v === 0 || v === 3 || v === 4);
  }
  set(values) {
    this.values = values.map((v) => (v >= 0 && v < 6 ? v : UNEXPOSED));
    for (let f = 0; f < 6; f++) this.values[f * 9 + 4] = f;
    this.paintAll();
  }
  clear() {
    this.set(new Array(54).fill(UNEXPOSED));
    this.onChange?.(this.values);
  }
  markBad(indices) {
    this.bad = new Set(indices || []);
    this.paintAll();
  }
  paint(i, c) {
    if (i % 9 === 4 || this.values[i] === c) return;
    this.values[i] = c;
    this.drawCell(i);
    this.onFace?.(Math.floor(i / 9));
    const cell = this.cells[i];
    cell.classList.add('flip');
    setTimeout(() => cell.classList.remove('flip'), 45);
    this.onChange?.(this.values, i);
  }
  bindPaint() {
    let stroke = null;
    const cellAt = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      return el?.closest?.('.cell') && this.net.contains(el) ? +el.closest('.cell').dataset.idx : null;
    };
    this.net.addEventListener('contextmenu', (e) => e.preventDefault());
    this.net.addEventListener('pointerdown', (e) => {
      const i = cellAt(e);
      if (i == null) return;
      e.preventDefault();
      const c = e.button === 2 || e.altKey ? UNEXPOSED : this.selected;
      if (c === UNEXPOSED && !this.allowUnexposed && this.values[i] !== UNEXPOSED) { /* allow clearing */ }
      stroke = c;
      this.net.setPointerCapture(e.pointerId);
      this.paint(i, c);
    });
    this.net.addEventListener('pointermove', (e) => {
      if (stroke == null) return;
      const i = cellAt(e);
      if (i != null) this.paint(i, stroke);
    });
    const end = () => { stroke = null; };
    this.net.addEventListener('pointerup', end);
    this.net.addEventListener('pointercancel', end);
    this.net.addEventListener('focus', () => { this.focused = true; this.paintAll(); });
    this.net.addEventListener('blur', () => { this.focused = false; this.paintAll(); });
    this.net.addEventListener('keydown', (e) => {
      const k = e.key;
      if (/^[1-6]$/.test(k)) { this.select(+k - 1); e.preventDefault(); return; }
      if (k === '0') { if (this.allowUnexposed) this.select(UNEXPOSED); e.preventDefault(); return; }
      if (k === ' ' || k === 'Enter') { this.paint(this.cursor, this.selected); e.preventDefault(); return; }
      const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[k];
      if (!move) return;
      e.preventDefault();
      this.cursor = this.step(this.cursor, move);
      this.paintAll();
      this.onFace?.(Math.floor(this.cursor / 9));
    });
  }
  // navigate the 12×9 net grid
  step(idx, [dr, dc]) {
    const origin = { U: [0, 3], L: [3, 0], F: [3, 3], R: [3, 6], B: [3, 9], D: [6, 3] };
    const pos = (i) => { const f = FACE_ORDER[Math.floor(i / 9)]; const [r0, c0] = origin[f]; return [r0 + Math.floor((i % 9) / 3), c0 + (i % 3)]; };
    const at = new Map(this.cells.map((_, i) => [pos(i).join(','), i]));
    let [r, c] = pos(idx);
    for (let n = 0; n < 12; n++) {
      r += dr; c += dc;
      if (r < 0 || r > 8 || c < 0 || c > 11) return idx;
      const j = at.get(`${r},${c}`);
      if (j != null) return j;
    }
    return idx;
  }
  counts() {
    const n = [0, 0, 0, 0, 0, 0];
    this.values.forEach((v) => { if (v < 6) n[v]++; });
    return n;
  }
  string() {
    return this.values.map((v) => (v < 6 ? 'URFDLB'[v] : '?')).join('');
  }
}
