// filmrail — DIY digital film plane for a Pentax K1000. Millimetres, y up.
import * as T from '../three.module.min.js';
import { mat, metal, gold, box, cyl, part, rounded, pcb, pins, pads, chip, smd, usbC, jst } from '../parts.js';

export const info = {
  title: 'filmrail',
  sub: 'DIY digital film plane · Pentax K1000 · ROLL Phase 1 mule',
  note: 'Planned build, not assembled yet. Softwaresimulated end to end. External under-camera box on purpose: this is the open test mule for ROLL Phase 1, not the product cartridge.',
  view: [.55, -.35],
  groups: [
    ['Camera', ['body', 'lens', 'door', 'tripod']],
    ['Film plane', ['plate', 'sensor', 'diodeA', 'diodeB', 'amp']],
    ['Under-camera box', ['case', 'lid', 'pi', 'pico', 'boost', 'lipo', 'sd']],
    ['Cables', ['flex', 'w-sync', 'w-pwr']],
  ],
  parts: {
    body: ['M1', 'Pentax K1000 body', 'Fully mechanical SLR. Horizontal cloth shutter. Film chamber holds the sensor plate instead of a cassette.', 'Lens and filmrail plate'],
    lens: ['M2', '50 mm K-mount lens', 'Manual focus. An IR-cut filter screws on the front because the HQ Camera filter leaves with its mount.', 'Body bayonet'],
    door: ['M3', 'Printed back door', 'Replaces the film door. A light-trapped slot passes the flex. The original door goes back on for film.', 'Body hinge / latch'],
    tripod: ['M4', 'Tripod socket screw', '1/4"-20 thumbscrew that clamps the electronics box under the camera.', 'Under-camera box'],
    plate: ['M5', 'Sensor plate', '1.0 mm aluminium resting on the outer film rails. Window for the sensor package. Flocked toward the lens.', 'Outer rails and printed door foam'],
    sensor: ['U1', 'HQ Camera / IMX477', 'Stage 1 donor sensor (6.3 × 4.7 mm). Stage 2 targets a 1-inch IMX283. Streams continuous frames over CSI-2.', 'Plate window and flex'],
    diodeA: ['D1', 'BPW34 photodiode A', 'Sees the start of the curtain travel through a 0.4 mm slit mask, outside the cropped frame.', 'Amplifier on the plate'],
    diodeB: ['D2', 'BPW34 photodiode B', 'Sees the other end of curtain travel. Half-height to half-height times the exposure at that gate edge.', 'Amplifier on the plate'],
    amp: ['U2', 'MCP6002 amp board', 'Transimpedance amps for both diodes, bolted to the plate so the high-impedance node stays millimetres long.', 'Pico ADC0 / ADC1'],
    case: ['M6', 'Under-camera box', 'PETG shell on the tripod socket. Holds the computers, battery and storage. Deliberately external for Phase 1.', 'Tripod screw'],
    lid: ['M7', 'Box lid', 'Drawn clear so the insides stay visible in this model.', 'Box'],
    pi: ['U3', 'Raspberry Pi Zero 2 W', 'Captures frames over CSI-2, stitches using photodiode timing, writes DNG to microSD, Wi-Fi live view for focus.', 'Flex, Pico UART, PowerBoost'],
    pico: ['U4', 'Raspberry Pi Pico', 'Samples both photodiodes every 10 µs, sends O (open) and S (shut) messages to the Pi. Host firmware is tested in CI.', 'Amp outputs, PC-sync, UART'],
    boost: ['U5', 'PowerBoost 1000C', 'Charges the LiPo and boosts to 5 V for the Pi and Pico.', 'LiPo and 5 V rail'],
    lipo: ['BT1', '2500 mAh LiPo', 'About four hours armed on the estimated power budget. Check JST polarity before plugging in.', 'PowerBoost JST'],
    sd: ['U6', 'microSD card', 'Shot storage on the Pi Zero.', 'Pi Zero slot'],
    flex: ['W1', 'Camera flex', 'CSI ribbon from the film chamber through the door slot to the Pi Zero.', 'Sensor to Pi'],
    'w-sync': ['W2', 'Sync leads', 'Amplifier outs, XVS frame-start, PC flash-sync contact.', 'Plate to Pico'],
    'w-pwr': ['W3', 'Power and UART', '5 V / GND to Pi and Pico, UART between them, wake line.', 'Box internals'],
  },
};

export function build() {
  const root = new T.Group(), items = [], add = (obj, pos, explode, ghost) => {
    obj.position.set(...pos); root.add(obj);
    items.push({ obj, home: obj.position.clone(), off: new T.Vector3(...explode) });
    if (ghost) obj.userData.ghost = true;
    return obj;
  };

  // Simplified K1000-ish body
  const body = part('body',
    rounded(148, 72, 92, 4, mat('#1a1c1e', { roughness: .55 })),
    box(36, 48, 38, mat('#121416'), -78, 8, 0),
    box(22, 18, 28, mat('#0e1012'), 58, 28, -8),
    cyl(9, 9, 8, metal('#3a3d42'), 58, 42, 28, 24),
  );
  add(body, [0, 40, 0], [0, 20, 0]);

  const lens = part('lens');
  lens.add(cyl(28, 30, 18, mat('#1c1e22'), 0, 0, 0, 40));
  lens.add(cyl(22, 22, 42, mat('#2a2d32'), 0, 0, -28, 40));
  lens.add(cyl(14, 14, 6, mat('#0a0c0e'), 0, 0, -52, 32));
  lens.add(cyl(10, 10, 2, mat('#1a3040', { metalness: .2, roughness: .3 }), 0, 0, -56, 32));
  lens.rotation.x = Math.PI / 2;
  add(lens, [-78, 48, 0], [-70, 48, 0]);

  const door = part('door', rounded(118, 4, 78, 3, mat('#25282c', { transparent: true, opacity: .55 })));
  add(door, [8, 4, 0], [8, -40, 50], true);

  // Film-plane plate + sensor
  const plate = part('plate', box(96, 1, 42, mat('#3a3d40', { roughness: .8 }), 0, 0, 0), box(18, .2, 14, mat('#0a0a0a'), 0, .6, 0));
  add(plate, [6, 28, 0], [6, 70, 0]);

  const sensor = part('sensor',
    pcb(28, 28, 1.2, '#1d4a2a', { texts: [['IMX477', 0, 8, 2.2]] }),
    box(12, 2.2, 10, mat('#111'), 0, 2.2, 0),
    box(10, .4, 8, mat('#1a2830', { metalness: .3 }), 0, 3.5, 0),
  );
  add(sensor, [6, 29.2, 0], [6, 95, 0]);

  const diode = (id, x) => {
    const d = part(id, cyl(2.2, 2.2, 1.6, mat('#1b1d20'), 0, .8, 0, 16), cyl(1.4, 1.4, .3, mat('#f2f2ee'), 0, 1.7, 0, 16));
    add(d, [x, 29.5, 16], [x, 88, 40]);
    return d;
  };
  diode('diodeA', -28);
  diode('diodeB', 40);

  const amp = part('amp', pcb(22, 14, 1.2, '#2a6fc9', { texts: [['MCP6002', 0, 0, 1.6]] }), chip(6, 1, 4, 0, 1.2, 0));
  add(amp, [6, 29.5, -18], [50, 80, -30]);

  // Under-camera box
  const W = 110, D = 70, H = 32;
  const caseMat = () => mat('#c5cfc9', { transparent: true, opacity: .35, roughness: .3 });
  const c = part('case',
    rounded(W, 2, D, 3, mat('#b8c2bc')),
    box(2, H - 2, D - 4, caseMat(), -W / 2 + 1, H / 2 + 1, 0),
    box(2, H - 2, D - 4, caseMat(), W / 2 - 1, H / 2 + 1, 0),
    box(W - 4, H - 2, 2, caseMat(), 0, H / 2 + 1, -D / 2 + 1),
    box(W - 4, H - 2, 2, caseMat(), 0, H / 2 + 1, D / 2 - 1),
  );
  add(c, [10, -36, 0], [10, -90, 0], true);

  const lid = part('lid', rounded(W, 2, D, 3, caseMat()));
  add(lid, [10, -36 + H, 0], [10, -20, 0], true);

  const tripod = part('tripod', cyl(6, 6, 14, metal('#9aa0a6'), 0, 7, 0, 20), cyl(10, 10, 3, metal('#6c7278'), 0, 15, 0, 20));
  add(tripod, [10, -20, 0], [10, -50, 30]);

  // Pi Zero-ish board
  const pi = part('pi',
    pcb(65, 30, 1.4, '#2f8f4e', { texts: [['ZERO 2 W', 0, -8, 2.4]] }),
    chip(12, 1.2, 12, -8, 1.4, 2),
    box(8, 2, 14, mat('#1b1d20'), 26, 2.2, 0),
  );
  const u = usbC(); u.position.set(-30, 1.4, 0); u.rotation.y = Math.PI / 2; pi.add(part('pi-usb', u));
  add(pi, [-8, -28, 4], [-40, -70, 20]);

  const pico = part('pico',
    pcb(51, 21, 1.2, '#0e3d6e', { texts: [['PICO', 0, 0, 2.2]] }),
    chip(7, 1, 7, 0, 1.2, 0),
  );
  add(pico, [42, -28, -8], [70, -70, -20]);

  const boost = part('boost',
    pcb(36, 22, 1.2, '#1d3557', { texts: [['BOOST', 0, 4, 1.8]] }),
    jst(8, 5, 7),
  );
  boost.children[1].position.set(10, 1.2, 0);
  add(boost, [8, -28, 22], [8, -55, 50]);

  const lipo = part('lipo',
    rounded(52, 8, 30, 3, mat('#c8ccd0')),
    box(4, 2, 2, mat('#d9342b'), 24, 5, 8),
  );
  add(lipo, [48, -32, 18], [90, -50, 40]);

  const sd = part('sd', box(15, 1.2, 11, mat('#1b1d20'), 0, .6, 0), box(11, .4, 8, mat('#3a3f44'), 0, 1.3, 0));
  add(sd, [-28, -24, 4], [-55, -40, 4]);

  // Flex ribbon (ghostable path)
  const flex = part('flex', box(8, 1, 70, mat('#c9a227', { roughness: .45 }), 0, 0, 0));
  flex.rotation.x = .35;
  add(flex, [6, 10, 8], [40, 40, 40]);

  const at = (obj, p) => ({ obj, p: new T.Vector3(...p) });
  const col = { v: '#d9342b', g: '#24272b', d: '#2f7fd6', c: '#f0c02a', a: '#3fae5a' };
  const wires = [
    ['flex', '#c9a227', 1.2, [at(sensor, [0, 1, 12]), at(door, [0, 2, 20]), at(pi, [20, 3, 10]), at(pi, [26, 2, 0])]],
    ['w-sync', col.d, .6, [at(amp, [0, 2, 6]), at(amp, [0, 10, 20]), at(pico, [-20, 8, 10]), at(pico, [-18, 2, 0])]],
    ['w-sync', col.a, .55, [at(amp, [-6, 2, 4]), at(pico, [-22, 6, -4]), at(pico, [-20, 2, -6])]],
    ['w-pwr', col.v, .8, [at(boost, [12, 4, 0]), at(pi, [10, 4, 12]), at(pi, [0, 2, 12])]],
    ['w-pwr', col.g, .8, [at(boost, [8, 2, -4]), at(pico, [10, 4, 8]), at(pico, [18, 2, 0])]],
    ['w-pwr', col.c, .55, [at(pico, [-10, 2, 8]), at(pi, [30, 4, -8]), at(pi, [28, 2, -10])]],
  ];

  return { root, items, wires };
}
