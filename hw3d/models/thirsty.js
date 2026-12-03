import * as T from '../three.module.min.js';
import { mat, box, cyl, part, rounded, fireBeetle, fbPin, bh1750, sht31, soilProbe, lipo, metal } from '../parts.js';

export const info = {
  title: 'thirsty',
  sub: 'ESP32 plant monitor',
  note: 'Planned build, not assembled yet. Board and sensor sizes come from the makers; the pot, the box and where each sensor is mounted are one possible layout.',
  view: [.42, -.5],
  groups: [
    ['Brain and power', ['esp32', 'board', 'usb', 'batport', 'header', 'lipo']],
    ['Sensors', ['blade', 'head', 'light', 'air']],
    ['Wiring', ['w-i2c', 'w-probe', 'w-bat']],
    ['Housing', ['lid', 'case', 'pot', 'plant']],
  ],
  parts: {
    esp32: ['U1', 'ESP32 module', 'The computer and Wi-Fi radio, under a metal shield. It wakes every 15 minutes, reads the sensors, keeps the readings in memory that survives sleep, and uploads them once an hour over an encrypted connection. The gold zigzag at the end is its Wi-Fi antenna.', 'Soldered to the FireBeetle board'],
    board: ['U1', 'FireBeetle 2 ESP32-E', 'The board that carries the ESP32. It adds the battery charger, a USB chip, reset and user buttons, and pins for wiring. It measures 25.4 x 60 mm and uses very little power while asleep.', 'Everything else plugs into this'],
    usb: ['J1', 'USB-C port', 'Loads the firmware from a laptop and recharges the battery. A red light beside it shows that the battery is charging.', 'Laptop or USB charger'],
    batport: ['J2', 'Battery socket', 'A JST PH 2.0 socket for the battery. Check + and - with a multimeter before plugging in: sellers do not all wire the plug the same way, and a reversed plug can destroy the charger.', 'Battery lead'],
    header: ['J3', 'Header pins', 'The metal legs that jumper wires attach to. This build uses 3V3, GND, SDA (GPIO21), SCL (GPIO22), D3 (GPIO26) and A0 (GPIO36).', 'Jumper wires'],
    lipo: ['BT1', '2000 mAh LiPo battery', 'Powers the whole node. The power budget estimates about a year per charge because the board sleeps almost all the time. Never puncture, bend or short it.', 'Battery socket on the board'],
    blade: ['P1', 'Soil probe blade', 'Goes into the soil up to its line. Wet soil changes how the blade holds electric charge, so it measures moisture without bare metal that would corrode.', 'Probe electronics above it'],
    head: ['P1', 'Soil probe electronics', 'Turns the blade\'s reading into a voltage. This end must stay dry. It is powered for only 100 ms per reading to save the battery.', 'Power from GPIO26, signal to GPIO36 (A0)'],
    light: ['U2', 'BH1750 light sensor', 'Measures how bright it is. Light drives how fast a pot dries, so it feeds the forecast. It faces the same light the leaves get.', 'Shared I2C bus, address 0x23'],
    air: ['U3', 'SHT31 air sensor', 'Measures air temperature and humidity. This separates "drying fast because it is hot" from "drying fast because something is wrong". The slot around the chip keeps board heat away from it.', 'Shared I2C bus, address 0x44'],
    'w-i2c': ['W1', 'I2C sensor wires', 'Red is 3.3 V, black is ground, blue is data (SDA), yellow is clock (SCL). Both sensors share the same two signal lines. Keep them under 30 cm.', 'Board to BH1750 and SHT31'],
    'w-probe': ['W2', 'Soil probe cable', 'Purple is switched power from GPIO26, green is the analog signal to GPIO36, black is ground. Keep it under 30 cm, because the analog signal picks up noise on long runs.', 'Board to soil probe'],
    'w-bat': ['W3', 'Battery lead', 'Red is positive and black is negative, ending in a JST plug.', 'Battery to battery socket'],
    lid: ['M1', 'Clear lid', 'Closes the box. Drawn clear so the parts inside stay visible. The light sensor sits on top.', 'Box'],
    case: ['M2', 'Box', 'A small box beside the pot that keeps the board and battery away from water. Cables leave through the side.', 'Holds the board and battery'],
    pot: ['M3', 'Pot and soil', 'The plant pot being watched. The probe goes about halfway between the stem and the rim.', 'Soil probe'],
    plant: ['M4', 'Plant', 'Any houseplant. The backend learns how fast its pot dries out and warns a day before the soil goes dry.', 'The reason for all of this'],
  },
};

export function build() {
  const root = new T.Group(), items = [], add = (obj, pos, explode, ghost) => { obj.position.set(...pos); root.add(obj); items.push({ obj, home: obj.position.clone(), off: new T.Vector3(...explode) }); if (ghost) obj.userData.ghost = true; return obj; };

  // pot: a lathed shell, with soil and a simple plant
  const prof = [[0, 0], [44, 0], [58, 98], [62, 98], [62, 112], [58, 112], [57, 100], [54, 94], [41, 5], [0, 5]].map(p => new T.Vector2(...p));
  const shell = new T.Mesh(new T.LatheGeometry(prof, 64), mat('#b9663c', { roughness: .85, side: T.DoubleSide }));
  const soil = cyl(55, 41.5, 94, mat('#3a2a20', { roughness: 1 }), 0, 52.5, 0, 48);
  add(part('pot', shell, soil), [-72, 0, 0], [-30, 0, 0], true);
  const plant = part('plant'), green = ['#3f8a45', '#347a3d', '#4c9a50'];
  plant.add(cyl(1.6, 2.4, 30, mat('#4f7a3a'), 0, 114, 0, 12));
  for (let i = 0; i < 9; i++) {
    const s = new T.Shape(), L = 58 + (i % 3) * 10; s.moveTo(0, 0); s.bezierCurveTo(16, L * .25, 15, L * .7, 0, L); s.bezierCurveTo(-15, L * .7, -16, L * .25, 0, 0);
    const g = new T.ShapeGeometry(s, 16), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) { const y = p.getY(v), x = p.getX(v); p.setZ(v, -y * y / (L * 2.4) + Math.abs(x) * .35); }
    g.computeVertexNormals();
    const leaf = new T.Mesh(g, mat(green[i % 3], { side: T.DoubleSide, roughness: .7 }));
    const h = new T.Group(); leaf.rotation.x = -.35 - (i % 3) * .28; h.add(leaf); h.position.y = 118 + (i % 3) * 5; h.rotation.y = i * 2.4 + 2; plant.add(h);
  }
  add(plant, [-72, 0, 0], [-30, 40, 0]);

  // soil probe: 70 mm in the ground, halfway between stem and rim, facing front
  const pr = soilProbe('blade', 'head');
  add(pr.group, [-41, 29.5, 8], [-4, 92, 34]);

  // box: 92 x 36 x 84, walls 2
  const W = 92, D = 84, H = 36, pl = () => mat('#dfe7e2', { transparent: true, opacity: .3, roughness: .25 });
  const c = part('case', rounded(W, 2, D, 3, mat('#c5cfc9')), box(2, H - 2, D - 4, pl(), -W / 2 + 1, H / 2 + 1, 0), box(2, H - 2, D - 4, pl(), W / 2 - 1, H / 2 + 1, 0), box(W - 4, H - 2, 2, pl(), 0, H / 2 + 1, -D / 2 + 1), box(W - 4, H - 2, 2, pl(), 0, H / 2 + 1, D / 2 - 1));
  for (const x of [-1, 1]) for (const z of [-1, 1]) c.add(cyl(2.4, 2.4, H - 2, mat('#aeb9b3'), x * (W / 2 - 4), H / 2 + 1, z * (D / 2 - 4), 20));
  const gl = cyl(4, 4, 5, mat('#222528'), -W / 2, 24, 18, 20); gl.rotation.z = Math.PI / 2; c.add(gl);
  const gl2 = cyl(4, 4, 5, mat('#222528'), 16, 24, D / 2, 20); gl2.rotation.x = Math.PI / 2; c.add(gl2);
  add(c, [56, 0, 0], [10, 0, 0], true);
  const lidG = rounded(W, 2, D, 3, pl());
  const lid = part('lid', lidG); for (const x of [-1, 1]) for (const z of [-1, 1]) lid.add(cyl(1.8, 1.8, .8, metal(), x * (W / 2 - 4), 2.3, z * (D / 2 - 4), 20));
  add(lid, [56, H, 0], [10, 62, 0], true);

  const fb = fireBeetle();
  add(fb.group, [36, 12, 0], [10, 30, 0]);
  [[fb.mod, [0, 16, 0]], [fb.usb, [0, 0, -16]], [fb.bat, [12, 8, 0]], [fb.header, [0, -13, 0]]].forEach(([o, e]) => items.push({ obj: o, home: o.position.clone(), off: new T.Vector3(...e) }));
  const bt = lipo('lipo'); add(bt, [74, 3, 2], [48, 14, 0]);
  const li = bh1750('light'); add(li, [56, H + 3.2, 14], [10, 96, 0]);
  const ai = sht31('air'); ai.rotation.x = Math.PI / 2; add(ai, [72, 13, D / 2 + 3], [10, 0, 46]);

  // wires: [part, colour, start, via points, end]; points belong to an object so they follow it
  const at = (obj, p) => ({ obj, p: new T.Vector3(...p) }), B = fb.group, col = { v: '#d9342b', g: '#24272b', d: '#2f7fd6', c: '#f0c02a', a: '#3fae5a', p: '#9b59d0' };
  const wires = [];
  [['VIN', '3V3', col.v], ['GND', 'GND', col.g], ['SDA', 'SDA', col.d], ['SCL', 'SCL', col.c]].forEach(([s, n, k], i) => {
    wires.push(['w-i2c', k, .55, [at(B, fbPin('R', n)), at(B, [16 + i, 14, fbPin('R', n)[2] + 2]), at(c, [2 + i * 1.5, 31, 22 + i]), at(lid, [(i - 1.5) * 1.5, 5, 32 - Math.abs(i - 1.5)]), at(li, li.userData.pin(s))]]);
    const L = fbPin('L', n);
    wires.push(['w-i2c', k, .55, [at(B, L), at(B, [L[0] - 3, 9 + i, L[2] + 3]), at(B, [-10 + i * 2, 12 + i, 33]), at(c, [12 + i * 1.6, 24, D / 2 - 4]), at(c, [15 + i * .7, 24, D / 2 + 6]), at(ai, [ai.userData.pin(s)[0] - 4, 9, 12]), at(ai, ai.userData.pin(s))]]);
  });
  [['D3', 'L', col.p, -1], ['GND', 'L', col.g, 0], ['A0', 'R', col.a, 1]].forEach(([n, s, k, i]) => {
    const p = fbPin(s, n);
    wires.push(['w-probe', k, .6, [at(B, p), at(B, [s === 'R' ? 4 : p[0] - 3, 9, p[2]]), at(c, [-W / 2 + 8, 24 + i, 18 + i]), at(c, [-W / 2 - 5, 24 + i, 18 + i]), at(c, [-W / 2 - 18, 50, 20 + i * 1.4]), at(pr.group, [6 + i * 2, 112, 8]), at(pr.group, [i * 2, 97, 3.2])]]);
  });
  [[col.v, 1], [col.g, -1]].forEach(([k, i]) => wires.push(['w-bat', k, .8, [at(bt, [i * 3, 3.5, -30]), at(bt, [i * 2 - 3, 10, -35]), at(B, [22, 5, -19 + i * 1.5]), at(B, [12, 4.4, -15.6 + i])]]));
  return { root, items, wires };
}
