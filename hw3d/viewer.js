// Interactive 3D viewer for the Hardware chapter. Loaded only when someone presses "View in 3D".
import * as T from './three.module.min.js';

const FILES = { pi: ['maple-trace', 'jamwatch', 'skytruth-live', 'evidence-grade', 'city-watch', 'aurora-picket'], esp: ['sandbag-sense', 'lot-witness', 'lentus-eye', 'permafrost-sentinel'], laptop: ['signature-mirror', 'emcon-mirror', 'codec-ghost'], planned: ['polaris-nav', 'northern-medic', 'spacewatch', 'beaconhunter', 'coldcell', 'iceshield', 'ottawa-protocol', 'emsec-auditor', 'rangerlink'], printlab: ['desk-orbit', 'layer-pull', 'toolpath-notary', 'lawn-bot'], twinpuck: ['twin-puck'] };
const load = id => {
  if (id === 'filmrail') return import('./models/filmrail.js');
  for (const f in FILES) if (FILES[f].includes(id)) return import(`./models/${f}.js`).then(m => m.models[id]);
  return import('./models/thirsty.js');
};
import { SIMS } from './sims.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

function loadCss() {
  if (document.getElementById('hw3d-css')) return Promise.resolve();
  return new Promise(ok => { const l = el('link'); l.id = 'hw3d-css'; l.rel = 'stylesheet'; l.href = new URL('./viewer.css', import.meta.url); l.onload = l.onerror = ok; document.head.append(l); });
}

export async function open(id, opener) {
  const [model] = await Promise.all([load(id), loadCss()]);
  const info = model.info, D = el('dialog', 'hw3d'); D.setAttribute('aria-labelledby', 'hw3d-t');
  D.innerHTML = `<div class="hw3d-stage"><canvas tabindex="0" role="img"></canvas><p class="hw3d-hint">Drag to spin, scroll or pinch to zoom, click a part</p><p class="hw3d-err" hidden>This browser could not start 3D graphics. The parts list still works.</p>
  <div class="hw3d-tools"><label>Pull apart<input type="range" min="0" max="100" value="0"></label><button type="button" data-a="reset">Reset view</button></div></div>
  <div class="hw3d-side"><div class="hw3d-head"><div><h2 id="hw3d-t"></h2><p></p></div><button type="button" class="hw3d-x" aria-label="Close 3D view">Close</button></div>
  <div class="hw3d-sim" hidden><h3>See it work</h3><div class="hw3d-row"></div><p class="hw3d-say" aria-live="polite"></p></div><div class="hw3d-info" aria-live="polite"></div><div class="hw3d-list"></div><p class="hw3d-note"></p></div>`;
  const $ = s => D.querySelector(s), canvas = $('canvas');
  $('h2').textContent = info.title; $('.hw3d-head p').textContent = info.sub; $('.hw3d-note').textContent = info.note;
  canvas.setAttribute('aria-label', `3D model of ${info.title}. Arrow keys spin it, plus and minus zoom. Every part is also in the list.`);
  const buttons = {};
  info.groups.forEach(([name, ids]) => {
    const h = el('h3', '', name), ul = el('ul');
    ids.forEach(p => { const li = el('li'), b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.append(el('span', '', info.parts[p][0]), info.parts[p][1]); b.onclick = () => select(sel === p ? null : p); buttons[p] = b; li.append(b); ul.append(li); });
    $('.hw3d-list').append(h, ul);
  });
  let sel = null, scene3d = null;
  function select(p) {
    sel = p; if (p && simNow >= 0) simulate(-1); const box = $('.hw3d-info'); box.replaceChildren();
    for (const k in buttons) buttons[k].setAttribute('aria-pressed', String(k === p));
    if (p) {
      const [ref, name, what, link] = info.parts[p];
      const h = el('h3'); h.append(el('span', '', ref), name); box.append(h, el('p', '', what));
      const c = el('p', 'hw3d-link'); c.append(el('b', '', 'Connects to: '), link); box.append(c);
      const row = el('div', 'hw3d-row'), all = el('button', '', 'Show all'); all.type = 'button'; all.onclick = () => { select(null); canvas.focus({ preventScroll: true }); };
      if (scene3d) { const z = el('button', '', 'Zoom to part'); z.type = 'button'; z.onclick = () => scene3d.zoomTo(p); row.append(z); }
      row.append(all); box.append(row);
      $('.hw3d-side').scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
    } else box.append(el('p', 'hw3d-empty', 'Click any part of the model, or pick one below, to see what it is and what it does.'));
    if (scene3d) scene3d.highlight(p);
  }
  // "See it work": pick a situation, watch the parts that react
  const sims = SIMS[id] || [], simBtns = sims.map((x, i) => { const b = el('button', '', x[0]); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => simulate(simNow === i ? -1 : i); return b; });
  let simNow = -1; const LEVEL = ['All fine', 'Warning', 'Alert'];
  function simulate(i) {
    simNow = i; if (sel) select(null); simBtns.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); const say = $('.hw3d-say'); say.replaceChildren(); say.dataset.level = i < 0 ? '' : sims[i][3];
    if (i >= 0) say.append(el('b', '', LEVEL[sims[i][3]] + '. '), sims[i][1]);
    if (scene3d) scene3d.sim(i < 0 ? null : sims[i]);
  }
  if (sims.length) { $('.hw3d-sim').hidden = false; $('.hw3d-sim .hw3d-row').append(...simBtns); }
  document.body.append(D); const bodyFlow = document.documentElement.style.overflow;
  D.showModal(); document.documentElement.style.overflow = 'hidden';
  const close = () => D.close();
  $('.hw3d-x').onclick = close; D.addEventListener('click', e => { if (e.target === D) close(); });
  D.addEventListener('close', () => { if (scene3d) scene3d.dispose(); document.documentElement.style.overflow = bodyFlow; D.remove(); if (opener) opener.focus({ preventScroll: true }); });
  try { scene3d = start(canvas, model, info, p => select(p), $('.hw3d-hint')); }
  catch (e) { console.warn('hw3d:', e); $('.hw3d-err').hidden = false; $('.hw3d-tools').hidden = true; $('.hw3d-hint').hidden = true; canvas.hidden = true; }
  if (scene3d) { $('input').oninput = e => scene3d.explode(e.target.value / 100); $('[data-a=reset]').onclick = () => { $('input').value = 0; simulate(-1); select(null); scene3d.reset(); }; }
  select(null); canvas.focus({ preventScroll: true });
}

function start(canvas, model, info, onPick, hint) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 5, 4000);
  // soft studio reflections, so metal looks like metal
  const studio = new T.Scene(); studio.background = new T.Color('#3d4a44');
  [[0, 60, 0, 70, 1, 70, 5], [-60, 20, 20, 1, 50, 50, 3], [50, 10, 50, 40, 40, 1, 2]].forEach(([x, y, z, w, h, d, i]) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(i, i, i) })); m.position.set(x, y, z); studio.add(m); });
  const pm = new T.PMREMGenerator(R), env = pm.fromScene(studio, .03); scene.environment = env.texture; scene.environmentIntensity = .75; pm.dispose();
  const key = new T.DirectionalLight('#fff6e6', 1.6), fill = new T.DirectionalLight('#cfe6ff', .5); key.position.set(150, 300, 220); fill.position.set(-200, 60, -150); scene.add(key, fill);

  const { root, items, wires } = model.build(), pivot = new T.Group(); pivot.add(root); scene.add(pivot);
  const tubes = wires.map(([id, color, r, pts]) => { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color, roughness: .5 })); m.userData.part = id; root.add(m); return { m, r, pts }; });
  const v = new T.Vector3();
  function rewire() {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
    tubes.forEach(t => { const c = new T.CatmullRomCurve3(t.pts.map(({ obj, p }) => v.copy(p).applyMatrix4(obj.matrixWorld).applyMatrix4(inv).clone()), false, 'centripetal'); t.m.geometry.dispose(); t.m.geometry = new T.TubeGeometry(c, 56, t.r, 7); });
  }
  const home = new T.Box3().setFromObject(root), centre = home.getCenter(new T.Vector3()); const rad0 = home.getSize(new T.Vector3()).length() / 2;
  rewire();
  // every mesh gets its own material so parts can glow or fade alone
  const meshes = [];
  root.traverse(o => {
    if (!o.isMesh) return; o.material = o.material.clone(); const m = o.material;
    let n = o, id = null, ghost = false; while (n) { if (!id && n.userData.part) id = n.userData.part; if (n.userData.ghost) ghost = true; n = n.parent; }
    o.userData.id = id; o.userData.ghost = ghost; o.userData.base = { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite, e: m.emissive ? m.emissive.clone() : null };
    if (m.transparent && m.isMeshStandardMaterial) { m.depthWrite = false; o.userData.base.depthWrite = false; } meshes.push(o);
  });
  function highlight(p) {
    meshes.forEach(o => {
      const m = o.material, b = o.userData.base, on = !p || o.userData.id === p;
      m.transparent = on ? b.transparent : true; m.opacity = on ? (p ? Math.max(b.opacity, .75) : b.opacity) : b.opacity * .13; m.depthWrite = on && b.depthWrite;
      if (m.emissive) { m.emissive.copy(b.e); if (p && on) m.emissive.set('#e9c86a'), m.emissiveIntensity = .1; else m.emissiveIntensity = 1; }
      m.needsUpdate = true;
    }); dirty = true;
  }

  let act = null, actT = 0; const red = new T.Color();
  function sim(s) {
    act = s; actT = 0; const fx = s && s[4] || {};
    meshes.forEach(o => { const m = o.material, b = o.userData.base; if (m.color) { if (!b.c) b.c = m.color.clone(); m.color.copy(b.c); const t = fx.tint && fx.tint[o.userData.id]; if (t) m.color.lerp(red.set(t), .8); } if (!s && m.emissive) { m.emissive.copy(b.e); m.emissiveIntensity = 1; } });
    items.forEach(i => { const m = fx.move && fx.move[i.obj.userData.part]; i.simWant = m ? new T.Vector3(...m) : new T.Vector3(); if (!i.simAt) i.simAt = new T.Vector3(); });
    dirty = true;
  }
  const COL = ['#7fe0a0', '#f2c14e', '#ff5a3c'];
  function animateSim(dt) {
    let moving = false; items.forEach(i => { if (i.simWant && i.simAt.distanceToSquared(i.simWant) > .01) { i.simAt.lerp(i.simWant, calm ? 1 : 1 - Math.exp(-dt * 4)); moving = true; } }); if (moving) { place(); dirty = true; }
    if (!act) return; actT += dt; const ids = act[2], n = ids.length; // light runs through the parts in order
    meshes.forEach(o => { const m = o.material; if (!m.emissive) return; const k = ids.indexOf(o.userData.id); if (k < 0) { m.emissive.copy(o.userData.base.e); m.emissiveIntensity = 1; return; } const ph = calm ? 1 : Math.max(0, 1 - Math.abs(((actT * 1.6) % (n + 1)) - k - .5)); m.emissive.set(COL[act[3]]); m.emissiveIntensity = .12 + ph * .5; });
    if (!calm || actT < .2) dirty = true;
  }
  let swing = 0, dirty = true, dist = 1, fit = 1, want = null, ex = 0, exWant = 0, spin = !calm, vx = 0, vy = 0, raf = 0, dead = false;
  const focus = centre.clone(), focusWant = centre.clone();
  const setHome = () => pivot.quaternion.setFromEuler(new T.Euler(info.view[0], info.view[1], 0, 'XYZ')); setHome();
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const half = T.MathUtils.degToRad(cam.fov / 2), hh = Math.atan(Math.tan(half) * cam.aspect), old = fit;
    fit = rad0 / Math.sin(Math.min(half, hh)) * .92; dist = dist === 1 ? fit : dist * fit / old; if (want) want *= fit / old; dirty = true;
  }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), q = new T.Quaternion();
  const turn = (dx, dy) => { pivot.quaternion.premultiply(q.setFromAxisAngle(Y, dx)).premultiply(q.setFromAxisAngle(X, dy)); dirty = true; };
  const zoom = f => { dist = T.MathUtils.clamp((want || dist) * f, fit * .02, fit * 2.2); want = null; dirty = true; };
  const touched = () => { spin = false; hint.classList.add('off'); };

  // pointer: one finger or mouse turns in any direction, two fingers zoom, a tap picks
  const ptr = new Map(); let moved = 0, pinch = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; else moved = 99; pinch = 0; vx = vy = 0; spin = false; });
  canvas.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 1) { if (moved > 5) { touched(); vx = dx * .008; vy = dy * .008; turn(vx, vy); canvas.style.cursor = 'grabbing'; } }
    else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; touched(); }
  });
  const up = e => { if (!ptr.delete(e.pointerId)) return; pinch = 0; canvas.style.cursor = 'grab'; if (e.type === 'pointerup' && ptr.size === 0 && moved <= 5) { touched(); vx = vy = 0; onPick(hit(e)); } if (calm) vx = vy = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); touched(); zoom(Math.exp(T.MathUtils.clamp(e.deltaY, -120, 120) * .0016)); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key];
    if (k) turn(...k); else if (e.key === '+' || e.key === '=') zoom(.88); else if (e.key === '-') zoom(1.14); else return;
    e.preventDefault(); touched();
  });
  const ray = new T.Raycaster(), nd = new T.Vector2();
  // clear and container parts let a click through to what is inside; they win only when nothing else is hit
  function hit(e) {
    const r = canvas.getBoundingClientRect(); nd.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(nd, cam);
    const h = ray.intersectObjects(meshes, false).filter(i => i.object.userData.id && !i.object.userData.nopick); if (!h.length) return null;
    const first = h[0].object; if (first.userData.ghost && first.material.opacity < .6) { const s = h.find(i => !i.object.userData.ghost || i.object.userData.base.opacity >= .6); if (s) return s.object.userData.id; }
    return first.userData.id;
  }
  function place() { items.forEach(i => i.obj.position.copy(i.home).addScaledVector(i.off, ex)); items.forEach(i => { if (i.simAt) i.obj.position.add(i.simAt); }); rewire(); }
  function zoomTo(p) {
    const b = new T.Box3(), q0 = pivot.quaternion.clone(); touched(); pivot.quaternion.identity(); root.position.set(0, 0, 0); root.updateMatrixWorld(true); pivot.updateMatrixWorld(true);
    meshes.forEach(o => { if (o.userData.id === p) b.expandByObject(o); });
    pivot.quaternion.copy(q0); b.getCenter(focusWant); want = T.MathUtils.clamp(b.getSize(v).length() / 2 / rad0 * fit * 1.25, fit * .03, fit * 1.3); dirty = true;
  }
  const grow = () => exWant * .42;   // step back as the parts spread out
  function explode(t) { const was = 1 + grow(); exWant = t; touched(); want = (want || dist) * (1 + grow()) / was; dirty = true; }
  function reset() { exWant = 0; focusWant.copy(centre); want = fit; vx = vy = 0; setHome(); dirty = true; }
  let last = performance.now();
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; const k = calm ? 1 : 1 - Math.exp(-dt * 9);
    if (spin) { swing += dt; pivot.quaternion.multiply(q.setFromAxisAngle(Y, Math.cos(swing * .5) * .18 * dt)); dirty = true; }  // gentle look-around until touched
    if (!ptr.size && (Math.abs(vx) + Math.abs(vy) > .0004)) { turn(vx, vy); const f = Math.exp(-dt * 4.5); vx *= f; vy *= f; }
    if (Math.abs(ex - exWant) > .0005) { ex += (exWant - ex) * k; if (Math.abs(ex - exWant) < .002) ex = exWant; place(); dirty = true; }
    if (want) { dist += (want - dist) * k; if (Math.abs(want - dist) < .2) { dist = want; want = null; } dirty = true; }
    if (focus.distanceToSquared(focusWant) > .01) { focus.lerp(focusWant, k); dirty = true; }
    animateSim(dt); if (!dirty) return; dirty = false;
    root.position.copy(focus).negate(); cam.position.set(0, -dist * .025, dist); cam.near = Math.max(.5, dist * .05); cam.far = dist + rad0 * 8; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); R.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);
  function dispose() {
    dead = true; cancelAnimationFrame(raf); ro.disconnect();
    root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); env.dispose(); R.dispose(); R.forceContextLoss();
  }
  return { sim, highlight, zoomTo, explode, reset, dispose };
}
