// brownout bench: the page side. The database runs in a worker
// (worker.js + wasm); this file draws what it reports and sends it commands.
// Nothing here invents state: every byte on the drive, every answer on the
// receipt and every count comes from the engine's snapshots.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const ui = {
  bench: $('#bench'), server: $('#server'), lcd1: $('#lcd1'), lcd2: $('#lcd2'),
  pwr: $('#led-pwr'), dsk: $('#led-dsk'), ram: $('#ram'), files: $('#files'), pending: $('#pending'),
  tape: $('#tape'), stepper: $('#stepper'), heldText: $('#held-text'), bStep: $('#b-step'),
  strip: $('#strip'), plug: $('#plug'), plugState: $('#plug-state'), cord: $('#cord'),
  brk: $('#break'), pullNote: $('#pull-note'), plugBack: $('#plug-back'), receipt: $('#receipt'), stamp: $('#stamp'),
  tStream: $('#t-stream'), tStep: $('#t-step'), speed: $('#speed'), mood: $('#mood'),
  form: $('#write-form'), wKey: $('#w-key'), wVal: $('#w-val'), wMsg: $('#write-msg'),
  tallyLive: $('#tally-live'), tallyRec: $('#tally-rec'), recovery: $('#recovery'), recBody: $('#recovery-body'),
  inspBody: $('#insp-body'), inspHint: $('#insp-hint'), buildList: $('#build-list'), buildDetail: $('#build-detail'), curBuild: $('#current-build'),
  hRounds: $('#h-rounds'), hRun: $('#h-run'), hOut: $('#h-out'),
};

let worker = null;
let buildsInfo = { builds: [] };
let results = null;
let buildId = 'correct';
let snap = null;
let lastCrashSeq = -1;
let lastRecoveryKey = '';
let selected = null;        // file name in the inspector
let inspectWanted = false;  // auto-open the newest torn log after a cut
let plugOut = false;        // what the plug shows (follows the engine)
let pendingCmd = false;
const tallies = {};         // build id -> last tally seen
let harnessWorker = null;
const harnessRuns = [];     // {build, rounds, report, error, seconds}

// ---------- the worker ----------

function startBuild(id) {
  const b = buildsInfo.builds.find((x) => x.id === id) || { id: 'correct', file: 'wasm/correct.wasm.gz' };
  if (worker) worker.terminate();
  buildId = b.id;
  snap = null; lastCrashSeq = -1; lastRecoveryKey = ''; selected = null;
  ui.inspBody.innerHTML = '';
  ui.receipt.innerHTML = '';
  ui.files.innerHTML = '';
  ui.stamp.hidden = true;
  ui.recovery.hidden = true;
  setLcd('Starting the engine', b.id === 'correct' ? 'loading WebAssembly' : 'loading broken build ' + b.id.toUpperCase());
  if (window.Slowly) Slowly.state('idle');
  worker = new Worker('worker.js');
  worker.onmessage = (e) => onMessage(e.data);
  worker.postMessage({ type: 'load', url: b.file });
  send({ cmd: 'boot' });
  renderBuilds();
}

function send(m) { if (worker) worker.postMessage(m); }

function onMessage({ kind, json }) {
  const d = JSON.parse(json);
  switch (kind) {
    case 'snapshot': snap = d; render(); break;
    case 'inspect': renderInspector(d); break;
    case 'reply':
      if (d.cmd === 'put') ui.wMsg.textContent = d.ok ? 'Sent. Watch the receipt for its answer.' : d.error;
      if (d.cmd === 'pull' || d.cmd === 'plugin') pendingCmd = false;
      break;
    case 'fatal':
      setLcd('Could not start', d.error);
      ui.inspBody.innerHTML = '<p class="fatal">The WebAssembly build failed to load: ' + esc(d.error) + '</p>';
      break;
  }
}

// ---------- actions ----------

function pull() {
  if (!snap || plugOut || pendingCmd) return;
  if (snap.phase !== 'on' && snap.phase !== 'booting') return;
  pendingCmd = true;
  setPlug(true);
  sound('pull');
  inspectWanted = true;
  send({ cmd: 'pull' });
}

function plugIn() {
  if (!snap || !plugOut || pendingCmd) return;
  if (snap.phase !== 'off' && snap.phase !== 'failed') return;
  pendingCmd = true;
  setPlug(false);
  sound('in');
  send({ cmd: 'plugin' });
}

document.addEventListener('slowly-break', () => pull());
ui.plugBack.addEventListener('click', () => plugIn());

ui.bStep.addEventListener('click', () => send({ cmd: 'step' }));
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  if ((e.key === 's' || e.key === 'S') && snap && snap.step_mode) { send({ cmd: 'step' }); e.preventDefault(); }
});

function toggleSwitch(btn, cmd) {
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(on));
    send({ cmd, on });
  });
}
toggleSwitch(ui.tStream, 'stream');
toggleSwitch(ui.tStep, 'stepmode');

function segmented(root, onPick) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[role=radio]');
    if (!b) return;
    pickSeg(root, b.dataset.v);
    onPick(b.dataset.v);
  });
  root.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const bs = $$('button[role=radio]', root);
    const i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    const n = bs[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + bs.length) % bs.length];
    n.focus(); n.click(); e.preventDefault();
  });
}
function pickSeg(root, v) {
  for (const b of $$('button[role=radio]', root)) {
    const on = b.dataset.v === String(v);
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
}
segmented(ui.speed, (v) => send({ cmd: 'speed', speed: Number(v) }));
segmented(ui.mood, (v) => send({ cmd: 'mood', mood: v }));
segmented(ui.hRounds, () => {});
pickSeg(ui.speed, '1'); pickSeg(ui.mood, 'random'); pickSeg(ui.hRounds, '100');

ui.form.addEventListener('submit', (e) => {
  e.preventDefault();
  const key = ui.wKey.value.trim();
  if (!key) { ui.wMsg.textContent = 'A write needs a key.'; ui.wKey.focus(); return; }
  send({ cmd: 'put', key, value: ui.wVal.value });
  ui.wVal.value = '';
});

// ---------- the plug ----------

function setPlug(out) {
  plugOut = out;
  ui.plug.classList.toggle('out', out);
  ui.plug.setAttribute('aria-pressed', String(!out));
  ui.plugState.textContent = out ? 'Plug: out of the socket. Press to push it back in.' : 'Plug: in the socket. Press to pull it out.';
  ui.strip.classList.toggle('dead', out);
  ui.brk.toggleAttribute('disabled', out);
  ui.pullNote.innerHTML = out ? 'Power off. Recovery runs when the plug goes back in.' : 'Any instant. Press <kbd>B</kbd> too.';
  ui.plugBack.hidden = !out;
  animateCord();
}

(function dragPlug() {
  let start = null, moved = false;
  ui.plug.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY };
    moved = false;
    ui.plug.setPointerCapture(e.pointerId);
    ui.plug.classList.add('dragging');
  });
  ui.plug.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 4) moved = true;
    const cs = getComputedStyle(ui.plug);
    const base = plugOut ? { x: parseFloat(cs.getPropertyValue('--ox')) || 0, y: parseFloat(cs.getPropertyValue('--oy')) || 0 } : { x: 0, y: 0 };
    ui.plug.style.setProperty('--px', base.x + dx + 'px');
    ui.plug.style.setProperty('--py', base.y + dy + 'px');
    drawCord();
    if (!plugOut && Math.hypot(dx, dy) > 46) { end(); pull(); }
    else if (plugOut && Math.hypot(base.x + dx, base.y + dy) < 18) { end(); plugIn(); }
  });
  function end() {
    start = null;
    ui.plug.classList.remove('dragging');
    ui.plug.style.removeProperty('--px');
    ui.plug.style.removeProperty('--py');
    animateCord();
  }
  ui.plug.addEventListener('pointerup', () => { if (start) end(); });
  ui.plug.addEventListener('pointercancel', () => { if (start) end(); });
  ui.plug.addEventListener('click', (e) => {
    if (moved) { moved = false; e.preventDefault(); return; }
    plugOut ? plugIn() : pull();
  });
})();

// The cord runs from the server's power supply to the plug.
function drawCord() {
  const b = ui.bench.getBoundingClientRect();
  const s = $('.chassis').getBoundingClientRect();
  const sr = ui.strip.getBoundingClientRect();
  const pl = ui.plug, w = pl.offsetWidth, h = pl.offsetHeight;
  // The cord leaves the plug's tail, wherever the plug is turned.
  const tf = getComputedStyle(pl).transform;
  const m = tf && tf !== 'none' ? new DOMMatrix(tf) : new DOMMatrix();
  const ox = sr.left + pl.offsetLeft + w / 2, oy = sr.top + pl.offsetTop + h * 0.2;
  const tail = m.transformPoint(new DOMPoint(0, h * 0.8 - 4));
  const dir = m.transformPoint(new DOMPoint(0, 1)), d0 = m.transformPoint(new DOMPoint(0, 0));
  const dx = dir.x - d0.x, dy = dir.y - d0.y;
  const x2 = ox + tail.x - b.left, y2 = oy + tail.y - b.top;
  const stacked = innerWidth <= 900;
  let x1, y1, c1x, c1y;
  if (stacked) {
    x1 = s.right - 40 - b.left; y1 = s.top + 4 - b.top;
    c1x = x1; c1y = y1 - 40;
  } else {
    x1 = s.right - b.left - 2; y1 = s.top + 34 - b.top;
    c1x = x1 + 70; c1y = y1 + 150;
  }
  const reach = stacked ? 60 : 110;
  const c2x = x2 + dx * reach, c2y = y2 + dy * reach;
  const d = `M${x1} ${y1} C${c1x} ${c1y} ${c2x} ${c2y} ${x2} ${y2}`;
  ui.cord.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
  ui.cord.innerHTML = `<path d="${d}" fill="none" stroke="#0c0c0c" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="#3b3b3b" stroke-width="3" stroke-linecap="round" transform="translate(-1.5 -1.5)" opacity=".8"/>`;
}
let cordAnim = 0;
function animateCord() {
  cancelAnimationFrame(cordAnim);
  const until = performance.now() + 600;
  const tick = () => { drawCord(); if (performance.now() < until) cordAnim = requestAnimationFrame(tick); };
  tick();
}
addEventListener('resize', () => { drawCord(); redrawFiles(); });
if ('ResizeObserver' in window) new ResizeObserver(() => drawCord()).observe(ui.bench);

// ---------- rendering ----------

function setLcd(a, b) { ui.lcd1.textContent = a; ui.lcd2.textContent = b || ''; }

function render() {
  const s = snap;
  const on = s.phase === 'on' || s.phase === 'booting';
  if (!pendingCmd && plugOut === on) setPlug(!on);
  ui.server.classList.toggle('off', !on);
  ui.pwr.classList.toggle('on', on);
  const busy = (s.busy || []).some((o) => o.kind === 'write' || o.kind === 'sync' || o.kind === 'syncdir');
  ui.dsk.classList.toggle('on', on && busy);
  renderLcd(s);
  renderRam(s);
  renderFiles(s);
  renderTape(s);
  renderReceipt(s);
  renderDeck(s);
  renderCrashAndRecovery(s);
  renderTally(s);
  if (inspectWanted && s.crash && s.crash.op_seq !== undefined && s.phase === 'off') {
    inspectWanted = false;
    const torn = s.files.find((f) => f.kind === 'log' && f.torn);
    if (torn) openInspector(torn.name, false);
    else if (selected) openInspector(selected, false);
  } else if (selected && s.phase !== 'off') {
    throttleInspect();
  }
}

let inspTimer = 0;
function throttleInspect() {
  if (inspTimer) return;
  inspTimer = setTimeout(() => { inspTimer = 0; if (selected) send({ cmd: 'inspect', name: selected }); }, 700);
}

function renderLcd(s) {
  const st = s.stats;
  switch (s.phase) {
    case 'on': {
      const run = (s.busy || [])[0] || (s.held || [])[0];
      setLcd(s.step_mode ? 'Paused at a call' : (s.stream ? 'Running, clients writing' : 'Running, idle'),
        run ? `${run.kind} ${run.name}` : (st ? `${fmt(st.commits)} fsynced commits, ${st.flushes} flushes` : ''));
      break;
    }
    case 'booting': {
      const run = (s.busy || [])[0] || (s.held || [])[0];
      setLcd('Recovering', run ? `${run.kind} ${run.name}` : 'reading the manifest');
      break;
    }
    case 'off': setLcd('No power', s.crash ? `cut at system call ${fmt(s.crash.op_seq)}` : ''); break;
    case 'failed': setLcd('Would not start', s.boot_error || ''); break;
  }
}

function renderRam(s) {
  const st = s.stats;
  $('#counters').innerHTML = st && s.phase === 'on'
    ? `<dt>fsynced commits</dt><dd>${fmt(st.commits)}</dd><dt>writes per fsync</dt><dd>${st.commits ? (st.batches / st.commits).toFixed(2) : '0'}</dd><dt>flushes</dt><dd>${fmt(st.flushes)}</dd><dt>compactions</dt><dd>${fmt(st.compactions)}</dd><dt>tables</dt><dd>L0 ${st.l0}, L1 ${st.l1}</dd>`
    : '<dt>counters</dt><dd>reset at power-up</dd>';
  if (s.phase !== 'on' && s.phase !== 'booting') { ui.ram.innerHTML = '<span class="empty">empty: RAM forgets everything</span>'; return; }
  const keys = [];
  for (const f of s.files) {
    if (f.kind !== 'log' || f.role !== 'replay') continue;
    for (const g of f.segs || []) if (g.k === 'rec' && g.l && !keys.includes(g.l)) keys.push(g.l);
  }
  keys.sort();
  ui.ram.innerHTML = keys.length ? keys.map((k) => `<span class="chip">${esc(k)}</span>`).join('') : '<span class="empty">empty: just flushed to a table</span>';
}

// ---------- the drive: one row of cells per file, 8 bytes a cell ----------

const CELL = 4; // bytes per cell: a log record's checksum and length are one cell each
const COLORS = {
  rec: ['#e9e3cf', '#d4ccb1'], text: ['#c9dcee', '#c9dcee'], data: ['#a9d6c6', '#8cc3b1'],
  index: ['#8fb8e8', '#8fb8e8'], bloom: ['#c4b5e3', '#c4b5e3'], footer: ['#f4f4f0', '#f4f4f0'],
  torn: ['#e5462a', '#e5462a'], bad: ['#e5462a', '#e5462a'],
};
const PITCH = 9, BOX = 8; // cell pitch and size in CSS pixels
let fileRows = new Map(); // key -> {li, canvas}
let ghostInfo = null;     // after a cut: what was lost, per file

function fileKey(f) { return f.name + (f.live ? '' : '#old'); }

function renderFiles(s) {
  const want = new Map(s.files.map((f) => [fileKey(f), f]));
  // Files that vanished in the cut stay as ghosts until the plug goes back in.
  const ghosts = [];
  if (s.phase === 'off' && s.crash) {
    for (const b of s.crash.before || []) {
      if (b.live && !want.has(fileKey(b))) ghosts.push({ ...b, ghost: true });
    }
  }
  const list = [...s.files, ...ghosts];
  for (const [k, row] of fileRows) if (!list.some((f) => fileKey(f) === k)) { row.li.remove(); fileRows.delete(k); }
  list.forEach((f, i) => {
    const k = fileKey(f);
    let row = fileRows.get(k);
    if (!row) {
      const li = document.createElement('li');
      li.innerHTML = '<button type="button" class="file"><span class="fname"></span><canvas></canvas></button>';
      const btn = li.firstChild;
      btn.addEventListener('click', () => openInspector(f.name, true));
      row = { li, btn, canvas: $('canvas', li) };
      fileRows.set(k, row);
    }
    if (ui.files.children[i] !== row.li) ui.files.insertBefore(row.li, ui.files.children[i] || null);
    row.f = f;
    const btn = row.btn;
    btn.classList.toggle('ghost', !f.live && !f.ghost);
    btn.classList.toggle('gone', !!f.ghost);
    btn.classList.toggle('unnamed', f.live && !f.durable && !f.ghost);
    btn.disabled = !!f.ghost || !f.live;
    btn.setAttribute('aria-current', String(selected === f.name && f.live));
    const role = f.ghost ? 'gone: its name was never made durable' : roleText(f);
    $('.fname', btn).innerHTML = `${esc(f.name)} <span class="frole">${esc(role)}</span>`;
    btn.setAttribute('aria-label', describeFile(f));
    const sig = JSON.stringify([f.size, f.synced, f.segs, f.ghost, s.phase, s.crash && s.crash.op_seq, row.canvas.clientWidth]);
    if (sig !== row.sig) { row.sig = sig; drawFile(row); }
  });
  const pend = s.pending_dir || [];
  ui.pending.innerHTML = pend.length && s.phase !== 'off'
    ? `<b>${pend.length} directory change${pend.length > 1 ? 's' : ''} not yet durable:</b> ` + pend.slice(-4).map((o) => esc(o.kind + ' ' + base(o.name) + (o.new_name ? ' to ' + base(o.new_name) : ''))).join(', ')
    : (s.phase === 'off' && s.crash ? lostSummary(s.crash) : '');
}

function base(p) { return String(p).split('/').pop(); }

function roleText(f) {
  const size = fmt(f.size) + ' B';
  const uns = f.size - f.synced;
  const extra = uns > 0 ? `, ${fmt(uns)} B not fsynced` : '';
  const name = f.live && !f.durable ? ', name not durable' : '';
  switch (f.role) {
    case 'replay': return `log, ${size}${extra}${name}`;
    case 'obsolete': return `old log, ${size}, to delete`;
    case 'live': return f.kind === 'table' ? `table, ${size}${extra}${name}` : `${size}${extra}${name}`;
    case 'orphan': return `table not in manifest, ${size}${extra}`;
    case 'leftover': return `half-made manifest, ${size}${extra}`;
    case 'old copy': return 'older copy still on disk';
  }
  return size + extra + name;
}

function describeFile(f) {
  if (f.ghost) return `${f.name}: lost in the power cut, its directory entry was never fsynced.`;
  const uns = f.size - f.synced;
  let t = `${f.name}, ${f.role}. ${f.size} bytes, ${f.synced} fsynced`;
  if (uns > 0) t += `, ${uns} written but not fsynced`;
  if (f.torn) t += `. Torn tail at byte ${f.torn.offset}: ${f.torn.cause}`;
  return t + '. ' + (f.note || '') + ' Press to open in the byte inspector.';
}

function lostSummary(c) {
  const r = c.report || {};
  const st = r.stats || {};
  const bits = [];
  if (st.DroppedTails) bits.push(`${st.DroppedTails} unsynced tail${st.DroppedTails > 1 ? 's' : ''} dropped`);
  if (st.PartialTails) bits.push(`${st.PartialTails} cut short`);
  if (st.TornTails) bits.push(`${st.TornTails} torn with garbage`);
  if (st.FullTails) bits.push(`${st.FullTails} kept whole`);
  if (st.LostEntries) bits.push(`${st.LostEntries} directory change${st.LostEntries > 1 ? 's' : ''} lost`);
  return bits.length ? '<b>The cut:</b> ' + esc(bits.join(', ')) + '.' : '<b>The cut:</b> every byte was already fsynced, so nothing was lost.';
}

function redrawFiles() { for (const row of fileRows.values()) { row.sig = ''; drawFile(row); } }

function drawFile(row) {
  const f = row.f, cv = row.canvas;
  const w = Math.max(60, Math.floor(cv.getBoundingClientRect().width || cv.parentElement.clientWidth - 130));
  const per = Math.max(8, Math.floor((w + 1) / PITCH));
  const crash = snap && snap.phase === 'off' ? snap.crash : null;
  let fate = null;
  if (crash && crash.report && crash.report.tails) fate = crash.report.tails.find((t) => base(t.name) === f.name) || null;
  const before = crash ? (crash.before || []).find((b) => b.name === f.name && b.live) : null;
  const lostBytes = f.ghost ? f.size : (fate ? fate.unsynced - fate.kept : 0);
  const total = (f.ghost ? 0 : f.size) + Math.max(0, lostBytes);
  const cells = Math.max(1, Math.ceil(total / CELL));
  const rows = Math.ceil(cells / per);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const H = rows * PITCH - 1;
  cv.style.height = H + 'px';
  cv.width = Math.round(w * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, H);
  const segs = f.segs || [];
  const segAt = (off) => {
    for (let i = 0; i < segs.length; i++) { const s = segs[i]; if (off >= s.s && off < s.e) return [s, i]; }
    return [null, 0];
  };
  const fileCells = f.ghost ? 0 : Math.ceil(f.size / CELL);
  const junkStart = fate && fate.junk ? fate.synced + fate.kept : Infinity;
  for (let c = 0; c < cells; c++) {
    const x = (c % per) * PITCH, y = Math.floor(c / per) * PITCH;
    const off = c * CELL;
    if (c >= fileCells) {
      // Bytes the process wrote that the disk did not keep.
      g.strokeStyle = 'rgba(240,165,48,.75)';
      g.setLineDash([2, 2]);
      g.strokeRect(x + 0.5, y + 0.5, BOX - 1, BOX - 1);
      g.setLineDash([]);
      continue;
    }
    const [seg, si] = segAt(off);
    const kind = seg ? seg.k : 'text';
    if (off >= junkStart || kind === 'torn' || kind === 'bad') {
      noise(g, x, y, off >= junkStart);
      continue;
    }
    if (off + CELL > f.synced && !crash) {
      g.fillStyle = '#f0a530';
      g.fillRect(x, y, BOX, BOX);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(x + 1, y + 1, 2, 2);
      continue;
    }
    const pal = COLORS[kind] || COLORS.text;
    g.fillStyle = pal[si % 2];
    if (seg && kind === 'rec' && off < seg.s + 8) g.fillStyle = off < seg.s + 4 ? '#7fb6d9' : '#a99bd6';
    g.fillRect(x, y, BOX, BOX);
    if (fate && off >= fate.synced && off < fate.synced + fate.kept) { g.fillStyle = '#f0a530'; g.fillRect(x, y + BOX - 2, BOX, 2); }
  }
  if (before && !row.animated && !reduced.matches && crash && lostBytes > 0) flashLoss(row, before);
}

function noise(g, x, y, junk) {
  g.fillStyle = junk ? '#e5462a' : '#9a2f1a';
  g.fillRect(x, y, BOX, BOX);
  g.fillStyle = junk ? '#ffd0c4' : '#f07a5e';
  for (let i = 0; i < 5; i++) g.fillRect(x + ((x * 7 + y * 3 + i * 5) % 7), y + ((x + y * 5 + i * 3) % 7), 1, 1);
}

// A short flash where unsynced bytes drain away, once per cut.
function flashLoss(row, before) {
  row.animated = snap.crash.op_seq;
  row.btn.animate([{ boxShadow: 'inset 0 0 0 2px #f0a530' }, { boxShadow: 'inset 0 0 0 0 transparent' }], { duration: 900, easing: 'ease-out' });
}

// ---------- the tape of system calls ----------

function renderTape(s) {
  const items = [...(s.trace || []).slice(-10), ...(s.busy || []), ...(s.held || [])];
  const seen = new Set();
  const uniq = items.filter((o) => (seen.has(o.seq) ? false : (seen.add(o.seq), true))).sort((a, b) => a.seq - b.seq).slice(-12);
  ui.tape.innerHTML = uniq.map((o) => {
    const dur = o.state === 'running' ? delayFor(o.kind, s.speed) : 0;
    const what = o.kind === 'sync' ? 'fsync' : o.kind === 'syncdir' ? 'fsync dir' : o.kind;
    const detail = o.kind === 'write' ? `${o.name} +${o.bytes}B` : o.kind === 'rename' ? `${o.name} to ${o.new_name}` : o.kind === 'syncdir' ? '/data' : o.name;
    return `<li class="call ${esc(o.kind)} ${esc(o.state)}" style="--dur:${dur}ms" title="${esc(o.why)}"><span>${esc(what)}</span><small>${esc(detail)}</small></li>`;
  }).join('');
  const held = (s.held || [])[0];
  ui.stepper.hidden = !s.step_mode;
  if (s.step_mode) {
    ui.heldText.innerHTML = held
      ? `Next call #${fmt(held.seq)}: <b>${esc(held.kind === 'sync' ? 'fsync' : held.kind)} ${esc(held.name)}</b>. ${esc(held.why)}. Pull the plug now to cut before it.`
      : 'Waiting for the engine to make a call.';
    ui.bStep.disabled = !held;
  }
}

const DELAY = { write: 70, sync: 240, syncdir: 150, create: 50, rename: 60, remove: 30, open: 20, list: 20, mkdir: 10 };
function delayFor(kind, speed) { return Math.round((DELAY[kind] || 20) / (speed || 1)); }

// ---------- the receipt ----------

const STATUS = {
  waiting: 'waiting', ok: 'OK', cut: 'no answer', kept: 'KEPT', landed: 'LANDED', gone: 'gone', LOST: 'LOST',
};
function renderReceipt(s) {
  const lines = (s.writes || []).slice(-24);
  ui.receipt.innerHTML = lines.map((w) => {
    const kv = w.delete ? `del ${w.key}` : `${w.key} = ${w.value}`;
    const title = {
      waiting: 'Sent; the database has not answered yet (waiting for fsync).',
      ok: 'The database answered OK: it promises this write survives.',
      cut: 'The power went before an answer. The write may or may not be on disk; either is allowed.',
      kept: 'After recovery, the key holds this acknowledged value (or a later one).',
      landed: 'Never acknowledged, but it reached the disk anyway. Allowed.',
      gone: 'Never acknowledged and not on disk. Allowed: nobody was told OK.',
      LOST: 'Acknowledged, then missing after recovery. The promise is broken.',
    }[w.status] || '';
    return `<li class="wr" title="${esc(title)}"><span class="who">${esc(w.client)}</span><span class="kv">${esc(kv)}</span><span class="st ${esc(w.status)}">${esc(STATUS[w.status] || w.status)}</span></li>`;
  }).join('');
}

function renderDeck(s) {
  ui.tStream.setAttribute('aria-checked', String(!!s.stream));
  $('.sw-txt', ui.tStream).textContent = s.stream ? 'writing' : 'paused';
  ui.tStep.setAttribute('aria-checked', String(!!s.step_mode));
  $('.sw-txt', ui.tStep).textContent = s.step_mode ? 'on' : 'off';
  if (document.activeElement?.parentElement !== ui.speed) pickSeg(ui.speed, String(s.speed));
  if (document.activeElement?.parentElement !== ui.mood) pickSeg(ui.mood, s.mood);
}

// ---------- after the cut, after recovery ----------

function renderCrashAndRecovery(s) {
  if (s.crash && s.crash.op_seq !== lastCrashSeq && s.phase !== 'on') {
    lastCrashSeq = s.crash.op_seq;
    const c = s.crash;
    if (window.Slowly) Slowly.state('broken', `Power cut at system call ${c.op_seq}. ${c.acked} acknowledged writes to check, ${c.in_flight} with no answer.`);
    ui.stamp.hidden = false;
    ui.stamp.className = 'stamp broken';
    ui.stamp.innerHTML = `Power cut<small>${fmt(c.acked)} OKs to check, ${fmt(c.in_flight)} unanswered</small>`;
    for (const row of fileRows.values()) row.animated = 0;
  }
  const r = s.recovery;
  const key = r ? JSON.stringify([r.ok, r.duration_ms, r.check && r.check.acked_writes, s.tally.recoveries, s.tally.failed_opens]) : '';
  if (r && key !== lastRecoveryKey && (s.phase === 'on' || s.phase === 'failed')) {
    lastRecoveryKey = key;
    const lost = r.ok ? (r.check.failures || []).length + (r.verify_error ? 1 : 0) : 0;
    const held = r.ok && lost === 0;
    ui.stamp.hidden = false;
    ui.stamp.className = 'stamp ' + (held ? 'held' : 'broken');
    if (!r.ok) ui.stamp.innerHTML = `Would not start<small>${esc(shorten(r.error, 90))}</small>`;
    else if (held) ui.stamp.innerHTML = `Held<small>${fmt(r.check.acked_writes)} OKs checked, all there</small>`;
    else ui.stamp.innerHTML = `Lost ${lost}<small>${fmt(r.check.acked_writes)} OKs checked</small>`;
    if (window.Slowly) {
      if (held) Slowly.state('held', `Recovered. All ${r.check.acked_writes} acknowledged writes are there.`);
      else Slowly.state('broken', r.ok ? `Recovered, but ${lost} acknowledged writes are wrong or missing.` : 'The database would not open: ' + r.error);
    }
    sound(held ? 'held' : 'lost');
    renderRecovery(r);
  }
  if (s.phase === 'booting') ui.stamp.hidden = true;
}

function shorten(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }

function renderRecovery(r) {
  ui.recovery.hidden = false;
  if (!r.ok) {
    ui.recBody.innerHTML = `<p><b>Open refused to start.</b> Recovery found something a power cut alone cannot explain, so it stopped rather than guess. With the real engine this does not happen; with a broken build, it is the harness catching the bug.</p><dl><dt>error</dt><dd>${esc(r.error)}</dd><dt>took</dt><dd>${r.duration_ms.toFixed(1)} ms of simulated disk time</dd></dl>`;
    return;
  }
  const st = r.stats, c = r.check;
  const fails = (c.failures || []).map((f) => `<li><code>${esc(f.key)}</code>: want ${esc(f.want)}, got ${esc(f.got)} (${esc(f.note)})</li>`).join('');
  ui.recBody.innerHTML = `<dl>
    <dt>replayed</dt><dd>${fmt(st.Records)} log records (${fmt(st.Ops)} writes) from ${st.LogsReplayed} log${st.LogsReplayed === 1 ? '' : 's'}</dd>
    <dt>skipped</dt><dd>${st.TornBytes ? `${fmt(st.TornBytes)} torn bytes: ${esc(st.TornReason)}` : 'nothing, the newest log ended cleanly'}</dd>
    <dt>checked</dt><dd>${fmt(c.acked_writes)} acknowledged writes across ${fmt(c.keys_checked)} keys; ${fmt(c.in_flight)} had no answer, ${fmt(c.landed)} of those landed anyway</dd>
    <dt>tables</dt><dd>${fmt(r.verify_entries)} entries re-checksummed${r.verify_error ? ', FAILED: ' + esc(r.verify_error) : ''}</dd>
    <dt>took</dt><dd>${r.duration_ms.toFixed(0)} ms, most of it the slowed-down disk</dd>
  </dl>${fails ? `<p><b>Broken promises:</b></p><ul>${fails}</ul>` : ''}`;
}

// ---------- the count ----------

function renderTally(s) {
  tallies[buildId] = s.tally;
  const sum = (pred) => Object.entries(tallies).filter(([id]) => pred(id)).reduce((a, [, t]) => {
    for (const k in t) a[k] = (a[k] || 0) + t[k];
    return a;
  }, {});
  const real = sum((id) => id === 'correct');
  const broken = sum((id) => id !== 'correct');
  let t = real.pulls
    ? `This session, real engine: ${fmt(real.pulls)} plug pull${real.pulls === 1 ? '' : 's'}${real.recovery_pulls ? ` (${real.recovery_pulls} during recovery)` : ''}, ${fmt(real.acked_checked)} acknowledged writes checked after ${fmt(real.recoveries)} recover${real.recoveries === 1 ? "y" : "ies"}, ${fmt(real.lost)} lost.`
    : 'This session, real engine: no plug pulled yet.';
  if (broken.pulls) t += ` Broken builds: ${fmt(broken.pulls)} pull${broken.pulls === 1 ? "" : "s"}, ${fmt(broken.lost)} lost writes and ${fmt(broken.failed_opens)} refused starts.`;
  const runs = harnessRuns.filter((h) => !h.running);
  if (runs.length) {
    const realRuns = runs.filter((h) => h.build === 'correct');
    const rr = realRuns.reduce((a, h) => a + (h.report?.iterations || 0), 0);
    const ra = realRuns.reduce((a, h) => a + (h.report?.acked_writes || 0), 0);
    const caught = runs.filter((h) => h.build !== 'correct' && h.error).length;
    if (rr) t += ` Harness here, real engine: ${fmt(rr)} power cuts, ${fmt(ra)} acknowledged writes checked, ${realRuns.filter((h) => h.error).length} failures.`;
    if (caught) t += ` Harness here caught ${caught} broken build${caught === 1 ? '' : 's'}.`;
  }
  ui.tallyLive.textContent = t;
}

function renderRecorded() {
  if (!results) return;
  const k = results.sigkill, p = results.powerloss;
  const caught = results.mutations.filter((m) => m.result === 'caught').length;
  ui.tallyRec.textContent = `SIGKILL of a real process on Linux: ${fmt(k.rounds)} kills, ${fmt(k.acked_writes)} acknowledged writes checked, ${fmt(k.failures)} lost. Simulated power loss: ${fmt(p.iterations)} cuts (plus ${fmt(p.crashes_during_recovery)} during recovery), ${fmt(p.acked_writes)} checked, ${fmt(p.failures)} lost. Deliberately broken builds caught: ${caught} of ${results.mutations.length}.`;
}

// ---------- the byte inspector ----------

function openInspector(name, scroll) {
  selected = name;
  send({ cmd: 'inspect', name });
  for (const row of fileRows.values()) row.btn.setAttribute('aria-current', String(row.f.name === name && row.f.live));
  if (scroll) $('#inspector').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
}

function b64(s) { const bin = atob(s || ''); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
const hx = (n, w = 2) => n.toString(16).padStart(w, '0');

function renderInspector(d) {
  if (!d) { ui.inspBody.innerHTML = '<p>That file is no longer on the disk. Recovery replays old logs into a table, then deletes them.</p>'; return; }
  const data = b64(d.data);
  const rep = d.report || {};
  const cls = new Array(data.length).fill('');
  const log = rep.log, table = rep.table;
  if (log) {
    for (const r of log.records) {
      for (let i = r.offset; i < r.offset + 8 + r.length && i < data.length; i++) cls[i] = i < r.offset + 4 ? 'crc' : i < r.offset + 8 ? 'len' : 'pay';
    }
    if (log.tail) for (let i = log.tail.offset; i < data.length; i++) cls[i] = 'torn';
  } else if (table) {
    const map = { data: 'blk', index: 'idx', bloom: 'blm', footer: 'ftr' };
    for (const g of table.layout.regions || []) for (let i = g.offset; i < g.offset + g.length && i < data.length; i++) cls[i] = g.ok ? map[g.kind] : 'bad';
    if (!(table.layout.regions || []).length) cls.fill('bad');
  } else cls.fill('txt');
  const f = d.fate;
  if (f && f.junk) for (let i = f.synced + f.kept; i < f.synced + f.kept + f.junk && i < data.length; i++) cls[i] = 'junk';
  let firstMark = -1;
  const rows = [];
  for (let off = 0; off < data.length; off += 16) {
    let h = '', a = '';
    for (let i = off; i < off + 16; i++) {
      if (i >= data.length) { h += '   '; continue; }
      const c = cls[i] + (i >= d.synced && !f ? ' uns' : '');
      if ((cls[i] === 'torn' || cls[i] === 'junk') && firstMark < 0) firstMark = off;
      h += `<b class="${c}">${hx(data[i])}</b> `;
      const ch = data[i];
      a += ch >= 32 && ch < 127 ? esc(String.fromCharCode(ch)) : '.';
    }
    rows.push(`<div class="row" data-off="${off}"><span class="off">${hx(off, 6)}</span>  ${h} ${a}</div>`);
  }
  const more = d.total > data.length ? `<div class="row off">... ${fmt(d.total - data.length)} more bytes not shown</div>` : '';
  let side = `<h3>${esc(d.name)}</h3><p>${esc(rep.note || '')}</p>`;
  if (log && log.tail) side += tornExplain(log.tail, data, f, log.newest);
  if (log) {
    side += `<p>${fmt(log.records.length)} intact records, ${fmt(log.ops)} writes. Each is <span class="crc">checksum</span> (4 bytes) then <span class="len">length</span> (4 bytes) then the batch.</p>`;
    side += '<ol class="recs">' + log.records.slice(-60).map((r) => `<li><span>@${r.offset}</span><span>crc ${hx(r.crc, 8)}</span><span class="ops">${esc((r.ops || []).map((o) => o.op === 'del' ? 'del ' + o.key : o.key + '=' + o.value).join(', '))}</span></li>`).join('') + '</ol>';
  } else if (table) {
    const L = table.layout;
    side += `<p>${L.problem ? '<b>' + esc(L.problem) + '</b>' : `A sorted table: ${fmt(L.entries)} entries in ${(L.regions || []).filter((g) => g.kind === 'data').length} checksummed data blocks, then an index, a bloom filter and a footer. Every block is checked on every read.`}</p>`;
    side += '<ol class="recs">' + (L.regions || []).map((g) => `<li><span>@${g.offset}</span><span>${esc(g.kind)}</span><span class="ops">${g.length} bytes, ${g.ok ? 'checksum ok' : 'BAD: ' + esc(g.problem)}${g.kind === 'data' ? `, ${g.entries} entries` : ''}</span></li>`).join('') + '</ol>';
  } else if (d.name === 'MANIFEST' || d.name === 'MANIFEST.tmp') {
    side += '<p>The manifest is a checksummed header line, then JSON listing the live tables by level and the oldest log that still matters. It is replaced whole: written to MANIFEST.tmp, fsynced, renamed over, then the directory is fsynced.</p>';
  }
  if (!f && d.synced < d.total) side += `<p>The last ${fmt(d.total - d.synced)} bytes, underlined, are written but not fsynced: in this model they live in the page cache and may not survive a cut.</p>`;
  ui.inspBody.innerHTML = `<div class="insp-grid"><div class="hex" id="hex" tabindex="0" aria-label="Hex dump of ${esc(d.name)}">${rows.join('')}${more}</div><div class="insp-side">${side}</div></div>`;
  ui.inspHint.hidden = true;
  if (firstMark >= 0) { const r = $(`.row[data-off="${firstMark}"]`); if (r) $('#hex').scrollTop = r.offsetTop - 40; }
}

function tornExplain(t, data, fate, newest) {
  const hdr = (o) => data.slice(o, o + 4);
  const le = (o) => (data[o] | data[o + 1] << 8 | data[o + 2] << 16 | data[o + 3] << 24) >>> 0;
  let rows = `<dt>starts at</dt><dd>byte ${t.offset} (${t.have} bytes to the end)</dd>`;
  if (t.have >= 4) rows += `<dt>stored checksum</dt><dd>${[...hdr(t.offset)].map((b) => hx(b)).join(' ')} = ${hx(t.stored_crc, 8)}</dd>`;
  if (t.have >= 8) rows += `<dt>length field</dt><dd>${[...hdr(t.offset + 4)].map((b) => hx(b)).join(' ')} = ${fmt(le(t.offset + 4))} bytes</dd>`;
  if (t.has_crc) rows += `<dt>CRC-32C on disk</dt><dd>${hx(t.computed_crc, 8)}, does not match</dd>`;
  if (fate) rows += `<dt>what the cut did</dt><dd>${fate.unsynced} bytes were not fsynced: ${fate.kept} reached the disk, ${fate.junk ? fate.junk + ' bytes of garbage followed' : 'the rest did not'}</dd>`;
  const verdict = newest
    ? 'Recovery reads up to here and stops. Nobody was told OK for these bytes: the engine answers only after fsync, and in this model fsynced bytes are never torn.'
    : 'This log is not the newest one recovery would replay, so damage here cannot be a crash. Open refuses to start rather than drop the writes after it.';
  return `<div class="why"><p><b>Torn record, ${esc(t.cause.replace('-', ' '))}.</b> ${esc(t.explain)}</p><p>${verdict}</p><dl>${rows}</dl></div>`;
}

// ---------- broken builds ----------

const HINTS = {
  m1: 'Set the disk to "all lost" and pull any time after a few OKs. Every write acknowledged since the last flush was never fsynced, so it goes.',
  m2: 'Set "all lost", turn on one call at a time, and pull right after a create 0000NN.log. The new log\'s name is not durable, so its acknowledged writes vanish with it.',
  m3: 'Set "all lost" and pull just after a flush writes a new .sst. The manifest names a table whose bytes never reached the disk, and recovery refuses to open it.',
  m4: 'Use the random disk. Step to the MANIFEST.tmp rename after a flush and pull before the directory fsync: sometimes the rename survives and the new table\'s name does not. CI needed 409 rounds.',
  m5: 'Set "all lost" and pull any time after a flush or compaction. The new manifest was renamed into place but its bytes were never fsynced.',
  m6: 'Use the random disk and pull right after a compaction swaps the manifest in, before the next directory fsync. A delete of an old table can survive while the rename that stopped needing it does not.',
  m7: 'Set "all kept", step through a flush, and pull right after a remove 0000NN.log and before the MANIFEST.tmp rename. The log is gone but the manifest still points to it.',
  m8: 'First get a torn log tail (disk "torn"). Then push the plug in with one call at a time on, and pull after recovery creates its new log but before the manifest rename. The next recovery finds a torn log that is no longer the newest.',
};

let pickedBuild = null; // the build shown in the detail pane

function renderBuilds() {
  const cur = buildsInfo.builds.find((b) => b.id === buildId);
  ui.curBuild.textContent = buildId === 'correct'
    ? 'Loaded now: the real engine, unchanged.'
    : `Loaded now: broken build ${buildId.toUpperCase()}, "${cur ? cur.name : ''}". Everything on the bench above runs this build.`;
  if (!pickedBuild) pickedBuild = buildId === 'correct' ? 'm1' : buildId;
  const order = buildsInfo.builds.filter((b) => b.id !== 'correct').concat(buildsInfo.builds.filter((b) => b.id === 'correct'));
  ui.buildList.innerHTML = order.map((b) => {
    const label = b.id === 'correct' ? 'The real engine, no patch' : b.name;
    const tag = b.id === 'correct' ? 'OK' : b.id.toUpperCase();
    const state = b.id === buildId ? '<span class="b-on">loaded</span>' : '';
    return `<li><button type="button" class="b-row" data-pick="${esc(b.id)}" aria-pressed="${b.id === pickedBuild}">` +
      `<span class="b-id">${esc(tag)}</span><span class="b-name">${esc(label)}</span>${state}</button></li>`;
  }).join('');
  renderBuildDetail();
}

function renderBuildDetail() {
  const b = buildsInfo.builds.find((x) => x.id === pickedBuild);
  if (!b) { ui.buildDetail.innerHTML = ''; return; }
  const loaded = b.id === buildId;
  const btn = `<button type="button" class="key" data-build="${esc(b.id)}" ${loaded ? 'disabled' : ''}>${loaded ? 'Loaded on the bench' : b.id === 'correct' ? 'Back to the real engine' : 'Load this build'}</button>`;
  if (b.id === 'correct') {
    ui.buildDetail.innerHTML = `<h3>The real engine</h3><p class="hint">No patch. Every cut, at any call, with any disk behaviour, should end in Held.</p>` +
      `<div class="build-foot"><span>${fmt(Math.round(b.gz_bytes / 1024))} KB download</span>${btn}</div>`;
    return;
  }
  const p = b.patch;
  const diff = p.old.split('\n').filter((l) => l !== '').map((l) => `<span class="del">- ${esc(l.replace(/\t/g, '  '))}</span>`).join('\n') + '\n' +
    p.new.split('\n').filter((l) => l !== '').map((l) => `<span class="add">+ ${esc(l.replace(/\t/g, '  '))}</span>`).join('\n');
  const rec = (results ? results.mutations : []).find((m) => m.name === b.name);
  ui.buildDetail.innerHTML = `<h3>${esc(b.id.toUpperCase())}: ${esc(b.name)}</h3>
    <pre class="diff" aria-label="Patch to ${esc(p.path)}">${esc(p.path)}\n${diff}</pre>
    <p class="hint"><b>How to catch it by hand.</b> ${esc(HINTS[b.id] || '')}</p>
    ${rec ? `<p class="rec"><slowly-tag kind="recorded"></slowly-tag> In CI: ${esc(rec.result)}, ${esc(shorten(rec.detail.replace(/^powerloss_test\.go:\d+: /, ''), 170))}</p>` : ''}
    <div class="build-foot"><span>${fmt(Math.round(b.gz_bytes / 1024))} KB download</span>${btn}</div>`;
}

ui.buildList.addEventListener('click', (e) => {
  const r = e.target.closest('button[data-pick]');
  if (!r) return;
  pickedBuild = r.dataset.pick;
  for (const x of ui.buildList.querySelectorAll('button[data-pick]')) x.setAttribute('aria-pressed', String(x === r));
  renderBuildDetail();
});
ui.buildDetail.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-build]');
  if (!b) return;
  startBuild(b.dataset.build);
  $('#bench').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' });
});

// ---------- the harness, in its own worker ----------

ui.hRun.addEventListener('click', () => {
  if (harnessWorker) return;
  const rounds = Number($('button[aria-checked=true]', ui.hRounds).dataset.v);
  const b = buildsInfo.builds.find((x) => x.id === buildId);
  const seed = Math.floor(Math.random() * 1e9);
  const run = { build: buildId, rounds, seed, running: true, started: performance.now() };
  harnessRuns.push(run);
  ui.hRun.disabled = true;
  ui.hOut.innerHTML = `<p>Running ${fmt(rounds)} rounds against ${buildId === 'correct' ? 'the real engine' : 'build ' + esc(buildId.toUpperCase())}, seed ${seed}. A round is a full write, cut, reboot, recover and check cycle.</p>`;
  harnessWorker = new Worker('worker.js');
  harnessWorker.onmessage = (e) => {
    const { kind, json } = e.data;
    if (kind !== 'harness' && kind !== 'fatal') return;
    const d = JSON.parse(json);
    harnessWorker.terminate(); harnessWorker = null;
    ui.hRun.disabled = false;
    run.running = false;
    if (kind === 'fatal') { ui.hOut.innerHTML = `<p class="fatal">${esc(d.error)}</p>`; return; }
    run.report = d.report; run.error = d.error; run.seconds = d.seconds;
    const r = d.report;
    const head = d.error
      ? `<p><slowly-tag kind="live"></slowly-tag> <b>Caught after ${fmt(r.iterations + 1)} rounds</b> (${d.seconds.toFixed(1)} s):</p><pre>${esc(d.error)}</pre>`
      : `<p><slowly-tag kind="live"></slowly-tag> <b>${fmt(r.iterations)} power cuts, ${fmt(r.acked_writes)} acknowledged writes checked, none lost</b> (${d.seconds.toFixed(1)} s). ${fmt(r.crashes_during_recovery)} cuts landed during recovery; unsynced tails were dropped ${fmt(r.dropped_tails)} times, cut short ${fmt(r.partial_tails)} and torn ${fmt(r.torn_tails)}; ${fmt(r.flushes)} flushes and ${fmt(r.compactions)} compactions ran.</p>`;
    ui.hOut.innerHTML = head + (buildId !== 'correct' && !d.error ? '<p>This broken build survived these rounds. Some bugs need a rare cut: CI runs 1500.</p>' : '');
    if (snap) renderTally(snap);
  };
  harnessWorker.postMessage({ type: 'load', url: b ? b.file : 'wasm/correct.wasm.gz' });
  harnessWorker.postMessage({ cmd: 'harness', n: rounds, seed });
});

// ---------- sound, off until asked ----------

let audio = null;
const soundBtn = $('#sound');
soundBtn.addEventListener('click', () => {
  const on = soundBtn.getAttribute('aria-pressed') !== 'true';
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.textContent = on ? 'Sound on' : 'Sound off';
  if (on && !audio) audio = new (window.AudioContext || window.webkitAudioContext)();
});
function sound(kind) {
  if (!audio || soundBtn.getAttribute('aria-pressed') !== 'true') return;
  const t = audio.currentTime;
  const click = () => {
    const n = audio.createBuffer(1, audio.sampleRate * 0.03, audio.sampleRate);
    const ch = n.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 4);
    const src = audio.createBufferSource(); src.buffer = n;
    const g = audio.createGain(); g.gain.value = 0.5;
    src.connect(g).connect(audio.destination); src.start(t);
  };
  const tone = (f0, f1, dur, vol, type = 'sawtooth') => {
    const o = audio.createOscillator(), g = audio.createGain(), lp = audio.createBiquadFilter();
    o.type = type; lp.type = 'lowpass'; lp.frequency.value = 900;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
  };
  if (kind === 'pull') { click(); tone(180, 30, 1.4, 0.08); }
  if (kind === 'in') { click(); tone(40, 170, 0.8, 0.05); }
  if (kind === 'held') tone(660, 660, 0.25, 0.04, 'sine');
  if (kind === 'lost') tone(220, 110, 0.5, 0.06, 'square');
}

// ---------- theme ----------

const themeBtn = $('#theme');
function currentTheme() {
  return document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function syncThemeBtn() { themeBtn.textContent = currentTheme() === 'dark' ? 'Light bench' : 'Dark bench'; }
themeBtn.addEventListener('click', () => {
  document.documentElement.dataset.theme = currentTheme() === 'dark' ? 'light' : 'dark';
  for (const p of $$('slowly-plate, slowly-break')) p.setAttribute('theme', document.documentElement.dataset.theme);
  syncThemeBtn();
});
const qs = new URLSearchParams(location.search);
if (qs.get('theme') === 'dark' || qs.get('theme') === 'light') {
  document.documentElement.dataset.theme = qs.get('theme');
  customElements.whenDefined('slowly-plate').then(() => { for (const p of $$('slowly-plate, slowly-break')) p.setAttribute('theme', qs.get('theme')); });
}
syncThemeBtn();

// ---------- start ----------

(async function main() {
  try {
    const [b, r] = await Promise.all([fetch('data/builds.json').then((x) => x.json()), fetch('data/results.json').then((x) => x.json())]);
    buildsInfo = b; results = r;
  } catch (err) {
    ui.tallyRec.textContent = 'Recorded results could not be loaded.';
  }
  renderRecorded();
  const want = qs.get('build');
  startBuild(buildsInfo.builds.some((x) => x.id === want) ? want : 'correct');
  drawCord();
})();
