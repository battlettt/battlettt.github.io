// Reusable electronic parts. All sizes in millimetres, y is up, boards lie flat in x/z.
import * as T from './three.module.min.js';

export const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .6, metalness: 0, ...o });
export const metal = (c = '#cfd4d8') => mat(c, { metalness: .85, roughness: .32 });
export const gold = () => metal('#e2b94f');

export function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b;
}
export function cyl(r1, r2, h, m, x = 0, y = 0, z = 0, seg = 32) {
  const c = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), m); c.position.set(x, y, z); return c;
}
/* tag everything in a group as one clickable part */
export function part(id, ...kids) {
  const g = new T.Group(); g.userData.part = id; kids.flat().forEach(k => g.add(k)); return g;
}
function roundRect(w, d, r) {
  const s = new T.Shape(), x = w / 2, y = d / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
function slab(shape, h, m) {
  const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(Math.PI / 2); g.translate(0, h, 0); return new T.Mesh(g, m);
}
export const rounded = (w, h, d, r, m) => slab(roundRect(w, d, r), h, m);

/* printed circuit board: bottom at y=0, optional round holes, white silkscreen drawn on top.
   texts: [text, x, z, size mm, rotation] */
export function pcb(w, d, h, color, { r = 1.6, holes = [], texts = [] } = {}) {
  const s = roundRect(w, d, r), g = new T.Group();
  holes.forEach(([x, z, rr]) => { const p = new T.Path(); p.absarc(x, z, rr, 0, Math.PI * 2, true); s.holes.push(p); });
  g.add(slab(s, h, mat(color, { roughness: .5 })));
  holes.forEach(([x, z, rr]) => { const t = new T.Mesh(new T.RingGeometry(rr, rr + .55, 24), gold()); t.rotation.x = -Math.PI / 2; t.position.set(x, h + .02, z); g.add(t); });
  if (texts.length) {
    const k = 22, c = document.createElement('canvas'); c.width = w * k; c.height = d * k;
    const x = c.getContext('2d'); x.fillStyle = '#f4f6ef'; x.textAlign = 'center'; x.textBaseline = 'middle';
    texts.forEach(([t, px, pz, size, rot = 0]) => { x.save(); x.translate((px + w / 2) * k, (pz + d / 2) * k); x.rotate(rot); x.font = `600 ${size * k}px "IBM Plex Mono",monospace`; x.fillText(t, 0, 0); x.restore(); });
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
    const p = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
    p.rotation.x = -Math.PI / 2; p.position.y = h + .04; p.userData.nopick = true; g.add(p);
  }
  return g;
}
/* row of header pins under (and through) a board; points are [x, z] */
export function pins(pts, boardH, down = 6) {
  const g = new T.Group(), b = mat('#17191c');
  const gp = gold(), bg = new T.BoxGeometry(2.45, 2.5, 2.45), pg = new T.BoxGeometry(.64, down + boardH + 2, .64);
  pts.forEach(([x, z]) => {
    const a = new T.Mesh(bg, b); a.position.set(x, -1.25, z);
    const p = new T.Mesh(pg, gp); p.position.set(x, (boardH + 2 - down) / 2, z); g.add(a, p);
  });
  return g;
}
/* solder pads around holes along a board edge */
export function pads(pts, h) {
  const g = new T.Group(), m = gold(), geo = new T.CylinderGeometry(.85, .85, .08, 18);
  pts.forEach(([x, z]) => { const p = new T.Mesh(geo, m); p.position.set(x, h + .04, z); g.add(p); }); return g;
}
export function chip(w, h, d, x, y, z) {
  const g = new T.Group(); g.add(box(w, h, d, mat('#1b1d20', { roughness: .45 }), x, y + h / 2, z));
  const leg = metal(), n = Math.max(2, Math.round(d / 1.1));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) g.add(box(.6, .25, .4, leg, x + s * (w / 2 + .25), y + .13, z + (i - (n - 1) / 2) * (d / n)));
  return g;
}
export function smd(x, y, z, rot = 0, c = '#b08a5a') {
  const g = new T.Group(); g.add(box(1, .5, .8, mat(c), 0, .25, 0), box(.35, .55, .85, metal(), .65, .27, 0), box(.35, .55, .85, metal(), -.65, .27, 0));
  g.position.set(x, y, z); g.rotation.y = rot; return g;
}
export function usbC() {           // opening faces -z
  const g = new T.Group(), s = roundRect(9, 3.2, 1.5), hole = roundRect(8.2, 2.4, 1.15);
  s.holes.push(hole);
  const geo = new T.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }); geo.translate(0, 1.6, -3.7);
  g.add(new T.Mesh(geo, metal()), box(6.6, .7, 5, mat('#17191c'), 0, 1.6, .6), box(8, 2.3, .6, metal('#9aa0a6'), 0, 1.6, 3.3)); return g;
}
export function esp32Wroom() {     // 18 x 25.5 module, antenna towards +z
  const g = new T.Group(), b = mat('#17191c');
  g.add(box(18, .8, 25.5, b, 0, .4, 0), box(15.8, 2.4, 17.6, metal('#c9c7bd'), 0, 2, -3.2));
  const a = gold(); let x = -6.6;
  for (let i = 0; i < 6; i++) { g.add(box(.5, .08, 4, a, x, .86, 8.9)); if (i < 5) g.add(box(2.64, .08, .5, a, x + 1.32, .86, i % 2 ? 7.1 : 10.7)); x += 2.64; }
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) g.add(box(.9, .3, .8, a, s * 9, .5, -9 + i * 1.27));
  const c = document.createElement('canvas'); c.width = 512; c.height = 570; const k = c.getContext('2d');
  k.fillStyle = '#5b594f'; k.textAlign = 'center'; k.font = '600 50px "IBM Plex Mono",monospace'; k.fillText('ESP32', 256, 250); k.font = '500 34px "IBM Plex Mono",monospace'; k.fillText('WROOM-32E', 256, 310);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const p = new T.Mesh(new T.PlaneGeometry(15.8, 17.6), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.set(0, 3.23, -3.2); g.add(p);
  return g;
}
export function jst(w, h, d, c = '#efe9d8') {  // open face towards +x
  const g = new T.Group(), m = mat(c), in_ = mat('#cfc8b4');
  g.add(box(d, .7, w, m, 0, .35, 0), box(d, .7, w, m, 0, h - .35, 0), box(d, h, .7, m, 0, h / 2, -w / 2 + .35), box(d, h, .7, m, 0, h / 2, w / 2 - .35), box(.8, h, w, in_, -d / 2 + .4, h / 2, 0));
  for (const s of [-1, 1]) g.add(box(d * .7, .5, .5, metal(), 0, h / 2, s * 1));
  return g;
}

/* DFRobot FireBeetle 2 ESP32-E, 25.4 x 60 mm. Pin positions read off DFRobot's board overview. */
const px = (x, y) => [(x - 449.5) * .0996, (y - 565) * .0996];
const row = (x, y0, names) => names.map((n, i) => [n, ...px(x, y0 + i * 25.5)]);
export const FB_LEFT = row(333, 380, ['RST', '3V3', '', 'GND', 'EN', 'SCK', 'MO', 'MI', 'SCL', 'SDA', 'D9', 'D7', 'D6', 'D5', 'D3', 'D2', 'TX', 'RX']);
export const FB_RIGHT = row(566, 482, ['VCC', '3V3', 'GND', 'SCL', 'SDA', 'A4', 'A3', 'A2', 'A1', 'A0', 'D13', 'D12', 'D11', 'D10']);
export function fbPin(side, name) { const p = (side === 'L' ? FB_LEFT : FB_RIGHT).find(q => q[0] === name); return [p[1], 1.6, p[2]]; }
export function fireBeetle() {
  const H = 1.6, all = [...FB_LEFT, ...FB_RIGHT], pts = all.map(p => [p[1], p[2]]);
  const texts = all.filter(p => p[0]).map(p => [p[0], p[1] + (p[1] < 0 ? 2.3 : -2.3), p[2], .95, 0]);
  texts.push(['BAT', 7.6, -13.2 + 3.2, 1, 0], ['+', 5, -11.2, 1.4, 0], ['RST', -7.6, -23.3, .9, 0], ['27/D4', 7.4, -23.3, .9, 0], ['GDI', -6.2, .2, 1, 0]);
  const c = [[-11, -28.3], [11, -28.3], [-11, 28.4], [11, 28.4]].map(p => [...p, 1]);
  const board = part('board', pcb(25.4, 60, H, '#26282c', { holes: c, texts }), pads(pts, H));
  board.add(chip(4.6, .9, 4.6, -5.4, H, -15.5), chip(4.6, 1.5, 4, .6, H, -15.5), chip(2.2, 1, 2.4, 4.6, H, -9.2), chip(2.2, 1, 2, -5.6, H, -5.6));
  [[-7, -19.5], [-8.3, -19.5], [-2, -20.5], [1.5, -20.6], [4, -3], [5.4, -3.2], [-2, -9.5], [1.8, -6], [2.8, -10.4], [-5, -2.6]].forEach(([x, z], i) => board.add(smd(x, H, z, i % 2 ? Math.PI / 2 : 0)));
  board.add(box(1.8, .9, 1.8, mat('#f2f2ee'), -.1, H + .45, -9.2), box(13.5, 1.4, 2.4, mat('#1c1d20'), 0, H + .7, 1.2));
  for (const s of [-1, 1]) board.add(box(2.6, 2.2, 4.4, mat('#1c1d20'), s * 10.6, H + 1.1, -23.3), box(1.2, 1.3, 2.2, metal(), s * 12.4, H + 1.1, -23.3));
  board.add(box(1, .6, .6, mat('#d9342b', { emissive: '#5a0a08' }), 7.3, H + .3, -28.3));
  const header = part('header', pins(pts, H));
  const u = usbC(); u.position.set(0, H, -27); const usb = part('usb', u);
  const j = jst(8, 5.6, 7.4); j.position.set(9.2, H, -15.6); const bat = part('batport', j);
  const m = esp32Wroom(); m.position.set(0, H, 17); const mod = part('esp32', m);
  const g = new T.Group(); g.add(board, header, usb, bat, mod);
  return { group: g, board, header, usb, bat, mod };
}

/* Adafruit STEMMA QT breakout: 25.4 x 17.8 mm, pin row along +z edge */
export function breakout(id, title, sub, names, build, cut) {
  const H = 1.6, n = names.length, P = names.map((nm, i) => [nm, (i - (n - 1) / 2) * 2.54, 6.4]);
  const texts = [[title, 1.2, -7, 1.9], [sub, 1.4, -5, 1]];
  P.forEach(([nm, x, z], i) => texts.push([nm, x, z + (i % 2 ? 1.75 : -1.85), .95]));
  const holes = [[-10.2, -6.4], [10.2, -6.4], [-10.2, 6.4], [10.2, 6.4]].map(p => [...p, 1.25]);
  const g = part(id, pcb(25.4, 17.8, H, '#1d1f22', { r: 2, holes, texts }), pads(P.map(p => [p[1], p[2]]), H));
  for (const s of [-1, 1]) { const j = jst(6, 3, 4.2); j.rotation.y = s > 0 ? 0 : Math.PI; j.position.set(s * 10.4, H, -.2); g.add(j); }
  build(g, H);
  g.userData.pin = name => { const p = P.find(q => q[0] === name); return [p[1], H, p[2]]; };
  return g;
}
export const bh1750 = id => breakout(id, 'BH1750', 'Light Sensor', ['VIN', '3Vo', 'GND', 'SCL', 'SDA', 'ADDR'], (g, H) => {
  g.add(chip(2.4, 1, 2.4, -5, H, .2), chip(2, .6, 2.6, 4.6, H, 1.2));
  g.add(box(3.2, .75, 1.6, mat('#2b2320', { roughness: .15 }), .4, H + .38, -.3), box(1.2, .05, 1, mat('#7a5a3a', { metalness: .4, roughness: .2 }), .4, H + .78, -.3));
  [[-5, -3], [-1.8, -3], [1, -3], [-5, 3.2], [-.6, 3.2]].forEach(([x, z]) => g.add(smd(x, H, z)));
});
export const sht31 = id => breakout(id, 'SHT31', 'Temp & Humidity', ['VIN', 'GND', 'SCL', 'SDA', 'ADDR', 'RST', 'ALRT'], (g, H) => {
  g.add(box(2.5, .9, 2.5, mat('#f3f3ef', { roughness: .4 }), .3, H + .45, -.6), cyl(.45, .45, .06, mat('#3b3b3b'), .3, H + .92, -.6));
  const slot = mat('#08090a'); g.add(box(.9, .05, 5, slot, -3.2, H + .03, -.4), box(.9, .05, 5, slot, 3.8, H + .03, -.4), box(7.9, .05, .9, slot, .3, H + .03, -3));
  [[-5.2, -2.4], [-5.2, .6], [5.6, 3.6], [.3, 2.4]].forEach(([x, z]) => g.add(smd(x, H, z)));
});

/* DFRobot SEN0193, 98 x 23 mm, stands upright: tip at y=0, top at y=98 */
export function soilProbe(bladeId, headId) {
  const ex = s => { const g = new T.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }); g.translate(0, 0, -.8); return g; };
  const a = new T.Shape(); [[-11.5, 17], [0, 0], [11.5, 17], [11.5, 70], [8.5, 73], [-8.5, 73], [-11.5, 70]].forEach(([x, y], i) => i ? a.lineTo(x, y) : a.moveTo(x, y));
  const b = new T.Shape(); [[-8.5, 73], [8.5, 73], [8.5, 76], [11.5, 78], [11.5, 98], [-11.5, 98], [-11.5, 78], [-8.5, 76]].forEach(([x, y], i) => i ? b.lineTo(x, y) : b.moveTo(x, y));
  const m = mat('#17181a', { roughness: .55 });
  const blade = part(bladeId, new T.Mesh(ex(a), m)), head = part(headId, new T.Mesh(ex(b), m.clone()));
  blade.add(box(21, .7, .06, mat('#f4f6ef'), 0, 70, .84));
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const k = c.getContext('2d'); k.fillStyle = '#f4f6ef'; k.translate(64, 256); k.rotate(-Math.PI / 2); k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = '700 44px "IBM Plex Mono",monospace'; k.fillText('SOIL  SEN0193', 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const p = new T.Mesh(new T.PlaneGeometry(11, 44), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.position.set(0, 42, .86); blade.add(p);
  const j = jst(7.9, 4.8, 6); j.rotation.set(Math.PI / 2, 0, Math.PI / 2); j.position.set(0, 94, .8); head.add(j);
  const ch = chip(3.6, 1.3, 4.6, 0, 0, 0); ch.rotation.x = Math.PI / 2; ch.position.set(-4.5, 84, .8); head.add(ch);
  const g = new T.Group(); g.add(blade, head); return { group: g, blade, head };
}
export function lipo(id) {          // 60 x 36 x 7, bottom at y=0, leads leave at -z
  const c = document.createElement('canvas'); c.width = 600; c.height = 360; const k = c.getContext('2d');
  k.fillStyle = '#23262a'; k.textAlign = 'center'; k.font = '700 50px "IBM Plex Mono",monospace'; k.fillText('3.7 V  2000 mAh', 300, 170); k.font = '500 34px "IBM Plex Mono",monospace'; k.fillText('lithium ion polymer', 300, 225);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  const p = new T.Mesh(new T.PlaneGeometry(60, 36), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); p.rotation.set(-Math.PI / 2, 0, Math.PI / 2); p.position.y = 7.04;
  return part(id, rounded(36, 7, 56, 2, mat('#c9cdd1', { metalness: .35, roughness: .4 })), box(34, 5.4, 4, mat('#d9b23a'), 0, 3.4, -28), p);
}
