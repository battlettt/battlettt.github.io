// ESP32 based projects
import { T, kit, makeInfo, BUILT, C, G, put, box, cyl, bar, sph, tor, mat, metal, gold, rounded, module, devBoard, whip, lora, mast, enclosure, gland, solar, block, holder, cell, ds18, mlx, ground, sandbag, decal, jst } from '../kit.js';
import { soilProbe, sht31 } from '../parts.js';

const ESP = t => ['U1', 'ESP32 board', 'A tiny computer with Wi-Fi. ' + t, 'Every sensor, and the battery'];
const CELL = ['BT1', '18650 battery', 'A rechargeable battery. The board sleeps between readings so it lasts a long time.', 'ESP32 board'];
const CASE = ['M1', 'Waterproof box', 'Keeps rain and dirt off the electronics. Drawn see-through.', 'Holds the electronics'], LID = ['M2', 'Box lid', 'Seals the box. Drawn see-through.', 'Box'];

const sand = {
  info: makeInfo('Sandbag Sense', 'Leak and lean sensor for a flood wall', BUILT + ' The sandbags are drawn smaller than real.', {
    'Brain and power': { esp: ESP('It wakes every 10 minutes, reads both sensors, and sends the readings over a phone hotspot.'), bat: CELL },
    'Sensors': { blade: ['P1', 'Moisture probe', 'Pushed into the dry side of the wall at the bottom, where a leak shows first.', 'ESP32 pins 25 and 34'], head: ['P1', 'Probe electronics', 'Turns the reading into a voltage. Only powered while reading, to save battery.', 'Moisture probe'], acc: ['U2', 'ADXL345 tilt sensor', 'Measures how far the stake leans, so it notices the wall starting to tip.', 'ESP32 pins 21 and 22'] },
    'Wiring': { wa: ['W1', 'Tilt sensor wires', 'Red is 3.3 V, black is ground, blue is data, yellow is clock.', 'ESP32 to ADXL345'], wp: ['W2', 'Probe cable', 'Purple is switched power, green is the signal, black is ground.', 'ESP32 to probe'], wb: ['W3', 'Battery wires', 'Red is positive and black is negative.', 'Battery to ESP32'] },
    'Wall and housing': { stake: ['M3', 'Stake', 'Driven through the top bags so it leans when the wall leans.', 'Box'], case: CASE, lid: LID, wall: ['X1', 'Sandbag wall', 'The temporary flood wall being watched.', 'Stake and probe'], water: ['X2', 'Flood water', 'The river side of the wall.', 'Wall'] },
  }, [.3, .6]),
  build() {
    const k = kit(); k.add('wall', G(ground(520, 24, 420, '#6b5a43')), [0, 0, 0], [0, -40, 0]);
    const w = G(); [[0, 24, 0, 0], [152, 24, 0, 0], [-152, 24, 0, 0], [76, 66, 0, 0], [-76, 66, 0, 0], [0, 108, 0, 0], [0, 24, -78, 0], [152, 24, -78, 0], [-152, 24, -78, 0], [76, 66, -62, 0], [-76, 66, -62, 0]].forEach(([x, y, z]) => { const b = sandbag(); b.position.set(x, y, z - 20); w.add(b); });
    k.add('wall', w, [0, 0, 0], [0, 0, -50]); k.add('water', box(520, 70, 80, mat('#3f7fa8', { transparent: true, opacity: .6, roughness: .15 }), 0, 35, -170), [0, 0, 0], [0, 0, -110], { ghost: true });
    k.add('stake', box(16, 250, 16, mat('#a7845a', { roughness: 1 }), 0, 115, 0), [0, 0, 28], [0, 0, 20]);
    const E = enclosure(110, 46, 90), g = new T.Group(); const c = k.add('case', E.base, [0, 190, 38], [0, 20, 60], { ghost: true, rot: [Math.PI / 2, 0, 0] }); k.add('lid', E.lid, [0, 190, 84], [0, 20, 190], { ghost: true, rot: [Math.PI / 2, 0, 0] });
    const es = k.add('esp', devBoard('ESP32'), [-28, 190, 52], [-60, 40, 110], { rot: [Math.PI / 2, 0, 0] }), ac = k.add('acc', module('ADXL345', { w: 21, d: 16, n: 6, color: '#2360a8' }), [26, 212, 46], [60, 60, 110], { rot: [Math.PI / 2, 0, 0] }), bt = k.add('bat', holder('18650'), [26, 172, 44], [80, -20, 110], { rot: [Math.PI / 2, 0, Math.PI / 2] });
    bt.rotation.set(Math.PI / 2, 0, 0); bt.scale.setScalar(.72);
    const pr = soilProbe('blade', 'head'); k.add(null, pr.group, [110, -40, 84], [40, 110, 70]);
    k.run('wa', [C.v, C.g, C.d, C.c], es, [0, 1, 8, 10].map(i => es.userData.pin('R', i)), ac, [0, 1, 2, 3].map(ac.userData.pin), { up: 12 });
    [[C.p, 5], [C.g, 13], [C.a, 6]].forEach(([col, i], n) => k.wire('wp', col, .8, [es, es.userData.pin('L', i)], [es, [-24, 14, 10 + n]], [c, [-40, 10, 40]], [c, [-30 + n, 10, 62]], [pr.group, [-10 + n * 2, 130, 10]], [pr.group, [-2 + n * 2, 97, 3.2]]));
    k.wire('wb', C.v, 1, [bt, [40, 10, 0]], [bt, [56, 20, -10]], [es, [20, 12, -30]], [es, es.userData.pin('R', 0)]); k.wire('wb', C.g, 1, [bt, [-40, 10, 0]], [bt, [-50, 24, -10]], [es, [4, 14, 34]], [es, es.userData.pin('R', 14)]);
    return k;
  },
};

const lot = {
  info: makeInfo('Lot Witness', 'Temperature logger for stored ammunition', BUILT + ' The USB logger is an optional extra.', {
    'Brain and power': { esp: ESP('It wakes every 10 minutes, and keeps up to 1,000 readings if Wi-Fi is down.'), bat: CELL },
    'Sensors': { air: ['U2', 'SHT45 sensor', 'Measures temperature to about 0.1 C, and humidity. Heat makes stored ammunition age faster.', 'ESP32 pins 21 and 22'], usb: ['J1', 'USB logger (optional)', 'A ready-made logger you may already own. The software can read its file.', 'Any computer'] },
    'Wiring': { wa: ['W1', 'Sensor wires', 'Red is 3.3 V, black is ground, blue is data, yellow is clock.', 'ESP32 to SHT45'], wb: ['W2', 'Battery wires', 'Red is positive and black is negative.', 'Battery to ESP32'] },
    'Housing': { case: ['M1', 'Vented box', 'Holds the parts. The sensor sits outside so it feels the real air. Drawn see-through.', 'Holds the electronics'], lid: LID, crate: ['X1', 'Storage crate', 'The thing being watched. The logger goes on the crate, or beside it.', 'Logger'] },
  }, [.5, -.5]),
  build() {
    const k = kit(), cr = G(); cr.add(box(250, 100, 150, mat('#6d6a45', { roughness: 1 }), 0, -50, 0)); for (const x of [-100, 0, 100]) cr.add(box(16, 104, 156, mat('#57552f', { roughness: 1 }), x, -50, 0)); k.add('crate', cr, [0, 0, 0], [0, -70, 0]);
    const E = enclosure(150, 44, 90), c = k.add('case', E.base, [-30, 3, 0], [0, 0, 0], { ghost: true }); k.add('lid', E.lid, [-30, 47, 0], [0, 90, 0], { ghost: true });
    const es = k.add('esp', devBoard('ESP32'), [-70, 14, 0], [-50, 40, 0]), bt = k.add('bat', holder('18650'), [5, 6, -18], [20, 40, -50]);
    const ai = sht31('air'); ai.traverse(o => { if (o.userData.nopick) o.parent.remove(o); }); ai.add(put(decal(20, 4, 'SHT45', { size: 2.4 }), 0, 1.7, -6.6)); k.add('air', ai, [66, 20, 10], [60, 20, 20], { rot: [0, 0, -Math.PI / 2] });
    k.add('usb', G(rounded(92, 20, 30, 8, mat('#e9ebe6')), box(14, 5, 12, metal(), -53, 10, 0), put(decal(50, 14, ['21.4 C'], { bg: '#b9c9ab', color: '#23301d', size: 8 }), 8, 20.2, 0)), [80, 3, 58], [80, 10, 50]);
    const q = i => ai.userData.pin(['VIN', 'GND', 'SDA', 'SCL'][i]);
    k.run('wa', [C.v, C.g, C.d, C.c], es, [0, 1, 8, 10].map(i => es.userData.pin('R', i)), ai, [0, 1, 2, 3].map(q), { up: 18, upB: 12 });
    k.wire('wb', C.v, 1, [bt, [40, 10, 0]], [bt, [46, 24, 14]], [es, [22, 22, -20]], [es, es.userData.pin('R', 0)]); k.wire('wb', C.g, 1, [bt, [-40, 10, 0]], [bt, [-48, 22, 10]], [es, [22, 14, 20]], [es, es.userData.pin('R', 14)]);
    return k;
  },
};

const lentus = {
  info: makeInfo('Lentus Eye', 'Solar post that watches for fire, smoke and flash floods', BUILT + ' The post and cables are drawn shorter than real.', {
    'Brain and radio': { esp: ['U1', 'ESP32-S3 Feather', 'A tiny computer. It wakes every 5 minutes, reads the sensors, sends a report and sleeps.', 'Everything in the box'], lora: ['U5', 'LoRa radio', 'Sends each report by long-range, low-power radio at 915 MHz.', 'Feather and antenna'], ant: ['A1', '915 MHz antenna', 'Fit it before the radio is ever powered.', 'LoRa radio'] },
    'Sensors': { eye: ['U2', 'Thermal camera', 'Sees heat as a 32 by 24 picture of the hillside. Nothing may cover its lens, because glass blocks heat.', 'Feather'], hood: ['M3', 'Rain hood', 'Keeps rain off the thermal camera without covering its view.', 'Thermal camera'], sps: ['U3', 'SPS30 smoke sensor', 'Counts tiny particles in the air for 30 seconds each cycle to smell smoke.', '5 V booster and Feather'], jsn: ['U4', 'Water-level probe', 'Bounces sound off the water to measure how high it is. Needs at least 25 cm of space.', 'Probe board'], jb: ['U4', 'Probe board', 'Runs the water-level probe. It is not waterproof, so it stays in the box.', 'Probe and Feather'] },
    'Power': { pv: ['PV1', '6 V solar panel', 'Charges the battery.', 'Charger'], bq: ['U6', 'bq24074 charger', 'Charges the battery from the sun and powers the Feather.', 'Panel, battery and Feather'], bat: ['BT1', '6600 mAh battery', 'Runs the post for about 8 days with no sun.', 'Charger'], boost: ['U7', '5 V booster', 'Makes 5 V for the smoke sensor and the probe. Switched off between readings.', 'Feather, SPS30 and probe board'] },
    'Wires and housing': { w: ['W1', 'Wires and cables', 'Red is power, black is ground or a cable. Other colours are signals.', 'All parts'], case: CASE, lid: LID, post: ['M4', 'Post and arm', 'Holds the box, and hangs the probe over the water.', 'Box and probe'], land: ['X1', 'Bank and creek', 'The hillside and water being watched.', 'Sensors'] },
  }, [.22, -.5]),
  build() {
    const k = kit(), E = enclosure(200, 80, 130), R = { rot: [0, 0, 0] };
    k.add('land', G(ground(300, 50, 260, '#6f7a4a'), put(box(240, 30, 260, mat('#3f7fa8', { transparent: true, opacity: .65, roughness: .1 })), 270, -40, 0)), [0, 0, 0], [0, -50, 0]);
    k.add('post', G(mast(440, 15), bar([0, 420, 0], [230, 420, 0], 9, metal('#b4babf')), box(70, 10, 60, metal('#8d959b'), 40, 208, 0)), [-40, 0, 0], [-30, 0, 0]);
    const c = k.add('case', E.base, [70, 214, 0], [10, 0, 0], { ghost: true }); k.add('lid', E.lid, [70, 294, 0], [10, 90, 0], { ghost: true });
    const es = k.add('esp', devBoard('FEATHER S3', { w: 23, d: 52, n: 14, small: true }), [40, 226, 20], [-20, 50, 60]), lo = k.add('lora', lora(), [0, 224, -40], [-40, 60, -50]), bq = k.add('bq', module('bq24074', { w: 40, d: 35, n: 8, color: '#1d1f22' }), [80, 224, 30], [40, 50, 80]), bs = k.add('boost', module('5V BOOST', { w: 18, d: 12, n: 5 }), [80, 226, -10], [40, 90, 10]), jb = k.add('jb', module('JSN-SR04T', { w: 41, d: 29, n: 4, color: '#2360a8' }), [130, 224, 30], [90, 60, 70]);
    const bt = k.add('bat', block(70, 19, 55, '#c9cdd1', ['6600 mAh'], { tc: '#23262a', size: 9 }), [110, 218, -32], [80, 40, -60]);
    const ey = k.add('eye', mlx(), [-10, 260, 80], [-20, 10, 70], { rot: [Math.PI / 2, 0, 0] }); k.add('hood', G(box(54, 3, 50, mat('#3a3f44'), 0, 24, 14), box(3, 46, 50, mat('#3a3f44'), -26, 2, 14), box(3, 46, 50, mat('#3a3f44'), 26, 2, 14)), [-10, 260, 78], [-20, 70, 90]);
    const sp = k.add('sps', G(rounded(41, 12, 41, 3, metal('#c2c8cc')), put(decal(34, 10, 'SPS30', { color: '#23262a', size: 7 }), 0, 12.2, 0), box(20, 3, 8, mat('#222528'), 0, 6, 20)), [120, 190, 90], [60, -10, 60]);
    const js = k.add('jsn', G(cyl(11, 11, 22, mat('#1b1d20'), 0, 0, 0), cyl(9, 9, 1, metal('#8d959b'), 0, -11.5, 0)), [185, 396, 0], [60, -20, 0]);
    const an = k.add('ant', whip(130, 4), [-14, 298, -50], [-30, 130, -30]), pv = k.add('pv', G(put(solar(210, 140), 0, 0, 0, .75, 0, 0)), [-40, 470, 10], [-30, 60, 0]);
    const W = (col, r, ...p) => k.wire('w', col, r, ...p);
    W(C.k, 1.4, [es, [0, 4, -28]], [es, [0, 10, -60]], [ey, [0, -20, 0]], [ey, [0, 0, 0]]);
    k.run('w', [C.v, C.g, C.c, C.a, C.d, C.o, C.p], es, [0, 1, 4, 5, 6, 7, 8].map(i => es.userData.pin('L', i)), lo, [0, 1, 2, 3, 4, 5, 6].map(lo.userData.pin), { up: 14, upB: 10 });
    k.run('w', [C.v, C.g], bq, [0, 1].map(bq.userData.pin), es, [12, 13].map(i => es.userData.pin('R', i)), { up: 12, r: .9 }); k.run('w', [C.v, C.g, C.p], es, [2, 3, 4].map(i => es.userData.pin('R', i)), bs, [0, 1, 2].map(bs.userData.pin), { up: 14, upB: 10 });
    k.run('w', [C.v, C.g, C.o, C.c], es, [5, 6, 7, 8].map(i => es.userData.pin('R', i)), jb, [0, 1, 2, 3].map(jb.userData.pin), { up: 22, upB: 12 });
    W(C.v, 1.2, [bt, [-35, 10, 8]], [bt, [-44, 24, 20]], [bq, [10, 24, -14]], [bq, [10, 3, -14]]); W(C.g, 1.2, [bt, [-35, 10, 14]], [bt, [-42, 20, 26]], [bq, [15, 20, -14]], [bq, [15, 3, -14]]);
    W(C.k, 1.8, [bq, [0, 3, 16]], [c, [0, 12, 58]], [c, [-90, 4, 60]], [pv, [0, -60, 30]], [pv, [0, 0, 0]]); W(C.k, 1.4, [bs, [6, 2, -2]], [c, [80, 12, 50]], [c, [66, -10, 64]], [sp, [0, 4, -30]], [sp, [0, 6, -20]]);
    W(C.k, 1.8, [jb, [16, 3, -10]], [c, [96, 30, 0]], [c, [110, 80, 0]], [js, [10, 60, 0]], [js, [0, 11, 0]]); W(C.k, 1.2, [lo, [11, 4, -8]], [lo, [0, 40, -8]], [an, [0, -10, 0]], [an, [0, 0, 0]]);
    return k;
  },
};

const perma = {
  info: makeInfo('Permafrost Sentinel', 'Frozen-ground monitor for northern runways', BUILT + ' Depths are drawn shorter than real: the real probe string is 2 m deep.', {
    'Brain and radio': { esp: ['U1', 'ESP32-S3 PowerFeather', 'A tiny computer. It wakes once an hour, reads everything, sends 29 bytes and sleeps.', 'Everything in the canister'], lora: ['U2', 'LoRa radio', 'Sends the reading by long-range radio. Kept underground, because it is only rated to -20 C.', 'PowerFeather and antenna'], ant: ['A1', '915 MHz antenna', 'On top of the post for range.', 'LoRa radio'] },
    'Sensors': { t1: ['T1', 'Probe at 0.25 m', 'Measures ground temperature near the surface.', 'Probe string'], t2: ['T2', 'Probe at 0.5 m', 'Measures ground temperature at half a metre.', 'Probe string'], t3: ['T3', 'Probe at 1.0 m', 'Measures ground temperature at one metre.', 'Probe string'], t4: ['T4', 'Probe at 1.5 m', 'Measures ground temperature at one and a half metres.', 'Probe string'], t5: ['T5', 'Probe at 2.0 m', 'The deepest probe. Together the five show how far down the ground has thawed.', 'Probe string'], inc: ['U3', 'SCA3300 tilt sensor', 'Measures tiny tilts of the post as the ground swells or sinks.', 'PowerFeather by cable'] },
    'Power': { bat: ['BT1', 'LiFePO4 battery', 'Runs the node. The charger refuses to charge it below 0 C, which would damage it.', 'PowerFeather'], ntc: ['RT1', 'Battery thermometer', 'Taped to the battery so the charger knows how cold it is.', 'PowerFeather'], pv: ['PV1', '6 V solar panel', 'Tops up the battery in summer.', 'PowerFeather'] },
    'Wires and housing': { w: ['W1', 'Wires and cables', 'Black lines are cables. Red is positive and the other colours are signals.', 'All parts'], pipe: ['M1', 'Probe pipe', 'Filled with dry sand so the probes stay put. Drawn see-through.', 'Probes'], can: ['M2', 'Buried canister', 'A sealed pipe that keeps the electronics away from the coldest air. Drawn see-through.', 'Electronics'], ibox: ['M3', 'Tilt sensor box', 'Waterproof box fixed to the post. Drawn see-through.', 'Tilt sensor'], post: ['M4', 'Post', 'Set in the ground. When the ground moves, it tilts.', 'Tilt sensor, panel and antenna'], soil: ['X1', 'Ground', 'Brown is the part that thaws each summer. Pale blue below stays frozen.', 'Probes'] },
  }, [.15, -.45]),
  build() {
    const k = kit(), D = y => -y * 200;
    k.add('soil', G(box(460, 200, 200, mat('#6b5a43', { roughness: 1, transparent: true, opacity: .5 }), 0, -100, -70), box(460, 230, 200, mat('#a9c6d6', { roughness: .8, transparent: true, opacity: .5 }), 0, -315, -70)), [0, 0, 0], [0, 0, -120], { ghost: true });
    const pipe = new T.Mesh(new T.CylinderGeometry(15, 15, 430, 32, 1, true), mat('#eef0f2', { transparent: true, opacity: .3, side: T.DoubleSide })); pipe.position.y = -215; k.add('pipe', G(pipe, cyl(16, 16, 6, mat('#d9dcdf'), 0, -2, 0), cyl(16, 16, 6, mat('#d9dcdf'), 0, -428, 0)), [-150, 0, 20], [-60, 0, 0], { ghost: true });
    const can = new T.Mesh(new T.CylinderGeometry(56, 56, 250, 40, 1, true), mat('#d5dad7', { transparent: true, opacity: .25, side: T.DoubleSide })); can.position.y = -125; const c = k.add('can', G(can, cyl(58, 58, 8, mat('#b9c0bc'), 0, -250, 0), cyl(58, 58, 8, mat('#b9c0bc', { transparent: true, opacity: .5 }), 0, 0, 0)), [0, 0, 30], [0, 0, 0], { ghost: true });
    const P = [.25, .5, 1, 1.5, 2].map((d, i) => k.add('t' + (i + 1), ds18(26), [-150, D(d) - 20, 20], [-60, 0, 60 + i * 4]));
    k.add('post', G(cyl(17, 17, 560, metal('#b4babf'), 0, 100, 0)), [150, 0, 20], [60, 0, 0]);
    const V = [Math.PI / 2, 0, 0], es = k.add('esp', devBoard('POWERFEATHER', { w: 23, d: 65, n: 16 }), [-18, -130, 30], [-20, 30, 130], { rot: V }), lo = k.add('lora', lora(), [20, -70, 30], [40, 40, 130], { rot: V }), bt = k.add('bat', G(put(cell('LiFePO4', 16, 70, '#3a8a5a'), 0, -16, 0)), [14, -205, 30], [20, -40, 130]), nt = k.add('ntc', G(sph(2.6, mat('#1b1d20')), bar([0, 0, 0], [0, 14, 0], .5, metal())), [14, -186, 46], [20, -10, 170]);
    const ib = enclosure(80, 34, 60), b = k.add('ibox', ib.base, [150, 130, 40], [60, 0, 30], { ghost: true, rot: V }); k.add('ibox', ib.lid, [150, 130, 74], [60, 0, 110], { ghost: true, rot: V }); const ic = k.add('inc', module('SCA3300', { w: 34, d: 30, n: 6, color: '#1f7a4a' }), [150, 130, 52], [60, 0, 75], { rot: V });
    const pv = k.add('pv', G(put(solar(170, 120), 0, 0, 0, .95, 0, 0)), [150, 270, 40], [70, 40, 40]), an = k.add('ant', whip(150, 4), [150, 380, 20], [60, 60, 0]);
    const W = (col, r, ...p) => k.wire('w', col, r, ...p);
    P.forEach((p, i) => W(C.k, 1.2, [p, [0, 34, 0]], [p, [9, 50, 4]], ...(i ? [[P[0], [9, 80, 4]]] : []), [P[0], [4, 90, 4]], [c, [-50, 30, 0]], [c, [-30, 8, 0]], [es, [-16, 10, -40]], [es, es.userData.pin('L', 3)]));
    k.run('w', [C.v, C.g, C.c, C.a, C.d, C.o, C.p], es, [0, 1, 4, 5, 6, 7, 8].map(i => es.userData.pin('R', i)), lo, [0, 1, 2, 3, 4, 5, 6].map(lo.userData.pin), { up: 14, upB: 12 });
    W(C.v, 1.2, [bt, [36, 0, 0]], [bt, [42, 14, 18]], [es, [20, 14, 30]], [es, es.userData.pin('R', 14)]); W(C.g, 1.2, [bt, [-36, 0, 0]], [bt, [-40, 20, 14]], [es, [-16, 10, 34]], [es, es.userData.pin('L', 14)]); W(C.w, .7, [nt, [0, 14, 0]], [nt, [-6, 24, 6]], [es, [6, 12, 36]], [es, es.userData.pin('R', 12)]);
    W(C.k, 1.8, [es, es.userData.pin('R', 10)], [es, [24, 16, 0]], [c, [34, 10, 6]], [c, [80, 30, 10]], [ic, [-40, 4, 20]], [ic, ic.userData.pin(0)]); W(C.k, 1.8, [es, es.userData.pin('R', 1)], [es, [34, 20, -30]], [c, [26, 16, 14]], [c, [100, 60, 30]], [pv, [-70, -90, 10]], [pv, [0, -6, 0]]); W(C.k, 2, [lo, [11, 4, -8]], [c, [24, 10, -6]], [c, [110, 40, -30]], [an, [-24, -160, -4]], [an, [0, 0, 0]]);
    return k;
  },
};
export const models = { 'sandbag-sense': sand, 'lot-witness': lot, 'lentus-eye': lentus, 'permafrost-sentinel': perma };
