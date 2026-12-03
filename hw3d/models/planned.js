// Planned projects: drafts from the build book, nothing here has been built
import { T, kit, makeInfo, DRAFT, C, G, put, box, cyl, bar, sph, tor, mat, metal, gold, rounded, module, devBoard, pi5, usbStick, whip, gnssPuck, gnssBoard, lora, mast, tripod, camera, tablet, rockblock, enclosure, block, breadboard, fuse, ds18, mlx, oled, heater, ground, decal, psu, jst } from '../kit.js';
const PI = t => ['U1', 'Raspberry Pi 5', 'A small computer. ' + t, 'Everything else connects to it'], COOL = ['M1', 'Active Cooler', 'A metal block with a fan that keeps the Pi cool.', 'Fan socket on the Pi'], GPIO = ['J1', '40-pin header', 'Metal pins for wiring parts to the Pi.', 'Wires'];
const CAM = t => ['C1', 'Camera and lens', t, 'Pi camera socket'], GN = t => ['U3', 'GNSS board', t, 'GNSS antenna and Pi'], PUCK = ['A1', 'GNSS antenna', 'Receives GPS and similar satellites. Needs open sky.', 'GNSS board'], WIRES = ['W1', 'Wires and cables', 'Red is power and black is ground or a cable. Other colours are signals.', 'All parts'];
const plate = (k, w, d, c = '#42525a') => k.add('base', rounded(w, 6, d, 6, mat(c)), [0, -6, 0], [0, -40, 0]);
const BASE = ['M3', 'Base', 'Holds the parts in place.', 'All parts'];
const addPi = (k, pos, ex) => { const P = pi5(), g = k.add(null, P.group, pos, ex); k.loosen(P.cool, [0, 34, 0]); P.g = g; return P; };

const polaris = {
  info: makeInfo('Polaris Nav', 'Finds direction from the stars, without GPS', DRAFT, {
    'Brain': { pi: PI('It matches star photos to a star map to work out direction.'), gpio: GPIO, cooler: COOL },
    'Sensors': { cam: CAM('Points straight up to photograph the stars. Focus at infinity, then lock it.'), imu: ['U2', 'BNO085 motion sensor', 'Tracks turning and moving between star photos. Must be fixed to the same plate as the camera.', 'Pi pins 1, 6, 8 and 10'], gnss: GN('Only used to check how accurate the star result is.'), puck: PUCK },
    'Wires and mount': { w: WIRES, base: ['M3', 'Shared plate', 'Keeps the camera and motion sensor from shifting against each other.', 'Camera, sensor and boards'], tri: ['M4', 'Tripod', 'Holds the plate level.', 'Plate'] },
  }, [.4, -.45]),
  build() {
    const k = kit(); plate(k, 230, 160); k.add('tri', tripod(230, 130), [0, -246, 0], [0, -90, 0]); const P = addPi(k, [-50, 8, 30], [-40, 40, 40]), cm = k.add('cam', camera(), [70, 2, -30], [50, 60, -30]), im = k.add('imu', module('BNO085', { n: 8, qt: true }), [-60, 4, -50], [-50, 60, -50]), gn = k.add('gnss', gnssBoard(), [75, 4, 46], [70, 30, 60]), pk = k.add('puck', gnssPuck(), [10, 0, -56], [0, 50, -80]);
    k.run('w', [C.v, C.g, C.a, C.w], P.g, [1, 6, 10, 8].map(P.pin), im, [0, 1, 2, 3].map(im.userData.pin), { up: 14, upB: 10 }); k.wire('w', C.k, 1.6, [P.g, P.usb2], [P.g, [62, 10, -18]], [gn, [-34, 6, 0]], [gn, [-23, 3, 0]]); k.wire('w', C.w, 2, [P.g, [15, 7, 18]], [P.g, [20, 34, 30]], [cm, [-30, 14, 20]], [cm, [-13, 4, 0]]); k.wire('w', C.k, 1.5, [gn, [14, 4.6, -20]], [gn, [16, 8, -50]], [pk, [40, 6, 10]], [pk, [23, 5, 0]]);
    return k;
  },
};
const medic = {
  info: makeInfo('Northern Medic', 'Training build for vitals and medicine fridges', DRAFT + ' It is not a medical device.', {
    'Vitals patch': { tb: ['U1', 'LoRa and GPS board', 'A small computer with a long-range radio. Put its antenna on before power.', 'Both body sensors'], ox: ['U2', 'Pulse sensor', 'Shines light into skin to measure heart rate and blood oxygen.', 'LoRa board'], sk: ['U3', 'Skin temperature sensor', 'Measures skin temperature.', 'LoRa board'], bat: ['BT1', 'LiPo battery', 'Powers the patch. Keep it away from skin and from pressure.', 'LoRa board'], pouch: ['M1', 'Soft pouch', 'Holds the patch gently against the body. Drawn see-through.', 'Patch'], ant: ['A1', '915 MHz antenna', 'Sends the readings.', 'LoRa board'] },
    'Medicine fridge': { es: ['U4', 'ESP32-S3 board', 'Reads the fridge probes every 5 minutes. Alarms outside 2 to 8 C.', 'Probes and radio'], lora: ['U5', 'LoRa radio', 'Sends the fridge readings.', 'ESP32-S3'], fp: ['T1', 'Fridge probes', 'Two sealed probes measure the temperature inside the fridge.', 'ESP32-S3'] },
    'Screen': { tab: ['U6', 'Tablet', 'Shows each person as a card, coloured by the worst reading.', 'LoRa gateway'], gw: ['U7', 'LoRa gateway', 'Passes radio messages to the tablet.', 'Tablet'], w: WIRES, base: BASE },
  }, [.65, -.35]),
  build() {
    const k = kit(); plate(k, 460, 300, '#3c4a4f'); const tb = k.add('tb', devBoard('LORA + GPS', { w: 33, d: 100, n: 16 }), [-150, 12, 40], [-60, 60, 40]), ox = k.add('ox', module('MAX30102', { w: 22, d: 18, n: 5, color: '#7a1f6a', build: (g, H) => g.add(box(6, 1.5, 4, mat('#b02020'), 0, H + .8, 0)) }), [-100, 10, 20], [0, 60, 10]), sk = k.add('sk', module('SKIN TEMP', { w: 24, d: 18, n: 5, color: '#1f7a4a' }), [-100, 10, 60], [0, 60, 50]), bt = k.add('bat', block(50, 7, 34, '#c9cdd1', 'LiPo', { tc: '#23262a', size: 9 }), [-105, 6, 100], [0, 50, 100]);
    k.add('pouch', G(rounded(150, 34, 160, 26, mat('#cfd8dc', { transparent: true, opacity: .25 }))), [-125, 2, 55], [-40, 0, 20], { ghost: true }); const an = k.add('ant', whip(110, 4), [-150, 36, 10], [-60, 120, 10]);
    const es = k.add('es', devBoard('ESP32-S3', { w: 26, d: 60, n: 18 }), [-60, 8, -80], [-10, 50, -60]), lo = k.add('lora', lora(), [0, 6, -90], [30, 50, -70]), f1 = k.add('fp', ds18(), [-190, 4, -90], [-60, 20, -60], { rot: [0, 0, -Math.PI / 2] }), f2 = k.add('fp', ds18(), [-190, 4, -115], [-60, 20, -80], { rot: [0, 0, -Math.PI / 2] });
    const t = k.add('tab', tablet(['Patient 1   92 bpm', 'Fridge   4.5 C']), [95, 0, 50], [50, 0, 40]), gw = k.add('gw', lora(), [120, 6, -80], [90, 50, -60]);
    k.run('w', [C.v, C.g, C.d, C.c], tb, [2, 3, 4, 5].map(i => tb.userData.pin('R', i)), ox, [0, 1, 2, 3].map(ox.userData.pin), { up: 12 }); k.run('w', [C.v, C.g, C.d, C.c], tb, [8, 9, 10, 11].map(i => tb.userData.pin('R', i)), sk, [0, 1, 2, 3].map(sk.userData.pin), { up: 12 }); k.wire('w', C.v, 1, [bt, [-25, 4, 0]], [bt, [-34, 10, -10]], [tb, [20, 10, 44]], [tb, tb.userData.pin('R', 15)]);
    k.run('w', [C.v, C.g, C.c, C.a, C.d], es, [0, 1, 4, 5, 6].map(i => es.userData.pin('R', i)), lo, [0, 1, 2, 3, 4].map(lo.userData.pin), { up: 14, upB: 10 }); [f1, f2].forEach(f => k.wire('w', C.k, 1.2, [f, [0, 58, 0]], [f, [0, 80, 0]], [es, [-30, 10, 0]], [es, es.userData.pin('L', 6)])); k.wire('w', C.k, 1.6, [gw, [0, 2, 10]], [gw, [0, 12, 24]], [t, [40, 16, -100]], [t, [40, 5, -82]]); k.wire('w', C.k, 1, [tb, [8, 4, -44]], [tb, [8, 14, -46]], [an, [0, -8, 0]], [an, [0, 0, 0]]);
    return k;
  },
};
const space = {
  info: makeInfo('SpaceWatch', 'Backyard camera that measures where satellites are', DRAFT + ' This is the first version, with a camera and lens. A telescope comes later.', {
    'Brain': { pi: PI('It finds satellite streaks and compares them with published orbits.'), gpio: GPIO, cooler: COOL },
    'Camera and clock': { cam: CAM('Takes 5-second photos of the sky. Satellites show up as streaks.'), gnss: GN('Gives exact time. One wire ticks once a second, because a satellite moves 7 km every second.'), puck: PUCK },
    'Wires and mount': { w: WIRES, base: ['M3', 'Electronics tray', 'Holds the Pi and GNSS board at the foot of the tripod.', 'Boards'], tri: ['M4', 'Tripod', 'Holds the camera still, tilted about 60 degrees up.', 'Camera'] },
  }, [.2, -.5]),
  build() {
    const k = kit(); k.add('base', rounded(210, 6, 130, 6, mat('#42525a')), [120, 0, 60], [60, 0, 40]); k.add('tri', G(tripod(260, 110), box(44, 6, 44, mat('#1b1d20'), 0, 270, 0)), [-70, 0, -20], [-30, 0, 0]);
    const cm = k.add('cam', camera(), [-70, 290, -20], [-30, 70, 0], { rot: [.52, 0, 0] }), P = addPi(k, [90, 14, 60], [40, 40, 40]), gn = k.add('gnss', gnssBoard(), [190, 10, 60], [100, 40, 60]), pk = k.add('puck', gnssPuck(), [190, 0, -50], [90, 30, -60]);
    k.wire('w', C.w, 2, [P.g, [15, 7, 18]], [P.g, [0, 60, 60]], [cm, [50, -60, 40]], [cm, [13, 2, 10]]); k.run('w', [C.o, C.g], P.g, [12, 14].map(P.pin), gn, [2, 3].map(gn.userData.pin), { up: 26, upB: 16 }); k.wire('w', C.k, 1.6, [P.g, P.usb2], [P.g, [58, 10, -14]], [gn, [-34, 8, 0]], [gn, [-23, 3, 0]]); k.wire('w', C.k, 1.5, [gn, [14, 4.6, -20]], [gn, [16, 4, -40]], [pk, [0, 8, 50]], [pk, [0, 5, 20]]);
    return k;
  },
};
const beacon = {
  info: makeInfo('BeaconHunter', 'Finds the direction of a distress beacon', DRAFT + ' This is the first version, tested on the ground. Flying it on a drone comes later.', {
    'Brain': { pi: PI('It compares the signal at all five antennas to work out direction.'), gpio: GPIO, cooler: COOL },
    'Radio': { kr: ['U2', 'KrakenSDR', 'Five radios in one box, all in step with each other. It needs its own strong power supply.', 'Five antennas and Pi USB'], ant: ['A1', 'Five antennas', 'The same antenna five times, evenly spaced in a circle.', 'KrakenSDR'], co: ['W1', 'Antenna cables', 'All five must be exactly the same length, or the direction comes out wrong.', 'Antennas to KrakenSDR'] },
    'Power and test': { psu: ['PS1', 'Power supplies', 'One for the Pi and a separate one for the KrakenSDR.', 'Pi and KrakenSDR'], fob: ['X1', 'Test key fob', 'A harmless 433 MHz remote. You never need a real distress beacon to test.', 'Heard by the antennas'], w: ['W2', 'USB and power cables', 'Carry power and data.', 'Pi, KrakenSDR and supplies'], base: ['M3', 'Antenna plate', 'A metal plate that holds the antennas in a circle.', 'Antennas'] },
  }, [.5, -.4]),
  build() {
    const k = kit(); k.add('base', cyl(210, 210, 6, metal('#9aa2a8'), 0, -3, 0, 64), [0, 100, -30], [0, 90, 0]); k.add('base', G(...[[150, 0], [-150, 0], [0, 150], [0, -150]].map(([x, z]) => cyl(6, 6, 100, metal(), x, 47, z))), [0, 0, -30], [0, 30, 0]);
    const kr = k.add('kr', G(rounded(176, 26, 110, 5, mat('#1b1d20')), put(decal(120, 22, 'KrakenSDR', { size: 15 }), 0, 26.2, 0), ...[0, 1, 2, 3, 4].map(i => put(cyl(4, 4, 12, gold()), -64 + i * 32, 13, -58, Math.PI / 2))), [10, 0, 0], [0, 0, 30]);
    const P = addPi(k, [-30, 8, 160], [-30, 20, 100]); const p1 = k.add('psu', psu(), [130, 0, 170], [80, 0, 80]), p2 = k.add('psu', psu(), [190, 0, 130], [130, 0, 50]); k.add('fob', G(rounded(36, 12, 60, 12, mat('#1b1d20')), cyl(8, 8, 2, mat('#d9342b'), 0, 13, -8)), [230, 0, 250], [120, 20, 100]);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.571, x = Math.cos(a) * 140, z = Math.sin(a) * 140 - 30, w = k.add('ant', G(cyl(16, 20, 14, mat('#1b1d20'), 0, 7, 0), put(whip(160, 3.4), 0, 12, 0)), [x, 100, z], [Math.cos(a) * 40, 150, Math.sin(a) * 40]); k.wire('co', C.k, 2, [w, [0, 2, 0]], [w, [-Math.cos(a) * 30, -24, -Math.sin(a) * 30]], [kr, [-64 + i * 32, 30, -100]], [kr, [-64 + i * 32, 13, -64]]); }
    k.wire('w', C.k, 2, [P.g, P.usb3], [P.g, [70, 10, 0]], [kr, [100, 10, 40]], [kr, [88, 10, 20]]); k.wire('w', C.k, 2, [p1, [0, 10, 36]], [p1, [-10, 6, 60]], [P.g, [-20, 6, 60]], [P.g, P.power]); k.wire('w', C.k, 2, [p2, [0, 10, 36]], [p2, [30, 6, 50]], [kr, [130, 10, 40]], [kr, [88, 10, -20]]);
    return k;
  },
};
const cold = {
  info: makeInfo('ColdCell', 'Self-heating battery for cold-weather drones', DRAFT + ' A drone battery can be dangerous: never heat, open or short one without the safety parts.', {
    'Battery': { bat: ['BT1', '4S drone battery', 'A ready-made pack. Never open its wrapping.', 'Shunt and heater'], heat: ['HT1', 'Heater pad', 'Wraps round the outside of the pack to keep it warm.', 'Heater switch'], ksd: ['S1', '50 C cut-off', 'Switches the heater off by itself if it gets too hot.', 'Heater'], fuse: ['F1', '2 A fuse', 'Cuts power if the heater wiring shorts.', 'Heater supply'] },
    'Measuring': { es: ['U1', 'ESP32-S3 board', 'Reads the sensors, runs the heater and predicts how much the battery has left.', 'All sensors'], ina: ['U2', 'INA226 sensor', 'Measures the battery\'s voltage and current.', 'Shunt and ESP32-S3'], sh: ['R1', '50 A shunt', 'A metal strip that the battery current flows through, so it can be measured safely.', 'Battery negative lead'], tp: ['T1', 'Temperature probes', 'Two probes taped to the pack.', 'ESP32-S3'], mos: ['Q1', 'Heater switch', 'Turns the heater on and off.', 'ESP32-S3 and heater'] },
    'Wires and base': { w: WIRES, base: BASE },
  }, [.6, -.4]),
  build() {
    const k = kit(); plate(k, 330, 220); const bt = k.add('bat', block(140, 46, 52, '#2a2d31', ['4S  14.8 V', 'drone pack'], { size: 12, r: 6 }), [-70, 8, 40], [-50, 30, 30]); k.add('heat', G(put(heater(120, 70), 0, 0, 0), box(120, 40, 1.6, mat('#d8662a'), 0, 20, 34.5), box(120, 40, 1.6, mat('#d8662a'), 0, 20, -34.5)), [-70, 2, 40], [-50, -10, 30]); const ks = k.add('ksd', G(rounded(16, 9, 12, 2, mat('#e9e4d4')), cyl(6, 6, 3, metal(), 0, 10, 0)), [10, 24, 40], [40, 30, 40]);
    const es = k.add('es', devBoard('ESP32-S3', { w: 26, d: 60, n: 18 }), [70, 8, -50], [40, 60, -30]), ia = k.add('ina', module('INA226', { n: 6, color: '#2360a8' }), [0, 5, -60], [0, 50, -40]), sh = k.add('sh', G(box(110, 10, 24, mat('#1b1d20'), 0, 5, 0), box(24, 12, 20, metal('#d1ad4f'), -42, 12, 0), box(24, 12, 20, metal('#d1ad4f'), 42, 12, 0), ...[-10, -3, 4, 11].map(z => box(62, .9, 3, metal('#b87a48'), 0, 14, z - 1))), [-90, 0, -60], [-60, 30, -40]), mo = k.add('mos', module('MOSFET', { w: 34, d: 18, n: 3, color: '#1d4f9a' }), [110, 5, 40], [80, 40, 40]), fu = k.add('fuse', fuse(), [70, 0, 80], [60, 20, 70]);
    const t1 = k.add('tp', ds18(), [-110, 58, 40], [-70, 80, 40], { rot: [0, 0, -Math.PI / 2] }), t2 = k.add('tp', ds18(), [-110, 58, 52], [-70, 80, 60], { rot: [0, 0, -Math.PI / 2] });
    const W = (c, r, ...p) => k.wire('w', c, r, ...p); W(C.g, 2.6, [bt, [-70, 30, -8]], [bt, [-92, 34, -30]], [sh, [-64, 24, 14]], [sh, [-42, 18, 0]]); W(C.v, 2.6, [bt, [40, 30, 26]], [bt, [60, 34, 48]], [fu, [-36, 12, 4]], [fu, [-18, 6, 0]]); W(C.v, 1.4, [fu, [18, 6, 0]], [fu, [36, 16, -10]], [mo, [8, 18, -4]], [mo, [8, 2, -4]]); W(C.v, 1.4, [mo, [-12, 2, -4]], [mo, [-30, 20, 0]], [ks, [10, 14, 0]], [ks, [4, 10, 0]]); W(C.v, 1.4, [ks, [-4, 10, 0]], [ks, [-10, 20, 10]], [bt, [60, 10, 34]], [bt, [56, 0, 30]]);
    k.run('w', [C.c, C.a], sh, [[-20, 15, 0], [20, 15, 0]], ia, [0, 1].map(ia.userData.pin), { up: 18, upB: 10 }); k.run('w', [C.v, C.g, C.d, C.c], ia, [2, 3, 4, 5].map(ia.userData.pin), es, [0, 1, 6, 7].map(i => es.userData.pin('L', i)), { up: 14 }); k.run('w', [C.o], es, [es.userData.pin('R', 12)], mo, [mo.userData.pin(1)], { up: 16 }); [t1, t2].forEach(t => W(C.k, 1.2, [t, [0, 58, 0]], [t, [4, 80, 0]], [es, [-30, 24, 30]], [es, es.userData.pin('L', 14)]));
    return k;
  },
};
const ice = {
  info: makeInfo('IceShield', 'Shows a small ship the sea ice ahead', DRAFT + ' This is the first version. Marine radar comes later.', {
    'Brain': { pi: PI('It combines the camera, the heading and free satellite pictures of the ice.'), gpio: GPIO, cooler: COOL, tab: ['U4', 'Tablet', 'Shows the crew the ice ahead in one picture.', 'Pi over Wi-Fi'] },
    'Sensors': { cam: ['C1', 'Waterproof camera', 'On the bow rail, looking ahead and slightly down.', 'Power injector'], imu: ['U2', 'Motion sensor', 'Measures how the ship rolls, so the picture can be corrected.', 'Pi'], gnss: GN('Gives the ship\'s position and heading.'), puck: PUCK },
    'Wires and mount': { poe: ['PS1', 'Power injector', 'Sends power and data to the camera over one cable.', 'Camera and Pi network port'], w: WIRES, rail: ['M4', 'Bow rail', 'Part of the ship. Holds the camera.', 'Camera'], base: BASE },
  }, [.4, -.5]),
  build() {
    const k = kit(); plate(k, 520, 240, '#3c4a4f'); k.add('rail', G(bar([0, 0, 0], [0, 210, 0], 9, metal()), bar([0, 200, -100], [0, 200, 100], 9, metal()), bar([0, 0, -90], [0, 200, -90], 9, metal())), [210, 0, 0], [60, 0, 0]);
    const cm = k.add('cam', G(put(cyl(32, 32, 110, mat('#eceee9')), 0, 0, 0, 0, 0, Math.PI / 2), put(cyl(27, 27, 3, mat('#15181c', { roughness: .1 })), 56, 0, 0, 0, 0, Math.PI / 2), box(120, 4, 70, mat('#d5d8d3'), 8, 35, 0), box(20, 40, 20, mat('#d5d8d3'), -10, -40, 0)), [220, 262, 0], [80, 50, 0], { rot: [0, 0, -.18] }), im = k.add('imu', module('BNO085', { n: 8, qt: true }), [190, 222, 50], [60, 30, 70]);
    const P = addPi(k, [-40, 8, -30], [0, 40, -20]), po = k.add('poe', block(120, 34, 56, '#1b1d20', 'PoE', { size: 16 }), [100, 0, 70], [40, 20, 60]), gn = k.add('gnss', gnssBoard(), [60, 4, -70], [40, 40, -60]), pk = k.add('puck', gnssPuck(), [130, 0, -60], [60, 60, -70]); k.add('tab', tablet(['ICE AHEAD', 'heading 014']), [-130, 70, 60], [-90, 30, 60], { rot: [1, 0, 0] }); k.add('base', box(60, 70, 6, mat('#42525a'), 0, 32, 0), [-130, 0, 48], [-90, 0, 30]);
    k.wire('w', C.d, 2.2, [P.g, P.eth], [P.g, [70, 12, 26]], [po, [-70, 12, 0]], [po, [-60, 14, 0]]); k.wire('w', C.k, 2.6, [po, [60, 14, 0]], [po, [86, 20, 0]], [cm, [-60, -120, 20]], [cm, [-56, 0, 0]]); k.wire('w', C.k, 1.6, [P.g, P.usb2], [P.g, [60, 12, -24]], [gn, [-36, 6, 0]], [gn, [-23, 3, 0]]); k.wire('w', C.k, 1.5, [gn, [14, 4.6, -20]], [gn, [20, 8, -34]], [pk, [-40, 8, -10]], [pk, [-23, 5, 0]]); k.run('w', [C.v, C.g, C.d, C.c], P.g, [1, 6, 3, 5].map(P.pin), im, [0, 1, 2, 3].map(im.userData.pin), { up: 40, upB: 16 });
    return k;
  },
};
const demine = {
  info: makeInfo('Ottawa Protocol', 'Rover that finds buried metal, for training', DRAFT + ' Detection only, tested only on harmless metal you bury yourself.', {
    'Brain': { pi: PI('It combines all three sensors into a map.'), gpio: GPIO, cooler: COOL },
    'Sensors': { coil: ['L1', 'Metal detector coil', 'Sits 50 cm ahead and 5 cm above the ground to feel buried metal.', 'Detector board'], mag: ['U2', 'Magnetometer', 'Senses iron. Mounted far from the motors, because motors are magnets.', 'Pi'], th: ['U3', 'Thermal camera', 'Sees heat differences where soil has been dug up.', 'Pi'], boom: ['M2', 'Plastic boom', 'Holds the coil. Plastic, because metal would set off the detector.', 'Coil'], pole: ['M5', 'Plastic mast', 'Holds the magnetometer up high.', 'Magnetometer'] },
    'Drive and power': { body: ['M1', 'Rover body', 'Carries everything.', 'Wheels'], wheel: ['M4', 'Wheels and motors', 'Four motors. The left pair and right pair are driven together.', 'Motor driver'], drv: ['U4', 'Motor driver', 'Feeds the motors. It must handle their strongest pull.', 'Pi and motors'], bat: ['BT1', '12 V battery', 'Powers the rover through a fuse.', 'Fuse'], fuse: ['F1', '5 A fuse', 'Cuts power if something shorts.', 'Battery'], buck: ['U5', '5 V converter', 'Powers the Pi.', 'Battery and Pi'] },
    'Wires and test': { w: WIRES, tgt: ['X1', 'Buried test metal', 'Washers and bolts you bury yourself, at spots you write down.', 'Found by the coil'], lane: ['X2', 'Test lane', 'A patch of your own yard. Drawn see-through.', 'Rover'] },
  }, [.4, -.6]),
  build() {
    const k = kit(); k.add('lane', box(760, 60, 380, mat('#6f5a3e', { transparent: true, opacity: .45, roughness: 1 }), 90, -30, 0), [0, 0, 0], [0, -50, 0], { ghost: true }); [[180, -24, -60], [330, -36, 70], [300, -18, -120], [60, -30, 110]].forEach(([x, y, z], i) => k.add('tgt', i % 2 ? put(tor(10, 3, metal()), 0, 0, 0, Math.PI / 2) : cyl(4, 4, 30, metal(), 0, 0, 0), [x, y, z], [0, -30, 0], { rot: [i % 2 ? Math.PI / 2 : .6, 0, 1.2] }));
    k.add('body', G(rounded(260, 10, 170, 8, metal('#8d959b')), box(250, 40, 150, mat('#2a4a3a'), 0, -20, 0)), [-100, 100, 0], [0, 0, 0]); for (const x of [-190, -10]) for (const z of [-110, 110]) k.add('wheel', G(put(cyl(58, 58, 40, mat('#1b1d20', { roughness: 1 })), 0, 0, 0, Math.PI / 2), put(cyl(26, 26, 42, metal('#c9a23a')), 0, 0, 0, Math.PI / 2)), [x, 58, z], [0, 0, z * .5]);
    const P = addPi(k, [-150, 118, -30], [-50, 60, -30]), dr = k.add('drv', module('MOTOR DRIVER', { w: 60, d: 45, n: 8, color: '#1f7a4a' }), [-60, 114, -50], [0, 60, -50]), bt = k.add('bat', block(100, 60, 60, '#2c4f86', '12 V', { size: 18 }), [-70, 110, 45], [-10, 60, 60]), fu = k.add('fuse', fuse(), [-150, 110, 52], [-70, 50, 60]), bu = k.add('buck', block(46, 18, 30, '#3a3f44', '5 V', { size: 8 }), [-196, 110, 52], [-110, 40, 60]);
    k.add('boom', G(bar([0, 0, 0], [270, -80, 0], 9, mat('#eef0f2'))), [20, 110, 0], [60, 10, 0]); const co = k.add('coil', G(put(tor(70, 8, mat('#1b1d20')), 0, 0, 0, Math.PI / 2), put(tor(50, 3, metal('#c98a4a')), 0, 0, 0, Math.PI / 2), box(130, 6, 10, mat('#eef0f2'), 0, 2, 0)), [310, 24, 0], [130, 10, 0]), th = k.add('th', mlx(), [170, 96, 0], [100, 60, 0], { rot: [Math.PI, 0, 0] });
    k.add('pole', cyl(8, 8, 250, mat('#eef0f2'), 0, 125, 0), [-215, 110, 0], [-60, 20, 0]); const mg = k.add('mag', module('RM3100', { n: 6, color: '#7a1f6a' }), [-215, 364, 0], [-60, 70, 0]);
    const W = (c, r, ...p) => k.wire('w', c, r, ...p); W(C.v, 1.6, [bt, [-40, 60, 0]], [bt, [-56, 76, 4]], [fu, [26, 20, 0]], [fu, [18, 6, 0]]); W(C.v, 1.6, [fu, [-18, 6, 0]], [fu, [-24, 20, 0]], [bu, [12, 30, 0]], [bu, [12, 18, 0]]); W(C.k, 1.8, [bu, [-10, 18, -8]], [bu, [-10, 34, -20]], [P.g, [-34, 12, 44]], [P.g, P.power]); k.run('w', [C.o, C.a, C.p, C.w, C.g], P.g, [32, 36, 33, 35, 34].map(P.pin), dr, [0, 1, 2, 3, 4].map(dr.userData.pin), { up: 20, upB: 12 }); W(C.k, 1.6, [co, [-60, 6, 0]], [co, [-120, 60, 14]], [P.g, [90, 34, 30]], [P.g, P.usb3]); k.run('w', [C.v, C.g, C.d, C.c], P.g, [1, 6, 3, 5].map(P.pin), mg, [0, 1, 2, 3].map(mg.userData.pin), { up: 60, upB: 20, r: .8 }); W(C.k, 1.4, [th, [-10, 2, 0]], [th, [-40, -30, 0]], [P.g, [80, 50, 0]], [P.g, [6, 10, -23]]);
    for (const z of [-1, 1]) W(C.v, 1.6, [dr, [24, 3, z * 10]], [dr, [50, 10, z * 30]], [dr, [56, -40, 50 + z * 100]]);
    return k;
  },
};
const emsec = {
  info: makeInfo('EMSEC Auditor', 'Checks your own gear for radio leaks', DRAFT + ' Receive only, and only on equipment you own or may test.', {
    'Receiver': { pi: PI('It sweeps the radio bands and shows what changed.'), gpio: GPIO, cooler: COOL, sdr: ['U2', 'RTL-SDR radio', 'A USB radio that only listens.', 'Probe and Pi USB'], ext: ['W1', 'USB extension', 'Keeps the radio away from noise made by the Pi.', 'RTL-SDR and Pi'] },
    'Probing': { pr: ['A1', 'Near-field probe', 'A small loop that only picks up signals a few centimetres away, so you can test one cable at a time.', 'RTL-SDR'], co: ['W2', 'Probe cable', 'Carries the signal to the radio.', 'Probe and RTL-SDR'] },
    'Test': { mon: ['X1', 'Your monitor', 'The equipment being checked. Compare it switched off and showing a test pattern.', 'Probe'], vid: ['X2', 'Monitor cable', 'A common place for signals to leak.', 'Monitor'], base: ['M3', 'Desk', 'Where the test is set up.', 'All parts'] },
  }, [.35, -.5]),
  build() {
    const k = kit(); plate(k, 560, 320, '#8c6b48'); const mn = k.add('mon', G(box(300, 180, 14, mat('#1b1d20'), 0, 170, 0), put(decal(282, 162, ['TEST', 'PATTERN'], { bg: '#20506e', color: '#bfe6ff', size: 30 }), 0, 170, 7.3, 0), box(40, 80, 12, mat('#2a2d31'), 0, 50, -6), rounded(140, 8, 90, 8, mat('#2a2d31'))), [60, 0, -90], [60, 0, -60]); mn.children[1].rotation.set(0, 0, 0);
    const P = addPi(k, [-190, 8, 30], [-80, 30, 20]), sd = k.add('sdr', usbStick('RTL-SDR V4'), [-50, 0, 80], [-20, 40, 50]), pr = k.add('pr', G(put(tor(22, 4, mat('#1b1d20')), 0, 0, 0), bar([0, -24, 0], [0, -110, 0], 6, mat('#2a2d31'))), [170, 130, 40], [80, 50, 70], { rot: [.4, 0, -.5] });
    k.wire('ext', C.k, 2, [P.g, P.usb3], [P.g, [66, 8, 6]], [sd, [-64, 8, 0]], [sd, [-46, 6.5, 0]]); k.wire('co', C.k, 2, [sd, [39, 6.5, 0]], [sd, [80, 8, 10]], [pr, [0, -160, 10]], [pr, [0, -110, 0]]); k.wire('vid', C.k, 3.4, [mn, [60, 100, -8]], [mn, [130, 60, -30]], [mn, [170, 6, 20]], [mn, [190, 4, 90]]);
    return k;
  },
};
const ranger = {
  info: makeInfo('RangerLink', 'Off-grid messages for Arctic patrols', DRAFT, {
    'Pocket radio': { tb: ['U1', 'LoRa and GPS board', 'A small computer with a long-range radio and GPS. It carries short secret-coded messages.', 'Screen, battery and antenna'], ant: ['A1', '915 MHz antenna', 'Screw it on before power, or the radio can be damaged.', 'LoRa board'], ol: ['U2', 'OLED screen', 'Shows messages.', 'LoRa board'], bat: ['BT1', 'LiPo battery', 'Loses power fast below -10 C, so carry it in an inside pocket.', 'LoRa board'], foam: ['M1', 'Foam', 'Keeps the battery warm.', 'Battery'], case: ['M2', 'Sealed case', 'Keeps water out. Drawn see-through.', 'Radio'], lid: ['M3', 'Case lid', 'Seals the case. Drawn see-through.', 'Case'] },
    'Base radio': { es: ['U3', 'ESP32-S3 board', 'Passes urgent messages to the satellite modem when nobody answers for 10 minutes.', 'Satellite modem'], sat: ['U4', 'RockBLOCK modem', 'Sends a message by Iridium satellite from anywhere.', 'ESP32-S3 and 5 V power'], w: WIRES, base: BASE },
  }, [.55, -.45]),
  build() {
    const k = kit(); plate(k, 340, 200); const E = enclosure(150, 56, 130), c = k.add('case', E.base, [-70, 0, 0], [-30, 0, 0], { ghost: true }); k.add('lid', E.lid, [-70, 56, 0], [-30, 110, 0], { ghost: true }); k.add('foam', G(box(70, 10, 50, mat('#e7a9b8', { roughness: 1 }), 0, 5, 0)), [-40, 4, 20], [0, 14, 40]);
    const tb = k.add('tb', devBoard('LORA + GPS', { w: 33, d: 100, n: 16 }), [-108, 10, 0], [-70, 50, 0]), bt = k.add('bat', block(60, 8, 36, '#c9cdd1', '2000 mAh', { tc: '#23262a', size: 8 }), [-40, 14, 20], [0, 50, 50]), ol = k.add('ol', oled('MSG OK'), [-44, 30, -34], [10, 70, -40]), an = k.add('ant', whip(150, 4), [-108, 60, -54], [-70, 120, -40]);
    const es = k.add('es', devBoard('ESP32-S3', { w: 26, d: 60, n: 18 }), [60, 8, 0], [50, 40, 0]), sa = k.add('sat', rockblock(), [125, 2, 0], [90, 40, 0]);
    k.run('w', [C.v, C.g, C.d, C.c], tb, [2, 3, 4, 5].map(i => tb.userData.pin('R', i)), ol, [0, 1, 2, 3].map(ol.userData.pin), { up: 16, upB: 10 }); k.wire('w', C.v, 1, [bt, [-30, 4, 4]], [bt, [-36, 12, 4]], [tb, [22, 12, 40]], [tb, tb.userData.pin('R', 14)]); k.wire('w', C.g, 1, [bt, [-30, 4, 8]], [bt, [-38, 10, 10]], [tb, [24, 10, 44]], [tb, tb.userData.pin('R', 15)]); k.wire('w', C.k, 1.2, [tb, [8, 4, -44]], [tb, [8, 30, -48]], [an, [0, -10, 0]], [an, [0, 0, 0]]);
    k.run('w', [C.a, C.w, C.v, C.g], es, [4, 5, 0, 1].map(i => es.userData.pin('R', i)), sa, [[-18, 6, 20], [-14, 6, 20], [-10, 6, 20], [-6, 6, 20]], { up: 14 });
    return k;
  },
};
export const models = { 'polaris-nav': polaris, 'northern-medic': medic, spacewatch: space, beaconhunter: beacon, coldcell: cold, iceshield: ice, 'ottawa-protocol': demine, 'emsec-auditor': emsec, rangerlink: ranger };
