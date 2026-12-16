// The plate: one lamp-lit cube (DESIGN.md › 3D Cube, Motion › Layer turns / Idle life).
// The cubies never move home: a layer turn rotates their meshes, then snaps back while the
// stickers are recoloured to the new state. So the scene is always exactly a facelet array.

import * as THREE from 'three';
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
  return t; // tile UVs run 0…1 across the piece's face
}

// Moulded speed-cube plastic, polished: a glossy clearcoat that throws crisp highlights as the
// cube turns, over a base that stays the plastic's own colour (gloss, not brightness).
// Vertex colours carry the tiles' baked occlusion down into the crevices.
// The occlusion also dims the gloss, so crevices stay dark instead of mirroring the room.
const occludeGloss = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= vColor.rgb * vColor.rgb;\n#include <opaque_fragment>');
};
function plastic(opts) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.035, specularIntensity: 0.75, envMapIntensity: 1.0, vertexColors: true, ...opts });
  m.onBeforeCompile = occludeGloss;
  return m;
}

// Our emblem, printed on the white centre cap like a maker's mark: a line-art cube, 3 × 3 on each face.
function logoTexture(hex) { // for the centre cap: UVs 0…1
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.fillRect(0, 0, 512, 512);
  const R = 168, cx = 256, cy = 256, k = Math.cos(Math.PI / 6);
  const P = { t: [cx, cy - R], ur: [cx + R * k, cy - R / 2], lr: [cx + R * k, cy + R / 2], b: [cx, cy + R], ll: [cx - R * k, cy + R / 2], ul: [cx - R * k, cy - R / 2], c: [cx, cy] };
  g.strokeStyle = '#1D1D21'; // the front page's ink
  g.lineJoin = g.lineCap = 'round';
  const face = (o, u, v) => {
    const at = (a, b) => [o[0] + (u[0] - o[0]) * a + (v[0] - o[0]) * b, o[1] + (u[1] - o[1]) * a + (v[1] - o[1]) * b];
    for (let i = 1; i < 3; i++) {
      g.lineWidth = 10;
      g.beginPath(); g.moveTo(...at(i / 3, 0)); g.lineTo(...at(i / 3, 1)); g.stroke();
      g.beginPath(); g.moveTo(...at(0, i / 3)); g.lineTo(...at(1, i / 3)); g.stroke();
    }
  };
  face(P.c, P.ul, P.ur); face(P.c, P.ur, P.b); face(P.c, P.b, P.ul);
  g.lineWidth = 17;
  g.beginPath(); ['t', 'ur', 'lr', 'b', 'll', 'ul'].forEach((n, i) => g[i ? 'lineTo' : 'moveTo'](...P[n])); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(...P.c); g.lineTo(...P.ul); g.moveTo(...P.c); g.lineTo(...P.ur); g.moveTo(...P.c); g.lineTo(...P.b); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- the pieces (a stickerless speed cube: the colour is the plastic) ----------
// Every cubie is a white inner body (the part that hooks into the core) wearing one coloured
// shell tile per outer face. Tiles fill their whole cell, so neighbours touch with no gap; the
// seams are only the creases where two rounded tile edges meet. Where the rounded corners of a
// centre, its edges and a corner meet, a small pocket drops away into the dark between pieces.
const SHELL = 0.16;        // depth of the coloured shell under each face
const BODY_TOP = 0.15;     // the body's outer face (a dark floor) sits this far below the surface
const BODY_IN = 0.4985;    // a body's inner faces (a hair inside the cell, so shells read proud)
const BEV_SEAM = 0.036;    // rounding where two pieces meet
const BEV_EDGE = 0.085;    // rounding of the cube's own edges (half of it per tile: they meet mitred)
const CORNER_SEGS = 9, BEV_SEGS = 5;
const R_CUBE = 0.085, R_MIX = 0.06;                   // tile corners on the cube's edges
const R_INNER = { 2: 0.12, 3: 0.23, 4: 0.4 };     // corners between two seams: corner / edge / centre
const SQUIRCLE = { 2: 2.2, 3: 2.5, 4: 2.7 };        // superellipse exponent of those corners
const DOME = 0.016;        // the centre cap's gentle slope up to its middle

// One ring of a tile's outline. d / h: per-side inset and drop for sides R, T, L, B.
const CORNER_SIGN = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const CORNER_SIDES = [[0, 1], [2, 1], [2, 3], [0, 3]]; // [x-side, y-side] of each corner
function ringPoints(radii, expo, d, h, scale, dz, out, shade, shadeOut) {
  const x1 = 0.5 - d[0], y1 = 0.5 - d[1], x0 = -0.5 + d[2], y0 = -0.5 + d[3];
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const lim = Math.min(x1 - x0, y1 - y0) / 2;
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = CORNER_SIGN[i], [ix, iy] = CORNER_SIDES[i];
    const r = Math.min(lim, Math.max(0, radii[i] - (d[ix] + d[iy]) / 2));
    const cx = sx > 0 ? x1 - r : x0 + r, cy = sy > 0 ? y1 - r : y0 + r;
    for (let j = 0; j <= CORNER_SEGS; j++) {
      const phi = (i + j / CORNER_SEGS) * Math.PI / 2;
      const c = Math.cos(phi), s = Math.sin(phi);
      const px = cx + r * Math.sign(c) * Math.abs(c) ** (2 / expo);
      const py = cy + r * Math.sign(s) * Math.abs(s) ** (2 / expo);
      const drop = c * c * h[ix] + s * s * h[iy];
      out.push(mx + (px - mx) * scale, my + (py - my) * scale, dz - drop);
      if (shadeOut) { const v = c * c * shade[ix] + s * s * shade[iy]; shadeOut.push(v, v, v); }
    }
  }
  return out;
}

// A coloured shell tile in its holder's frame (x, y across the face, z out; top at z = 0).
// edges[R,T,L,B]: true where that side is the cube's own edge (mitred to the neighbouring
// tile of the same piece), false where it meets another piece (rounded, then straight down).
// deep[R,T,L,B]: how strongly that side's crevice falls into shadow (baked into vertex colours):
// 0 on the cube's edges, more where a seam meets the centre.
function tileGeometry(edges, radii, expo, dome, deepShade) {
  const P = 4 * (CORNER_SEGS + 1);
  const pos = [], col = [];
  const ones = [1, 1, 1, 1];
  const top = edges.map((e) => (e ? BEV_EDGE : BEV_SEAM));
  const zero = [0, 0, 0, 0];
  const K = dome ? 7 : 2;
  for (let k = 0; k <= K; k++) { // the cap, from its middle out
    const s = k / K;
    ringPoints(radii, expo, top, zero, s, dome * (1 - s * s), pos, ones, col);
  }
  for (let j = 1; j <= BEV_SEGS; j++) { // the rounded rim
    const t = j / BEV_SEGS;
    const d = [], h = [];
    edges.forEach((e, k) => {
      const a = t * (e ? Math.PI / 4 : Math.PI / 2), b = e ? BEV_EDGE : BEV_SEAM;
      d[k] = b * (1 - Math.sin(a)); h[k] = b * (1 - Math.cos(a));
    });
    ringPoints(radii, expo, d, h, 1, 0, pos, deepShade.map((k) => 1 - k * (k > 0.6 ? 0.95 * t ** 1.1 : 0.8 * t ** 1.3)), col);
  }
  const deep = edges.map((e) => (e ? SHELL : 0)); // mitre at 45° on the cube's edges, wall elsewhere
  ringPoints(radii, expo, deep, [SHELL, SHELL, SHELL, SHELL], 1, 0, pos, deepShade.map((k) => 1 - k * 0.97), col);
  const rings = pos.length / 3 / P;
  const uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] + 0.5, pos[i + 1] + 0.5);
  const index = [];
  for (let r = 0; r < rings - 1; r++) for (let i = 0; i < P; i++) {
    const a = r * P + i, b = r * P + (i + 1) % P, c = a + P, e = b + P;
    index.push(a, c, e, a, e, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The highlight: a thin ring that follows the tile's outline (dark edged, so it reads on white too).
function outlineGeometry(radii, expo, dome) {
  const P = 4 * (CORNER_SEGS + 1);
  const pos = [], col = [];
  const steps = [[0.05, 0.12], [0.06, 1], [0.088, 1], [0.098, 0.12]];
  for (const [d, shade] of steps) {
    const s = 1 - (d - BEV_SEAM) / (0.5 - BEV_SEAM);
    ringPoints(radii, expo, [d, d, d, d], [0, 0, 0, 0], 1, 0.004 + dome * (1 - s * s), pos);
    for (let i = 0; i < P; i++) col.push(shade, shade, shade);
  }
  const index = [];
  for (let r = 0; r < steps.length - 1; r++) for (let i = 0; i < P; i++) {
    const a = r * P + i, b = r * P + (i + 1) % P;
    index.push(a, b, b + P, a, b + P, a + P);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  return g;
}

// A cubie's white inner body: a box whose outer faces sit under the shells and whose inner
// faces carry one shared drawing of the mechanism (UVs in cube coordinates, so the circular
// track and the core's hub line up across pieces whenever a turn opens the cube).
function bodyGeometry(x, y, z) {
  const p = [x, y, z];
  const pos = [], uv = [], nrm = [], index = [], groups = [];
  const lo = p.map((v) => (v === -1 ? -0.5 + BODY_TOP : -BODY_IN));
  const hi = p.map((v) => (v === 1 ? 0.5 - BODY_TOP : BODY_IN));
  for (let a = 0; a < 3; a++) for (const sgn of [-1, 1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    const base = pos.length / 3;
    // the dark floor under the shells runs right to the cell's edge, so no white hairline
    // of the bodies' inner faces shows between neighbouring floors
    const floor = p[a] === sgn;
    const reach = (v) => (floor && Math.abs(v) === BODY_IN ? Math.sign(v) * 0.5 : v);
    const corners = [[reach(lo[b]), reach(lo[c])], [reach(hi[b]), reach(lo[c])], [reach(hi[b]), reach(hi[c])], [reach(lo[b]), reach(hi[c])]];
    for (const [vb, vc] of corners) {
      const v = [0, 0, 0];
      v[a] = sgn > 0 ? hi[a] : lo[a]; v[b] = vb; v[c] = vc;
      pos.push(...v);
      const n = [0, 0, 0]; n[a] = sgn; nrm.push(...n);
      uv.push((p[b] + vb + 1.5) / 3, (p[c] + vc + 1.5) / 3);
    }
    if (sgn > 0) index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else index.push(base, base + 2, base + 1, base, base + 3, base + 2);
    groups.push([index.length - 6, floor ? 1 : 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  for (const [start, m] of groups) g.addGroup(start, 6, m);
  return g;
}

// The mechanism seen mid-turn: white moulded plastic with a fine weave, each piece's rim, slot and
// pins, the circular track the layer rides on, and the core's ribbed hub with its screw.
function mechanismTextures() {
  const S = 1024, u = S / 3, mid = S / 2;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const h = document.createElement('canvas'); // height map for the bump
  h.width = h.height = S;
  const k = h.getContext('2d');
  g.fillStyle = '#ECEBE7'; g.fillRect(0, 0, S, S);
  k.fillStyle = '#808080'; k.fillRect(0, 0, S, S);
  // a fine moulded weave over every inner surface
  for (let i = -S; i < S; i += 6) {
    for (const [ctx, col] of [[g, 'rgba(120,115,105,0.07)'], [k, 'rgba(0,0,0,0.10)']]) {
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
    }
  }
  const both = (fn, col, hcol) => { g.fillStyle = g.strokeStyle = col; k.fillStyle = k.strokeStyle = hcol; fn(g); fn(k); };
  const rrect = (ctx, x, y, w, hh, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, hh, r); };
  const ring = (r, w, col, hcol) => both((ctx) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(mid, mid, r * u, 0, Math.PI * 2); ctx.stroke(); }, col, hcol);
  // each piece's moulding: a raised rim, a recessed slot pointing at the core, two pin holes
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i === 1 && j === 1) continue;
    const x0 = i * u, y0 = j * u, cx = x0 + u / 2, cy = y0 + u / 2;
    both((ctx) => { ctx.lineWidth = 0.05 * u; rrect(ctx, x0 + 0.1 * u, y0 + 0.1 * u, 0.8 * u, 0.8 * u, 0.12 * u); ctx.stroke(); }, '#F6F5F2', '#A6A6A6');
    const dx = mid - cx, dy = mid - cy, len = Math.hypot(dx, dy);
    g.save(); k.save();
    for (const ctx of [g, k]) { ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx)); }
    g.shadowColor = 'rgba(60,55,48,0.55)'; g.shadowBlur = 10;
    both((ctx) => { rrect(ctx, -0.26 * u, -0.08 * u, 0.42 * u, 0.16 * u, 0.08 * u); ctx.fill(); }, '#B9B4AA', '#3A3A3A');
    g.shadowBlur = 0;
    for (const off of [-0.2, 0.2]) both((ctx) => { ctx.beginPath(); ctx.arc(0.3 * u * (len ? 1 : 0), off * u, 0.04 * u, 0, Math.PI * 2); ctx.fill(); }, '#A7A196', '#303030');
    g.restore(); k.restore();
  }
  // the raised turning track and its groove
  ring(1.22, 0.1 * u, '#F7F6F3', '#A8A8A8');
  ring(1.22, 0.03 * u, '#C9C4BA', '#404040');
  ring(1.92, 0.04 * u, '#F7F6F3', '#A8A8A8');
  // the core's hub, a little proud, with its screw
  both((ctx) => { ctx.beginPath(); ctx.arc(mid, mid, 0.42 * u, 0, Math.PI * 2); ctx.fill(); }, '#E6E3DC', '#B0B0B0');
  ring(0.42, 0.025 * u, '#BFB9AF', '#404040');
  for (let a = 0; a < 6; a++) { // ribs on the hub
    const ang = (a * Math.PI) / 3;
    both((ctx) => { ctx.lineWidth = 0.035 * u; ctx.beginPath(); ctx.moveTo(mid + Math.cos(ang) * 0.14 * u, mid + Math.sin(ang) * 0.14 * u); ctx.lineTo(mid + Math.cos(ang) * 0.36 * u, mid + Math.sin(ang) * 0.36 * u); ctx.stroke(); }, '#F4F2EE', '#C8C8C8');
  }
  both((ctx) => { ctx.beginPath(); ctx.arc(mid, mid, 0.1 * u, 0, Math.PI * 2); ctx.fill(); }, '#AEA89D', '#2A2A2A');
  g.fillStyle = '#7F796F'; g.beginPath(); g.arc(mid, mid, 0.05 * u, 0, Math.PI * 2); g.fill();
  // where one piece ends and the next begins: a dark hairline gap
  for (const t of [1, 2]) {
    for (const [ctx, col, w] of [[g, '#5E5A53', 0.014 * u], [k, '#202020', 0.02 * u]]) {
      ctx.fillStyle = col;
      ctx.fillRect(t * u - w / 2, 0, w, S);
      ctx.fillRect(0, t * u - w / 2, S, w);
    }
  }
  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: tex(c, true), bump: tex(h, false) };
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

    const key = new THREE.DirectionalLight(0xfff1de, 1.55);
    key.position.set(3.0, 7.5, 3.4);
    key.castShadow = true;
    const big = devicePixelRatio >= 2 && matchMedia('(pointer: fine)').matches;
    key.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 });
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
    // a nearby lamp: its fall-off grades each face the way a desk light does a real cube
    const lamp = new THREE.PointLight(0xfff3e4, 6, 0, 2);
    lamp.position.set(2.2, 4.6, 3.4);
    // a soft cool fill from the front left, so the left face is modelled and catches some sheen
    const fill2 = new THREE.DirectionalLight(0xe6eefc, 0.5);
    fill2.position.set(-3.5, 1.5, 6);
    scene.add(fill2);
    scene.add(lamp);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.42, color: 0x000000 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.9; // set lower, so the cube's shadow falls farther off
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

    const mech = mechanismTextures();
    const bodyMat = new THREE.MeshStandardMaterial({ map: mech.map, bumpMap: mech.bump, bumpScale: 1.2, color: 0xffffff, roughness: 0.58, metalness: 0 });
    this.plainMats = STICKER_HEX.map((hex) => plastic({ color: new THREE.Color(hex) }));
    this.mats = this.plainMats;
    this.letterMats = null;
    this.unexposedMat = new THREE.MeshStandardMaterial({ map: hatchTexture(), color: 0xffffff, roughness: 0.9, vertexColors: true });
    this.logoMat = plastic({ map: logoTexture(STICKER_HEX[0]), color: 0xffffff });
    // the floor of the crevices between pieces: dark, matte, out of the light
    const cavityMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.95, metalness: 0 });
    this.outlineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

    this.cubies = new Map(); // "x,y,z" -> group
    const addBody = (parent, x, y, z) => {
      const body = new THREE.Mesh(bodyGeometry(x, y, z), [bodyMat, cavityMat]);
      body.castShadow = true;
      body.receiveShadow = true;
      parent.add(body);
    };
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.userData.home = new THREE.Vector3(x, y, z);
      addBody(g, x, y, z);
      this.inner.add(g);
      this.cubies.set(`${x},${y},${z}`, g);
    }
    addBody(this.inner, 0, 0, 0); // the core: never turns, fills the middle so the cube never shows through

    // tile shapes, shared between every tile cut the same way
    const tileGeos = new Map(), outlineGeos = new Map();
    this.stickers = STICKERS.map((s) => {
      const g = this.cubies.get(s.pos.join(','));
      const n = new THREE.Vector3(...s.normal);
      const p = new THREE.Vector3(...s.pos);
      const holder = new THREE.Group();
      // a consistent "up" on every face so sticker letters read upright
      const up = Math.abs(n.y) > 0.5 ? new THREE.Vector3(0, 0, -n.y) : new THREE.Vector3(0, 1, 0);
      const xAxis = new THREE.Vector3().crossVectors(up, n).normalize();
      holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, up, n));
      holder.position.copy(n).multiplyScalar(0.5);
      // which of the tile's sides (R T L B in the holder) are the cube's own edges
      const px = Math.round(p.dot(xAxis)), py = Math.round(p.dot(up));
      const edges = [px === 1, py === 1, px === -1, py === -1];
      const seams = edges.filter((e) => !e).length; // 2 corner, 3 edge, 4 centre
      const radii = CORNER_SIDES.map(([ix, iy]) => (edges[ix] && edges[iy] ? R_CUBE : edges[ix] || edges[iy] ? R_MIX : R_INNER[seams]));
      const dome = seams === 4 ? DOME : 0;
      // crevice shading per side: deepest round the centre, lighter between edges and corners
      const nb = [[px + 1, py], [px, py + 1], [px - 1, py], [px, py - 1]];
      const deepShade = edges.map((e, k) => (e ? 0 : seams === 4 || (!nb[k][0] && !nb[k][1]) ? 0.88 : 0.7));
      const key = edges.join();
      if (!tileGeos.has(key)) {
        tileGeos.set(key, tileGeometry(edges, radii, SQUIRCLE[seams], dome, deepShade));
        outlineGeos.set(key, outlineGeometry(radii, SQUIRCLE[seams], dome));
      }
      const mesh = new THREE.Mesh(tileGeos.get(key), this.mats[s.face]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      holder.add(mesh);
      const outline = new THREE.Mesh(outlineGeos.get(key), this.outlineMat);
      outline.renderOrder = 2;
      outline.visible = false;
      holder.add(outline);
      g.add(holder);
      return { mesh, holder, outline, color: s.face, centre: seams === 4 };
    });

    this.colors = STICKERS.map((s) => s.face);
    this.stickers.forEach((st, i) => this.paint(i, st.color));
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
      this.letterMats = STICKER_HEX.map((hex, i) => plastic({ map: letterTexture(hex, 'WRGYOB'[i], i === 0 || i === 3 || i === 4), color: 0xffffff }));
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
    // a white centre wears our printed mark (letters mode shows its letter instead)
    s.mesh.material = c === 0 && s.centre && this.mats === this.plainMats ? this.logoMat : c >= 0 && c < 6 ? this.mats[c] : this.unexposedMat;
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
