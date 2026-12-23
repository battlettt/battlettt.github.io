// Print Lab projects: Desk Orbit, Layer Pull, Toolpath Notary and Lawn Bot.
// Sizes and positions follow each project's CAD assembly, simplified. None of them has been built.
// The CAD files use x right, y back, z up; the helpers below take those numbers and place them in the viewer (y up, z front).
import { T, kit, makeInfo, C, G, put, box, cyl, sph, mat, metal, gold, rounded, module, devBoard, pi5, decal, gnssPuck } from '../kit.js';

const NOTE = 'Designed and simulated, not built yet. Shapes follow the CAD design but are simplified: screws, inserts and most wiring are left out.';
const WHITE = '#e4e2dc', GREY = '#8d929b', DARK = '#4a4e57', INK = '#2b2e34', FACE = '#3b3f47', ALU = '#c9ccd1';
const HP = Math.PI / 2;
const B = (w, d, h, m, x, y, z) => box(w, h, d, m, x, z + h / 2, -y);                                   // block: x and y are its centre, z its underside
const CZ = (r, h, m, x, y, z, r2 = r, seg = 40) => cyl(r2, r, h, m, x, z + h / 2, -y, seg);              // upright cylinder, r at the bottom
const CY = (r, l, m, x, y, z, seg = 36) => put(cyl(r, r, l, m, 0, 0, 0, seg), x, z, -(y + l / 2), HP);   // runs back from y
const CX = (r, l, m, x, y, z, seg = 36) => put(cyl(r, r, l, m, 0, 0, 0, seg), x + l / 2, z, -y, 0, 0, HP); // runs right from x
const RB = (w, d, h, r, m, x, y, z) => put(rounded(w, h, d, r, m), x, z, -y);                            // flat rounded slab
const RY = (w, h, t, r, m, x, y, z) => put(rounded(w, t, h, r, m), x, z, -y, -HP);                       // rounded plate facing front, z is its centre
const RX = (d, h, t, r, m, x, y, z) => put(rounded(h, t, d, r, m), x, z, -y, 0, 0, -HP);                 // rounded plate facing sideways
/* turned part from [radius, height] points */
function turned(pts, m, seg = 72) { m.side = T.DoubleSide; m.flatShading = true; return new T.Mesh(new T.LatheGeometry([...pts, pts[0]].map(p => new T.Vector2(...p)), seg), m); }
const ringX = (ro, ri, l, m, x, y, z) => put(turned([[ri, 0], [ro, 0], [ro, l], [ri, l]], m, 48), x, z, -y, 0, 0, -HP);
const shape = pts => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); return s; };
const rect = (w, h, x = 0, y = 0) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
const holeRound = (r, x, y) => { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
const ext = (s, depth, m) => new T.Mesh(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 20 }), m);
const cutOut = (s, ...holes) => { s.holes.push(...holes); return s; };
const plateY = (s, t, m, y) => put(ext(s, t, m), 0, 0, -(y + t));                    // outline drawn in x and z, thickness runs back from y
const plateX = (s, t, m, x) => put(ext(s, t, m), x, 0, 0, 0, HP, 0);                 // same outline seen from the side, thickness runs right from x
/* closed toothed belt round two pulleys, first at the origin, second at distance c along x */
function belt(R, r, c, h, t = 1.4) {
  const loop = (S, e) => { const A = R + e, D = r + e, a = Math.acos((A - D) / c); S.absarc(0, 0, A, a, 2 * Math.PI - a, false); S.absarc(c, 0, D, -a, a, false); S.closePath(); return S; };
  const s = loop(new T.Shape(), t); s.holes.push(loop(new T.Path(), 0)); return ext(s, h, mat('#1d1f23', { roughness: .8 }));
}
/* rotation that sends the local x, up and z axes to the given directions */
const turn = (a, b, c) => { const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...a), new T.Vector3(...b), new T.Vector3(...c))); return [e.x, e.y, e.z]; };
const facing = (w, h, t, o, x, y, z) => put(decal(w, h, t, o), x, z, -y, 0);   // printed label facing front
function motor17(len) { const g = G(rounded(42.3, len, 42.3, 4, mat('#30333a')), cyl(11, 11, 2, metal(), 0, len + 1, 0), cyl(2.5, 2.5, 22, metal(), 0, len + 11, 0, 16)); for (const y of [0, len - 6]) g.add(put(rounded(42.6, 6, 42.6, 4, metal('#aab0b6')), 0, y, 0)); return g; }
function pulley20() { return G(cyl(8, 8, 1.4, metal(), 0, .7, 0), cyl(6.1, 6.1, 8, metal('#b4babf'), 0, 5, 0, 20), cyl(8, 8, 7, metal(), 0, 12, 0)); }

/* ---------- Desk Orbit ---------- */
const orbit = {
  info: makeInfo('Desk Orbit', 'A desk instrument that finds, reads and answers lamps', NOTE, {
    'Sensor face': {
      face: ['M1', 'Front plate', 'Holds the sensors and the camera behind labelled windows. Printed in black so stray light does not bounce.', 'Head frame'],
      quad: ['U3', 'Tracking sensor', 'Four BPW34 photodiodes behind a 7 mm square opening. When a lamp is off centre the patch of light slides over, and the head turns until all four see the same.', 'ADS1115 converter'],
      spec: ['U2', 'AS7341 colour sensor', 'Splits light into 11 channels to work out colour temperature, brightness and the melanopic figure for body clocks.', 'Controller, through a white PTFE window'],
      flick: ['U4', 'OPT101 flicker sensor', 'A fast light sensor that catches flicker the eye misses.', 'Controller'],
      block: ['M2', 'Sensor block', 'Keeps the three sensors in separate light-tight cells. Its square opening is the shadow mask.', 'Front plate'],
      visor: ['Y1', 'Liquid crystal visor', 'A flip-up window over the camera only. It darkens the whole camera view, and never covers the sensors.', 'Controller'] },
    'Brain': {
      brain: ['U1', 'ESP32-S3 camera board', 'Runs the tracking and the light matching, serves the dashboard over Wi-Fi, and has the camera.', 'Every board in the head'],
      adc: ['U5', 'ADS1115 converter', 'Turns the four tracking signals into numbers.', 'Tracking sensor and controller'],
      iface: ['U6', 'Interface board', 'Carries the pin expander, the photodiode amplifier, the visor driver, the fan switch and the heat alarm.', 'Controller, drivers and slip ring'] },
    'Lamp on the back': {
      lamps: ['D1', 'Five lamps', 'Red, green, royal blue, warm white and cool white. Mixed together they copy or balance another lamp.', 'Lamp drivers and heatsink'],
      cup: ['M3', 'Mixing cup and diffuser', 'White printed parts that blend the five colours into one even light.', 'Lamp housing'],
      house: ['M4', 'Lamp housing', 'The back face of the head. It points away from the sensors, so the lamps cannot dazzle them.', 'Head frame'],
      sink: ['HS1', 'Heatsink', 'A 50 mm finned block that takes heat from the lamps.', 'Lamps and fan'],
      fan: ['M5', 'Fan and bracket', 'Blows over the fins. Near 61 C the controller gets a heat alarm, and at 65 C a separate switch cuts the lamps.', 'Heatsink'],
      drv: ['U7', 'Lamp drivers', 'Five small boards, one for each lamp colour, that set its current.', 'Interface board and lamps'] },
    'Head and tilt': {
      core: ['M6', 'Head frame', 'The 100 mm cube frame, sized like a 1U CubeSat.', 'Both tilt shafts'],
      panels: ['M7', 'Panels', 'Close the sides. The solar cells are only a printed pattern.', 'Head frame'],
      armr: ['M8', 'Drive arm', 'Holds the tilt motor, two bearings and the tilt belt.', 'Turntable'], arml: ['M9', 'Cable arm', 'One bearing, and the hollow shaft the head cable passes through.', 'Turntable'],
      covers: ['M10', 'Arm covers', 'The same part twice. They close over the belt and the wiring.', 'Both arms'],
      tilt: ['MO2', 'Tilt motor and belt', 'A thin NEMA 17 motor. The belt turns the 60-tooth pulley 3 to 1.', 'Drive shaft'],
      shaft: ['M11', 'Tilt shafts and bearings', 'Three 6804 bearings carry the head. It tilts from 20 degrees down to straight up.', 'Head frame and arms'] },
    'Pedestal': {
      table: ['M12', 'Turntable', 'Carries both arms and turns without a limit.', 'Pan hub'],
      hub: ['M13', 'Pan hub and nut', 'The 80-tooth pulley and the bearing shaft in one print. In the simulated stress test this part had the smallest margin.', 'Two 6806 bearings'],
      pbear: ['M14', 'Pan bearings', 'Two 6806 bearings set apart, so the head cannot lean.', 'Base shell and hub'],
      slip: ['J1', 'Slip ring', 'Passes 12 wires through the turning joint, so the head can turn without limit.', 'Base board and head'],
      pan: ['MO1', 'Pan motor and belt', 'A NEMA 17 motor that turns the head 4 to 1.', 'Pan hub'],
      board: ['U8', 'Base board', 'The pan motor driver and the 5 V and 3.3 V supplies.', '12 V jack and slip ring'],
      oled: ['U9', 'Small screen', 'Shows the live reading on the base.', 'Controller, through the slip ring'],
      base: ['M15', 'Base shell', 'The 200 mm wide pedestal.', 'The desk'], foot: ['M16', 'Bottom cover and feet', 'Closes the base. Six soft feet grip the desk.', 'Base shell'],
      w: ['W1', 'Head cable', 'Runs from the slip ring, up the cable arm, and through the hollow tilt shaft.', 'Slip ring to interface board'] },
  }, [.3, -.55]),
  build() {
    const k = kit(), Z = 169, UP = 84, w = () => mat(WHITE), slope = .264, head = (id, o, z, x = 0, y = 0, opt) => k.add(id, o, [0, 0, 0], [x, UP + y, z], opt);
    // pedestal
    const shell = turned([[96.8, 3], [100, 3], [86, 56], [84, 58], [21.1, 58], [21.1, 53], [82.8, 53]], mat(GREY), 120), p = shell.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const h = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)), out = 100 - slope * (h - 3), lim = out - 6.4 - (r < out - 1 ? 3 : 0); if (r > 60 && p.getZ(i) > lim) p.setZ(i, lim); }   // flat front for the screen
    shell.geometry.computeVertexNormals(); k.add('base', G(shell, CY(7, 6, mat('#2a2c31'), 0, 88, 24)), [0, 0, 0], [0, 10, 0]);
    const scr = G(rounded(30, 1.2, 19, 1.5, mat('#101318')), put(decal(25, 13, 'LOCKED', { bg: '#05080c', color: '#8fe0ff', size: 5 }), 0, 1.35, 0)); k.add('oled', scr, [0, 31, 86.6], [0, 4, 46], { rot: [HP - Math.atan(slope), 0, 0] });
    const cov = G(CZ(89, 2.8, mat(DARK), 0, 0, 3)); for (let i = 0; i < 6; i++) cov.add(CZ(8, 3, mat('#2e2f31', { roughness: 1 }), Math.cos(i * Math.PI / 3) * 80, Math.sin(i * Math.PI / 3) * 80, 0)); k.add('foot', cov, [0, 0, 0], [0, -96, 0]);
    k.add('board', G(B(50, 70, 1.6, mat('#2f6b4a'), -55, 0, 12.8), B(15, 20, 8, mat('#1b1d20'), -49, -14, 14.4), B(9, 9, 5, metal(), -49, -14, 22.4), B(17, 22, 6, mat('#23457a'), -49, 14, 14.4), CZ(5, 16, mat('#23262a'), -67, -12, 14.4), B(8, 15, 10, mat('#3f9b6c'), -69, 14, 14.4)), [0, 0, 0], [-20, -62, 0]);
    k.add('pan', G(put(motor17(40), 56.8, 13, 0), put(pulley20(), 56.8, 55, 0)), [0, 0, 0], [16, -50, 0]); k.add('pan', put(belt(25.2, 6.1, 56.8, 6), 0, 63.7, 0, -HP), [0, 0, 0], [0, 38, 0]);
    const race = (y, ro, ri, h) => turned([[ri, y], [ro, y], [ro, y + h], [ri, y + h]], metal('#b9bec4'), 48);
    k.add('pbear', G(race(51, 21, 15, 7), race(31, 21, 15, 7)), [0, 0, 0], [0, 28, 0]);
    const hub = turned([[11.25, 22.6], [14.9, 22.6], [14.9, 58], [17, 58], [25.2, 59.2], [25.2, 71.5], [34, 71.5], [34, 78], [11.25, 78]], w()), tooth = mat('#c9c6bd'); const hg = G(hub); for (let i = 0; i < 80; i++) hg.add(put(box(.7, 9, .9, tooth), Math.cos(i * .07854) * 25.2, 67, Math.sin(i * .07854) * 25.2, 0, -i * .07854, 0));
    k.add('hub', hg, [0, 0, 0], [0, 48, 0]); k.add('hub', turned([[14.1, 19.5], [29.5, 19.5], [29.5, 24.5], [19.2, 30.5], [14.1, 30.5]], w(), 12), [0, 0, 0], [0, -34, 0]);
    const slip = k.add('slip', G(CZ(11, 23.4, mat('#3a3d44'), 0, 0, 21.7), CZ(22, 2.4, mat('#3a3d44'), 0, 0, 19.3), CZ(5.5, 6, mat('#3a3d44'), 0, 0, 13)), [0, 0, 0], [0, -58, 0]);
    const tb = k.add('table', G(turned([[12, 78], [83.4, 78], [83.4, 60], [86, 60], [86, 81], [84, 83], [12, 83]], w(), 96), RB(103, 30, 7, 3, mat('#dad7cf'), 0, 0, 83), CZ(24, 7.2, mat('#dad7cf'), 0, 0, 83)), [0, 0, 0], [0, 60, 0]);
    // arms: rounded blades with the motor bay and bearing bore cut through
    const blade = (W, hol) => { const s = new T.Shape(); s.moveTo(-30, 83); s.lineTo(30, 83); s.lineTo(30, 113); s.lineTo(W, Z); s.absarc(0, Z, W, 0, Math.PI, false); s.lineTo(-30, 113); s.closePath(); if (hol) { s.holes.push(holeRound(16.1, 0, Z)); const h = new T.Path(rect(44, 46, 0, 111).reverse().map(q => new T.Vector2(...q))); s.holes.push(h); } return s; };
    k.add('armr', G(plateX(blade(26, true), 29, w(), 53), RX(84, 7, 29, 1.5, w(), 53, 0, 86.5)), [0, 0, 0], [52, UP, 0]); const al = k.add('arml', G(plateX(blade(26, true), 29, w(), -82), RX(84, 7, 29, 1.5, w(), -82, 0, 86.5), B(1.6, 40, 46, mat('#2f6b4a'), -71, 0, 88.5), B(6, 15, 20, mat('#1b1d20'), -67, -5, 101.5), B(7, 5.75, 32.4, mat('#ece7d8'), -66.7, 16.6, 95.3)), [0, 0, 0], [-52, UP, 0]);
    const badge = x => G(ringX(17.4, 16.4, .5, mat('#bab7ae'), x, 0, Z), ringX(4.5, 0.1, .5, mat('#bab7ae'), x, 0, Z), ringX(2.2, .1, .5, mat('#bab7ae'), x, -17, Z + 9));
    k.add('covers', G(plateX(blade(26), 19.6, w(), 82), badge(101.6)), [0, 0, 0], [128, UP, 0]); k.add('covers', G(plateX(blade(26), 19.6, w(), -101.6), badge(-102.1)), [0, 0, 0], [-128, UP, 0]);
    const tm = put(motor17(23), 55, 110.4, 0, 0, 0, -HP), tb2 = put(belt(18.8, 6.1, 58.6, 6), 89.2, Z, 0, 0, HP, -HP); tb2.rotation.set(...turn([0, -1, 0], [0, 0, -1], [1, 0, 0])); tb2.position.x = 83.2;
    k.add('tilt', G(tm, put(pulley20(), 80, 110.4, 0, 0, 0, -HP)), [0, 0, 0], [86, UP, 0]); k.add('tilt', G(tb2, CX(18.8, 7.6, mat('#dad7cf'), 82.6, 0, Z, 60), CX(20.6, 1, w(), 90.6, 0, Z)), [0, 0, 0], [98, UP, 0]);
    k.add('shaft', G(CX(19.5, 4, w(), 46.5, 0, Z), CX(9.9, 33, w(), 50.5, 0, Z)), [0, 0, 0], [22, UP, 0]); k.add('shaft', G(ringX(19.5, 7, 4, w(), -50.5, 0, Z), ringX(9.9, 7, 38, w(), -88.5, 0, Z)), [0, 0, 0], [-22, UP, 0]);
    const br = () => metal('#b9bec4'); k.add('shaft', G(ringX(16, 10, 7, br(), 54, 0, Z), ringX(16, 10, 7, br(), 73, 0, Z)), [0, 0, 0], [38, UP, 0]); k.add('shaft', ringX(16, 10, 7, br(), -61, 0, Z), [0, 0, 0], [-38, UP, 0]);
    // head frame and panels
    const fr = cutOut(shape(rect(93, 93, 0, Z)), new T.Path(rect(88, 88, 0, Z).reverse().map(q => new T.Vector2(...q)))), core = G(plateY(fr, 93, mat(GREY), -46.5)); for (const x of [-1, 1]) for (const z of [-1, 1]) core.add(B(8.5, 93, 8.5, mat(GREY), x * 45.75, 0, Z + z * 45.75 - 4.25), B(8.5, 6.75, 8.5, w(), x * 45.75, -53.4, Z + z * 45.75 - 4.25), B(8.5, 6.75, 8.5, w(), x * 45.75, 53.4, Z + z * 45.75 - 4.25)); head('core', core, 0);
    const pan = () => mat('#262b38'), cellm = () => mat('#2f3f6b', { roughness: .3 }); for (const s of [-1, 1]) { const g = G(RX(92, 82, 2, 1.5, pan(), s > 0 ? 46.6 : -48.6, 0, Z)); for (const y of [-38, -23, 23, 38]) for (const z of [-20.6, 0, 20.6]) g.add(B(.4, 12.4, 18.4, cellm(), s * 48.8, y, Z + z - 9.2)); head('panels', g, 0, s * 12); }
    const top = G(RB(82, 92, 2, 1.5, pan(), 0, 0, Z + 46.6)); for (let i = -3; i < 4; i++) top.add(B(3, 22, .3, mat('#0d0f12'), i * 7, 4, Z + 48.5)); head('panels', top, 0, 0, 26); head('panels', RB(82, 92, 2, 1.5, pan(), 0, 0, Z - 48.6), 0, 0, -16);
    // sensor face
    const hole = (h, v, s) => new T.Path(rect(s, s, h, Z + v).reverse().map(q => new T.Vector2(...q))), fp = cutOut(shape(rect(100, 100, 0, Z)), hole(21.5, 22, 15.6), holeRound(6.5, 21.5, Z - 2), holeRound(4.5, 21.5, Z - 24), holeRound(4.7, -19, Z - 5)), lab = { color: '#aeb4bd', size: 3 };
    head('face', G(plateY(fp, 3.5, mat(FACE), -50), facing(16, 5, 'TRACK', lab, 39, -50.2, Z + 22), facing(20, 5, 'SPECTRUM', { ...lab, size: 2.6 }, 38.5, -50.2, Z - 2), facing(16, 5, 'FLICKER', lab, 38, -50.2, Z - 24), facing(40, 7, 'DESK ORBIT', { ...lab, size: 5.4 }, -18, -50.2, Z - 38)), 118);
    const sb = cutOut(shape(rect(42, 67, 21.5, Z)), hole(21.5, 22, 7), holeRound(6.5, 21.5, Z - 2), holeRound(2.5, 21.5, Z - 24)); head('block', plateY(sb, 5, mat(INK), -46.4), 92);
    const qb = G(B(20, 1.6, 20, mat('#1b1e25'), 21.5, -39.6, Z + 12), RY(12, 12, 1.1, .6, mat('#8fd0cb', { transparent: true, opacity: .55, roughness: .1 }), 21.5, -48.2, Z + 22)); for (const [x, z, a, b] of [[18.96, 24.54, 5.4, 4.3], [24.04, 24.54, 4.3, 5.4], [24.04, 19.46, 5.4, 4.3], [18.96, 19.46, 4.3, 5.4]]) qb.add(B(a, 2, b, mat('#2a2622'), x, -41.4, Z + z - b / 2), B(2.7, .3, 2.7, mat('#4a6a8c', { roughness: .15 }), x, -42.5, Z + z - 1.35)); const Q = head('quad', qb, 66, 34, 22);
    const S = head('spec', G(B(25.4, 1.6, 17.8, mat('#1f3a5c'), 21.5, -40.7, Z - 10.9), B(3.1, 1, 2, mat('#111'), 21.5, -42, Z - 3), CY(8, 1, mat('#f7f7f3'), 21.5, -48, Z - 2)), 66, 46), F = head('flick', G(B(16, 1.6, 14, mat('#c9c2a6'), 21.5, -38.7, Z - 31), B(9.8, 3.5, 6.6, mat('#e6dfc4', { transparent: true, opacity: .9 }), 21.5, -41.3, Z - 27.3), B(2.3, .2, 2.3, mat('#4a4640'), 21.5, -43.2, Z - 25.1)), 66, 34, -22);
    const A = head('adc', G(B(25.4, 1.6, 17.8, mat('#1f3a5c'), 21.5, -29.8, Z + 7), B(4, 1.1, 3, mat('#111'), 21.5, -31.2, Z + 14.5)), 44, 30, 10);
    const bb = G(B(28.1, 1.6, 50.9, mat('#23262c'), -19, -35.3, Z - 43.6), B(18, 3.2, 25.5, metal('#c9c7bd'), -19, -37.7, Z - 11.5), B(9, 3.2, 7.3, metal(), -24.1, -37.7, Z - 44.6), B(9, 3.2, 7.3, metal(), -13.9, -37.7, Z - 44.6), B(8.5, 3, 8.5, mat('#17191c'), -19, -44.5, Z - 9.3), CY(3.8, 4, mat('#17191c'), -19, -49.4, Z - 5), CY(2.4, .3, mat('#3b5a8a', { roughness: .05, metalness: .5 }), -19, -49.7, Z - 5)); for (const x of [-31.7, -6.3]) bb.add(B(2.4, 2.5, 50, mat('#17191c'), x, -33.2, Z - 43)); const U = head('brain', bb, 70, -30);
    const vf = cutOut(shape(rect(37.8, 44.9, -19, Z - 2.75)), new T.Path(rect(31, 32, -19, Z - 5).reverse().map(q => new T.Vector2(...q)))); head('visor', G(plateY(vf, 5, w(), -56.5), B(36, 1.8, 36, mat('#4c5a52', { transparent: true, opacity: .78, roughness: .15 }), -19, -53, Z - 23), B(6, 6, 13, mat(DARK), -42, -53, Z + 10), B(6, 6, 13, mat(DARK), 4, -53, Z + 10)), 160);
    // lamp module on the back
    const sq = s => new T.Path(rect(s, s, 0, Z).reverse().map(q => new T.Vector2(...q))); head('house', G(plateY(cutOut(shape(rect(100, 100, 0, Z)), sq(46)), 3.5, mat(FACE), 46.5), plateY(cutOut(shape(rect(56, 56, 0, Z)), sq(50.8)), 19, mat(FACE), 27.5)), -170);
    head('cup', plateY(cutOut(shape(rect(50, 50, 0, Z)), sq(44)), 16, mat('#f3f2ee'), 31), -138); head('cup', B(50, 1, 50, mat('#ffffff', { transparent: true, opacity: .72 }), 0, 48.4, Z - 25), -152);
    const lampg = G(); [[-14.6, 14.6, '#e0402f'], [14.6, 14.6, '#3fb65a'], [-14.6, -14.6, '#3157e0'], [14.6, -14.6, '#ffc46b'], [0, 0, '#eaf2ff']].forEach(([x, z, c]) => lampg.add(CY(10, 1.6, metal('#d9dde0'), x, 30.1, Z + z, 6), CY(4, 1.6, mat('#e9e6da'), x, 31.7, Z + z), put(sph(2.7, mat(c, { roughness: .2 })), x, Z + z, -33.4))); const L = head('lamps', lampg, -112);
    const hs = G(B(50, 4, 50, metal('#c4c8ce'), 0, 28, Z - 25)); for (let i = 0; i < 10; i++) hs.add(B(1.2, 11, 50, metal('#c4c8ce'), -24.4 + i * 5.42, 20.5, Z - 25)); head('sink', hs, -92);
    const fg = G(plateY(cutOut(shape(rect(40, 40, 0, Z)), holeRound(18.8, 0, Z)), 10, mat('#22252b'), 5), CY(8, 8.6, mat('#2f333a'), 0, 6, Z)); for (let i = 0; i < 7; i++) fg.add(put(box(11, 5, 1, mat('#3a3f47')), Math.cos(i * .898) * 13, Z + Math.sin(i * .898) * 13, -9, 0, .5, i * .898)); head('fan', fg, -66); head('fan', plateY(cutOut(shape(rect(66, 66, 0, Z)), holeRound(18.5, 0, Z)), 3, mat(DARK), 1), -52);
    const dg = G(B(75, 2.5, 66, mat(DARK), 0, -4.8, Z - 33)); for (const [x, z] of [[12.6, 12], [28.9, 12], [12.6, -12], [28.9, -12]]) dg.add(B(15, 1.6, 23, mat('#2f6b4a'), x, -7, Z + z - 11.5), B(8, 5, 8, mat('#1b1d20'), x, -10, Z + z - 4)); dg.add(B(23, 1.6, 15, mat('#2f6b4a'), 0, -7, Z - 41), B(8, 5, 8, mat('#1b1d20'), 0, -10, Z - 38)); const D = head('drv', dg, -34);
    const I = head('iface', G(B(40, 1.6, 60, mat('#2f6b4a'), -18, -12, Z - 26.5), B(7, 3.5, 34, mat('#1b1d20'), -26, -14.4, Z - 17), B(6.4, 3.5, 19, mat('#1b1d20'), -13, -14.4, Z - 2), B(6.4, 3.5, 19, mat('#1b1d20'), -13, -14.4, Z - 23), B(6.6, 4, 10, mat('#1b1d20'), -12, -14.8, Z + 22.5), CY(4, 10, mat('#23262a'), -26, -22.8, Z + 26.5)), -14);
    // wiring: one head cable and short links between the boards
    const at = (x, y, z) => [x, z, -y]; k.wire('w', C.k, 2.2, [slip, at(0, 0, 45)], [slip, at(0, 0, 60)], [tb, at(-14, 0, 87)], [tb, at(-46, 0, 87)], [al, at(-64, 0, 92)], [al, at(-69, 8, 108)]);
    k.wire('w', C.k, 2.2, [al, at(-73, 8, 128)], [al, at(-90, 6, 150)], [al, at(-91, 0, Z)], [al, at(-60, 0, Z)], [I, at(-44, -6, Z)], [I, at(-34, -13, Z)]);
    [[S, at(12, -39, Z - 2), C.d], [A, at(12, -29, Z + 16), C.c], [F, at(16, -38, Z - 24), C.a]].forEach(([o, q, c], i) => k.wire('w', c, .7, [o, q], [o, [q[0] - 6, q[1], q[2] - 5]], [U, at(-2, -30, Z - 14 - i * 5)], [U, at(-6.3, -32, Z - 14 - i * 5)])); k.wire('w', C.o, .7, [Q, at(21.5, -38, Z + 14)], [Q, at(21.5, -34, Z + 10)], [A, at(21.5, -34, Z + 10)], [A, at(21.5, -31, Z + 10)]);
    k.wire('w', C.v, .9, [D, at(20, -7, Z)], [D, at(24, 2, Z + 20)], [L, at(24, 26, Z + 27)], [L, at(16, 30, Z + 20)]);
    return k;
  },
};

/* ---------- Layer Pull ---------- */
/* aluminium extrusion with slot lines, box w x d x h in CAD axes, slots along `ax` */
function profile(w, d, h, x, y, z, ax) {
  const g = G(B(w, d, h, metal('#c9ccd1'), x, y, z)), s = () => mat('#6b7078'), t = .5;
  if (ax === 'z') { for (const i of [-1, 1]) g.add(B(t, 5, h, s(), x + i * w / 2, y - 10, z), B(t, 5, h, s(), x + i * w / 2, y + 10, z), B(5, t, h, s(), x, y + i * d / 2, z)); }
  if (ax === 'x') { for (const i of [-1, 1]) g.add(B(w, t, 5, s(), x, y + i * d / 2, z + 7.5), B(w, t, 5, s(), x, y + i * d / 2, z + 27.5)); g.add(B(w, 5, t, s(), x, y, z + h - .2)); }
  if (ax === 'y') { for (const i of [-1, 1]) g.add(B(t, d, 5, s(), x + i * w / 2, y, z + h / 2 - 2.5), B(5, d, t, s(), x + i * 10, y, z + h - .2)); }
  return g;
}
const pull = {
  info: makeInfo('Layer Pull', 'A desktop machine that pulls printed bars until they break', NOTE, {
    'Test bar and grips': {
      bar: ['X1', 'Test bar', 'A 100 mm dog-bone bar (ISO 527-2 type 1BA). Sixty of them, in twelve settings, make the first experiment.', 'Held by the steel jaws'],
      bar2: ['X1', 'Test bar, upper half', 'The half that leaves with the crosshead when the bar breaks.', 'Held by the upper jaws'],
      grip: ['M1', 'Lower grip', 'A machined aluminium fork, a steel pin and two toothed steel jaws. It was first drawn as a print, and failed the simulated stress test.', 'Load cell'],
      grip2: ['M2', 'Upper grip', 'The same fork, hung on ball washers so the bar lines itself up.', 'Crosshead'],
      cell: ['LC1', 'Load cell', 'An S-shaped 200 kg sensor under the bar. It feels every newton of the pull.', 'NAU7802 amplifier'],
      jig: ['M16', 'Loading jig', 'Sits on the bench. It lines up the bar and the jaws, and its notches guide a pen for the two camera marks.', 'Test bar and jaws'] },
    'Moving part': {
      cross: ['M3', 'Crosshead', 'Two solid printed plates joined by four steel rods and tubes. It rises and pulls the bar.', 'Ball nut and guide rods'],
      nut: ['M4', 'Ball nut', 'Turns the spin of the screw into a straight pull, 4 mm for each turn.', 'Ball screw'],
      screw: ['M5', 'Ball screw and bearing', 'Hangs from the bearing at the top, so it is only ever pulled, never squeezed.', 'Coupler and ball nut'],
      rods: ['M6', 'Guide rods', 'Two 12 mm hardened rods that keep the crosshead straight.', 'Four linear bearings'] },
    'Drive': {
      motor: ['MO1', 'Motor and gearbox', 'A NEMA 17 motor geared down 5.18 to 1.', 'Coupler and motor driver'],
      coup: ['M7', 'Coupler', 'Joins the gearbox to the screw.', 'Motor and screw'],
      tower: ['M8', 'Motor tower and cowl', 'Solid printed tower that holds the motor, with a cover over it.', 'Drive plate'],
      plate: ['M9', 'Drive plate', 'A 10 mm aluminium plate that carries the screw bearing.', 'Top beams'] },
    'Frame and safety': {
      frame: ['M10', 'Aluminium frame', 'The top beams sit on the uprights, so the pull squeezes solid metal, not printed parts.', 'Bench brackets'],
      rails: ['M11', 'Printed corner rails', 'Hold the corners square and carry the panels.', 'Frame'],
      door: ['M12', 'Door', 'Clear polycarbonate in front of the bar. Opening it is meant to cut power to the motor.', 'Door switch'],
      latch: ['M17', 'Door latch', 'A printed tab that hangs in front of the door and keeps it shut. Lift it to open the door. The first version failed its simulated stress test, so it became thicker.', 'Top front rail'],
      panels: ['M13', 'Side and rear panels', 'Polycarbonate, not acrylic, because acrylic shatters. Drawn see-through.', 'Corner rails'],
      stop: ['S1', 'Emergency stop', 'Sits in the motor power line, ahead of everything else. Press it and the motor supply is cut.', '24 V supply and relay board'],
      lim: ['S2', 'Travel switches', 'Stop the crosshead at each end. They are 104 mm apart.', 'ESP32'],
      feet: ['M14', 'Feet and bench brackets', 'The machine is tall and narrow, so four brackets screw it to the bench.', 'Frame'] },
    'Electronics': {
      esp: ['U1', 'ESP32 board', 'Moves the motor, reads the load cell and watches the switches.', 'Computer, by USB'], drv: ['U2', 'TMC2209 motor driver', 'Drives the motor. A small trimmer on it caps the pulling force.', 'ESP32 and motor'],
      amp: ['U3', 'NAU7802 amplifier', 'A 24-bit converter that reads the load cell.', 'Load cell and ESP32'],
      relay: ['U4', 'Door relay board', 'The small door switch only works this relay. The relay contact carries the motor supply, so an open door is meant to cut it.', 'Door switch, stop button and motor driver'],
      box: ['M15', 'Console', 'Holds the four boards, the stop button and the power socket. Drawn see-through.', 'Foot rails'],
      cam: ['C1', 'Camera and arm', 'Watches two marks on the bar to measure its real stretch, because the frame stretches too.', 'Computer, by USB'],
      w: ['W1', 'Cables', 'Load cell, motor and camera cables.', 'Console and computer'] },
  }, [.13, -.6]),
  build() {
    const k = kit(), w = () => mat('#e4e6e9'), clear = () => mat('#bcd6e3', { transparent: true, opacity: .2, roughness: .1 }), rod = () => metal('#d3d6da');
    k.add('frame', G(...[-18, 18].map(y => profile(250, 20, 40, 0, y, 40, 'x')), ...[-105, 105].map(x => profile(40, 300, 20, x, 0, 20, 'y'))), [0, 0, 0], [0, -30, 0]);
    k.add('frame', G(...[-115, 115].map(x => profile(20, 40, 680, x, 0, 80, 'z')))); k.add('frame', G(...[-18, 18].map(y => profile(250, 20, 40, 0, y, 760, 'x'))), [0, 0, 0], [0, 40, 0]);
    const ft = G(); for (const x of [-105, 105]) for (const y of [-135, 135]) ft.add(CZ(11, 20, mat('#3a3c40', { roughness: 1 }), x, y, 0, 12.5)); for (const x of [-1, 1]) for (const y of [-105, 105]) ft.add(B(40, 40, 3, metal('#b9bec5'), x * 145, y, 0), B(3, 40, 40, metal('#b9bec5'), x * 126.5, y, 0)); k.add('feet', ft, [0, 0, 0], [0, -70, 0]);
    // rails brace the four corners
    const rail = (s, z0, up) => { const g = G(B(249.5, 6, 40, w(), 0, s * 31, z0), B(249.5, 30, 5, w(), 0, s * 43, up ? z0 + 35 : z0), B(249.5, 4, 38, w(), 0, s * 56, up ? z0 + 2 : z0)); for (const x of [-1, 1]) g.add(B(21, 11, 46, w(), x * 114, s * 28.5, up ? z0 - 46 : z0 + 40)); return g; };
    k.add('rails', G(rail(-1, 760, true)), [0, 0, 0], [0, 40, 60]); k.add('rails', G(rail(1, 760, true)), [0, 0, 0], [0, 40, -60]); k.add('rails', G(rail(-1, 40)), [0, 0, 0], [0, -30, 60]); k.add('rails', G(rail(1, 40)), [0, 0, 0], [0, -30, -60]);
    // load cell and grips on one axis
    const cs = cutOut(shape(rect(51, 76, 0, 128)), holeRound(12, 0, 128)), cell = k.add('cell', G(plateY(cs, 19, metal('#aab0b8'), -9.5), B(38, 19.4, 2.4, mat('#4b4f56'), -7, 0, 107), B(38, 19.4, 2.4, mat('#4b4f56'), 7, 0, 146.6), CX(4.5, 7, mat('#3a3d42'), -32.5, 0, 128), B(60, 56, 10, metal('#8d939a'), 0, 0, 80), B(60, 56, 10, metal('#8d939a'), 0, 0, 30), CZ(6, 40, metal(), 0, 0, 40)), [0, 0, 0], [0, 0, 0]);
    const fork = up => { const s = up ? 1 : -1, z = up ? 166 : 396, H = (a, h) => up ? z + a : z - a - h, pin = z + s * 48, g = G(B(34, 50, 20, metal(ALU), 0, 0, H(0, 20)), CY(4, 60, metal('#8a9096'), 0, -30, pin)); for (const y of [-1, 1]) g.add(B(34, 12.2, 45, metal(ALU), 0, y * 18.9, H(20, 45)), B(30, 8, 48, metal('#9aa0a8'), 0, y * 5.5, up ? pin - 10 : pin - 38)); for (let i = 0; i < 6; i++) g.add(B(30.2, 17.2, .7, mat('#5e646b'), 0, 0, (up ? pin + 20 : pin - 20) + s * i * 3)); return g; };
    k.add('grip', fork(true)); k.add('grip2', G(fork(false), CZ(6, 50, metal(), 0, 0, 372), CZ(10, 12, metal('#8a9096'), 0, 0, 424, 10, 6)), [0, 0, 0], [0, 46, 0]);
    const half = s => { const c = 281, q = [[5, 50], [5, 29], [3.6, 23], [2.5, 15], [2.5, 0]], r = [...q, ...q.slice().reverse().map(([a, b]) => [-a, b])].map(([a, b]) => [a, c + s * b]); return G(plateY(shape(s > 0 ? r.reverse() : r), 3, mat('#e8862e'), -1.5), B(5.2, 3.4, .8, mat('#ffffff'), 0, 0, c + s * 12.5 - .4)); };
    k.add('bar', half(-1), [0, 0, 0], [0, 0, 44]); k.add('bar2', half(1), [0, 0, 0], [0, 24, 44]);
    const J = [270, 60], lie = G(put(G(half(-1), half(1)), 0, -281, 0)), jg = G(RB(172, 52, 17, 6, mat('#cfd3d8'), 0, 0, 0)); for (const s of [-1, 1]) jg.add(B(48, 30, 1, mat('#7a8087'), s * 53, 0, 16.5), CZ(3.9, 7, mat('#cfd3d8'), s * 67, 0, 16), B(20, 5, 4, mat('#cfd3d8'), s * 18, 7.8, 17), B(20, 5, 4, mat('#cfd3d8'), s * 18, -7.8, 17)); jg.add(B(24, 5, 4, mat('#cfd3d8'), 0, 7.8, 17), B(24, 5, 4, mat('#cfd3d8'), 0, -7.8, 17), lie); lie.rotation.set(...turn([0, 0, 1], [1, 0, 0], [0, 1, 0])); lie.position.y = 19; k.add('jig', jg, [J[0], 0, J[1]], [40, 0, 0]);
    // crosshead
    const slab = z => { const g = G(RB(100, 64, 34, 10, w(), 0, 0, z), B(150, 36, 34, w(), 0, 0, z)); for (const x of [-75, 75]) g.add(CZ(23, 34, w(), x, 0, z), CZ(10.5, 1, metal('#aeb3ba'), x, 0, z + 33.6)); return g; }, cage = G(slab(402), slab(612), facing(60, 14, 'MAX 1 kN', { color: '#6b7078', size: 10 }, 0, -32.3, 419)); for (const x of [-38, 38]) for (const y of [-20, 20]) cage.add(CZ(6, 176, metal(ALU), x, y, 436), CZ(6.5, 7, metal('#8a9096'), x, y, 646, 6.5, 6)); k.add('cross', cage, [0, 0, 0], [0, 70, 0]);
    k.add('nut', G(CZ(21, 8, metal('#8f959d'), 0, 0, 604), CZ(12, 27, metal('#8f959d'), 0, 0, 612)), [0, 0, 0], [0, 40, 0]);
    k.add('rods', G(...[-75, 75].flatMap(x => [CZ(6, 750, rod(), x, 0, 60), RB(28, 47, 13, 6, metal('#b9bdc3'), x, 0, 80), RB(28, 47, 13, 6, metal('#b9bdc3'), x, 0, 800)])));
    const sc = G(CZ(5.6, 246, rod(), 0, 0, 564), CZ(5, 39, rod(), 0, 0, 810), CZ(4, 15, rod(), 0, 0, 849), B(42, 42, 12, metal('#6b7078'), 0, 0, 810), CZ(17, 17, metal('#6b7078'), 0, 0, 822)); for (let i = 0; i < 60; i++) sc.add(put(new T.Mesh(new T.TorusGeometry(5.7, .7, 6, 24), metal('#b4b9be')), 0, 567 + i * 4, 0, HP + .1)); k.add('screw', sc, [0, 0, 0], [0, 58, 0]);
    // drive on top
    k.add('plate', RB(110, 56, 10, 2, metal('#b4b9c0'), 0, 0, 800), [0, 0, 0], [0, 44, 0]); const co = G(CZ(12.5, 13, metal('#c2c6cc'), 0, 0, 850), CZ(12.2, 4, mat('#c8382c'), 0, 0, 863), CZ(12.5, 13, metal('#c2c6cc'), 0, 0, 867)); k.add('coup', co, [0, 0, 0], [0, 84, 0]);
    const tw = cutOut(shape([[-56, 810], [56, 810], [56, 819], [32, 843], [32, 889], [-32, 889], [-32, 843], [-56, 819]]), new T.Path(rect(34, 32, 0, 859).reverse().map(q => new T.Vector2(...q)))), cowl = cutOut(shape(rect(70, 70)), new T.Path(rect(64.8, 64.8).reverse().map(q => new T.Vector2(...q))));
    k.add('tower', G(plateY(tw, 6, w(), -32), plateY(tw.clone(), 6, w(), 26), B(6, 52, 46, w(), -29, 0, 843), B(6, 52, 46, w(), 29, 0, 843), RY(54, 40, 3, 4, mat('#63666b'), 0, -35, 860)), [0, 0, 0], [0, 106, 0]);
    const mo = k.add('motor', G(CZ(18, 27.3, metal('#b4b8be'), 0, 0, 889), RB(42.3, 42.3, 40, 4, mat('#30333a'), 0, 0, 916.3), CZ(4, 18, metal(), 0, 0, 871)), [0, 0, 0], [0, 142, 0]);
    k.add('tower', G(put(ext(cowl, 87, w()), 0, 881, 0, -HP), RB(70, 70, 3, 7, w(), 0, 0, 968), facing(44, 22, ['LAYER', 'PULL'], { color: '#6b7078', size: 9 }, 0, -35.3, 940)), [0, 0, 0], [0, 212, 0]);
    // enclosure
    k.add('panels', RX(116, 756, 4.76, 3, clear(), 125, 0, 420), [0, 0, 0], [130, 0, 0], { ghost: true }); k.add('panels', RX(116, 756, 4.76, 3, clear(), -129.76, 0, 420), [0, 0, 0], [-130, 0, 0], { ghost: true }); k.add('panels', RY(250, 756, 4.76, 3, clear(), 0, 58, 420), [0, 0, 0], [0, 0, -130], { ghost: true });
    const dh = G(B(18, 34, 10, mat('#63666b'), 107, -81.8, 362), B(18, 34, 10, mat('#63666b'), 107, -81.8, 468), B(18, 9, 116, mat('#63666b'), 107, -94, 362)); k.add('door', G(put(rounded(246, 4.76, 712, 3, clear()), 2, 420, 60, HP), dh, B(28, 12, 62, w(), -107, -70.8, 50), B(28, 12, 62, w(), -107, -70.8, 730), B(30, 11, 40, w(), 100, -70.3, 736)), [0, 0, 0], [0, 0, 190], { ghost: true });
    // the latch hangs from the top front rail on one bolt
    const tab = shape([[33.5, 755], [33.5, 791], [38, 799.5], [52, 799.5], [56.5, 791], [56.5, 755], [53.5, 752], [36.5, 752]]), post = shape([[33.5, 786.5], [33.5, 789.5], [43, 798], [47, 798], [56.5, 789.5], [56.5, 786.5], [47, 778], [43, 778]].reverse());
    k.add('latch', G(plateY(tab, 12, mat('#63666b'), -78), plateY(post, 8, mat('#63666b'), -66), CY(7.5, 1, metal('#b9bec5'), 45, -79, 788), CY(4.3, 5, metal('#8a9096'), 45, -84, 788)), [0, 0, 0], [0, 40, 225]);
    const sw = (x, z, f) => G(B(20, 6.4, 10.2, mat('#26282c'), x, -20, z), put(box(17, .6, 3.6, metal()), x, z + (f ? 11.6 : -1.4), 20, 0, 0, f ? .1 : -.1), CY(2, 3.2, mat('#d9d6cc'), x + 8, -21.6, z + (f ? 13 : -3))); k.add('lim', G(B(60, 6, 62, mat('#63666b'), 88, -25, 541), sw(80, 545, false), sw(80, 584, true)), [0, 0, 0], [40, 0, 70]);
    // console
    const cb = G(B(169, 88, 3, mat(DARK), 0, -104, 8), B(169, 3, 51, mat('#e4e6e9', { transparent: true, opacity: .3 }), 0, -146.5, 11), B(3, 82, 51, mat('#e4e6e9', { transparent: true, opacity: .3 }), -83, -104, 11), B(3, 82, 51, mat('#e4e6e9', { transparent: true, opacity: .3 }), 83, -104, 11)); k.add('box', cb, [0, 0, 0], [0, -40, 130], { ghost: true }); k.add('box', B(169, 88, 3, mat('#e4e6e9', { transparent: true, opacity: .3 }), 0, -104, 59), [0, 0, 0], [0, 60, 130], { ghost: true });
    const es = k.add('esp', devBoard('ESP32', { w: 28, d: 54.4, n: 19 }), [-62, 24, 104], [-30, 0, 130]), dv = k.add('drv', G(rounded(45, 1.6, 40, 1, mat('#23457a')), box(15.3, 10, 20.3, mat('#1b1d20'), 2, 6.6, 0), box(9, 6, 9, metal(), 2, 14.6, 0), box(8, 10, 21, mat('#3f9b6c'), -17, 6.6, 0), box(8, 10, 11, mat('#3f9b6c'), 17.5, 6.6, -4), cyl(4, 4, 12, mat('#23262a'), -7.5, 7.6, -14)), [-12.5, 15, 121], [-4, 0, 150]), am = k.add('amp', module('NAU7802', { w: 25.4, d: 25.4, n: 6, qt: true, color: '#b8322c' }), [-11.85, 15, 84.65], [0, 0, 110]);
    const rl = k.add('relay', G(rounded(46, 1.6, 32, 1, mat('#3a5f8a')), box(19.2, 15.8, 15.6, mat('#4f7fc2'), -7, 9.5, -4.5), box(30.5, 10, 7.6, mat('#3f9b6c'), 0, 6.6, 11.5), box(9, 12, 4.5, mat('#1d2a22'), 11, 7.6, -9), box(8, 3, 3, mat('#23262a'), 11, 3.1, -3), box(8, 3, 3, mat('#23262a'), 11, 3.1, 2)), [46, 15, 81], [34, 0, 110]);
    k.add('box', CX(6, 5, mat('#23262a'), 82, -88, 49), [0, 0, 0], [0, -40, 130], { ghost: true });
    k.add('stop', G(CY(23, 1.5, mat('#f2c21a'), 54, -149.5, 35), CY(13, 11, mat('#d3281e'), 54, -160.5, 35), CY(20, 13, mat('#d3281e', { roughness: .35 }), 54, -173.5, 35), CY(11, 14, mat('#2b2e34'), 54, -148, 35), B(30, 32, 38, mat('#5c5f64'), 54, -118, 16)), [0, 0, 0], [30, 0, 190]);
    [[C.v, -10], [C.g, -5]].forEach(([c, x]) => k.wire('w', c, 1, [rl, [x, 6, 15.6]], [rl, [x - 6, 4, 22]], [dv, [28, 8, -4]], [dv, [22, 7, -4 + (x + 10) / 2]])); k.wire('w', C.v, 1, [rl, [6, 6, 15.6]], [rl, [7, 5, 20]], [rl, [8, 6, 25]]);
    // camera behind the rear panel
    const cm = k.add('cam', G(B(7, 241, 40, mat('#63666b'), 133.3, 101.5, 261), B(109, 7, 40, mat('#63666b'), 82, 218.5, 261), B(7, 60, 40, mat('#63666b'), 24, 192, 261), RY(29, 94, 24, 14, mat('#3f4247'), 0, 164, 281), CY(9, 2, mat('#17191c'), 0, 162, 281), CY(6, .5, mat('#3b5a8a', { roughness: .05, metalness: .5 }), 0, 161.6, 281)), [0, 0, 0], [30, 0, -230]);
    const at = (x, y, z) => [x, z, -y]; k.wire('w', C.k, 1.8, [cell, at(-36, 0, 128)], [cell, at(-60, -20, 118)], [cell, at(-60, -40, 60)], [am, [0, 30, -34]], [am, [-6, 4, 6]]);
    k.wire('w', C.k, 2, [mo, at(0, 24, 925)], [mo, at(20, 60, 900)], [mo, at(96, 74, 780)], [cm, at(112, 74, 420)], [dv, [116, 40, -190]], [dv, [104, 14, -60]], [dv, [40, 20, -10]], [dv, [19, 12, -4]]);
    k.wire('w', C.g, 1.6, [cm, at(0, 188, 262)], [cm, at(0, 220, 160)], [cm, at(-30, 230, 30)], [cm, at(-60, 250, 4)]); [C.v, C.g, C.d, C.c].forEach((c, i) => k.wire('w', c, .7, [am, [-12, 3, -3 + i * 2]], [am, [-20, 12, -3 + i * 2]], [es, [24, 10, -12 + i * 3]], [es, es.userData.pin('R', 4 + i)])); [C.a, C.o, C.p].forEach((c, i) => k.wire('w', c, .7, [dv, [-6, 4, 6 + i * 2.5]], [dv, [-18, 16, 10 + i * 2.5]], [es, [22, 10, 14 + i * 3]], [es, es.userData.pin('R', 13 + i)]));
    return k;
  },
};

/* ---------- Toolpath Notary ---------- */
const notary = {
  info: makeInfo('Toolpath Notary', 'Checks a 3D print against its signed file, by feel and sound', NOTE + ' The printer is a stand-in, drawn see-through. The kit is only for a printer you own.', {
    'On the printer': {
      pod: ['U2', 'Toolhead pod', 'An ADXL345 motion sensor in a printed pod, about 6 g, zip tied to the moving carriage.', 'Sensor hat'],
      fpod: ['U3', 'Frame pod', 'A second motion sensor and a contact microphone. Two magnets hold it to a steel plate on the side rail.', 'Sensor hat and sound card'],
      piezo: ['MK1', 'Contact microphone', 'A 27 mm brass disc that hears the frame hum.', 'USB sound card'],
      keep: ['M1', 'Steel plate', 'Gives the magnets something to hold. It uses two slot nuts, so nothing is drilled.', 'Side rail'],
      clamp: ['H1', 'Cable clamps', 'Clip into the frame beside the X and Y motor cables. A field sensor in each one feels the motor current without touching a wire.', 'Sensor hat'],
      cab: ['X1', 'Motor cables', 'The printer\'s own X and Y motor cables. They are never cut.', 'The printer'] },
    'Hub': {
      pi: ['U1', 'Raspberry Pi 5', 'Predicts what each layer of the signed file should feel like, compares, and asks the printer to pause.', 'Everything in the hub'], gpio: ['J1', '40-pin header', 'Carries power to the sensor hat, which stands above the cooler.', 'Sensor hat'], cooler: ['M2', 'Active Cooler', 'A metal block with a fan that keeps the Pi cool.', 'Fan socket on the Pi'],
      hat: ['U4', 'Sensor hat', 'A hand-soldered board with the converter and amplifier for the field sensors, and a plug for each cable.', 'Pico and Pi header'],
      pico: ['U6', 'Raspberry Pi Pico', 'Samples the motion and field sensors at a steady pace and passes the readings to the Pi. Its program is not written yet.', 'Sensor hat, and Pi by USB'],
      snd: ['U5', 'USB sound card', 'Records the contact microphone.', 'Pi USB'],
      ring: ['D1', 'Status ring', 'Twelve lights under the printed seal. Green is matching, amber is drifting, red is paused.', 'Sensor hat'],
      seal: ['M3', 'Seal and diffuser', 'The notary seal on the lid. It holds the ring of lights.', 'Hub lid'],
      lid: ['M4', 'Hub lid', 'Vented over the cooler.', 'Hub base'], hub: ['M5', 'Hub base', 'Sits on the table beside the printer. A bar inside takes the strain off the cables.', 'Everything in the hub'],
      w: ['W1', 'Sensor cables', 'One each for the toolhead, the frame pod and the two clamps.', 'Sensors to hub'] },
    'Printer (stand-in)': { printer: ['X2', 'Your own printer', 'A generic open-frame printer, only here to show where the kit goes. Never a school or shared printer.', 'The kit clips on, nothing is cut'], part: ['X3', 'The part being printed', 'The thing being checked. A tampered file could hide an empty space inside it.', 'Printer bed'] },
  }, [.42, -.5]),
  build() {
    const k = kit(), gl = (c = '#8a929d', o = .3) => mat(c, { transparent: true, opacity: o, roughness: .5 }), w = () => mat('#efeee9'), HG = '#7c848f', at = (x, y, z) => [x, z, -y];
    // reference printer: gantry raised 16 mm, carriage 10 mm right of centre
    const pr = G(), gz = 152, cx = 10; for (const x of [-170, 170]) pr.add(B(20, 400, 40, gl(), x, 0, 8), B(20, 20, 402, gl(), x, 0, 48)); for (const y of [-190, 190]) pr.add(B(320, 20, 20, gl(), 0, y, 8)); pr.add(B(40, 400, 20, gl(), 0, 0, 28), B(320, 20, 20, gl(), 0, 0, 430));
    for (const x of [-170, 170]) for (const y of [-180, 180]) pr.add(CZ(10, 8, gl('#30343b', .6), x, y, 0)); pr.add(B(150, 170, 6, gl('#8b939d'), 0, 0, 58), B(220, 220, 4, gl('#4f545c', .6), 0, 0, 76), CZ(4, 316, gl('#b9bec6', .5), -136, 4, 112));
    pr.add(put(rounded(42.3, 40, 42.3, 4, gl('#30333a', .55)), -136, 48, -4), put(rounded(42.3, 40, 42.3, 4, gl('#30333a', .55)), -20, 25, -221.5, 0, 0, HP), put(rounded(42.3, 40, 42.3, 4, gl('#30333a', .55)), -222.3, gz, 14, -HP));
    pr.add(B(401, 20, 20, gl(), -.5, -24, gz - 10), B(75, 4, 90, gl(), -163.5, -12, gz - 45), B(60, 4, 90, gl(), 170, -12, gz - 45), RY(60, 72, 4, 4, gl('#8b939d', .5), cx, -44, gz + 1), CZ(11, 30, gl('#c3c8ce', .6), cx, -56, gz - 40), B(20, 16, 10, gl('#a9774a', .7), cx, -56, gz - 52), CZ(.8, 3, gl('#c9a455', .8), cx, -56, gz - 55, 3.5), B(30, 10, 30, gl('#41464e', .5), cx, -72, gz - 40), B(15, 46, 50, gl('#41464e', .5), cx + 24.5, -68, gz - 48)); k.add('printer', pr, [0, 0, 0], [0, 0, 0], { ghost: true });
    const pt = G(); for (let i = 0; i < 17; i++) pt.add(RB(i < 8 ? 46 : 30, 34, .82, 3, mat(i % 2 ? '#f2a23a' : '#e6b352'), cx, -56, 80 + i)); k.add('part', pt);
    // motion sensor board, lies flat, holes along one long edge
    const adxl = () => module('ADXL345', { w: 25.4, d: 19, n: 8, color: '#23457a' });
    const front = [HP, 0, 0], side = turn([0, 0, -1], [1, 0, 0], [0, -1, 0]), beam = turn([0, -1, 0], [1, 0, 0], [0, 0, 1]);
    const tray = (W, D, H, t, r, m, floor = t) => { const s = new T.Shape(), q = (S, a, b, c) => { S.moveTo(-a + c, -b); S.lineTo(a - c, -b); S.quadraticCurveTo(a, -b, a, -b + c); S.lineTo(a, b - c); S.quadraticCurveTo(a, b, a - c, b); S.lineTo(-a + c, b); S.quadraticCurveTo(-a, b, -a, b - c); S.lineTo(-a, -b + c); S.quadraticCurveTo(-a, -b, -a + c, -b); return S; }; q(s, W / 2, D / 2, r); s.holes.push(q(new T.Path(), W / 2 - t, D / 2 - t, Math.max(.5, r - t))); return G(put(ext(s, H, m), 0, 0, 0, -HP), rounded(W, floor, D, r, m.clone())); };
    const podAt = [cx, gz + 15, 44]; const tp = k.add('pod', G(tray(28.6, 22.2, 11.2, 1.2, 3, w(), 2.4), put(adxl(), 0, 4, 0)), podAt, [0, 60, 60], { rot: front }); k.add('pod', G(RB(30.9, 22.2, 1.2, 3, w(), 0, 0, 11.2), put(turned([[4.4, 0], [5.6, 0], [5.6, .3], [4.4, .3]], mat('#4a515b'), 32), 0, 12.4, 0)), podAt, [0, 60, 110], { rot: front });
    const fAt = [181.6, 28, 60], fp = k.add('fpod', G(tray(80, 34, 12.5, 1.6, 9, w(), 2.4), put(adxl(), 13, 5.4, 0, 0, HP, 0), ...[-32, 31].map(x => cyl(5, 5, 3, metal(), x, 5.3, 0))), fAt, [60, 0, 0], { rot: side }), pz = k.add('piezo', G(cyl(13.5, 13.5, .5, metal('#c9a455'), 0, .3, 0), cyl(10, 10, .5, mat('#e9e4d6'), 0, .8, 0)), [181.8, 28, 48], [34, 0, 0], { rot: side });
    fp.children.forEach(o => { if (o.position.x === 13) o.rotation.y = HP; }); pz.position.z = 60 + 12; k.items[k.items.length - 1].home.copy(pz.position);
    k.add('fpod', G(RB(80, 34, 3.2, 9, w(), 0, 0, 12.5), put(turned([[9, 0], [11.4, 0], [11.4, .4], [9, .4]], mat('#4a515b'), 40), -12, 15.7, 0)), fAt, [100, 0, 0], { rot: side });
    k.add('keep', B(1.5, 116, 30, metal('#8d949d'), 180.75, -60, 13), [0, 0, 0], [18, 0, 0]);
    const clip = () => G(B(16, 6, 12, w(), -1, 3, -6), B(5.5, 5.7, 12, w(), -6.25, 8.85, -6), B(3, 2.6, 12, w(), 5.5, 7.3, -6), B(1.6, 5, 12, w(), -2.6, -2.4, -6), B(1.6, 5, 12, w(), 2.6, -2.4, -6), B(3.1, 1.55, 4.1, mat('#2c3036'), -5.65, 8.6, -2), B(18, 1.2, 2.4, mat('#17191c'), -.5, 12, 3));
    const kx = k.add('clamp', clip(), [-100, gz, 14], [0, 40, 0], { rot: beam }), ky = k.add('clamp', clip(), [80, 28, -190], [0, 50, 0], { rot: side }), cu = () => mat('#c2673f'); k.add('cab', G(CX(2.5, 80, cu(), -135, -5.5, gz + 1), CX(2.5, 80, cu(), 40, 189, 36.5)));
    // hub beside the printer
    const H = [325, 2.4, 180], hb = tray(100, 74, 27, 2.4, 8, mat(HG)); for (const x of [-40, 40]) for (const z of [-27, 27]) hb.add(cyl(5, 5, 2.4, mat('#24272b'), x, -1.2, z)); for (let i = 0; i < 6; i++) hb.add(box(1.8, 12, .5, mat('#23272d'), 12 + i * 4, 16, 37)); for (const x of [-12.1, 1.3]) hb.add(box(12, 8.6, .5, mat('#17191c'), x, 9.6, 37)); hb.add(box(56, 3, 2.4, mat(HG), -9.5, 14.5, -31.3)); const hu = k.add('hub', hb, H, [0, -10, 0]);
    const P = pi5(), pi = k.add(null, P.group, [H[0] + 4.6, H[1] + 6.4, H[2]], [0, 40, 0]); k.loosen(P.cool, [0, 26, 0]);
    const ha = G(put(rounded(65, 1.6, 56.5, 3, mat('#2d5f8a')), -5.4, 0, 0)); [[-13.5, 9, 19.3], [7.5, 9, 17.2], [-27.5, -7, 17.2]].forEach(([x, z, l]) => ha.add(box(l, 4.3, 10, mat('#2a2e35'), x, 3.7, z), box(l, 3.4, 6.4, mat('#1b1d20'), x, 7.6, z))); [[-27.5, -16, 17.4], [-9.3, -16, 17.4], [5.7, -16, 9.9], [11, -7, 9.9], [21.6, -7, 9.9]].forEach(([x, z, l]) => ha.add(box(l, 7, 5.75, mat('#ece7d8'), x, 5.1, z)));
    for (const z of [.11, 17.89]) ha.add(box(50.8, 8.5, 2.54, mat('#23272e'), 1.6, 5.85, z)); for (let i = 0; i < 15; i++) ha.add(put(cyl(1.2, 1.2, 7, mat('#c8ad7f'), 0, 0, 0, 10), -26 + (i % 5) * 10.3, 2.8, 21.2 + Math.floor(i / 5) * 2.8, 0, 0, HP)); ha.add(cyl(4, 4, 11.5, mat('#2b3a55'), -31, 7.35, 2.9)); for (const x of [-34.4, 23.6]) for (const z of [-24.5, 24.5]) ha.add(cyl(2.4, 2.4, 14.5, metal('#c9a455'), x, -7.3, z, 6)); const hat = k.add('hat', ha, [H[0], H[1] + 23.9, H[2]], [0, 92, 0]);
    const pc = k.add('pico', G(rounded(51, 1, 21, 1, mat('#2f7a52')), box(7, .9, 7, mat('#23272e'), 0, 1.45, 0), box(5.6, 2.7, 7.5, metal(), 24, 2.35, 0), box(50.8, 2.5, 2.5, mat('#23272e'), 0, -1.25, -8.89), box(50.8, 2.5, 2.5, mat('#23272e'), 0, -1.25, 8.89)), [H[0] + 1.6, H[1] + 36.5, H[2] + 9], [0, 122, 0]);
    const sn = k.add('snd', G(put(rounded(40, 11, 22, 3, mat('#3d424a')), 70, 13.5, -19), put(cyl(4, 4, 14, metal()), 97, 19, -19, 0, 0, HP)), H, [50, 40, 0]);
    const ld = tray(100, 74, 19, 2.4, 8, mat(HG)), lg = G(put(ld, 0, 46, 0, Math.PI), facing(70, 9, 'TOOLPATH NOTARY', { color: '#f1efe9', size: 6.2 }, 0, -37.3, 37)); for (let i = 0; i < 7; i++) lg.add(box(2.2, .4, 38, mat('#23272d'), -40 + i * 5, 46.1, 0)); lg.add(box(.6, 7, 13, mat('#17191c'), 50, 38.9, 9)); k.add('lid', lg, H, [0, 156, 0]);
    const sl = G(cyl(24, 24, 3, w(), 0, 1.5, 0, 56), put(turned([[19.8, 3], [21.5, 3], [21.5, 5.5], [19.8, 5.5]], w(), 56), 0, 0, 0), cyl(10.2, 10.2, 2.5, w(), 0, 4.2, 0, 40), put(box(9, .5, 2.6, mat('#3f4650')), 1.4, 5.6, -.6, 0, .76, 0), put(box(5, .5, 2.6, mat('#3f4650')), -3.4, 5.6, .8, 0, -.76, 0)); for (let i = 0; i < 28; i++) sl.add(cyl(2.8, 2.8, 3, w(), Math.cos(i * .2244) * 24, 1.5, Math.sin(i * .2244) * 24, 14)); const sp = [H[0] + 18, H[1] + 46, H[2]]; k.add('seal', sl, sp, [0, 184, 0]);
    const lr = G(turned([[11.7, 0], [18.4, 0], [18.4, 1], [11.7, 1]], mat('#23272e'), 48)); for (let i = 0; i < 12; i++) lr.add(put(box(4.4, 1.4, 4.4, mat('#f4f1dc', { roughness: .3 })), Math.cos(i * .5236) * 15, 1.6, Math.sin(i * .5236) * 15, 0, -i * .5236, 0)); k.add('ring', lr, [sp[0], sp[1] + 3, sp[2]], [0, 210, 0]); k.add('seal', turned([[10.4, 0], [19.6, 0], [19.6, 1.2], [10.4, 1.2]], mat('#ffffff', { transparent: true, opacity: .45 }), 56), [sp[0], sp[1] + 5, sp[2]], [0, 234, 0]);
    // cables: drawn loose, with a travel loop at the toolhead
    const out = (x, y) => [hat, [x, 9, -y]]; k.wire('w', C.k, 2, [tp, [8, 5, -10]], [tp, [22, 2, -40]], [tp, [110, 0, -58]], [hu, [-96, 120, -56]], [hu, [-46, 40, -60]], [hu, [-30, 26, -40]], out(-27.5, 16));
    k.wire('w', C.k, 1.8, [fp, [40, 8, -6]], [fp, [56, 10, -2]], [hu, [-52, 14, -84]], [hu, [-17, 27, -46]], out(-9.3, 16)); k.wire('w', C.w, 1.4, [pz, [2, 2, 0]], [pz, [40, 9, 3]], [hu, [-30, 12, -96]], [sn, [90, 14, -60]], [sn, [122, 19, -36]], [sn, [104, 19, -19]]);
    k.wire('w', C.d, 1.2, [kx, [-6, 0, -9]], [kx, [-24, 14, -8]], [kx, [-30, 180, -12]], [hu, [-120, 160, -90]], [hu, [-30, 50, -70]], [hu, [-4, 27, -44]], out(11, 7)); k.wire('w', C.c, 1.2, [ky, [-8, 0, -9]], [ky, [-6, 30, -4]], [ky, [-40, 130, 4]], [hu, [-40, 20, -230]], [hu, [4, 24, -80]], [hu, [8, 27, -44]], out(21.6, 7));
    k.wire('w', C.k, 1.7, [pc, [27, 2.4, 0]], [pc, [44, 2, 0]], [hu, [72, 34, 14]], [hu, [72, 20, 20]], [hu, [60, 14, 18]], [hu, [50, 14, 17]]);
    return k;
  },
};

/* ---------- Lawn Bot ---------- */
const lawn = {
  info: makeInfo('Lawn Bot', 'A robot lawn mower that learns the lawn by satellite and mows it on a schedule', NOTE + ' The wheel arches, wiring and most fixings are left out, and the shell is drawn see-through. Someone qualified should check the design before anyone makes or runs it.', {
    'Body': {
      shell: ['M1', 'Shell', 'Four printed PETG panels that float on four posts, so a bump or a lift can be sensed. The roof is meant to carry a person stepping over it, but the nose and tail overhangs are not.', 'Float posts and roof bars'],
      bars: ['M2', 'Roof bars', 'Three aluminium bars under the roof that pass a heavy load down to six step posts.', 'Shell and step posts'],
      spine: ['M3', 'Spine', 'A dark printed strip along the roof that carries the mast.', 'Shell'],
      posts: ['S3', 'Float posts', 'Four posts with magnets and hall sensors. If the shell rises or is pushed, a reading changes. The blade is meant to stop.', 'Safety controller'],
      light: ['D1', 'Light bar', 'Shows the state from across the lawn.', 'Electronics bay'],
      rain: ['S4', 'Rain sensor', 'A capacitive comb on the roof. In simulation it noticed rain after about 1.5 s.', 'Electronics bay'],
      stop: ['S1', 'STOP button', 'A hardware contact in series with the blade and drive enables, so pressing it is meant to cut them without any software.', 'Motor enables'],
      sonar: ['S2', 'Front sonar', 'Two ultrasonic range sensors that watch for something in the way.', 'Safety controller'] },
    'Position': {
      ant: ['U2', 'GNSS antenna and mast', 'A multi-band antenna high above the roof, so it sees the sky.', 'RTK receiver'],
      rtk: ['U3', 'ZED-F9P RTK receiver', 'Works out position to about 2 cm with corrections from a base station on site. No boundary wire.', 'Pi 5 and antenna'] },
    'Frame and drive': {
      deck: ['M4', 'Deck plate', 'A 3 mm plate of 6061-T6 aluminium. Everything heavy bolts to it.', 'Posts, motor blocks and cutting head'],
      wheelL: ['M5', 'Left drive wheel', 'About 220 mm across, with a printed rim and a soft TPU tread.', 'Left gear motor'],
      wheelR: ['M6', 'Right drive wheel', 'The same wheel on the right, 414 mm from its twin.', 'Right gear motor'],
      motors: ['MO1', 'Gear motors and blocks', 'Two 24 V planetary gear motors in carbon-fibre nylon blocks. Their price is a guess, and they have not been measured.', 'Deck and wheels'],
      caster: ['M7', 'Front casters', 'Two 80 mm swivel wheels on risers.', 'Deck'] },
    'Cutting': {
      head: ['M8', 'Cutting head', 'A carbon-fibre nylon carriage that holds the 5010 blade motor.', 'Height drive and deck'],
      height: ['MO2', 'Height drive', 'A lead screw and small motor that raise the whole head, so the cut can be set from 30 to 70 mm.', 'Cutting head'],
      blades: ['M9', 'Disc and blades', 'A disc with three pivoting blades. It cuts a 22 cm path.', 'Blade motor'],
      guard: ['M10', 'Blade guard', 'Four slotted printed pieces, 80 mm from the rim to the blade tip. It is meant to keep feet out, but a small hand could still reach under the lip.', 'Deck'] },
    'Power and brains': {
      bat: ['B1', 'Battery pack', 'A certified 7S pack (25.2 V, about 10 Ah) with a built-in battery manager, a fuse and a key switch.', 'Electronics bay'],
      bay: ['M11', 'Electronics bay', 'A sealed printed box. Sealing is an aim, and nothing has been sprayed.', 'Deck'],
      brain: ['U1', 'Raspberry Pi 5', 'Plans the pattern, keeps the map and the schedule, and runs the web app.', 'Safety controller, by cable'],
      safety: ['U4', 'RP2040 safety controller', 'Runs the real-time loop and owns the blade enable. It is meant to cut the blade if the Pi goes quiet for 300 ms.', 'Pi 5, motor drivers and sensors'],
      w: ['W1', 'Cables', 'Main power and signal runs, drawn loose.', 'Battery, bay and motors'] },
    'Dock': {
      dock: ['X1', 'Dock base and tongue', 'Slides up to the mower nose. Its wedge is meant to catch the mower from 50 mm off line.', 'Charging cable'],
      hood: ['X2', 'Rain hood', 'Printed hood over the dock. It is meant to keep rain off the contacts.', 'Dock base'],
      pads: ['X3', 'Contact plates', 'Sprung plates that touch skids under the mower nose. A relay is meant to stay open until contact current is confirmed.', 'Fused 29.4 V cable'] },
  }, [.4, -.62]),
  build() {
    const k = kit(), gl = (c, o = .45) => mat(c, { transparent: true, opacity: o, roughness: .5 }), at = (x, y, z) => [x, z, -y];
    const wh = '#e6e4de', gr = '#8d929b', dk = '#33363d', al = '#c9ccd1';
    // shell: four panels with a gap for each wheel
    const sh = G(); for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      sh.add(B(198, 318, 10, gl(wh), sx * 100.5, sy * 160, 252), B(198, 8, 215, gl(wh), sx * 100.5, sy * 326, 40));
      if (sy < 0) sh.add(B(8, 318, 215, gl(wh), sx * 206, -160, 40));
      else sh.add(B(8, 53, 215, gl(wh), sx * 206, 28.5, 40), B(8, 33, 215, gl(wh), sx * 206, 301.5, 40), B(8, 230, 30, gl(wh), sx * 206, 170, 222));
    }
    k.add('shell', sh, [0, 0, 0], [0, 230, 0]);
    k.add('bars', G([-200, 0, 200].map(y => B(330, 20, 20, metal(al), 0, y, 232))), [0, 0, 0], [0, 170, 0]);
    k.add('spine', B(70, 560, 14, mat(dk), 0, 0, 262), [0, 0, 0], [0, 260, 0]);
    const an = k.add('ant', G(CZ(10, 170, metal(), 0, 60, 276), put(gnssPuck(), 0, 446, -60)), [0, 0, 0], [0, 300, 0]);
    k.add('light', B(250, 10, 14, mat('#f4f1dc', { roughness: .3 }), 0, -333, 190), [0, 0, 0], [0, 0, 200]);
    k.add('rain', G(B(90, 70, 2, mat('#2f7a52'), -80, 190, 262), B(70, 50, 1, mat('#c9a455'), -80, 190, 264)), [0, 0, 0], [-120, 200, 0]);
    k.add('posts', G([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => G(CZ(8, 40, metal(), sx * 170, sy * 230, 208), B(12, 12, 4, mat('#17191c'), sx * 170, sy * 230, 204)))), [0, 0, 0], [0, 130, 0]);
    const st = k.add('stop', G(CZ(24, 8, mat('#2b2e34'), 0, 255, 276), CZ(20, 16, mat('#d9342b'), 0, 255, 284)), [0, 0, 0], [0, 320, 0]);
    k.add('sonar', G([-90, 90].map(x => CY(14, 20, mat('#23272d'), x, -341, 120))), [0, 0, 0], [0, 0, 220]);
    // frame and drive
    k.add('deck', B(380, 560, 3, metal(al), 0, 10, 50), [0, 0, 0], [0, 30, 0]);
    const wheel = x => G(CX(110, 36, mat('#2c2e33'), x, 170, 110, 56), CX(88, 38, mat(dk), x - 1, 170, 110, 56), CX(14, 44, metal(), x - 4, 170, 110, 24));
    k.add('wheelL', wheel(-228), [0, 0, 0], [-170, 0, 0]);
    k.add('wheelR', wheel(192), [0, 0, 0], [170, 0, 0]);
    const mo = k.add('motors', G([-1, 1].map(s => G(B(70, 100, 80, mat(dk), s * 155, 170, 53), CX(28, 80, mat('#30333a'), s > 0 ? 80 : -160, 170, 93)))), [0, 0, 0], [0, 90, 0]);
    k.add('caster', G([-100, 100].map(x => G(B(40, 40, 30, mat(dk), x, -210, 53), CZ(4, 20, metal(), x, -210, 31), CX(40, 24, mat('#2c2e33'), x - 12, -210, 40, 40)))), [0, 0, 0], [0, -20, 0]);
    // cutting: the head hangs at the front, 220 mm cut
    const hy = -110;
    k.add('head', G(B(240, 200, 10, mat(dk), 0, hy, 53), CZ(30, 40, mat('#30333a'), 0, hy, 63), CZ(5, 36, metal(), 0, hy, 30), B(12, 150, 60, mat(dk), 100, hy, 63), B(12, 150, 60, mat(dk), -100, hy, 63)), [0, 0, 0], [0, 110, 0]);
    k.add('height', G(CZ(4, 90, metal(), 140, hy, 63), B(36, 36, 30, mat('#30333a'), 140, hy, 153), B(240, 40, 8, mat(dk), 0, hy - 115, 53)), [0, 0, 0], [190, 80, 0]);
    const bl = G(cyl(110, 110, 3, metal(al), 0, 0, 0, 56), cyl(18, 18, 8, metal(), 0, 5, 0, 24)); for (let i = 0; i < 3; i++) { const a = i * 2.094; bl.add(put(box(70, 1.6, 18, metal('#e5e7ea'), 0, 0, 0), Math.cos(a) * 80, 3, Math.sin(a) * 80, 0, -a, 0)); }
    k.add('blades', put(bl, 0, 32, -hy), [0, 0, 0], [0, -90, 0]);
    k.add('guard', G(put(turned([[118, 0], [140, 0], [140, 40], [118, 40]], mat('#8d929b'), 64), 0, 25, -hy)), [0, 0, 0], [0, -150, 0]);
    // power and brains
    const bt = k.add('bat', B(150, 120, 65, mat('#2f6fb5', { roughness: .4 }), 0, 30, 54), [0, 0, 0], [0, 140, 0]);
    const by = k.add('bay', G(B(230, 170, 8, mat('#6f7782'), 0, 190, 53), B(230, 6, 62, gl('#9aa3ad', .35), 0, 106, 61), B(230, 6, 62, gl('#9aa3ad', .35), 0, 274, 61), B(6, 170, 62, gl('#9aa3ad', .35), -112, 190, 61), B(6, 170, 62, gl('#9aa3ad', .35), 112, 190, 61), B(230, 170, 6, gl('#9aa3ad', .35), 0, 190, 117)), [0, 0, 0], [0, 210, 0]);
    k.add('brain', G(RB(85, 56, 2, 3, mat('#2d6a4f'), -50, 200, 62), box(32, 6, 30, metal('#b6bcc1'), -50, 66, -200)), [0, 0, 0], [-90, 330, 0]);
    const rt = k.add('rtk', module('ZED-F9P', { w: 40, d: 30, n: 8, color: '#b3202c' }), [60, 62, -200], [90, 330, 0]);
    const sf = k.add('safety', G(rounded(51, 1, 21, 1, mat('#2f7a52')), box(7, .9, 7, mat('#23272e'), 0, 1.45, 0)), [-10, 62, -240], [0, 280, 0]);
    // dock, in front of the nose
    const dk0 = -352;
    k.add('dock', G(B(320, 420, 26, mat(gr), 0, dk0 - 210, 0), B(180, 250, 24, mat(dk), 0, dk0 - 135, 26)), [0, 0, 0], [0, 0, 320]);
    k.add('hood', G(B(300, 300, 8, gl(wh), 0, dk0 - 260, 190), B(8, 300, 164, gl(wh), -146, dk0 - 260, 26), B(8, 300, 164, gl(wh), 146, dk0 - 260, 26)), [0, 0, 0], [0, 230, 320]);
    k.add('pads', G([-45, 45].map(x => B(50, 10, 20, metal('#c9a455'), x, dk0 - 4, 32))), [0, 0, 0], [0, 80, 320]);
    // cables
    k.wire('w', C.v, 3, [bt, at(0, 90, 90)], [bt, at(0, 140, 95)], [by, at(0, 160, 100)], [by, at(-40, 185, 90)]);
    for (const x of [-1, 1]) k.wire('w', C.d, 2, [by, at(x * 100, 200, 80)], [mo, at(x * 140, 200, 100)], [mo, at(x * 150, 170, 118)]);
    k.wire('w', C.a, 1.6, [rt, [0, 3, 0]], [an, at(0, 60, 300)], [an, at(0, 60, 440)]);
    k.wire('w', C.c, 1.6, [sf, [0, 2, 0]], [sf, [20, 40, 0]], [st, at(0, 240, 230)], [st, at(0, 255, 284)]);
    return k;
  },
};

export const models = { 'desk-orbit': orbit, 'layer-pull': pull, 'toolpath-notary': notary, 'lawn-bot': lawn };
