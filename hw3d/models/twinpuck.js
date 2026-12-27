// Twin puck: chest-clip wearable that logs motion, voice features, GPS and air. Design only.
import { kit, makeInfo, C, G, put, box, cyl, mat, metal, rounded, module, devBoard, enclosure, chip, smd } from '../kit.js';
import { usbC, lipo } from '../parts.js';

const NOTE = 'Design only. Nothing has been built and the firmware has never been compiled. Sizes are approximate, the layout is one possible arrangement, and the case is drawn taller than its 14 mm target so the parts can be seen.';

const info = makeInfo('Twin puck', 'Chest-clip life logger', NOTE, {
  'Brain and power': {
    esp: ['U1', 'ESP32-S3 board', 'The puck\'s computer, with Wi-Fi and Bluetooth. One core handles sound and the other does everything else. It turns motion and sound into numbers, queues them in flash memory, and uploads only over home Wi-Fi. The firmware is written but has never been compiled or run on real hardware.', 'Every sensor, the charger, and a heart-rate strap over Bluetooth'],
    bat: ['BT1', 'LiPo battery, 1500 to 2000 mAh', 'Powers the puck. The runtime estimate comes from datasheet values and has never been measured: about 20 hours on 1500 mAh. Below 3.30 V the puck uploads what it has and sleeps until it is plugged in. Never puncture, bend or short it.', 'Charger board'],
    chg: ['U7', 'USB-C charger board', 'Charges the battery while still powering the puck. The board sees that USB is plugged in, stops sensing, uploads the day\'s queue over home Wi-Fi, then sleeps until it is unplugged.', 'Battery and ESP32-S3'],
  },
  'Sensors': {
    imu: ['U2', 'LSM6DSOX motion sensor', 'Measures movement 104 times a second. From it the puck counts steps, times each stride, notices restless sleep, estimates breathing while you sit still, and flags a possible fall. Breathing from chest motion works at rest and not while walking, and fall detection has not been tested on a real fall.', 'ESP32-S3 over the shared I2C bus, address 0x6A'],
    mic: ['MK1', 'PDM microphone', 'Hears the room, but nothing is recorded. Every 32 ms the board reduces the sound to pitch, loudness, pace and a short voice fingerprint, then discards the sound. On the chest it hears you loudly and others quietly, so its "is this my voice" rule will sometimes be wrong.', 'ESP32-S3 clock and data pins, GPIO 41 and 42'],
    gps: ['U3', 'MAX-M10S GPS', 'Finds where you are, on a duty cycle: a fix every 5 seconds while you walk and one short try every 5 minutes while you are still, then a transistor switches it off. It misses fixes indoors. A backup supply keeps the next start quick.', 'ESP32-S3 serial pins GPIO 17 and 18, power switch on GPIO 15'],
    env: ['U4', 'BME280 air sensor', 'Reads air pressure, temperature and humidity. Pressure shows floors climbed and the weather changing.', 'Shared I2C bus, address 0x76'],
    light: ['U5', 'LTR390 light and UV sensor', 'Reads brightness and UV index through a clear window in the case. Under clothing it reads dark, so it only means something when the puck is clipped outside a layer.', 'Shared I2C bus, address 0x53'],
    ppg: ['U6', 'MAX30102 pulse-oxygen sensor (optional)', 'Shines red and infrared light into the skin to estimate blood oxygen. It only works against bare skin or a thin shirt, and only takes short readings while you are still. Optical oxygen readings on the chest are not validated, so they are treated as a rough trend.', 'Shared I2C bus, address 0x57'],
  },
  'Wiring': {
    'w-i2c': ['W1', 'I2C sensor wires', 'Blue is data (GPIO 8) and yellow is clock (GPIO 9). The motion, air, light and pulse-oxygen boards share the same two lines at 400 kHz, and their addresses do not collide.', 'ESP32-S3 to four sensor boards'],
    'w-gps': ['W2', 'GPS wires', 'Green and orange are the two serial lines, at 9600 baud.', 'ESP32-S3 to GPS'],
    'w-mic': ['W3', 'Microphone wires', 'Purple is the clock and white is the data line of the digital microphone.', 'ESP32-S3 to microphone'],
    'w-pwr': ['W4', 'Power wires', 'Red is positive and black is negative, from the battery through the charger board to the ESP32-S3.', 'Battery, charger, ESP32-S3'],
  },
  'Housing and clip': {
    case: ['M1', 'Printed case', 'A PETG shell with a flexible back plate, meant to be printed at the university\'s Rapid Prototyping Centre. The design target is about 55 x 35 x 14 mm. It has a microphone port with a water-resistant mesh and a clear window for the light sensor. It is not waterproof, so it comes off for the shower. Drawn see-through.', 'Holds the electronics'],
    lid: ['M2', 'Case lid', 'Closes the case. The microphone port and the light window are in this part. Drawn see-through.', 'Case'],
    clip: ['M3', 'Chest clip', 'Holds the puck on the outside of a shirt over the breastbone. A pair of magnets through the cloth is the alternative. Keep the microphone port away from rustling fabric.', 'Back of the case'],
  },
}, [.55, -.45]);

const win = mat('#1b2a44', { roughness: .1, metalness: .2 });
const led = c => mat(c, { emissive: c, emissiveIntensity: .35 });

function build() {
  const k = kit(), E = enclosure(70, 24, 46), V = [0, 0, 0];

  k.add('case', E.base, [0, 0, 0], V, { ghost: true });
  k.add('lid', E.lid, [0, 24, 0], [0, 62, 0], { ghost: true });

  // clip under the back: a hinged spring clip, drawn with its jaw slightly open
  const clip = G(put(rounded(36, 1.6, 24, 1.5, metal('#aeb4b9')), 0, -11, 0), box(4, 11, 22, metal('#aeb4b9'), -17, -5.5, 0), box(26, 1.2, 22, metal('#9aa0a6'), 4, -1.4, 0));
  for (let i = 0; i < 5; i++) clip.add(box(1.4, 1.6, 22, metal('#8d959b'), -2 + i * 5, -9.6, 0));
  k.add('clip', clip, [0, 0, 0], [0, -26, 0]);

  // battery, charger and optional pulse sensor sit low, on the floor of the case
  const bat = lipo('bat'); bat.scale.setScalar(.62);
  const batO = k.add('bat', bat, [-14, 3, 0], [0, 12, 0]);
  const chg = k.add('chg', module('USB-C CHARGER', { w: 20, d: 16, n: 6, color: '#b3202c', build: (g, H) => g.add(put(usbC(), 0, H, -8 + 3.4), chip(5, 1, 4, 3, H, 1), smd(-6, H, 3), smd(6, H, 4)) }), [14, 3, -12], [0, 28, 0]);
  const ppg = k.add('ppg', module('MAX30102', { w: 14, d: 11, n: 5, color: '#8f1f2c', build: (g, H) => g.add(box(5.5, 1.4, 3.2, mat('#15181c'), 0, H + .7, -.5), box(1.2, .6, 1.2, led('#ff3b30'), -1.6, H + 1.5, -.5), box(1.2, .6, 1.2, led('#7a1010'), 1.6, H + 1.5, -.5)) }), [22, 3, 10], [0, 30, 0]);

  // main layer
  const es = k.add('esp', devBoard('ESP32-S3', { w: 22, d: 40, n: 14 }), [-22, 13, 0], [0, 44, 0]);
  const imu = k.add('imu', module('LSM6DSOX', { w: 16, d: 12, n: 6, color: '#6a2d8f' }), [-2, 13, -14.5], [0, 44, 0]);
  const env = k.add('env', module('BME280', { w: 14, d: 11, n: 6, color: '#2e6aa8', build: (g, H) => g.add(box(2.6, .9, 2.6, metal(), 0, H + .45, 0), smd(-4, H, 1)) }), [-2, 13, -1.5], [0, 44, 0]);
  const lux = k.add('light', module('LTR390', { w: 14, d: 11, n: 6, color: '#1f6b8a', build: (g, H) => g.add(box(2.4, 1, 2.8, win, 0, H + .5, 0), smd(4, H, -1)) }), [-2, 13, 10.5], [0, 44, 0]);
  const gps = k.add('gps', module('MAX-M10S', { w: 24, d: 22, n: 8, color: '#1d1f22', build: (g, H) => g.add(box(12, 3, 12, mat('#d9c9a0', { roughness: .4 }), 0, H + 1.5, -3), chip(4, 1, 4, 7, H, 6), smd(-8, H, 6)) }), [20, 13, -9.5], [0, 44, 0]);
  const mic = k.add('mic', module('PDM MIC', { w: 13, d: 10, n: 5, color: '#1d5a3a', build: (g, H) => g.add(cyl(1.9, 1.9, 1.1, metal(), 0, H + .55, -.5), cyl(.7, .7, 1.2, mat('#101214'), 0, H + .6, -.5)) }), [21, 13, 11], [0, 44, 0]);

  // wiring
  const p = (b, i) => b.userData.pin(i), r = i => es.userData.pin('R', i);
  [[imu, 4], [env, 5], [lux, 6], [ppg, 8]].forEach(([b, up]) => k.run('w-i2c', [C.d, C.c], es, [r(0), r(1)], b, [p(b, 0), p(b, 1)], { up, upB: up }));
  k.run('w-gps', [C.a, C.o], es, [r(3), r(4)], gps, [p(gps, 0), p(gps, 1)], { up: 8, upB: 6 });
  k.run('w-mic', [C.p, C.w], es, [r(6), r(7)], mic, [p(mic, 0), p(mic, 1)], { up: 9, upB: 5 });
  const bt = [batO];
  k.wire('w-pwr', C.v, 1, [bt[0], [-4, 3.4, -30]], [bt[0], [-4, 14, -38]], [chg, [-4, 8, -5]], [chg, p(chg, 0)]);
  k.wire('w-pwr', C.g, 1, [bt[0], [4, 3.4, -30]], [bt[0], [4, 12, -38]], [chg, [-2, 8, -3]], [chg, p(chg, 1)]);
  k.wire('w-pwr', C.v, 1, [chg, p(chg, 4)], [chg, [4, 16, 12]], [es, [14, 12, 22]], [es, es.userData.pin('R', 13)]);
  k.wire('w-pwr', C.g, 1, [chg, p(chg, 5)], [chg, [6, 14, 14]], [es, [16, 10, 24]], [es, es.userData.pin('L', 13)]);
  return k;
}

export const models = { 'twin-puck': { info, build } };
