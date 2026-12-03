// Projects that run on a laptop
import { kit, makeInfo, BUILT, C, G, put, box, cyl, bar, sph, mat, metal, gold, rounded, module, usbStick, dipole, walkie, laptop, ground, decal, pcb, chip, tripod } from '../kit.js';
const TOP = ['U2', 'Laptop', 'Runs the software. No internet is needed.', 'USB cable'];
const SDR = ['U1', 'RTL-SDR radio', 'A USB radio that only listens. It turns radio signals into data for the laptop.', 'Antenna and laptop'];
const base = (k, w, d) => k.add('table', rounded(w, 10, d, 10, mat('#8c6b48', { roughness: .9 })), [0, -10, 0], [0, -50, 0]);
const TABLE = t => ['X1', t, 'Where the demo is set up.', 'Everything'];

const sig = {
  info: makeInfo('Signature Mirror', 'Camouflage check in normal light and heat', BUILT, {
    'Cameras': { web: ['C1', 'USB webcam', 'Takes the normal photo from where a scout would stand. A phone works too.', 'Laptop'], lep: ['C2', 'FLIR Lepton 3.5', 'A heat camera. Every dot in its picture is a temperature.', 'PureThermal board'], pt: ['U3', 'PureThermal board', 'Holds the Lepton and sends its picture over USB.', 'Lepton and laptop'], tri: ['M1', 'Tripod', 'Holds both cameras side by side so their pictures line up.', 'Both cameras'] },
    'Computer': { top: ['U1', 'Laptop', 'Scores how easy the target is to spot, and names what gives it away.', 'Both cameras'], usb: ['W1', 'USB cables', 'Carry power and pictures.', 'Cameras to laptop'] },
    'Demo': { net: ['X2', 'Hidden target', 'A warm box under a camouflage sheet, to test against.', 'Seen by both cameras'], table: TABLE('Ground') },
  }, [.35, -.55]),
  build() {
    const k = kit(); k.add('table', ground(760, 16, 520, '#6f7a4a'), [40, 0, 0], [0, -60, 0]);
    const tp = k.add('top', laptop(), [-130, 2, 90], [-90, 0, 60]); k.add('tri', G(tripod(250, 100), box(150, 8, 40, mat('#1b1d20'), 0, 262, 0)), [110, 0, 60], [0, 0, 0]);
    const wb = k.add('web', G(rounded(70, 30, 26, 8, mat('#1b1d20')), put(cyl(11, 11, 8, mat('#33373b')), 0, 15, -15, Math.PI / 2), put(cyl(8, 8, 1, mat('#3b5a8a', { roughness: .1 })), 0, 15, -19.5, Math.PI / 2)), [75, 267, 60], [-40, 60, 0]);
    const pt = k.add('pt', G(put(pcb(34, 34, 1.6, '#26282c', { texts: [['PureThermal', 0, 13, 2.6]] }), 0, 0, 0, -Math.PI / 2)), [150, 284, 60], [40, 60, 20]); k.add('lep', G(box(11.5, 11.5, 6, metal('#8d959b'), 0, 0, -4), put(cyl(3.4, 3.4, 3, metal('#3a3f44')), 0, 0, -8, Math.PI / 2)), [150, 286, 58], [40, 60, -40]);
    const n = G(box(150, 80, 90, mat('#7a3a2a'), 0, 40, 0)); for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 30 + (i * 37 % 75); n.add(put(cyl(22, 24, 4, mat(['#4c5a2e', '#6a6a3a', '#3b4726', '#7d7048'][i % 4], { roughness: 1 }), 0, 0, 0, 7), Math.cos(a) * r, 84 - r * .55 + (i % 5), Math.sin(a) * r * .7, (i % 3) * .5 - .4, i, (i % 4) * .4 - .5)); } k.add('net', n, [250, 0, -150], [80, 0, -60]);
    k.wire('usb', C.k, 2, [wb, [0, 10, 13]], [wb, [-20, -60, 40]], [tp, [200, 30, 30]], [tp, [150, 7, -20]]); k.wire('usb', C.k, 2, [pt, [0, -17, 4]], [pt, [-10, -100, 40]], [tp, [220, 10, 60]], [tp, [150, 7, 10]]);
    return k;
  },
};
const emcon = {
  info: makeInfo('EMCON Mirror', 'Hears your radios the way an enemy would', BUILT + ' Real distances are 200 to 500 m.', {
    'Receiver': { sdr: SDR, ant: ['A1', 'Dipole antenna', 'Two metal arms that pick up the radio signals.', 'RTL-SDR'], top: TOP, w: ['W1', 'Cables', 'Antenna cable and USB extension.', 'Antenna, radio and laptop'] },
    'Demo radios': { fa: ['X2', 'Walkie-talkie 1', 'Plays the command post. Used on normal licence-free channels.', 'Heard through the air'], fb: ['X3', 'Walkie-talkie 2', 'Answers the first one.', 'Heard through the air'], table: TABLE('Table') },
  }, [.42, -.5]),
  build() {
    const k = kit(); base(k, 640, 400); const tp = k.add('top', laptop(), [-120, 0, 60], [-70, 0, 40]), sd = k.add('sdr', usbStick('RTL-SDR V4'), [100, 0, 110], [40, 40, 60]), an = k.add('ant', dipole(150), [130, 0, -60], [40, 70, -30]);
    k.add('fa', walkie('#e0a32a'), [240, 0, 60], [90, 20, 60]); k.add('fb', walkie('#3a8a5a'), [250, 0, -110], [90, 20, -80]);
    k.wire('w', C.k, 2, [sd, [-46, 6.5, 0]], [sd, [-64, 8, 0]], [tp, [170, 10, 50]], [tp, [150, 7, 40]]); k.wire('w', C.k, 2, [sd, [39, 6.5, 0]], [sd, [66, 8, -20]], [an, [40, 4, 70]], [an, [0, 4, 12]]);
    return k;
  },
};
const codec = {
  info: makeInfo('Codec Ghost', 'Spots fake voices on a radio', BUILT, {
    'Receiver': { sdr: SDR, ant: ['A1', 'Telescopic dipole', 'Each arm is set to about 15 cm, the right length for this channel.', 'RTL-SDR'], top: ['U2', 'Laptop', 'Runs the fake-voice detector and shows the live result.', 'RTL-SDR and speaker'], w: ['W1', 'Cables', 'Antenna cable and USB extension. The extension keeps the radio away from laptop noise.', 'Antenna, radio and laptop'] },
    'Test radios': { fa: ['X2', 'FRS radio A', 'Plays the test clips on the air, on channel 8.', 'Heard by the antenna'], fb: ['X3', 'FRS radio B', 'Shows what a person would hear.', 'Heard through the air'], spk: ['LS1', 'Speaker', 'Plays a test clip into radio A.', 'Laptop'], table: TABLE('Table') },
  }, [.42, -.5]),
  build() {
    const k = kit(); base(k, 660, 400); const tp = k.add('top', laptop(), [-130, 0, 60], [-70, 0, 40]), sd = k.add('sdr', usbStick('RTL-SDR V4'), [90, 0, 120], [40, 40, 60]), an = k.add('ant', dipole(150), [110, 0, -70], [30, 80, -40]);
    const sp = k.add('spk', G(cyl(34, 34, 84, mat('#2a2d31'), 0, 42, 0), cyl(26, 34, 8, mat('#4a4f54'), 0, 88, 0)), [225, 0, 20], [60, 20, 0]); k.add('fa', walkie('#d9342b'), [285, 0, 90], [100, 20, 60]); k.add('fb', walkie('#2f6fd6'), [270, 0, -120], [100, 20, -80]);
    k.wire('w', C.k, 2, [sd, [-46, 6.5, 0]], [sd, [-64, 8, 0]], [tp, [170, 10, 50]], [tp, [150, 7, 40]]); k.wire('w', C.k, 2, [sd, [39, 6.5, 0]], [sd, [66, 8, -20]], [an, [40, 4, 70]], [an, [0, 4, 12]]); k.wire('w', C.k, 2, [sp, [-30, 8, 0]], [sp, [-60, 4, -10]], [tp, [200, 8, -20]], [tp, [150, 7, -30]]);
    return k;
  },
};
export const models = { 'signature-mirror': sig, 'emcon-mirror': emcon, 'codec-ghost': codec };
