// Shared kit for the hardware models: scene helper plus bigger parts. Millimetres, y up.
import * as T from './three.module.min.js';
import { mat, metal, gold, box, cyl, part, rounded, pcb, pins, pads, chip, smd, usbC, esp32Wroom, jst } from './parts.js';
export { T, mat, metal, gold, box, cyl, part, rounded, pcb, pins, pads, chip, smd, jst };

export const C = { v: '#d9342b', g: '#24272b', d: '#2f7fd6', c: '#f0c02a', a: '#3fae5a', p: '#9b59d0', o: '#e8862e', w: '#e9e9e4', k: '#16181b' };
export const BUILT = 'Planned build, not assembled yet. Sizes are close but approximate, and the layout is one possible arrangement.';
export const DRAFT = 'Draft design. This has not been built, and parts may change. Sizes are approximate.';

/* spec: { 'Group name': { id: [ref, name, what it does, connects to] } } */
export function makeInfo(title, sub, note, spec, view = [.42, -.5]) {
  const groups = [], parts = {};
  for (const g in spec) { groups.push([g, Object.keys(spec[g])]); Object.assign(parts, spec[g]); }
  return { title, sub, note, view, groups, parts };
}
export function kit() {
  const root = new T.Group(), items = [], wires = [];
  const pt = ([obj, p]) => ({ obj, p: new T.Vector3(...p) });
  return {
    root, items, wires,
    add(id, obj, pos = [0, 0, 0], ex = [0, 0, 0], o = {}) {
      if (obj.isMesh) { const g = new T.Group(); g.add(obj); obj = g; }   // keep a bare mesh's own offset
      if (id) obj.userData.part = id; if (o.ghost) obj.userData.ghost = true;
      obj.position.set(...pos); if (o.rot) obj.rotation.set(...o.rot); root.add(obj);
      items.push({ obj, home: obj.position.clone(), off: new T.Vector3(...ex) }); return obj;
    },
    loosen(obj, ex) { items.push({ obj, home: obj.position.clone(), off: new T.Vector3(...ex) }); },
    wire(id, color, r, ...pts) { wires.push([id, color, r, pts.map(pt)]); },
    /* several wires side by side from board to board, each lifting off before it crosses */
    run(id, colors, A, pa, B, pb, { up = 14, upB = up, da = [0, 1, 0], db = [0, 1, 0], r = .6 } = {}) {
      colors.forEach((c, i) => {
        const a = pa[i], b = pb[i], k = 1 + i * .09, off = (p, d, u) => p.map((v, j) => v + d[j] * u * k);
        wires.push([id, c, r, [pt([A, a]), pt([A, off(a, da, up)]), pt([B, off(b, db, upB)]), pt([B, b])]]);
      });
    },
  };
}
export function decal(w, h, lines, { color = '#f4f6ef', bg = null, size = 2.4 } = {}) {   // lies flat, facing up
  const k = Math.min(16, 900 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(8, w * k); c.height = Math.max(8, h * k);
  const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${size * k}px "IBM Plex Mono",monospace`;
  [].concat(lines).forEach((t, i, a) => x.fillText(t, c.width / 2, c.height / 2 + (i - (a.length - 1) / 2) * size * 1.35 * k));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: !bg, depthWrite: !!bg, toneMapped: false })); m.rotation.x = -Math.PI / 2; return m;
}
const put = (o, x, y, z, ...rot) => { o.position.set(x, y, z); if (rot.length) o.rotation.set(rot[0], rot[1] || 0, rot[2] || 0); return o; };  // keeps its own rotation unless one is given
const G = (...k) => { const g = new T.Group(); k.flat().forEach(o => g.add(o)); return g; };
export { put, G };
export const sph = (r, m, x = 0, y = 0, z = 0) => put(new T.Mesh(new T.SphereGeometry(r, 28, 18), m), x, y, z);
export const tor = (r, t, m) => new T.Mesh(new T.TorusGeometry(r, t, 12, 48), m);
/* a round bar between two points */
export function bar(a, b, r, m) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), c = cyl(r, r, d.length(), m, 0, 0, 0, 16);
  c.position.copy(A).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return c;
}
const black = (o = {}) => mat('#1b1d20', o), grey = () => mat('#8d959b'), white = () => mat('#eceee9');

/* ---------- computers ---------- */
/* Raspberry Pi 5, 85 x 56. ids name the clickable pieces. USB sockets on +x, pin header along -z. */
export function pi5({ board = 'pi', gpio = 'gpio', cooler = 'cooler' } = {}) {
  const H = 1.6, hole = [[-39, -24.5], [19, -24.5], [-39, 24.5], [19, 24.5]].map(p => [...p, 1.35]);
  const b = part(board, pcb(85, 56, H, '#1f7a4a', { r: 3, holes: hole, texts: [['Raspberry Pi 5', -6, 24, 2.6]] }));
  const usb = (z, c) => b.add(box(17.5, 15, 13, metal(), 36.5, H + 7.5, z), box(.6, 4, 11, mat(c), 45.4, H + 4, z), box(.6, 4, 11, mat(c), 45.4, H + 11, z));
  usb(-18, '#1b1d20'); usb(-.5, '#2566c8');
  b.add(box(21, 13.5, 16, metal(), 34.8, H + 6.75, 18.2), box(.6, 9, 11, black(), 45.5, H + 6, 18.2));
  b.add(put(usbC(), -31.3, H, 25.2, 0, Math.PI, 0), box(6.5, 3, 7, metal(), -16.7, H + 1.5, 25.6), box(6.5, 3, 7, metal(), -3.2, H + 1.5, 25.6));
  b.add(box(15, 2, 15, metal('#b9bec2'), -13, H + 1, -2), chip(11, 1, 14, 6, H, -4), chip(8, 1, 8, 17, H, 8), box(2.6, 5, 18, white(), 8, H + 2.5, 18), box(2.6, 5, 18, white(), 15, H + 2.5, 18));
  for (let i = 0; i < 8; i++) b.add(smd(-34 + i * 5, H, 13 + (i % 3) * 2, i % 2));
  const g = part(gpio, box(51, 2.5, 5.1, black(), -10, H + 1.25, -24.5)), pin = n => [-34.1 + Math.floor((n - 1) / 2) * 2.54, H + 8.5, n % 2 ? -23.2 : -25.8];
  const gm = gold(), pg = new T.BoxGeometry(.64, 8.5, .64); for (let n = 1; n <= 40; n++) { const [x, , z] = pin(n); g.add(put(new T.Mesh(pg, gm), x, H + 4.2, z)); }
  const group = G(b, g); let cool = null;
  if (cooler) {
    cool = part(cooler, box(58, 2.5, 38, metal('#b6bcc1'), -8, H + 4, 0)); for (let i = 0; i < 10; i++) cool.add(box(26, 8, 1, metal('#b6bcc1'), -23, H + 9, -17 + i * 3.8));
    cool.add(put(cyl(15, 15, 7, black(), 0, 0, 0), 6, H + 9, 0), put(cyl(5, 5, .6, grey()), 6, H + 12.7, 0)); for (let i = 0; i < 7; i++) cool.add(put(box(9, .5, 3.4, mat('#3a3f44')), 6 + Math.cos(i * .9) * 9, H + 12.6, Math.sin(i * .9) * 9, 0, -i * .9, 0));
    group.add(cool);
  }
  const P = { group, pin, cool, usb3: [46, 9, -.5], usb2: [46, 9, -18], eth: [46, 8, 18], power: [-31.3, 3, 31] };
  return P;
}
/* ESP32-style dev board, w x d; pin(side, i) */
export function devBoard(title, { w = 28, d = 55, n = 15, color = '#26282c', small = false, usb = true } = {}) {
  const H = 1.6, z = i => (i - (n - 1) / 2) * 2.54, L = [], R = []; for (let i = 0; i < n; i++) { L.push([-w / 2 + 1.5, z(i)]); R.push([w / 2 - 1.5, z(i)]); }
  const g = G(pcb(w, d, H, color, { r: 1.5, texts: [[title, 0, small ? 1 : -2, small ? 1.7 : 1.9]] }), pads([...L, ...R], H), pins([...L, ...R], H, 5));
  if (usb) g.add(put(usbC(), 0, H, -d / 2 + 3.4));
  if (small) g.add(box(10, 2, 9, metal('#c9c7bd'), 0, H + 1, d / 2 - 8), box(2, 1.5, 3, white(), -6, H + .7, -d / 2 + 8));
  else { const m = put(esp32Wroom(), 0, H, d / 2 - 12.8); g.add(m, chip(5, 1, 5, 0, H, -d / 2 + 13)); for (const s of [-1, 1]) g.add(box(3.4, 2, 3.4, metal('#9aa0a6'), s * 8, H + 1, -d / 2 + 6)); }
  g.userData.pin = (side, i) => { const p = (side === 'L' ? L : R)[i]; return [p[0], H, p[1]]; }; g.userData.usb = [0, H + 1.6, -d / 2 - 4]; return g;
}
/* small sensor or radio board with one pin row along +z */
export function module(title, { w = 25.4, d = 17.8, n = 6, color = '#1d1f22', qt = false, build } = {}) {
  const H = 1.6, P = []; for (let i = 0; i < n; i++) P.push([(i - (n - 1) / 2) * 2.54, d / 2 - 2.4]);
  const g = G(pcb(w, d, H, color, { r: 1.6, texts: [[title, 0, -d / 2 + 2.2, Math.min(2.1, w / title.length * 1.35)]] }), pads(P, H));
  if (qt) for (const s of [-1, 1]) g.add(put(jst(6, 3, 4.2), s * (w / 2 - 2.3), H, 0, 0, s > 0 ? 0 : Math.PI, 0));
  if (build) build(g, H); else g.add(chip(4, 1, 4, 0, H, 0), smd(-5, H, 1), smd(5, H, -1));
  g.userData.pin = i => [P[i][0], H, P[i][1]]; return g;
}
export function laptop() {
  const g = G(rounded(300, 14, 210, 8, metal('#aeb4b9')), box(258, .6, 92, mat('#24272b'), 0, 14.2, -30), box(96, .5, 60, mat('#969da2'), 0, 14.2, 60));
  for (let r = 0; r < 5; r++) g.add(box(250, .6, 13, mat('#3a3f44'), 0, 14.6, -66 + r * 18));
  const s = G(put(rounded(300, 6, 196, 8, metal('#aeb4b9')), 0, 0, 0), put(decal(278, 174, ['live readings'], { bg: '#0f2438', color: '#8fe0b0', size: 16 }), 0, 6.3, 0)); put(s, 0, 14 + 95, -128, 1.32); g.add(s); return g;
}
export function tablet(title) { return G(rounded(240, 8, 165, 8, black()), put(decal(222, 147, title, { bg: '#0f2438', color: '#9fd4ff', size: 13 }), 0, 8.2, 0)); }

/* ---------- radios and antennas ---------- */
export function usbStick(title, color = '#b9bfc4') { return G(rounded(60, 13, 26, 2, color === '#b9bfc4' ? metal(color) : mat(color)), box(16, 5, 12.5, metal(), -38, 6.5, 0), put(cyl(3.1, 3.1, 9, gold()), 34, 6.5, 0, 0, 0, Math.PI / 2), put(decal(48, 12, title, { color: color === '#b9bfc4' ? '#1b1d20' : '#ffffff', size: 5 }), 0, 13.1, 0)); }  // plug at -x, antenna at +x
export const whip = (h = 170, r = 4) => G(cyl(r, r * 1.2, h * .82, black(), 0, h * .5, 0), cyl(r * .55, r * .8, 14, gold(), 0, 4, 0), put(sph(r, black()), 0, h * .91, 0));
export function gnssPuck() { return G(rounded(46, 13, 40, 8, black()), put(rounded(38, 2, 32, 7, mat('#2a2d31')), 0, 13, 0), put(decal(24, 8, 'GNSS', { size: 6 }), 0, 15.2, 0)); }
export function gnssBoard() { return module('NEO-M9N GNSS', { w: 38, d: 38, n: 8, color: '#b3202c', build: (g, H) => g.add(chip(12, 2.4, 16, -2, H, 0), put(cyl(3, 3, 12, gold()), 14, H + 3, -14, Math.PI / 2, 0, 0), put(usbC(), -19, H, 0, 0, Math.PI / 2, 0)) }); }
export const lora = () => module('RFM95W LoRa', { w: 29, d: 25, n: 9, color: '#1d1f22', build: (g, H) => g.add(box(16, 1, 16, mat('#1d5aa8'), 0, H + .5, -1), box(11, 2, 11, metal('#c9c7bd'), -1, H + 1.6, -1), cyl(1.6, 1.6, 2, gold(), 11, H + 1, -8)) });
export function mast(h, r = 14) { return G(cyl(r, r, h, metal('#b4babf'), 0, h / 2, 0)); }
export function collinear(h = 420) { return G(cyl(9, 9, h, mat('#eef0ec'), 0, h / 2 + 34, 0), put(sph(9, mat('#eef0ec')), 0, h + 34, 0), cyl(12, 12, 34, metal(), 0, 17, 0), cyl(8, 8, 18, metal(), 0, -9, 0)); }
export function groundPlane(s = .5) { const g = G(box(26, 4, 26, metal()), cyl(8, 8, 20, metal(), 0, -10, 0), bar([0, 2, 0], [0, 440 * s, 0], 2.2, gold())); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.add(bar([x * 10, 0, z * 10], [x * 240 * s, -330 * s, z * 240 * s], 2.2, gold())); return g; }
export function dipole(arm = 150) { const g = G(rounded(34, 14, 24, 4, black())); for (const s of [-1, 1]) g.add(bar([s * 10, 12, 0], [s * (arm * .5), arm * .9, 0], 2.2, metal()), bar([s * (arm * .5), arm * .9, 0], [s * (arm * .62), arm * 1.12, 0], 1.4, metal()), put(sph(3, metal()), s * arm * .62, arm * 1.12, 0)); return g; }
export function tripod(h = 260, sp = 120) { const g = G(cyl(22, 22, 16, black(), 0, h, 0), cyl(10, 10, 70, black(), 0, h - 40, 0)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; g.add(bar([0, h - 20, 0], [Math.cos(a) * sp, 4, Math.sin(a) * sp], 8, black()), put(sph(10, black()), Math.cos(a) * sp, 8, Math.sin(a) * sp)); } return g; }
export function walkie(color = '#e0a32a') { const g = G(put(rounded(54, 28, 100, 8, mat(color)), 0, 0, 0)); g.add(box(34, 1.6, 22, mat('#a9c0a0'), 0, 28.6, -26), box(40, 1.4, 30, black(), 0, 28.6, 22), put(cyl(6, 8, 70, black()), -16, 14, -84, Math.PI / 2), put(cyl(8, 8, 10, black()), 14, 14, -54, Math.PI / 2)); for (let i = 0; i < 4; i++) g.add(box(34, 1, 2.4, grey(), 0, 29.6, 12 + i * 6)); return put(G(g), 0, 0, 0); }
export function rockblock() { return G(rounded(45, 6, 45, 2, black()), box(38, 4, 38, metal('#c9c7bd'), 0, 8, 0), put(box(26, 4, 26, mat('#e9e2cf')), 0, 12, 0), put(decal(34, 8, 'RockBLOCK', { color: '#1b1d20', size: 5 }), 0, 14.2, 0)); }

/* ---------- boxes, power ---------- */
/* open box with see-through walls. Returns {base, lid}; place the lid at y = h */
export function enclosure(w, h, d, color = '#dfe7e2') {
  const pl = () => mat(color, { transparent: true, opacity: .26, roughness: .25 }), base = G(rounded(w, 3, d, 5, mat('#c5cfc9')));
  base.add(box(3, h - 3, d - 8, pl(), -w / 2 + 1.5, h / 2 + 1.5, 0), box(3, h - 3, d - 8, pl(), w / 2 - 1.5, h / 2 + 1.5, 0), box(w - 8, h - 3, 3, pl(), 0, h / 2 + 1.5, -d / 2 + 1.5), box(w - 8, h - 3, 3, pl(), 0, h / 2 + 1.5, d / 2 - 1.5));
  for (const x of [-1, 1]) for (const z of [-1, 1]) base.add(cyl(4, 4, h - 3, mat('#aeb9b3'), x * (w / 2 - 5), h / 2 + 1.5, z * (d / 2 - 5), 18));
  const lid = G(rounded(w, 4, d, 5, pl())); for (const x of [-1, 1]) for (const z of [-1, 1]) lid.add(cyl(3, 3, 1.2, metal(), x * (w / 2 - 8), 4.5, z * (d / 2 - 8), 18));
  return { base, lid };
}
export const gland = (r = 8) => G(cyl(r, r, 10, black(), 0, 0, 0, 6), cyl(r * .75, r, 8, black(), 0, -9, 0, 18));
export function solar(w, d) { const g = G(rounded(w, 6, d, 4, metal('#c2c8cc')), box(w - 12, .8, d - 12, mat('#142a52', { roughness: .2, metalness: .3 }), 0, 6.3, 0)); const n = Math.max(3, Math.round(w / 45)), m = Math.max(2, Math.round(d / 45)); for (let i = 1; i < n; i++) g.add(box(.8, .3, d - 12, metal('#8fa3c4'), -w / 2 + 6 + i * (w - 12) / n, 6.8, 0)); for (let i = 1; i < m; i++) g.add(box(w - 12, .3, .8, metal('#8fa3c4'), 0, 6.8, -d / 2 + 6 + i * (d - 12) / m)); return g; }
export function cell(title = '18650', r = 9.2, L = 65, color = '#2f6fb5') { return G(put(cyl(r, r, L, mat(color, { roughness: .35 })), 0, r, 0, 0, 0, Math.PI / 2), put(cyl(r * .45, r * .45, 2, metal()), L / 2 + 1, r, 0, 0, 0, Math.PI / 2), put(cyl(r * .92, r * .92, .6, metal()), -L / 2 - .2, r, 0, 0, 0, Math.PI / 2), put(decal(L * .7, 8, title, { size: 5 }), 0, r * 2 + .1, 0)); }
export function holder(title) { const g = G(box(76, 4, 22, black(), 0, 2, 0), box(3, 14, 22, black(), -37, 7, 0), box(3, 14, 22, black(), 37, 7, 0)); const c = cell(title); c.position.y = 3; g.add(c); return g; }
export function block(w, h, d, color, title, { tc = '#f4f6ef', size = 7, r = 4 } = {}) { const g = G(rounded(w, h, d, r, mat(color))); if (title) g.add(put(decal(w * .9, Math.min(d * .9, size * 3.4), title, { color: tc, size }), 0, h + .15, 0)); return g; }
export function breadboard() { const g = G(rounded(83, 8.5, 55, 2, mat('#f1efe8')), box(80, .3, 1, mat('#d9342b'), 0, 8.6, -24.5), box(80, .3, 1, mat('#2f6fd6'), 0, 8.6, 24.5), box(80, .4, 3, mat('#d5d2c8'), 0, 8.5, 0)); const h = mat('#4a4a46'), geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2); const I = new T.InstancedMesh(geo, h, 30 * 10), M = new T.Matrix4(); let n = 0; for (let i = 0; i < 30; i++) for (let j = 0; j < 10; j++) { M.makeTranslation((i - 14.5) * 2.54, 8.62, (j < 5 ? -13.9 : -8.8 + 12.6) + (j % 5) * 2.54); I.setMatrixAt(n++, M); } g.add(I); g.userData.hole = (i, j) => [(i - 14.5) * 2.54, 9, (j < 5 ? -13.9 : 3.8) + (j % 5) * 2.54]; g.userData.rail = (i, s) => [(i - 14.5) * 2.54, 9, s * 22.3]; return g; }
export function fuse() { return G(put(cyl(6, 6, 34, black()), 0, 6, 0, 0, 0, Math.PI / 2), box(12, 10, 5, mat('#e0b030'), 0, 12, 0)); }
export function wago() { return G(rounded(20, 8, 18, 2, mat('#d6d9d6', { transparent: true, opacity: .85 })), box(5, 2, 14, mat('#e8862e'), -5.5, 9, 1), box(5, 2, 14, mat('#e8862e'), 5.5, 9, 1)); }
export function psu() { return G(rounded(44, 28, 70, 8, white()), box(3, 16, 1.6, metal(), -7, 14, -42), box(3, 16, 1.6, metal(), 7, 14, -42), put(decal(34, 12, '27 W', { color: '#454b53', size: 8 }), 0, 28.2, 0)); }

/* ---------- sensors ---------- */
export function ds18(L = 50) { return G(cyl(3, 3, L, metal(), 0, L / 2, 0), put(sph(3, metal()), 0, 0, 0), cyl(3.6, 3.6, 10, black(), 0, L + 4, 0)); }
export function camera(hood = false) { const g = G(pcb(38, 38, 1.6, '#1d5a3a', { r: 2 }), box(26, 8, 26, black(), 0, 5.6, 0), cyl(16, 16, 12, black(), 0, 15, 0), cyl(14, 15, 26, black(), 0, 34, 0), cyl(12, 12, 1, mat('#3b5a8a', { roughness: .05, metalness: .5 }), 0, 47, 0)); for (let i = 0; i < 2; i++) g.add(cyl(15.6, 15.6, 5, mat('#33373b'), 0, 25 + i * 12, 0, 24)); if (hood) g.add(cyl(18, 15, 14, black(), 0, 52, 0)); return g; }  // looks along +y
export const mlx = () => module('MLX90640', { w: 25.4, d: 25.4, n: 6, qt: true, build: (g, H) => g.add(cyl(4.7, 4.7, 5, metal(), 0, H + 2.5, -1), cyl(3.1, 3.1, 4, metal('#8a9096'), 0, H + 6.5, -1), cyl(2.3, 2.3, .4, mat('#15181c', { roughness: .1 }), 0, H + 8.6, -1)) });
export function tag424() { return G(cyl(15, 15, .6, white(), 0, .3, 0, 40), put(tor(11, .35, metal('#c98a4a')), 0, .65, 0, Math.PI / 2), put(tor(9, .35, metal('#c98a4a')), 0, .65, 0, Math.PI / 2), box(2.4, .5, 2.4, black(), 0, .8, 0)); }
export function oled(t = 'PASS') { return module('', { w: 35, d: 36, n: 7, qt: true, color: '#1d1f22', build: (g, H) => g.add(box(27, 1.6, 19, black(), 0, H + .8, -2), put(decal(22, 12, t, { bg: '#05080c', color: '#8fe0ff', size: 6 }), 0, H + 1.7, -2)) }); }
export function pn532() { const g = G(pcb(43, 41, 1.6, '#c21f2e', { r: 2, texts: [['PN532 NFC', -3, -14, 2.6]] }), chip(6, 1, 6, 12, 1.6, -11), box(6, 3, 8, mat('#c8202e'), 14, 3, 0)); for (let i = 0; i < 4; i++) { const s = 33 - i * 2.6, y = 1.72, z = 4, gm = gold(), d = s * .72; g.add(box(s, .1, .6, gm, -2, y, z - d / 2), box(s, .1, .6, gm, -2, y, z + d / 2), box(.6, .1, d, gm, -2 - s / 2, y, z), box(.6, .1, d, gm, -2 + s / 2, y, z)); } g.add(pads([[-19, -4], [-19, -1.5], [-19, 1], [-19, 3.5]], 1.6)); g.userData.pin = i => [-19, 1.6, -4 + i * 2.5]; return g; }
export function heater(w, d) { const g = G(rounded(w, 2, d, 3, mat('#d8662a'))); for (let i = 0; i < 5; i++) g.add(box(w - 10, .3, 1.4, mat('#8f3d14'), 0, 2.1, -d / 2 + (i + 1) * d / 6)); return g; }

/* ---------- surroundings ---------- */
export const ground = (w, h, d, color = '#5a4634', o = {}) => box(w, h, d, mat(color, { roughness: 1, ...o }), 0, -h / 2, 0);
export function sandbag(w = 150, h = 48, d = 80) { const g = new T.SphereGeometry(1, 32, 20), p = g.attributes.position, f = v => Math.sign(v) * Math.pow(Math.abs(v), .55); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2 + Math.sin(p.getX(i) * 5) * .8, f(p.getZ(i)) * d / 2); g.computeVertexNormals(); return G(new T.Mesh(g, mat('#b59b6a', { roughness: 1 })), box(w * .5, .6, 1.2, mat('#8a744a'), 0, h / 2 + .2, 0)); }
