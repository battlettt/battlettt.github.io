/**
 * A shipping box on a cutting mat. Cut the tape and the floor lifts a paper company up to the rim.
 * Every object is one generated record: a peg is a customer, a green note is a payment that cleared.
 * The scene never invents a count. It is given the records and a day, and places them.
 */
import * as THREE from "./vendor/three.module.min.js";

const W = 2.6, H = 1.2, D = 1.96, T = 0.036, TRAY = 1.1;
const NARROW = '"Arial Narrow", "Franklin Gothic Medium", Impact, sans-serif';
const PEGS = { enterprise: 0x2c5672, mid: 0x3f7a5c, small: 0xd59a2f, other: 0x6d5a8c };

/* One seeded stream, so the same seed also draws the same jitter. */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function kraftTex(rand) {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = "#c4a57c"; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) { g.fillStyle = `rgba(98,62,24,${0.035 + rand() * 0.03})`; g.fillRect(0, y, w, 3); }
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = rand() > 0.5 ? `rgba(92,58,24,${rand() * 0.16})` : `rgba(246,220,176,${rand() * 0.2})`;
      g.fillRect(rand() * w, rand() * h, 2 + rand() * 9, 1);
    }
  }, [1, 1]);
}
function matTex() {
  return canvasTex(2048, 1366, (g, w, h) => {
    g.fillStyle = "#2c5a54"; g.fillRect(0, 0, w, h);
    const step = 64;
    for (let i = 0; i * step <= w; i++) { g.fillStyle = i % 5 ? "rgba(214,232,214,.13)" : "rgba(226,240,222,.36)"; g.fillRect(i * step, 0, 2, h); }
    for (let i = 0; i * step <= h; i++) { g.fillStyle = i % 5 ? "rgba(214,232,214,.13)" : "rgba(226,240,222,.36)"; g.fillRect(0, i * step, w, 2); }
    g.strokeStyle = "rgba(226,240,222,.36)"; g.lineWidth = 2;
    for (const [a, b] of [[0.18, 1], [0.34, 1], [0.82, -1]]) { g.beginPath(); g.moveTo(w * a, h); g.lineTo(w * a + b * h * 0.9, h * 0.1); g.stroke(); }
    g.lineWidth = 1.5;                       // old cuts
    for (let i = 0; i < 26; i++) { const x = (i * 377) % w, y = (i * 219) % h; g.strokeStyle = "rgba(10,28,26,.4)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60 + (i * 53) % 220, y + ((i * 31) % 80) - 40); g.stroke(); }
  });
}
function tapeTex() {
  return canvasTex(2048, 144, (g, w, h) => {
    g.fillStyle = "#b9803f"; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,235,200,.16)"; g.fillRect(0, 10, w, 26);
    g.fillStyle = "#8f1f17"; g.font = `800 92px ${NARROW}`; g.textBaseline = "middle";
    for (let x = 20; x < w; x += 512) g.fillText("FAKE COMPANY", x, h / 2 + 4, 470);
  });
}
/* The printed floor plan. Coordinates are the tray's own, in metres of model. */
const TW = W - 0.12, TD = D - 0.12;
const ZONES = [
  ["CUSTOMERS AND LEADS", -1.2, -0.52, 0.8, 0.98], ["DEALS", -1.2, 0.54, 0.8, 0.3],
  ["INVOICES", -0.32, -0.52, 0.78, 0.38], ["CASH DRAWER", -0.32, -0.06, 0.5, 0.52], ["DECLINED", 0.22, -0.06, 0.24, 0.52], ["REFUNDS", -0.32, 0.54, 0.78, 0.3],
  ["CLOSED TICKETS", 0.54, -0.52, 0.66, 0.5], ["OPEN TICKETS", 0.54, 0.06, 0.66, 0.78],
];
function planTex() {
  const k = 800;
  return canvasTex(Math.round(TW * k), Math.round(TD * k), (g, w, h) => {
    g.fillStyle = "#efe5cd"; g.fillRect(0, 0, w, h);
    g.lineWidth = 3; g.strokeStyle = "#3b3226"; g.fillStyle = "#3b3226";
    g.font = `800 34px ${NARROW}`; g.textBaseline = "bottom";
    for (const [name, x, z, zw, zd] of ZONES) {
      const px = (x + TW / 2) * k, py = (z + TD / 2) * k;
      g.strokeRect(px, py, zw * k, zd * k);
      g.fillStyle = "rgba(120,92,50,.07)"; g.fillRect(px, py, zw * k, zd * k); g.fillStyle = "#3b3226";
      g.fillText(name, px + 12, py + zd * k - 6, zw * k - 24);
    }
  });
}
function printed(text, w, h, color, px = 150) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
    const lines = text.split("\n");
    let size = px;
    do { g.font = `800 ${size}px ${NARROW}`; size -= 4; } while (size > 20 && lines.some((l) => g.measureText(l).width > w * 0.94));
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12));
  });
}
function labelTexture(info) {
  return canvasTex(1024, 680, (g) => {
    g.fillStyle = "#fbf7ea"; g.fillRect(0, 0, 1024, 680);
    g.strokeStyle = g.fillStyle = "#1c1610"; g.lineWidth = 6; g.strokeRect(18, 18, 988, 644);
    g.font = `700 34px ${NARROW}`; g.fillText("CONTENTS: ONE COMPANY", 48, 78); g.fillRect(18, 104, 988, 5);
    g.font = "26px Consolas, monospace"; g.fillText("FROM", 48, 152);
    let s = 104;
    do { g.font = `800 ${s}px ${NARROW}`; s -= 4; } while (g.measureText(info.company.toUpperCase()).width > 920 && s > 30);
    g.fillText(info.company.toUpperCase(), 48, 246);
    g.font = "28px Consolas, monospace"; g.fillText(info.domain, 48, 298, 900);
    (info.lines || []).slice(0, 6).forEach((l, i) => g.fillText(l, 48 + (i % 2) * 330, 380 + Math.floor(i / 2) * 44));
    for (let x = 48, i = 0; x < 560; i++) { const b = 3 + (i * 7) % 9; g.fillRect(x, 540, b, 86); x += b + 3 + (i * 5) % 8; }
    g.save(); g.translate(830, 540); g.rotate(-0.2); g.strokeStyle = g.fillStyle = "#b3261e"; g.lineWidth = 9; g.strokeRect(-122, -62, 244, 112); g.font = `800 98px ${NARROW}`; g.textAlign = "center"; g.fillText("FAKE", 0, 28); g.restore();
  });
}
const ease = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);

export function createScene(canvas, opts = {}) {
  const reduced = !!opts.reducedMotion;
  const rand = rng(42);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14100c);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  scene.add(new THREE.HemisphereLight(0xf4f6f2, 0x56645c, 1.35));
  const lamp = new THREE.SpotLight(0xfff0da, 118, 0, 0.62, 0.75, 2);
  lamp.position.set(-3.1, 6.2, 3.4); lamp.target.position.set(0, 0.6, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.012; lamp.shadow.radius = 5;
  lamp.shadow.camera.near = 3; lamp.shadow.camera.far = 14;
  const fill = new THREE.DirectionalLight(0xbdd3e6, 0.55); fill.position.set(4, 3, 2);
  scene.add(lamp, lamp.target, fill);

  const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.86, ...o });
  const add = (parent, geo, material, x, y, z, shadow = true) => {
    const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
  };
  const box3 = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(scene, new THREE.PlaneGeometry(40, 40), mat({ color: 0x2a1d14 }), 0, -0.05, 0, false).rotation.x = -Math.PI / 2;
  add(scene, box3(8.6, 0.05, 5.74), [0, 1, 3, 4, 5].reduce((a, i) => ((a[i] = mat({ color: 0x173c38 })), a), [null, null, mat({ map: matTex(), roughness: 0.72 })]), 0.2, -0.026, 0.1, false);

  const kraftMap = kraftTex(rand);
  const kraft = mat({ map: kraftMap, bumpMap: kraftMap, bumpScale: 0.6, roughness: 0.92 });
  const inside = mat({ map: kraftMap, color: 0xf3e6d2, roughness: 0.95 });
  const edge = mat({ color: 0x8c6636 });
  const paper = mat({ color: 0xf7f0df });
  const dark = mat({ color: 0x2b2620, roughness: 0.6 });

  const box = new THREE.Group(); scene.add(box);
  add(box, box3(W, T, D), kraft, 0, T / 2, 0);
  add(box, box3(W, H, T), kraft, 0, H / 2, D / 2); add(box, box3(W, H, T), kraft, 0, H / 2, -D / 2);
  add(box, box3(T, H, D), kraft, W / 2, H / 2, 0); add(box, box3(T, H, D), kraft, -W / 2, H / 2, 0);

  /* Flaps. The long pair closes on top of the short pair, as on a real carton. */
  const tapeMap = tapeTex(), TAPE = 0.2;
  function flap(axis, sign, y) {
    const pivot = new THREE.Group(), long = axis === "x", w = long ? W : D / 2 + 0.1, d = long ? D / 2 - 0.003 : D - 0.05;
    pivot.position.set(long ? 0 : (sign * W) / 2, y, long ? (sign * D) / 2 : 0);
    add(pivot, box3(w, T * 0.8, d), [edge, edge, kraft, inside, edge, edge], long ? 0 : (-sign * w) / 2, 0, long ? (-sign * d) / 2 : 0);
    if (long) {          // each half of the tape stays stuck to its own flap
      const g = new THREE.PlaneGeometry(W, TAPE / 2), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 2 + (sign > 0 ? 0 : 0.5));
      const strip = add(pivot, g, mat({ map: tapeMap, roughness: 0.34 }), 0, T * 0.4 + 0.003, -sign * (d - TAPE / 4), false);
      strip.rotation.x = -Math.PI / 2;
    }
    box.add(pivot);
    return pivot;
  }
  const side = [flap("z", 1, H - T * 0.2), flap("z", -1, H - T * 0.2)];
  const front = flap("x", 1, H + T * 0.7), back = flap("x", -1, H + T * 0.7);
  const tails = [1, -1].map((s) => {
    const m = add(box, new THREE.PlaneGeometry(TAPE, 0.26), mat({ color: 0xb9803f, roughness: 0.34, side: THREE.DoubleSide }), s * (W / 2 + T / 2 + 0.003), H - 0.1, 0, false);
    m.rotation.y = (s * Math.PI) / 2; return m;
  });
  const slit = add(box, box3(1, 0.004, 0.012), new THREE.MeshBasicMaterial({ color: 0x120b06 }), 0, H + T * 1.1 + 0.005, 0, false); slit.visible = false;

  const knife = new THREE.Group(); scene.add(knife);
  add(knife, box3(0.62, 0.07, 0.12), mat({ color: 0xe2b40a, roughness: 0.45 }), 0.42, 0, 0);
  add(knife, box3(0.2, 0.074, 0.05), dark, 0.34, 0.004, 0);
  const bladeShape = new THREE.Shape([new THREE.Vector2(0, -0.045), new THREE.Vector2(0.14, -0.045), new THREE.Vector2(0.14, 0.045), new THREE.Vector2(0.07, 0.045)]);
  const blade = add(knife, new THREE.ExtrudeGeometry(bladeShape, { depth: 0.006, bevelEnabled: false }), mat({ color: 0xd6dade, metalness: 0.75, roughness: 0.28 }), 0, 0, 0); blade.rotation.x = -Math.PI / 2;
  const KNIFE_REST = { p: new THREE.Vector3(1.7, 0.036, 0.72), r: new THREE.Euler(0, 0.5, 0) };

  let labelMap = null;
  const label = add(box, new THREE.PlaneGeometry(1.14, 0.757), mat({ color: 0xffffff, roughness: 0.6 }), 0.56, 0.56, D / 2 + T / 2 + 0.004, false);
  const arrows = canvasTex(512, 512, (g) => {
    g.fillStyle = "#3a2814";
    for (const x of [150, 362]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 84, 160); g.lineTo(x + 34, 160); g.lineTo(x + 34, 340); g.lineTo(x - 34, 340); g.lineTo(x - 34, 160); g.lineTo(x - 84, 160); g.fill(); }
    g.fillRect(50, 364, 412, 16); g.font = `800 78px ${NARROW}`; g.textAlign = "center"; g.fillText("THIS WAY UP", 256, 462, 410);
  });
  add(box, new THREE.PlaneGeometry(0.62, 0.62), mat({ map: arrows, transparent: true, opacity: 0.82 }), -0.74, 0.56, D / 2 + T / 2 + 0.003, false);
  // the company's name, on the inside of the front flap: it faces you once the flap folds out
  const sign = add(front, new THREE.PlaneGeometry(W * 0.9, 0.42), mat({ transparent: true, opacity: 0.85 }), 0, -T * 0.4 - 0.004, -0.5, false);
  sign.rotation.set(Math.PI / 2, 0, 0);
  const chartSign = add(back, new THREE.PlaneGeometry(W * 0.62, 0.09), mat({ transparent: true, opacity: 0.85 }), -0.06, -T * 0.4 - 0.004, 0.6, false);
  chartSign.rotation.set(Math.PI / 2, 0, 0);

  /* The office, on a tray that rides up to the rim. */
  const office = new THREE.Group(); box.add(office);
  add(office, box3(TW, 0.03, TD), [inside, inside, mat({ map: planTex(), roughness: 0.94 }), inside, inside, inside], 0, -0.015, 0);
  for (const x of [-0.36, 0.5]) add(office, box3(0.014, 0.13, TD - 0.36), paper, x, 0.065, 0.15);
  add(office, box3(TW, 0.05, 0.27), paper, 0, 0.025, -TD / 2 + 0.145);
  // cash drawer
  const TILL = { x: -0.29, z: 0, w: 0.44, d: 0.36 };
  for (let i = 0; i <= 5; i++) add(office, box3(0.008, 0.09, TILL.d), dark, TILL.x + (TILL.w * i) / 5, 0.045, TILL.z + TILL.d / 2);
  for (const z of [0, TILL.d]) add(office, box3(TILL.w + 0.008, 0.09, 0.008), dark, TILL.x + TILL.w / 2, 0.045, TILL.z + z);
  // declined bin
  const red = mat({ color: 0xb3261e, roughness: 0.6 });
  for (const [w, d, x, z] of [[0.2, 0.008, 0.34, 0], [0.2, 0.008, 0.34, 0.36], [0.008, 0.36, 0.24, 0.18], [0.008, 0.36, 0.44, 0.18]]) add(office, box3(w, 0.07, d), red, x, 0.035, z);
  // the two bill spikes
  const SPIKES = [[0.71, -0.3], [1.02, -0.3]], steel = mat({ color: 0xb9bdc0, metalness: 0.8, roughness: 0.3 });
  for (const [x, z] of SPIKES) { add(office, new THREE.CylinderGeometry(0.06, 0.07, 0.02, 24), dark, x, 0.01, z); add(office, new THREE.ConeGeometry(0.006, 0.42, 8), steel, x, 0.22, z); }
  // the filing drawer for deals
  for (const [w, d, x, z] of [[0.76, 0.01, -0.8, 0.56], [0.76, 0.01, -0.8, 0.74], [0.01, 0.18, -1.18, 0.65], [0.01, 0.18, -0.42, 0.65]]) add(office, box3(w, 0.06, d), mat({ color: 0x6d5130 }), x, 0.03, z);
  office.position.y = 0.06; office.visible = false;

  /* Instanced records. */
  const pawn = new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.31, 0.06], [0.24, 0.35], [0.16, 0.62], [0.12, 0.68], [0, 0.69]].map((p) => new THREE.Vector2(p[0], p[1])), 14);
  const GEO = { peg: pawn, head: new THREE.SphereGeometry(0.2, 14, 10).translate(0, 0.82, 0), slab: box3(1, 1, 1).translate(0, 0.5, 0) };
  const batches = {};
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  let items = [], byId = new Map(), active = new Set(), today = "", cooked = false, world = null, storey = null, buckets = [];

  function batch(name, geo, n, material) {
    const old = batches[name];
    if (old) { office.remove(old); old.dispose(); }
    const m = new THREE.InstancedMesh(geo, material || mat({ color: 0xffffff }), Math.max(n, 1));
    m.count = n; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; office.add(m);
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);   // records move, so never cull a pick by where they started
    return (batches[name] = m);
  }
  const pose = (x, y, z, sx, sy, sz, ry = 0, rx = 0) => ({ x, y, z, sx, sy, sz, ry, rx });
  function write(it, a, b, t) {
    const e = ease(t), l = (k) => a[k] + (b[k] - a[k]) * e;
    P.set(l("x"), l("y") + Math.sin(Math.PI * t) * it.arc, l("z")); S.set(Math.max(l("sx"), 1e-5), Math.max(l("sy"), 1e-5), Math.max(l("sz"), 1e-5));
    M.compose(P, Q.setFromEuler(E.set(l("rx"), l("ry") + (1 - t) * it.spin, 0)), S);
    for (const m of it.meshes) { m.setMatrixAt(it.i, M); m.instanceMatrix.needsUpdate = true; }
  }
  function stack(n, cols, height) { return Math.min(0.0075, height / Math.max(1, Math.ceil(n / cols))); }

  function build(records) {
    items = []; byId = new Map(); active = new Set();
    const by = (k) => records.filter((r) => r.kind === k).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const put = (list, meshes, fn) => list.forEach((rec, i) => {
      const o = fn(rec, i, list.length), sky = pose(o.at.x * 1.15, 1.35, o.at.z * 0.6 - 0.2, 0, 0, 0, 2, 0);
      const it = { rec, i, meshes, at: o.at, alt: o.alt, when: o.when, color: new THREE.Color(o.color), cur: sky, from: sky, to: sky, sky, t: 1, arc: 0.12, spin: (rand() - 0.5) * 3, delay: 0 };
      meshes[0].setColorAt(i, it.color); meshes[0].userData.items = meshes[0].userData.items || []; meshes[0].userData.items[i] = it;
      if (meshes[1]) { meshes[1].setColorAt(i, C.set([0xe8c39a, 0xd2a273, 0xa9764c, 0x7d5236, 0xf0d3b0][Math.floor(rand() * 5)])); }
      items.push(it); byId.set(rec.id, it); write(it, sky, sky, 1);
    });
    const j = (a) => (rand() - 0.5) * a;

    const people = by("customer"), cell = Math.sqrt((0.74 * 0.82) / Math.max(1, people.length)), cols = Math.max(1, Math.floor(0.74 / cell)), rows = Math.ceil(people.length / cols), ps = Math.min(0.17, cell * 1.75);
    put(people, [batch("peg", GEO.peg, people.length), batch("head", GEO.head, people.length)], (r, i) => ({
      at: pose(-1.17 + ((i % cols) + 0.5) * (0.74 / cols) + j(cell * 0.25), 0, 0.33 - (Math.floor(i / cols) + 0.5) * (0.82 / rows) + j(cell * 0.25), ps, ps * (0.94 + rand() * 0.14), ps, j(1)),
      color: r.row.stage === "prospect" ? 0xe9d6b4 : PEGS[r.row.segment] ?? PEGS.other,
    }));
    const deals = by("deal");
    put(deals, [batch("deal", GEO.slab, deals.length)], (r, i, n) => ({
      at: pose(-1.17 + ((i + 0.5) * 0.74) / n, 0.004, 0.65, Math.min(0.012, 0.6 / n), 0.09 + (r.row.stage === "open" ? 0.025 : 0), 0.15, 0, 0),
      color: { won: 0x5b8f63, lost: 0xb7ac98, open: 0xf3d06a }[r.row.stage] ?? 0xf7f0df,
    }));
    const inv = by("invoice"), it = stack(inv.length, 10, 0.26);
    put(inv, [batch("invoice", GEO.slab, inv.length)], (r, i) => ({ at: pose(-0.235 + (i % 5) * 0.152 + j(0.012), Math.floor(i / 10) * it, -0.4 + (Math.floor(i / 5) % 2) * 0.15 + j(0.01), 0.125, it * 0.86, 0.086, j(0.22)), color: r.row.status === "paid" ? 0xfaf4e4 : 0xf0dfb4 }));

    const pays = by("payment"), good = pays.filter((p) => !p.failed), bad = pays.filter((p) => p.failed), gt = stack(good.length + bad.length, 10, 0.24), bt = stack(bad.length, 2, 0.2);
    const slot = (i, seat) => pose(TILL.x + TILL.w * ((i % 5) + 0.5) / 5 + j(0.006), 0.004 + seat * gt, TILL.z + 0.1 + (Math.floor(i / 5) % 2) * 0.16 + j(0.01), 0.072, gt * 0.86, 0.14, j(0.1));
    put(good, [batch("cash", GEO.slab, good.length)], (r, i) => ({ at: slot(i, Math.floor(i / 10)), color: i % 3 ? 0x4e8f5f : 0x5c9d69 }));
    const top = Math.ceil(good.length / 10);
    put(bad, [batch("declined", GEO.slab, bad.length)], (r, i) => ({ at: pose(0.34 + j(0.05), 0.004 + Math.floor(i / 2) * bt, 0.1 + (i % 2) * 0.17 + j(0.03), 0.075, bt * 0.8, 0.14, j(1.1)), alt: slot(i, top + Math.floor(i / 10)), color: 0xc6392c }));
    const refunds = by("refund"), rt = stack(refunds.length, 7, 0.12);
    put(refunds, [batch("refund", GEO.slab, refunds.length)], (r, i) => ({ at: pose(-0.24 + (i % 7) * 0.105 + j(0.01), Math.floor(i / 7) * rt, 0.64 + j(0.015), 0.075, rt * 0.86, 0.12, j(0.3)), color: 0xe3a83a }));

    const tickets = by("ticket"), closing = tickets.filter((t) => t.row.closedOn).sort((a, b) => (a.row.closedOn < b.row.closedOn ? -1 : 1)), rank = new Map(closing.map((t, i) => [t.id, i]));
    // a desk seat is freed when its ticket closes, so the desk shows the queue as it stood that day
    const seats = [], seatOf = new Map(); let deep = 1;
    for (const t of tickets) { let s = seats.findIndex((until) => until && until <= t.date); if (s < 0) s = seats.length; seats[s] = t.row.closedOn || "9999"; seatOf.set(t.id, s); deep = Math.max(deep, s + 1); }
    const tc = Math.max(3, Math.ceil(Math.sqrt(deep * 0.95))), tr = Math.ceil(deep / tc), tw = Math.min(0.13, (0.6 / tc) * 0.8), tt = stack(closing.length, 2, 0.36);
    put(tickets, [batch("ticket", GEO.slab, tickets.length)], (r, i) => {
      const s = seatOf.get(r.id), k = rank.get(r.id) ?? 0, spike = SPIKES[k % 2];
      return {
        at: pose(0.57 + (((s % tc) + 0.5) * 0.6) / tc, 0, 0.12 + ((Math.floor(s / tc) + 0.5) * 0.6) / tr, tw, tw * 1.15, 0.006, j(0.35), -0.24),
        alt: r.row.closedOn && r.row.closedOn <= world.spec.asOf ? pose(spike[0], 0.022 + Math.floor(k / 2) * tt, spike[1], 0.15, Math.max(tt * 0.8, 0.0012), 0.11, j(1.4)) : null,
        when: r.row.closedOn, color: { high: 0xe58a6a, urgent: 0xd9583f, normal: 0xf4e3a8, medium: 0xf4e3a8 }[r.row.priority] ?? 0xcfe0dd,
      };
    });
    for (const m of Object.values(batches)) if (m.instanceColor) m.instanceColor.needsUpdate = true;

    /* The skyline: net revenue by week (or by month for a long history). One storey is a fixed sum. */
    const start = Date.parse(world.spec.startDate), days = (Date.parse(world.spec.asOf) - start) / 864e5 + 1, span = days > 220 ? 30.4375 : 7, n = Math.ceil(days / span);
    const at = (d) => Math.min(n - 1, Math.floor((Date.parse(d) - start) / 864e5 / span));
    buckets = Array.from({ length: n }, () => []);
    for (const p of world.payments) if (p.currency === "USD") buckets[at(p.paidOn)].push([p.paidOn, p.amount, p.outcome === "failed"]);
    for (const r of world.refunds) if (r.currency === "USD") buckets[at(r.refundedOn)].push([r.refundedOn, -r.amount, false]);
    const peak = Math.max(1, ...buckets.map((b) => b.reduce((s, e) => s + Math.max(0, e[1]), 0)));
    const raw = peak / 100 / 40, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    storey = { usd: [1, 2, 5, 10].map((k) => k * mag).find((v) => v >= raw), w: Math.min(0.12, (TW - 0.1) / n - 0.012), n, level: [] };
    batch("tower", GEO.slab, n * 46, mat({ map: canvasTex(64, 32, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 32); g.fillStyle = "#5a6b74"; for (let x = 6; x < 60; x += 15) g.fillRect(x, 8, 8, 16); }) }));
    if (chartSign.material.map) chartSign.material.map.dispose();
    chartSign.material.map = printed(`NET REVENUE BY ${span > 7 ? "MONTH" : "WEEK"}.  ONE STOREY IS $${storey.usd.toLocaleString("en-US")}`, 2048, 118, "#3a2814", 96); chartSign.material.needsUpdate = true;
  }

  let towers = [];
  function skyline() {
    towers = buckets.map((b) => {
      let net = 0, extra = 0;
      for (const [d, a, failed] of b) if (d <= today) { if (failed) extra += a; else net += a; }
      const base = Math.max(0, Math.min(45, Math.round(net / 100 / storey.usd)));
      return { base, extra: cooked ? Math.min(45 - base, Math.round(extra / 100 / storey.usd)) : 0 };
    });
  }
  function drawSkyline() {
    const m = batches.tower, h = 0.0175; let k = 0;
    if (!m) return false;
    let busy = false;
    towers.forEach((t, i) => {
      const goal = t.base + t.extra, now = storey.level[i] ?? 0, next = reduced || Math.abs(goal - now) < 0.05 ? goal : now + (goal - now) * 0.16;
      storey.level[i] = next; if (next !== goal) busy = true;
      const x = -TW / 2 + 0.05 + ((i + 0.5) * (TW - 0.1)) / storey.n;
      for (let f = 0; f < Math.ceil(next); f++) {
        const part = Math.min(1, next - f);
        M.compose(P.set(x, 0.05 + f * h, -TD / 2 + 0.145), Q.identity(), S.set(storey.w, h * 0.93 * part, 0.15));
        m.setMatrixAt(k, M); m.setColorAt(k, C.set(f >= t.base ? 0xc6392c : f % 2 ? 0xf3e8cf : 0xfbf5e6)); k++;
      }
    });
    m.count = k; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    return busy;
  }

  function goal(it) {
    if (it.rec.date > today) return it.sky;
    if (it.rec.kind === "ticket") return it.alt && it.when <= today ? it.alt : it.at;
    if (it.alt) return cooked ? it.alt : it.at;
    return it.at;
  }
  function settle(instant) {
    let k = 0;
    const moving = items.filter((it) => goal(it) !== it.to);
    const jump = instant || reduced || moving.length > 1600, gap = Math.min(0.02, 0.9 / Math.max(1, moving.length));
    for (const it of moving) {
      const to = goal(it);
      it.from = it.cur; it.to = to;
      if (jump) { it.cur = to; it.t = 1; active.delete(it); write(it, to, to, 1); }
      else { it.t = 0; it.delay = gap * k++; it.arc = it.from !== it.sky && to !== it.sky ? 0.42 : 0; active.add(it); }
    }
    skyline(); dirty = true;
  }

  /* Camera, cutting and the opening. */
  const view = { yaw: 0.46, pitch: 0.5, dist: 6.5, y: 0.52 }, OPEN = { yaw: 0.27, pitch: 0.7, dist: 5.35, y: 1.13 };
  let dirty = true, running = true, seen = true, last = 0, cut = 0, cutting = null, open = 0, opening = false, glide = 0, drag = null, moved = false;
  function aim() {
    const tall = camera.aspect < 0.8, d = view.dist * (tall ? Math.min(2.1, 1.16 / camera.aspect) : camera.aspect < 1.35 ? 1.2 : 1);
    const y = view.y - (tall ? 0.22 : 0);
    camera.position.set(d * Math.sin(view.yaw) * Math.cos(view.pitch), y + d * Math.sin(view.pitch), d * Math.cos(view.yaw) * Math.cos(view.pitch));
    camera.lookAt(0, y, 0);
    // leave room for the card on the left once the office is open
    if (!tall && open > 0) camera.translateX(-0.3 * smooth(open) * Math.min(1, camera.aspect / 1.6));
  }
  function lay(t) {
    const seg = (a, b) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
    front.rotation.x = 3.5 * seg(0, 0.42); back.rotation.x = -1.78 * seg(0.06, 0.46);
    side[0].rotation.z = -3.7 * seg(0.24, 0.66); side[1].rotation.z = 3.7 * seg(0.28, 0.7);
    tails.forEach((m) => { m.visible = t < 0.02; }); slit.visible = cut > 0 && t < 0.02;
    office.visible = t > 0.2; office.position.y = 0.06 + (TRAY - 0.06) * seg(0.42, 1);
  }
  function placeKnife() {
    if (cut > 0 && open < 0.02) { knife.position.set(-W / 2 + W * cut, H + 0.16, 0.02); knife.rotation.set(0.5, 0.1, 0.55); }
    else { knife.position.copy(KNIFE_REST.p); knife.rotation.copy(KNIFE_REST.r); }
    slit.scale.x = Math.max(0.001, W * cut); slit.position.x = -W / 2 + (W * cut) / 2;
  }
  function begin() { if (opening) return; cut = 1; opening = true; glide = 1; dirty = true; if (opts.onOpen) opts.onOpen(); }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!seen) return;
    if (cutting === "auto") { cut = reduced ? 1 : Math.min(1, cut + dt / 0.75); dirty = true; if (cut >= 1) { cutting = null; begin(); } }
    if (opening && open < 1) { open = reduced ? 1 : Math.min(1, open + dt / 2.1); dirty = true; if (open >= 1) { settle(false); if (opts.onReady) opts.onReady(); } }
    if (glide > 0) {
      const k = reduced ? 1 : 1 - Math.exp(-dt * 2.6); let far = 0;
      for (const p in OPEN) { view[p] += (OPEN[p] - view[p]) * k; far = Math.max(far, Math.abs(OPEN[p] - view[p])); }
      if (far < 0.002) glide = 0; dirty = true;
    }
    if (open >= 1 && active.size) {
      for (const it of active) {
        if (it.delay > 0) { it.delay -= dt; continue; }
        it.t = Math.min(1, it.t + dt / 0.55); write(it, it.from, it.to, it.t);
        if (it.t >= 1) { it.cur = it.to; active.delete(it); }
      }
      dirty = true;
    }
    if (dirty) {
      dirty = false; lay(open); placeKnife(); aim();
      if (office.visible && storey && open >= 1 && drawSkyline()) dirty = true;
      renderer.render(scene, camera);
    }
  }

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(H + 0.04)), hit = new THREE.Vector3();
  function cast(x, y) { const r = canvas.getBoundingClientRect(); ptr.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2); ray.setFromCamera(ptr, camera); }
  function onTape(x, y) { cast(x, y); return ray.ray.intersectPlane(plane, hit) && Math.abs(hit.z) < 0.24 && Math.abs(hit.x) < W / 2 + 0.25; }
  canvas.addEventListener("pointerdown", (e) => {
    moved = false; drag = { x: e.clientX, y: e.clientY, tape: !opening && cutting !== "auto" && onTape(e.clientX, e.clientY) };
    if (drag.tape && cut === 0) { cut = 0.02; dirty = true; }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) { canvas.style.cursor = !opening && onTape(e.clientX, e.clientY) ? "crosshair" : "grab"; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    if (drag.tape && !opening) {
      cast(e.clientX, e.clientY);
      if (ray.ray.intersectPlane(plane, hit)) cut = Math.max(cut, Math.min(1, (hit.x + W / 2) / W));
      if (cut > 0.94) { drag = null; begin(); }
    } else {
      glide = 0; view.yaw -= dx * 0.005; view.pitch = Math.min(1.35, Math.max(0.16, view.pitch + dy * 0.004)); drag.x = e.clientX; drag.y = e.clientY;
    }
    dirty = true;
  });
  const drop = () => { if (drag && drag.tape && !opening && !moved) cutting = "auto"; drag = null; };
  canvas.addEventListener("pointerup", drop); canvas.addEventListener("pointercancel", () => { drag = null; });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); glide = 0; view.dist = Math.min(9, Math.max(2.6, view.dist + e.deltaY * 0.004)); dirty = true; }, { passive: false });
  const wake = () => { seen = !document.hidden; dirty = true; };
  document.addEventListener("visibilitychange", wake);
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); dirty = true;
  }
  addEventListener("resize", resize); resize(); requestAnimationFrame(frame);

  return {
    cutTape() { if (!opening && !cutting) { cutting = "auto"; dirty = true; } },
    setLabel(info) {
      if (labelMap) labelMap.dispose();
      label.material.map = labelMap = labelTexture(info); label.material.needsUpdate = true;
      if (sign.userData.name !== info.company) {
        sign.userData.name = info.company; if (sign.material.map) sign.material.map.dispose();
        sign.material.map = printed(info.company.toUpperCase(), 2048, 368, "#3a2814", 300); sign.material.needsUpdate = true;
      }
      dirty = true;
    },
    setWorld(w, records) { world = w; build(records); settle(true); canvas.dataset.props = String(items.length); },
    setDay(day) { today = day; if (world) settle(open < 1); },
    cook(on) { cooked = on; if (world) settle(open < 1); },
    pick(x, y) {
      if (moved || open < 1 || drag) return null;
      cast(x, y);
      for (const h of ray.intersectObjects(Object.values(batches), false)) {
        const list = h.object.userData.items || (h.object === batches.head ? batches.peg.userData.items : null);
        if (list && list[h.instanceId]) return list[h.instanceId].rec;
      }
      return null;
    },
    mark(id, on) {
      const it = byId.get(id); if (!it) return;
      it.meshes[0].setColorAt(it.i, on ? C.set(0xff2f8e) : it.color); it.meshes[0].instanceColor.needsUpdate = true; dirty = true;
    },
    resize,
    dispose() { running = false; document.removeEventListener("visibilitychange", wake); removeEventListener("resize", resize); renderer.dispose(); },
  };
}

export function webglAvailable() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
