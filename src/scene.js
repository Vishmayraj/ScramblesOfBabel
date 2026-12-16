// The plate: one lamp-lit cube (DESIGN.md › 3D Cube, Motion › Layer turns / Idle life).
// The cubies never move home: a layer turn rotates their meshes, then snaps back while the
// stickers are recoloured to the new state. So the scene is always exactly a facelet array.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STICKERS, SYMMETRIES } from './engine/facelets.js';

import { STICKER_HEX } from './colors.js';
export { STICKER_HEX };
export { UNEXPOSED } from './colors.js';
const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// cubic-bezier evaluator for the spec's curves
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dsx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = sx(t) - x;
      if (Math.abs(d) < 1e-5) break;
      const dd = dsx(t);
      if (Math.abs(dd) < 1e-6) break;
      t -= d / dd;
    }
    return sy(Math.min(1, Math.max(0, t)));
  };
}
export const EASE = {
  turn: bezier(0.65, 0, 0.25, 1),
  out: bezier(0.22, 1, 0.36, 1),
  in: bezier(0.55, 0, 1, 0.45),
  ui: bezier(0.2, 0, 0, 1),
};

export function moveAngle(m) {
  const p = m % 3;
  return p === 0 ? -Math.PI / 2 : p === 1 ? -Math.PI : Math.PI / 2;
}

function hatchTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#1E1F1B';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#3A3B34';
  g.lineWidth = 1.2;
  for (let k = -64; k < 128; k += 6) {
    g.beginPath();
    g.moveTo(k, 64);
    g.lineTo(k + 64, 0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A sticker face with its colour letter, for colour-blind visitors (DESIGN.md › Colour without colour).
function letterTexture(hex, letter, dark) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = dark ? 'rgba(0,0,0,0.55)' : 'rgba(255,255,255,0.72)';
  g.font = "500 52px 'Martian Mono', Consolas, monospace";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(letter, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  // ExtrudeGeometry UVs are shape coordinates (−0.42…0.42); map them onto 0…1
  t.repeat.set(1 / TILE, 1 / TILE);
  t.offset.set(0.5, 0.5);
  return t;
}

const TILE = 0.93;
// Our emblem, drawn on the white centre: a line-art cube, 3 × 3 on each of its three faces.
function logoTexture(hex) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.fillRect(0, 0, 256, 256);
  const R = 74, cx = 128, cy = 132, k = Math.cos(Math.PI / 6);
  const P = { t: [cx, cy - R], ur: [cx + R * k, cy - R / 2], lr: [cx + R * k, cy + R / 2], b: [cx, cy + R], ll: [cx - R * k, cy + R / 2], ul: [cx - R * k, cy - R / 2], c: [cx, cy] };
  g.strokeStyle = 'rgba(29, 29, 33, 0.78)';
  g.lineJoin = g.lineCap = 'round';
  const face = (o, u, v) => {
    const at = (a, b) => [o[0] + (u[0] - o[0]) * a + (v[0] - o[0]) * b, o[1] + (u[1] - o[1]) * a + (v[1] - o[1]) * b];
    for (let i = 1; i < 3; i++) {
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(...at(i / 3, 0)); g.lineTo(...at(i / 3, 1)); g.stroke();
      g.beginPath(); g.moveTo(...at(0, i / 3)); g.lineTo(...at(1, i / 3)); g.stroke();
    }
  };
  face(P.c, P.ul, P.ur); face(P.c, P.ur, P.b); face(P.c, P.b, P.ul);
  g.lineWidth = 9;
  g.beginPath(); ['t', 'ur', 'lr', 'b', 'll', 'ul'].forEach((n, i) => g[i ? 'lineTo' : 'moveTo'](...P[n])); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(...P.c); g.lineTo(...P.ul); g.moveTo(...P.c); g.lineTo(...P.ur); g.moveTo(...P.c); g.lineTo(...P.b); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / TILE, 1 / TILE);
  t.offset.set(0.5, 0.5);
  return t;
}

function roundedRect(side, r) {
  const s = new THREE.Shape(), h = side / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

export class CubeScene {
  constructor(canvas) {
    this.canvas = canvas;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.35;
    this.scene = scene;

    const key = new THREE.DirectionalLight(0xfff1de, 2.4);
    key.position.set(4.5, 6.5, 5.0);
    key.castShadow = true;
    const big = devicePixelRatio >= 2 && matchMedia('(pointer: fine)').matches;
    key.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 6;
    scene.add(key);
    this.key = key;
    const fill = new THREE.DirectionalLight(0xdce4f2, 0.45);
    fill.position.set(-6, 2, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffffff, 1.3);
    rim.position.set(-2.5, 4, -6);
    scene.add(rim);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.42, color: 0x000000 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.95;
    ground.receiveShadow = true;
    scene.add(ground);
    this.ground = ground;

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.elevation = 27 * Math.PI / 180;
    this.azimuth = 35 * Math.PI / 180;

    // cube: outer (yaw / tilt / scale) > inner (symmetry animations) > cubies
    this.outer = new THREE.Group();
    this.inner = new THREE.Group();
    this.outer.add(this.inner);
    scene.add(this.outer);
    this.pivot = new THREE.Group();
    this.inner.add(this.pivot);

    const bodyGeo = new RoundedBoxGeometry(0.985, 0.985, 0.985, 4, 0.1);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.7, metalness: 0 });
    const stickerGeo = new THREE.ExtrudeGeometry(roundedRect(TILE - 0.02, 0.15), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 4, curveSegments: 8 });
    const outlineGeo = new THREE.PlaneGeometry(TILE, TILE);
    this.plainMats = STICKER_HEX.map((hex) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hex), roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32 }));
    this.logoMat = new THREE.MeshPhysicalMaterial({ map: logoTexture(STICKER_HEX[0]), color: 0xffffff, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32 });
    this.mats = this.plainMats;
    this.letterMats = null;
    this.unexposedMat = new THREE.MeshStandardMaterial({ map: hatchTexture(), color: 0xffffff, roughness: 0.9 });
    this.outlineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });

    this.cubies = new Map(); // "x,y,z" -> group
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.userData.home = new THREE.Vector3(x, y, z);
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      this.inner.add(g);
      this.cubies.set(`${x},${y},${z}`, g);
    }
    this.stickers = STICKERS.map((s) => {
      const g = this.cubies.get(s.pos.join(','));
      const n = new THREE.Vector3(...s.normal);
      const holder = new THREE.Group();
      // a consistent "up" on every face so sticker letters read upright
      const up = Math.abs(n.y) > 0.5 ? new THREE.Vector3(0, 0, -n.y) : new THREE.Vector3(0, 1, 0);
      const xAxis = new THREE.Vector3().crossVectors(up, n).normalize();
      holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, up, n));
      holder.position.copy(n).multiplyScalar(0.488);
      const mesh = new THREE.Mesh(stickerGeo, this.mats[s.face]);
      mesh.castShadow = true;
      holder.add(mesh);
      const outline = new THREE.Mesh(outlineGeo, this.outlineMat);
      outline.position.z = 0.002;
      outline.visible = false;
      holder.add(outline);
      g.add(holder);
      return { mesh, holder, outline, color: s.face };
    });

    this.colors = STICKERS.map((s) => s.face);
    this.turn = null; // { move, cubies }
    this.tweens = [];
    this.yaw = 0;
    this.yawVel = 0.075;
    this.idleYawSpeed = 0.075;
    this.pitchTarget = this.elevation;
    this.par = { x: 0, y: 0, tx: 0, ty: 0 };
    this.lastInput = -1e9;
    this.view = { cx: 0.5, cy: 0.42, diag: 0.46, zoom: 1 };
    this.viewTarget = { ...this.view };
    this.hidden = false;
    this.onFirstFrame = null;
    this.t0 = performance.now();
    this.last = this.t0;

    this.resize();
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; if (!this.hidden) this.loop(); });
    this.bindOrbit();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------- theme, letters, guided view ----------
  setTheme(theme) {
    const paper = theme === 'paper';
    this.ground.material.opacity = paper ? 0.22 : 0.42;
    this.renderer.toneMappingExposure = paper ? 1.05 : 1.0;
  }
  setLetters(on) {
    if (on && !this.letterMats) {
      this.letterMats = STICKER_HEX.map((hex, i) => new THREE.MeshPhysicalMaterial({
        map: letterTexture(hex, 'WRGYOB'[i], i === 0 || i === 3 || i === 4), color: 0xffffff, roughness: 0.36, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.45,
      }));
    }
    this.mats = on ? this.letterMats : this.plainMats;
    this.stickers.forEach((st, i) => this.paint(i, st.color));
  }
  // Turn the whole cube so face f (U R F D L B) looks at the visitor, and hold it there.
  showFace(f) {
    if (f == null) { this.hold = false; this.lastInput = performance.now(); return; }
    this.hold = true;
    const az = this.azimuth;
    const yawFor = [null, az - Math.PI / 2, az, null, az + Math.PI / 2, az + Math.PI][f];
    const elFor = f === 0 ? 62 : f === 3 ? -15 : 18;
    const y0 = this.yaw, e0 = this.elevation;
    let yt = yawFor == null ? y0 : yawFor;
    yt = y0 + ((((yt - y0) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const et = (elFor * Math.PI) / 180;
    this.yawVel = 0;
    return this.tween({ duration: reduced() ? 0 : 420, step: (t) => { const k = EASE.out(t); this.yaw = y0 + (yt - y0) * k; this.elevation = e0 + (et - e0) * k; this.yawVel = 0; } });
  }

  // ---------- colours ----------
  setFacelets(arr) {
    for (let i = 0; i < 54; i++) this.paint(i, arr[i]);
  }
  paint(i, c) {
    const s = this.stickers[i];
    s.color = c;
    // a white centre carries the emblem, the way a speed cube carries its maker's mark
    s.mesh.material = c === 0 && i % 9 === 4 && this.mats === this.plainMats ? this.logoMat : c >= 0 && c < 6 ? this.mats[c] : this.unexposedMat;
  }
  highlight(indices) {
    const set = new Set(indices || []);
    this.stickers.forEach((s, i) => { s.outline.visible = set.has(i); });
    this.highlightOn = set.size > 0;
  }

  // Flip each listed sticker through 90° on its normal and back, swapping colour at the midpoint.
  flipTo(arr, { duration = 160, stagger = 4, order = null } = {}) {
    const idx = (order || [...Array(54).keys()]).filter((i) => this.stickers[i].color !== arr[i]);
    if (reduced()) { idx.forEach((i) => this.paint(i, arr[i])); return Promise.resolve(); }
    return Promise.all(idx.map((i, k) => this.tween({
      delay: k * stagger, duration,
      step: (t) => {
        const s = this.stickers[i];
        s.mesh.scale.x = Math.max(0.02, Math.abs(Math.cos(t * Math.PI)));
        if (t >= 0.5 && s.color !== arr[i]) this.paint(i, arr[i]);
      },
      done: () => { this.stickers[i].mesh.scale.x = 1; this.paint(i, arr[i]); },
    })));
  }

  // ---------- layer turns ----------
  layerCubies(face) {
    const n = NORMALS[face];
    return [...this.cubies.values()].filter((g) => g.userData.home.x * n[0] + g.userData.home.y * n[1] + g.userData.home.z * n[2] === 1);
  }
  // Show `move` turned by `frac` (0..1, already eased) on top of the current colours.
  setTurn(move, frac) {
    if (!this.turn || this.turn.move !== move) {
      this.clearTurn();
      const face = Math.floor(move / 3);
      const cubies = this.layerCubies(face);
      this.pivot.rotation.set(0, 0, 0);
      cubies.forEach((g) => this.pivot.attach(g));
      this.turn = { move, cubies, axis: new THREE.Vector3(...NORMALS[face]) };
    }
    this.pivot.setRotationFromAxisAngle(this.turn.axis, moveAngle(move) * frac);
  }
  clearTurn() {
    if (!this.turn) return;
    this.pivot.rotation.set(0, 0, 0);
    this.turn.cubies.forEach((g) => {
      this.inner.attach(g);
      g.position.copy(g.userData.home);
      g.rotation.set(0, 0, 0);
    });
    this.turn = null;
  }

  // Animate one move, then recolour to `after`. Resolves when it lands.
  animateMove(move, after, { duration, settle = true, token, onLand } = {}) {
    const half = move % 3 === 1;
    const d = duration ?? (half ? 340 : 240);
    if (reduced() || d <= 0) {
      this.clearTurn();
      this.setFacelets(after);
      onLand?.();
      return Promise.resolve();
    }
    return this.tween({
      duration: d, token,
      step: (t) => this.setTurn(move, EASE.turn(t)),
      done: () => {
        this.clearTurn();
        this.setFacelets(after);
        onLand?.();
        if (settle) this.settle(move);
      },
    });
  }
  // detent settle: overshoot 1.2° past target and return over 80ms
  settle(move) {
    if (reduced()) return;
    const face = Math.floor(move / 3);
    const dir = Math.sign(moveAngle(move));
    const cubies = this.layerCubies(face);
    const axis = new THREE.Vector3(...NORMALS[face]);
    const over = (1.2 * Math.PI / 180) * dir;
    this.tween({
      duration: 80,
      step: (t) => {
        if (this.turn) return;
        const a = over * (1 - EASE.out(t));
        cubies.forEach((g) => { g.position.copy(g.userData.home).applyAxisAngle(axis, a); g.setRotationFromAxisAngle(axis, a); });
      },
      done: () => { if (!this.turn) cubies.forEach((g) => { g.position.copy(g.userData.home); g.rotation.set(0, 0, 0); }); },
    });
  }

  // ---------- whole-cube motions ----------
  lift(to, duration, ease = EASE.in) {
    const from = this.outer.scale.x;
    return this.tween({ duration, step: (t) => this.outer.scale.setScalar(from + (to - from) * ease(t)) });
  }
  flick() {
    if (reduced()) return Promise.resolve();
    const base = this.yaw;
    return this.tween({ duration: 60, step: (t) => { this.yawExtra = (12 * Math.PI / 180) * Math.sin(t * Math.PI); }, done: () => { this.yawExtra = 0; this.yaw = base; } });
  }
  spinHalf(duration = 520) {
    if (reduced()) return Promise.resolve();
    const start = this.yaw;
    return this.tween({ duration, step: (t) => { this.yaw = start + Math.PI * EASE.out(t); } });
  }
  // Rotate (or mirror) the cube through symmetry k, then snap back while recolouring.
  async symmetryMotion(k, after) {
    const sym = SYMMETRIES[k];
    if (reduced() || k === 0) { this.setFacelets(after); return; }
    const M = sym.matrix;
    if (!sym.mirror) {
      const m4 = new THREE.Matrix4().set(M[0][0], M[0][1], M[0][2], 0, M[1][0], M[1][1], M[1][2], 0, M[2][0], M[2][1], M[2][2], 0, 0, 0, 0, 1);
      const q = new THREE.Quaternion().setFromRotationMatrix(m4);
      const q0 = new THREE.Quaternion();
      await this.tween({ duration: 520, step: (t) => this.inner.quaternion.slerpQuaternions(q0, q, EASE.out(t)) });
      // seen through the symmetry, the stickers now show the twin's colours in a rotated frame:
      // snap the frame back and show the twin in canonical orientation
      this.inner.quaternion.identity();
      this.setFacelets(this.colorsAfterSymmetry(k));
    } else {
      // squash through the mirror plane: scale 1 -> 0 -> -1 (shown as the mirrored state) -> 1
      const axisIdx = [0, 1, 2].find((i) => M[i][i] === -1) ?? 0;
      await this.tween({
        duration: 420,
        step: (t) => {
          const s = Math.cos(EASE.turn(t) * Math.PI);
          const v = [1, 1, 1]; v[axisIdx] = Math.abs(s) < 0.02 ? 0.02 : Math.abs(s);
          this.inner.scale.set(...v);
          if (t > 0.5 && !this._mirrored) { this._mirrored = true; this.setFacelets(this.colorsAfterSymmetry(k)); }
        },
        done: () => { this.inner.scale.set(1, 1, 1); this._mirrored = false; },
      });
    }
    await this.flipTo(after, { duration: 160, stagger: 3 });
  }
  colorsAfterSymmetry(k) {
    const { dst } = SYMMETRIES[k];
    const out = new Array(54);
    for (let i = 0; i < 54; i++) out[dst[i]] = this.stickers[i].color;
    return out;
  }

  resetView(duration = 600) {
    const y0 = this.yaw, e0 = this.elevation;
    const yTarget = Math.round(y0 / (2 * Math.PI)) * 2 * Math.PI;
    this.lastInput = performance.now();
    return this.tween({ duration, step: (t) => { const k = EASE.out(t); this.yaw = y0 + (yTarget - y0) * k; this.elevation = e0 + (27 * Math.PI / 180 - e0) * k; this.yawVel = 0; } });
  }

  // ---------- placement ----------
  // Put the cube's centre at (cx, cy) as fractions of the viewport, diagonal = diag × viewport height.
  place(v, duration = 0) {
    const from = { ...this.view };
    this.viewTarget = { ...this.view, ...v };
    if (!duration || reduced()) { this.view = { ...this.viewTarget }; return Promise.resolve(); }
    const to = this.viewTarget;
    return this.tween({ duration, step: (t) => { const k = EASE.out(t); for (const key of ['cx', 'cy', 'diag']) this.view[key] = from[key] + (to[key] - from[key]) * k; } });
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  applyView() {
    const w = innerWidth, h = innerHeight, cam = this.camera;
    const dist = w < 700 ? 11.5 : 10.5;
    const e = this.elevation;
    cam.position.set(Math.sin(this.azimuth) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(this.azimuth) * Math.cos(e) * dist);
    cam.lookAt(0, 0, 0);
    // cube silhouette ≈ 4.6 world units across its diagonal at this view
    const pxPerUnit = h / (2 * dist * Math.tan((cam.fov * Math.PI) / 360));
    cam.zoom = (this.view.diag * h) / (4.6 * pxPerUnit);
    const ox = w / 2 - this.view.cx * w, oy = h / 2 - this.view.cy * h;
    cam.setViewOffset(w, h, ox, oy, w, h);
    cam.updateProjectionMatrix();
    document.documentElement.style.setProperty('--pool-x', `${(this.view.cx * 100).toFixed(2)}%`);
    document.documentElement.style.setProperty('--pool-y', `${(this.view.cy * 100 + 4).toFixed(2)}%`);
  }

  // ---------- orbit, parallax, idle ----------
  bindOrbit() {
    const c = this.canvas;
    let drag = null, lastTap = 0;
    c.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      c.setPointerCapture(e.pointerId);
      this.yawVel = 0;
      this.lastInput = performance.now();
      this.onUserInput?.();
    });
    c.addEventListener('pointermove', (e) => {
      if (matchMedia('(pointer: fine)').matches && !this.noParallax) {
        this.par.tx = (e.clientX / innerWidth - 0.5) * 2;
        this.par.ty = (e.clientY / innerHeight - 0.5) * 2;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      const dyaw = dx * 0.008;
      this.yaw += dyaw;
      this.yawVel = reduced() ? 0 : dyaw / dt;
      this.elevation = Math.min(70, Math.max(-15, this.elevation * 180 / Math.PI + dy * 0.35)) * Math.PI / 180;
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      this.lastInput = now;
    });
    const end = (e) => {
      if (!drag) return;
      const tap = drag.moved < 6;
      drag = null;
      this.lastInput = performance.now();
      if (tap) {
        const now = performance.now();
        if (now - lastTap < 320) this.resetView();
        else this.onTap?.(e);
        lastTap = now;
      }
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('dblclick', () => this.resetView());
    c.addEventListener('pointerleave', () => { this.par.tx = 0; this.par.ty = 0; });
  }

  tween({ duration, delay = 0, step, done, token }) {
    return new Promise((resolve) => {
      this.tweens.push({ start: performance.now() + delay, duration, step, done, resolve, token });
      if (this.hidden) this.flushTweens();
    });
  }
  flushTweens() {
    for (const tw of this.tweens.splice(0)) { tw.step?.(1); tw.done?.(); tw.resolve(); }
  }
  cancelTweens(token) {
    this.tweens = this.tweens.filter((tw) => {
      if (tw.token !== token) return true;
      tw.resolve('cancelled');
      return false;
    });
  }

  loop(now = performance.now()) {
    if (this.hidden) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    // tweens
    for (const tw of this.tweens.slice()) {
      if (now < tw.start) continue;
      const t = tw.duration > 0 ? Math.min(1, (now - tw.start) / tw.duration) : 1;
      tw.step?.(t);
      if (t >= 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done?.();
        tw.resolve();
      }
    }
    // idle life
    const rm = reduced();
    const sinceInput = (now - this.lastInput) / 1000;
    if (!rm && !this.hold) {
      if (sinceInput > 0.05) this.yawVel *= Math.exp(-4.2 * dt);
      if (sinceInput > 3.0) {
        const k = Math.min(1, (sinceInput - 3.0) / 1.5);
        this.yawVel += (this.idleYawSpeed - this.yawVel) * Math.min(1, k * dt * 4);
        this.elevation += (27 * Math.PI / 180 - this.elevation) * (1 - Math.exp(-2.5 * dt));
      }
      if (sinceInput > 0.05) this.yaw += this.yawVel * dt;
      const f = 1 - Math.exp(-3 * dt);
      this.par.x += (this.par.tx - this.par.x) * f;
      this.par.y += (this.par.ty - this.par.y) * f;
    }
    const breath = rm ? 0 : (1.5 * Math.PI / 180) * Math.sin(((now - this.t0) / 14000) * Math.PI * 2);
    this.outer.rotation.set(breath + (rm ? 0 : this.par.y * 3 * Math.PI / 180), this.yaw + (this.yawExtra || 0) + (rm ? 0 : this.par.x * 4 * Math.PI / 180), 0, 'YXZ');
    if (this.highlightOn && !rm) this.outlineMat.opacity = 0.7 + 0.3 * Math.cos(((now - this.t0) / 1200) * Math.PI * 2);
    this.applyView();
    this.renderer.render(this.scene, this.camera);
    this.guard(dt);
    if (this.onFirstFrame) { const f = this.onFirstFrame; this.onFirstFrame = null; f(); }
    requestAnimationFrame(this.loop);
  }

  // Performance guard: if frames average over 24ms for two seconds, drop to a lighter render.
  guard(dt) {
    if (this.degraded || document.hidden) return;
    this.perf = this.perf || { sum: 0, n: 0 };
    this.perf.sum += dt; this.perf.n++;
    if (this.perf.sum < 2) return;
    const avg = this.perf.sum / this.perf.n;
    this.perf = { sum: 0, n: 0 };
    if (avg > 0.024) {
      this.degraded = true;
      this.renderer.setPixelRatio(1);
      this.key.shadow.mapSize.set(512, 512);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
      this.par.tx = this.par.ty = 0;
      this.noParallax = true;
      this.resize();
      this.onDegrade?.();
    }
  }

  // Render the current cube into a square offscreen image (for the story card).
  snapshot(size) {
    const w = innerWidth, h = innerHeight;
    const saved = { view: { ...this.view }, yaw: this.yaw, el: this.elevation, rot: this.outer.rotation.clone(), pr: this.renderer.getPixelRatio() };
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.camera.aspect = 1;
    this.camera.clearViewOffset();
    this.outer.rotation.set(0, 0, 0);
    const dist = 10.5;
    const e = 27 * Math.PI / 180;
    this.camera.position.set(Math.sin(this.azimuth) * Math.cos(e) * dist, Math.sin(e) * dist, Math.cos(this.azimuth) * Math.cos(e) * dist);
    this.camera.lookAt(0, 0, 0);
    const pxPerUnit = size / (2 * dist * Math.tan((this.camera.fov * Math.PI) / 360));
    this.camera.zoom = (0.62 * size) / (4.6 * pxPerUnit);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    this.renderer.setPixelRatio(saved.pr);
    this.outer.rotation.copy(saved.rot);
    this.resize();
    return url;
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch { return false; }
}
