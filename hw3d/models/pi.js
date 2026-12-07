// Raspberry Pi based projects
import { T, kit, makeInfo, BUILT, C, G, put, box, cyl, bar, sph, tor, mat, metal, gold, rounded, module, devBoard, pi5, usbStick, whip, gnssPuck, gnssBoard, lora, mast, collinear, groundPlane, rockblock, enclosure, gland, solar, block, breadboard, fuse, wago, ds18, oled, pn532, tag424, heater, ground, decal } from '../kit.js';

const COOL = ['M1', 'Active Cooler', 'A metal block with a fan that keeps the Raspberry Pi from slowing down when it gets hot.', 'Fan socket on the Raspberry Pi'];
const GPIO = t => ['J1', '40-pin header', 'Two rows of metal pins for wiring parts to the Pi. ' + t, 'Wires to the other boards'];
const PI = t => ['U1', 'Raspberry Pi 5', 'A small computer. ' + t, 'Everything else connects to it'];
const up = [0, 1, 0];

const maple = {
  info: makeInfo('Maple Trace', 'Reader station that checks if a part is genuine', BUILT, {
    'Computer': { pi: PI('It checks every tag that is tapped and keeps the record of where each part has been.'), gpio: GPIO('This build uses 3.3 V, ground, SDA and SCL.'), cooler: COOL },
    'Reading and checking': {
      nfc: ['U2', 'PN532 tag reader', 'Reads a tag held near its gold coil, the same way a phone reads a tap-to-pay card.', 'Breadboard'],
      sec: ['U3', 'ATECC608 security chip', 'Makes the station\'s secret signing key and never lets it leave the chip, so nobody can copy it.', 'Breadboard'],
      oled: ['U4', 'OLED screen', 'Shows PASS or FAIL, and why, to the person tapping the part.', 'Breadboard'],
      tag: ['T1', 'NTAG 424 DNA tag', 'A sticker on each part. Every time it is read it makes a new signed message, so a copied message does not work twice.', 'Read through the air by the PN532'],
      item: ['X1', 'A part being checked', 'Any real part, such as a bearing. The tag is stuck to it and its serial number is marked on it.', 'Tag'] },
    'Wiring and base': {
      bb: ['M2', 'Breadboard', 'Joins the four shared wires so all three boards can use them.', 'Pi and all three boards'],
      bus: ['W1', 'Shared wires', 'Red is 3.3 V, black is ground, blue is data (SDA), yellow is clock (SCL).', 'Pi to breadboard to each board'],
      base: ['M3', 'Plywood base', 'Holds everything flat, with the reader coil facing up. Keep metal away from the coil, because it blocks the signal.', 'All boards'] },
  }, [.75, -.3]),
  build() {
    const k = kit(); k.add('base', rounded(250, 8, 170, 6, mat('#b98d5a', { roughness: .9 })), [0, -8, 0], [0, -30, 0]);
    const P = pi5(), pi = k.add(null, P.group, [-72, 8, -30], [-30, 40, -20]); k.loosen(P.cool, [0, 36, 0]);
    const bb = k.add('bb', breadboard(), [-62, 0, 44], [-20, 14, 30]);
    const nfc = k.add('nfc', pn532(), [64, 4, 42], [40, 20, 36]), ole = k.add('oled', oled(), [84, 4, -44], [46, 30, -30]), sec = k.add('sec', module('ATECC608', { qt: true, n: 5 }), [24, 4, -44], [10, 60, -40]);
    const it = k.add('item', G(put(tor(17, 7, metal('#9aa4ab')), 0, 7, 0, Math.PI / 2)), [64, 46, 46], [40, 60, 36]); k.add('tag', tag424(), [64, 61, 46], [40, 92, 36]);
    const four = [C.v, C.g, C.d, C.c], holes = r => [bb.userData.rail(r, -1), bb.userData.rail(r, 1), bb.userData.hole(r, 2), bb.userData.hole(r + 3, 2)];
    k.run('bus', four, pi, [1, 6, 3, 5].map(P.pin), bb, holes(3), { up: 20 });
    k.run('bus', four, bb, holes(16), nfc, [1, 0, 2, 3].map(nfc.userData.pin), { up: 22, upB: 12, db: [-1, .3, 0] });
    k.run('bus', four, bb, holes(20), sec, [-2, -1, 1, 2].map(z => [-14, 3, z]), { up: 34, upB: 16, db: [-1, .4, 0] });
    k.run('bus', four, sec, [-2, -1, 1, 2].map(z => [14, 3, z]), ole, [-2, -1, 1, 2].map(z => [-19, 3, z]), { up: 8, da: [1, .4, 0], db: [-1, .4, 0] });
    return k;
  },
};

const jam = {
  info: makeInfo('JamWatch', 'Rooftop receiver that maps GPS jamming', BUILT + ' The mast is drawn shorter than real.', {
    'Computer': { pi: PI('It decodes what aircraft broadcast and redraws the jamming map every 5 minutes.'), gpio: GPIO('This build does not need them.'), cooler: COOL },
    'Radio': {
      ant: ['A1', '1090 MHz antenna', 'Hears the position messages airliners broadcast. Higher is better: every metre up lets it hear more aircraft near the horizon.', 'Lightning arrestor'],
      arr: ['F1', 'Lightning arrestor', 'Sends a lightning surge down the ground wire instead of into the Pi.', 'Antenna, cable and ground wire'],
      stick: ['U2', 'Pro Stick Plus', 'A USB radio with a built-in filter and amplifier for 1090 MHz. It only receives.', 'Antenna cable and Pi USB'] },
    'Ground check': {
      puck: ['A2', 'GNSS antenna', 'Receives GPS and similar satellites. Needs open sky and sits at least 1 m from the other antenna.', 'GNSS board'],
      gnss: ['U3', 'NEO-M9N GNSS board', 'Reports if its own signal is being jammed, which confirms what the aircraft show.', 'GNSS antenna and Pi USB'] },
    'Cables and housing': {
      coax: ['W1', 'Antenna cable', 'A low-loss cable. Keep it short, because long or cheap cable wastes the signal.', 'Arrestor to Pro Stick'],
      gw: ['W2', 'Ground wire', 'A thick wire from the arrestor to the building\'s electrical ground.', 'Arrestor to ground'],
      usb: ['W3', 'USB and antenna leads', 'Connect the radio and the GNSS board to the Pi.', 'Pi USB sockets'],
      mast: ['M2', 'Mast', 'Holds the antenna high and upright.', 'Antenna'], case: ['M3', 'Outdoor box', 'Keeps rain off the electronics. Drawn see-through.', 'Holds the Pi and boards'], lid: ['M4', 'Box lid', 'Seals the box. Drawn see-through.', 'Outdoor box'] },
  }, [.25, -.45]),
  build() {
    const k = kit(), E = enclosure(210, 75, 130), c = k.add('case', E.base, [60, 0, 0], [0, 0, 0], { ghost: true }); k.add('lid', E.lid, [60, 75, 0], [0, 110, 0], { ghost: true });
    const P = pi5(), pi = k.add(null, P.group, [10, 8, -20], [-30, 46, -30]); k.loosen(P.cool, [0, 34, 0]);
    const st = k.add('stick', usbStick('PRO STICK+', '#1f5fc0'), [112, 10, -38], [60, 40, -30]), gn = k.add('gnss', gnssBoard(), [112, 8, 24], [60, 40, 50]);
    k.add('mast', mast(300), [-110, 0, 0], [-40, 0, 0]); const a = k.add('ant', collinear(300), [-84, 300, 0], [-20, 90, 0]), ar = k.add('arr', G(cyl(10, 10, 44, metal('#c8a24a'), 0, 0, 0), put(cyl(3, 3, 14, gold()), 14, 0, 0, 0, 0, Math.PI / 2)), [-84, 258, 0], [-20, 40, 0]);
    k.add(null, G(put(box(36, 8, 14, metal('#8d959b')), 0, 0, 0)), [-98, 312, 0], [-30, 60, 0]).userData.part = 'mast';
    const pk = k.add('puck', gnssPuck(), [60, 79, 40], [0, 190, 70]);
    k.wire('coax', C.k, 2.6, [ar, [0, -22, 0]], [ar, [4, -90, 10]], [c, [-125, 26, 10]], [c, [-60, 22, 48]], [st, [20, 4, 34]], [st, [58, 6, 14]], [st, [39, 6.5, 0]]);
    k.wire('gw', C.a, 2.2, [ar, [21, 0, 0]], [ar, [34, -50, 0]], [ar, [20, -190, -20]], [c, [-150, 2, -50]]);
    k.wire('usb', C.k, 1.8, [pi, P.usb3], [pi, [56, 10, -2]], [st, [-58, 8, 2]], [st, [-46, 6.5, 0]]);
    k.wire('usb', C.k, 1.5, [gn, [-23, 3, 0]], [gn, [-38, 10, -4]], [pi, [62, 14, -10]], [pi, P.usb2]);
    k.wire('usb', C.k, 1.4, [gn, [14, 4.6, -20]], [gn, [14, 30, -32]], [pk, [40, -10, 0]], [pk, [23, 5, 0]]);
    return k;
  },
};

const evid = {
  info: makeInfo('Evidence Grade', 'Ship-tracking receiver that signs every message', BUILT + ' The antenna is drawn shorter than real.', {
    'Computer': { pi: PI('It receives, signs and logs every ship message, and lets someone check the log later.'), gpio: GPIO('This build uses 3.3 V, ground, SDA, SCL, TX, RX and one timing pin.'), cooler: COOL },
    'Radio': { ant: ['A1', 'Marine VHF antenna', 'Hears ship broadcasts near 162 MHz. Mount it as high as possible.', 'RTL-SDR'], sdr: ['U4', 'RTL-SDR radio', 'Turns the antenna signal into data. It can also keep the raw signal for an expert to re-check.', 'Antenna and Pi USB'] },
    'Trust': {
      sec: ['U2', 'ATECC608B security chip', 'Holds the signing key so it cannot be copied off the receiver. Its setup locks permanently, so check it before locking.', 'Pi pins 1, 3, 5 and 6'],
      gnss: ['U3', 'u-blox GNSS board', 'Gives exact time from satellites. One wire ticks once a second (PPS) so time-stamps can be trusted.', 'Pi pins 8, 9, 10, 12 and 17'], puck: ['A2', 'GNSS antenna', 'Needs a clear view of the sky.', 'GNSS board'] },
    'Wiring and base': { i2c: ['W1', 'Security chip wires', 'Red is 3.3 V, black is ground, blue is data, yellow is clock.', 'Pi to ATECC608B'], uart: ['W2', 'GNSS wires', 'Power, ground, two data wires, and the orange timing wire (PPS). Keep the orange one short.', 'Pi to GNSS board'], coax: ['W3', 'Antenna and USB cables', 'Carry the radio signals. The radio sits away from the Pi, which makes radio noise.', 'Antennas, radio and Pi'], base: ['M2', 'Mounting plate', 'Holds the boards in place.', 'All boards'] },
  }, [.6, -.35]),
  build() {
    const k = kit(); k.add('base', rounded(270, 6, 170, 6, mat('#42525a')), [0, -6, 0], [0, -30, 0]);
    const P = pi5(), pi = k.add(null, P.group, [-30, 8, 10], [0, 30, 0]); k.loosen(P.cool, [0, 36, 0]);
    const sec = k.add('sec', module('ATECC608B', { qt: true, n: 5 }), [-108, 4, -30], [-50, 40, -20]), gn = k.add('gnss', gnssBoard(), [-70, 4, -62], [-30, 50, -60]);
    const sd = k.add('sdr', usbStick('RTL-SDR V4'), [94, 4, 40], [60, 20, 40]), an = k.add('ant', G(cyl(5, 9, 330, mat('#eef0ec'), 0, 190, 0), cyl(13, 13, 40, metal(), 0, 20, 0), cyl(26, 30, 8, mat('#22262a'), 0, 4, 0)), [104, 0, -48], [60, 30, -50]);
    const pk = k.add('puck', gnssPuck(), [10, 0, -62], [20, 60, -70]);
    k.run('i2c', [C.v, C.g, C.d, C.c], pi, [1, 6, 3, 5].map(P.pin), sec, [-2, -1, 1, 2].map(z => [14, 3, z]), { up: 16, upB: 14, db: [1, .3, 0] });
    k.run('uart', [C.v, C.g, C.a, C.w, C.o], pi, [17, 9, 10, 8, 12].map(P.pin), gn, [0, 1, 2, 3, 4].map(gn.userData.pin), { up: 18, upB: 10 });
    k.wire('coax', C.k, 1.5, [gn, [14, 4.6, -20]], [gn, [20, 6, -34]], [pk, [-42, 6, -6]], [pk, [-23, 5, 0]]);
    k.wire('coax', C.k, 1.8, [pi, P.usb3], [pi, [60, 10, 0]], [sd, [-60, 8, 0]], [sd, [-46, 6.5, 0]]);
    k.wire('coax', C.k, 2.2, [sd, [39, 6.5, 0]], [sd, [58, 8, -10]], [an, [42, 6, 34]], [an, [24, 6, 8]], [an, [10, 10, 0]]);
    return k;
  },
};

const city = {
  info: makeInfo('City Watch', 'Rooftop node that hears drones', BUILT + ' The mast is drawn shorter than real.', {
    'Computer': { pi: PI('Once a second it combines the sound and the two radio clues, and logs every decision.'), gpio: GPIO('The LoRa radio is wired here.'), cooler: COOL },
    'Listening': {
      mic: ['MK1', 'Four-microphone array', 'Hears the hum of propellers and tells which direction it comes from. A mark on it points north.', 'Pi USB'],
      fur: ['M2', 'Furry windscreen', 'Stops wind noise. Wind on a bare microphone is louder than a drone.', 'Covers the microphones'],
      c3: ['U1', 'ESP32-C3 board', 'Listens for the ID message many drones broadcast over Bluetooth and Wi-Fi.', 'Pi USB'],
      s3: ['U2', 'ESP32-S3 board', 'Counts Wi-Fi traffic. It counts messages but never reads them.', 'Pi USB'] },
    'Sharing': { lora: ['U4', 'LoRa radio', 'Sends small detections to other rooftops so they can work out where the drone is. Fit its antenna before turning it on.', 'Pi header'], ant: ['A1', '915 MHz antenna', 'Used by the LoRa radio.', 'LoRa radio'] },
    'Cables and housing': { usb: ['W1', 'USB cables', 'Power the boards and carry their data.', 'Boards to Pi'], spi: ['W2', 'LoRa wires', 'Power, ground, and the data lines to the radio.', 'Pi to LoRa radio'], case: ['M3', 'Vented box', 'Keeps rain out. Cables enter from below. Drawn see-through.', 'Holds the electronics'], lid: ['M4', 'Box lid', 'The microphones sit on top of it. Drawn see-through.', 'Box'], mast: ['M5', 'Mast', 'Holds the node at least 1.5 m above the roof.', 'Box'] },
  }, [.35, -.5]),
  build() {
    const k = kit(), E = enclosure(220, 80, 150), c = k.add('case', E.base, [0, 0, 0], [0, 0, 0], { ghost: true }), lid = k.add('lid', E.lid, [0, 80, 0], [0, 90, 0], { ghost: true });
    k.add('mast', G(cyl(16, 16, 150, metal('#b4babf'), 0, -75, 0), box(60, 8, 60, metal('#8d959b'), 0, -4, 0)), [0, 0, 0], [0, -50, 0]);
    k.add('case', G(put(gland(), 60, -5, 40), put(gland(), 85, -5, 40)), [0, 0, 0]);
    const P = pi5(), pi = k.add(null, P.group, [-42, 8, 24], [-40, 34, 20]); k.loosen(P.cool, [0, 32, 0]);
    const c3 = k.add('c3', devBoard('C3', { w: 20, d: 24, n: 7, small: true }), [70, 10, 40], [60, 40, 40]), s3 = k.add('s3', devBoard('ESP32-S3', { w: 26, d: 60, n: 18 }), [80, 10, -24], [70, 30, -30]), lo = k.add('lora', lora(), [-60, 8, -46], [-50, 60, -60]);
    const an = k.add('ant', whip(130, 4), [-96, 84, -56], [-30, 130, -40]);
    const m = G(cyl(35, 35, 6, mat('#16181b'), 0, 3, 0, 48), put(tor(33, 1.2, mat('#37b6d6')), 0, 6, 0, Math.PI / 2)); for (let i = 0; i < 4; i++) m.add(cyl(3, 3, 1.4, metal(), Math.cos(i * 1.571) * 24, 6.6, Math.sin(i * 1.571) * 24));
    const mi = k.add('mic', m, [10, 84, 10], [0, 130, 0]); k.add('fur', G(put(new T.Mesh(new T.SphereGeometry(42, 36, 18, 0, 6.2832, 0, 1.5708), mat('#777b80', { roughness: 1, side: T.DoubleSide, transparent: true, opacity: .55 })), 0, 0, 0)), [10, 84, 10], [0, 195, 0], { ghost: true });
    k.run('spi', [C.v, C.g, C.c, C.a, C.d, C.o, C.p], pi, [17, 20, 23, 21, 19, 26, 22].map(P.pin), lo, [0, 1, 2, 3, 4, 5, 6].map(lo.userData.pin), { up: 14, upB: 10 });
    k.wire('usb', C.k, 1.7, [pi, P.usb2], [pi, [62, 12, -18]], [s3, [0, 4, -42]], [s3, s3.userData.usb]);
    k.wire('usb', C.k, 1.7, [pi, [46, 5, -.5]], [pi, [60, 6, 0]], [c3, [0, 4, -28]], [c3, c3.userData.usb]);
    k.wire('usb', C.w, 1.7, [pi, [46, 13, -.5]], [pi, [58, 26, 0]], [lid, [10, -14, 12]], [mi, [0, 0, 0]]);
    k.wire('spi', C.k, 1.2, [lo, [11, 4, -8]], [lo, [10, 24, -10]], [an, [0, -14, 0]], [an, [0, 0, 0]]);
    return k;
  },
};

const aurora = {
  info: makeInfo('Aurora Picket', 'Arctic node that listens for ships under the ice', BUILT + ' The pole, cables and antenna are drawn shorter than real.', {
    'Computer': { pi: PI('It sorts sounds into ship, ice or whale, compares them with ship radio reports, and manages power.'), gpio: GPIO('The temperature, current, heater and tone circuits are wired here.'), cooler: COOL },
    'Listening': {
      hyd: ['H1', 'Hydrophone', 'An underwater microphone. It hears propellers, ice and whales.', 'Audio interface'], umc: ['U2', 'USB audio interface', 'Powers the hydrophone and turns its tiny signal into numbers.', 'Hydrophone and Pi USB'],
      ping: ['LS1', 'Self-test speaker', 'A small disc that plays a quiet tone. If the node stops hearing it, the hydrophone is iced over or out of the water.', 'Amplifier'], amp: ['U6', 'PAM8302 amplifier', 'Makes the self-test tone loud enough for the disc.', 'Pi pin 12 and the disc'] },
    'Radio and position': {
      ais: ['A1', 'Ship-radio antenna', 'A home-made antenna for the 162 MHz signals ships broadcast.', 'RTL-SDR'], sdr: ['U3', 'RTL-SDR radio', 'Receives ship broadcasts (AIS). It never transmits.', 'Antenna and Pi USB'],
      puck: ['A2', 'GNSS antenna', 'Receives GPS and similar satellites.', 'GNSS board'], gnss: ['U4', 'NEO-M9N GNSS board', 'Gives position and time, and shows when someone is jamming or faking GPS.', 'GNSS antenna and Pi USB'], sat: ['U5', 'RockBLOCK modem (optional)', 'Sends short alerts by Iridium satellite from anywhere.', 'Pi pins 8 and 10'] },
    'Power and heat': {
      bat: ['BT1', '12.8 V LiFePO4 battery', 'Runs the node. Its built-in protection must stop it charging below 0 C, which would damage it.', 'Fuse and charge controller'], heat: ['HT1', 'Heater pad', 'Keeps the battery warm enough to work. Has its own fuse and a cut-off at 50 C.', 'Heater switch'],
      fuse: ['F1', '5 A fuse', 'Cuts the power if something shorts. It sits close to the battery.', 'Battery positive lead'], mos: ['Q1', 'Heater switch', 'Lets the Pi turn the heater on and off.', 'Pi pin 16 and heater'], mppt: ['U7', 'Solar charge controller', 'Charges the battery safely from the panel.', 'Panel and battery'], buck: ['U8', '5 V converter', 'Steps the battery down to 5 V for the Pi.', 'Battery and Pi USB-C'], pv: ['PV1', '20 W solar panel', 'Charges the battery when there is sun.', 'Charge controller'], ina: ['U9', 'Current sensor', 'Measures how much power goes in and out of the battery.', 'Battery lead and Pi'] },
    'Sensors, wires and housing': {
      temp: ['T1', 'Temperature probes', 'Three probes measure the air, the battery and the box.', 'Pi pin 7'], w: ['W1', 'Wires and cables', 'Red is positive, black is ground or a cable jacket. Other colours are signals.', 'All parts'], pole: ['M2', 'Sensor pole', 'Holds the hydrophone and the test disc under the ice.', 'Hydrophone'], case: ['M3', 'Sealed box', 'Waterproof and lined with foam. All cables enter from the bottom. Drawn see-through.', 'Holds the electronics'], lid: ['M4', 'Box lid', 'Seals the box. Drawn see-through.', 'Box'], ice: ['M5', 'Sea ice', 'The node freezes into the ice, with the pole reaching the water below.', 'Box and pole'] },
  }, [.22, -.5]),
  build() {
    const k = kit(), E = enclosure(400, 150, 290), c = k.add('case', E.base, [0, 12, 0], [0, 20, 0], { ghost: true }); k.add('lid', E.lid, [0, 162, 0], [0, 190, 0], { ghost: true });
    k.add('ice', G(ground(760, 60, 430, '#dbeef5', { transparent: true, opacity: .75, roughness: .3 })), [60, 0, 0], [0, -60, 0], { ghost: true });
    const bt = k.add('bat', block(150, 94, 65, '#2c4f86', ['LiFePO4', '12.8 V 6 Ah'], { size: 15 }), [-100, 20, 88], [-130, 30, 110]); k.add('heat', heater(140, 60), [-100, 16, 88], [-130, -6, 110]);
    const P = pi5(), pi = k.add(null, P.group, [-120, 70, -60], [-60, 100, -60]); k.loosen(P.cool, [0, 40, 0]);
    const um = k.add('umc', G(rounded(186, 46, 130, 5, mat('#2a2d31')), put(cyl(13, 13, 4, metal('#8d959b')), -60, 23, 66, Math.PI / 2), put(cyl(13, 13, 4, metal('#8d959b')), -25, 23, 66, Math.PI / 2), put(cyl(8, 8, 12, mat('#c9ccd0')), 15, 23, 68, Math.PI / 2), put(cyl(8, 8, 12, mat('#c9ccd0')), 40, 23, 68, Math.PI / 2), put(decal(120, 20, 'USB AUDIO', { size: 14 }), 0, 46.2, 0)), [78, 18, -50], [150, 40, -60]);
    const gn = k.add('gnss', gnssBoard(), [40, 76, -90], [60, 160, -90]), sd = k.add('sdr', usbStick('RTL-SDR V4'), [130, 76, -80], [150, 150, -80]);
    const mp = k.add('mppt', block(90, 36, 60, '#1f6fb5', 'SOLAR', { size: 15 }), [40, 20, 90], [60, 60, 130]), bu = k.add('buck', block(60, 22, 40, '#3a3f44', '12 V > 5 V', { size: 8 }), [130, 20, 90], [150, 30, 130]), mo = k.add('mos', module('MOSFET', { w: 34, d: 18, n: 3, color: '#1d4f9a' }), [0, 72, 100], [20, 130, 130]), ia = k.add('ina', module('INA219', { w: 26, d: 22, n: 6, color: '#2360a8' }), [-30, 72, 60], [-10, 120, 70]), am = k.add('amp', module('PAM8302', { w: 24, d: 15, n: 5 }), [-30, 72, 20], [0, 150, 20]), sa = k.add('sat', rockblock(), [140, 70, 20], [150, 130, 20]);
    const fu = k.add('fuse', fuse(), [-100, 122, 88], [-130, 90, 110]);
    const pv = k.add('pv', G(put(solar(230, 170), 0, 0, 0, .9, 0, 0)), [330, 130, -60], [90, 40, 0]); k.add('pv', G(bar([0, 0, 0], [0, 120, -10], 8, metal())), [330, 0, -60], [90, 0, 0]);
    const ai = k.add('ais', groundPlane(.42), [-250, 250, -90], [-60, 60, 0]); k.add('ais', mast(230, 9), [-250, 0, -90], [-60, 0, 0]); const pk = k.add('puck', gnssPuck(), [250, 0, 110], [80, 30, 60]);
    const po = k.add('pole', G(cyl(10, 10, 330, mat('#eef0f2'), 0, -165, 0)), [-280, 70, 100], [-60, -60, 60]), hy = k.add('hyd', G(cyl(13, 13, 60, mat('#1b1d20'), 0, 0, 0), put(sph(13, mat('#1b1d20')), 0, -30, 0)), [-258, -240, 100], [10, -110, 60]), pg = k.add('ping', G(put(cyl(17, 17, 2, metal('#d1ad4f')), 0, 0, 0, Math.PI / 2), put(cyl(11, 11, 2.4, mat('#f2f2f2')), 0, 0, .4, Math.PI / 2)), [-280, -150, 116], [-60, -90, 100]);
    const t1 = k.add('temp', ds18(), [205, 30, 60], [60, 0, 30]), t2 = k.add('temp', ds18(), [-20, 24, 88], [-30, 80, 110]), t3 = k.add('temp', ds18(), [-40, 74, -30], [0, 150, -40]);
    const W = (col, r, ...p) => k.wire('w', col, r, ...p);
    W(C.v, 2, [bt, [-30, 94, 0]], [fu, [-30, 20, 0]], [fu, [-18, 6, 0]]); W(C.v, 2, [fu, [18, 6, 0]], [fu, [40, 14, -6]], [ia, [-6, 16, -6]], [ia, [-6, 2, -8]]); W(C.v, 2, [ia, [6, 2, -8]], [ia, [20, 20, 0]], [mp, [-20, 60, 0]], [mp, [-20, 36, 10]]);
    W(C.g, 2, [bt, [30, 94, 0]], [bt, [70, 110, 10]], [mp, [0, 64, 16]], [mp, [-5, 36, 16]]); W(C.v, 1.8, [mp, [20, 36, 10]], [mp, [40, 56, 0]], [bu, [-20, 44, 0]], [bu, [-20, 22, 0]]); W(C.g, 1.8, [mp, [30, 36, 16]], [mp, [50, 60, 10]], [bu, [-10, 48, 8]], [bu, [-10, 22, 8]]);
    W(C.k, 2, [bu, [30, 11, 0]], [bu, [40, 70, -40]], [pi, [20, 30, 50]], [pi, P.power]); W(C.v, 2, [pv, [0, -20, 0]], [pv, [-60, -100, 60]], [c, [190, 10, 120]], [mp, [60, 20, 30]], [mp, [30, 30, 30]]);
    W(C.v, 1.4, [mo, [12, 2, -4]], [mo, [0, 24, -10]], [bt, [60, 60, 34]], [bt, [40, 0, 34]]); W(C.o, .9, [pi, P.pin(16)], [pi, [0, 34, -20]], [mo, [0, 20, 8]], [mo, mo.userData.pin(1)]);
    k.run('w', [C.v, C.g, C.c, C.d], pi, [1, 6, 5, 3].map(P.pin), ia, [0, 1, 2, 3].map(ia.userData.pin), { up: 34, upB: 14, r: .8 }); k.run('w', [C.p], pi, [P.pin(12)], am, [am.userData.pin(1)], { up: 30, upB: 14, r: .8 });
    W(C.c, 1, [pi, P.pin(7)], [pi, [0, 40, -10]], [t3, [0, 70, 0]], [t3, [0, 58, 0]]); W(C.c, 1, [pi, P.pin(7)], [pi, [10, 46, 10]], [t2, [0, 80, 0]], [t2, [0, 58, 0]]); W(C.c, 1.2, [pi, P.pin(7)], [pi, [60, 50, 40]], [c, [190, 80, 70]], [t1, [4, 70, 0]], [t1, [0, 58, 0]]);
    W(C.k, 1.8, [pi, P.usb3], [pi, [80, 14, 0]], [um, [-100, 30, -40]], [um, [-60, 23, -65]]); W(C.k, 1.6, [pi, P.usb2], [pi, [70, 20, -20]], [gn, [-40, 10, 0]], [gn, [-23, 3, 0]]); W(C.k, 1.8, [pi, [46, 13, -.5]], [pi, [80, 30, 0]], [sd, [-66, 10, 0]], [sd, [-46, 6.5, 0]]);
    W(C.k, 2.4, [um, [-60, 23, 68]], [um, [-60, 10, 110]], [c, [-190, 4, 60]], [po, [14, -80, 10]], [hy, [0, 60, 0]], [hy, [0, 30, 0]]); W(C.w, 1.4, [am, [8, 2, 0]], [am, [0, 24, 10]], [c, [-180, 6, 90]], [po, [-14, -60, 10]], [pg, [0, 40, -4]], [pg, [0, 0, -1]]);
    W(C.k, 2.2, [sd, [39, 6.5, 0]], [sd, [55, 30, -30]], [c, [-100, 130, -135]], [ai, [14, -140, 0]], [ai, [0, -20, 0]]); W(C.k, 1.5, [gn, [14, 4.6, -20]], [gn, [20, 10, -40]], [c, [195, 20, 60]], [pk, [-40, 6, 0]], [pk, [-23, 5, 0]]);
    k.run('w', [C.a, C.w], pi, [8, 10].map(P.pin), sa, [[-18, 6, 22], [-12, 6, 22]], { up: 44, upB: 20, r: .9 });
    return k;
  },
};
const skytruth = {
  info: makeInfo('SkyTruth Live', 'Window-sill 1090 MHz ADS-B jamming observatory', BUILT + ' Built for an indoor window with no roof mast needed.', {
    'Computer': { pi: PI('Decodes 1090 MHz ADS-B frames, filters chronic faulty transponders, cross-checks FAA/NAV CANADA NOTAMs, and republishes the map every 15 minutes.'), gpio: GPIO('No GPIO wiring needed for the USB receiver build.'), cooler: COOL },
    'Window radio': {
      ant: ['A1', '1090 MHz window antenna', 'Mounted upright on clear glass to hear aircraft GPS-integrity messages across the horizon.', 'Coax lead to Pro Stick Plus'],
      stick: ['U2', 'FlightAware Pro Stick Plus', 'Filtered and amplified 1090 MHz USB receiver. Receive only.', 'USB extension and antenna lead'],
      glass: ['M2', 'Window pane & sill', 'Holds the vertical 1090 MHz antenna and keeps the GNSS puck in view of the sky. Drawn see-through.', 'Antenna and puck'] },
    'Optional ground check': {
      puck: ['A2', 'Active GNSS puck', 'Sits on the sill at least 50 cm from the ADS-B antenna to watch local ground-level GPS signal quality.', 'GNSS USB board'],
      gnss: ['U3', 'NEO-M9N GNSS board', 'USB reference receiver that confirms whether jamming reaches ground level.', 'GNSS puck and Pi USB'] },
    'Cables': {
      usb: ['W1', 'Shielded USB extension & leads', 'Keeps the 1090 MHz stick away from Raspberry Pi RF noise.', 'Pi USB ports to SDR and GNSS'],
      coax: ['W2', 'Short SMA coax lead', 'Connects the window antenna directly to the Pro Stick Plus.', 'Antenna to Pro Stick Plus'] },
  }, [.38, -.4]),
  build() {
    const k = kit();
    const sill = k.add('glass', G(rounded(300, 10, 150, 4, mat('#c9b79c', { roughness: .85 })), put(box(290, 190, 5, mat('#bfe0f5', { transparent: true, opacity: .32, roughness: .15 })), 0, 100, -70)), [0, -5, 0], [0, -30, 0]);
    const P = pi5(), pi = k.add(null, P.group, [-78, 6, 12], [-50, 34, 24]); k.loosen(P.cool, [0, 36, 0]);
    const st = k.add('stick', usbStick('PRO STICK+', '#0e7490'), [36, 8, -28], [45, 42, -22]);
    const gn = k.add('gnss', gnssBoard(), [54, 6, 32], [58, 36, 46]);
    const an = k.add('ant', whip(170, 5), [-96, 12, -62], [-70, 68, -50]);
    const pk = k.add('puck', gnssPuck(), [104, 5, -36], [100, 52, -32]);
    k.wire('usb', C.k, 1.8, [pi, P.usb3], [pi, [46, 10, -4]], [st, [-56, 8, 6]], [st, [-46, 6.5, 0]]);
    k.wire('usb', C.k, 1.5, [gn, [-23, 3, 0]], [gn, [-40, 10, -6]], [pi, [52, 12, 8]], [pi, P.usb2]);
    k.wire('coax', C.k, 2.0, [st, [39, 6.5, 0]], [st, [54, 14, -22]], [an, [20, 10, 14]], [an, [0, 8, 0]]);
    k.wire('coax', C.k, 1.4, [gn, [14, 4.6, -20]], [gn, [30, 10, -28]], [pk, [-26, 6, 10]], [pk, [-20, 5, 0]]);
    return k;
  },
};
export const models = { 'maple-trace': maple, jamwatch: jam, 'skytruth-live': skytruth, 'evidence-grade': evid, 'city-watch': city, 'aurora-picket': aurora };
