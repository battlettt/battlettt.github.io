"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s), NS = "http://www.w3.org/2000/svg";
  const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
  const CLS = ["P", "N", "B", "R", "Q", "K", "P", "N", "B", "R", "Q", "K", "hand", "corner"];
  const LANES = [ // key, name, hint, unit decimals
    ["line", "Line height", "average rank of the units", 1], ["space", "Space", "far-half squares attacked", 0], ["centre", "Centre control", "attacks and units on 4 squares", 0],
    ["width", "Back-rank width", "files held on the home rank", 0], ["mobility", "Mobility", "squares the pieces can reach", 0], ["pressure", "King pressure", "attacks on the enemy king zone", 0],
    ["material", "Material", "points on the board", 0], ["dist", "Distance covered", "squares travelled so far", 0], ["tempo", "Move tempo", "seconds between moves", 1], ["eval", "Engine swing", "pawns, positive is White", 1]];
  const video = $("#video"), cv = $("#boxes"), seek = $("#seek"), lanes = $(".lanes");
  let D, icons, i = -1, mode = "beam", playing = false, fake = false, t0 = 0, f0 = 0, boardShown = "", token = 0;
  const cache = {};

  const at = (arr, v) => { let a = 0, b = arr.length - 1; while (a < b) { const m = (a + b + 1) >> 1; arr[m] <= v ? a = m : b = m - 1; } return a; };
  const nMoves = f => { let n = 0; while (n < D.moves.length && D.moves[n].f <= f) n++; return n; };

  const getJson = async u => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };

  async function load(key) {
    const my = ++token;
    pause();
    if (!cache[key]) cache[key] = await getJson(`data/${key}.json`);
    icons = icons || await getJson("data/icons.json");
    if (my !== token) return;
    D = cache[key]; fake = false;
    video.poster = `data/${key}.jpg`; video.src = `data/${key}.mp4`; video.load();
    cv.width = D.w; cv.height = D.h; seek.max = D.n - 1; seek.value = 0;
    $("#pgn").href = `data/${key}.pgn`;
    buildMoves(); drawLanes(); i = -1; boardShown = ""; show(D.key === "opera" ? Math.min(D.n - 1, (D.moves[17] || D.moves[0]).f + 6) : 20, true);
    $("#player").hidden = false;
  }

  /* ---- board ---- */
  const board = $("#board"), sq = (q) => [q % 8 * 100, (7 - (q >> 3)) * 100];
  for (let q = 0; q < 64; q++) { const [x, y] = sq(q); el("rect", { x, y, width: 100, height: 100, class: (q + (q >> 3)) % 2 ? "l" : "d" }, board); }
  for (let k = 0; k < 8; k++) { el("text", { x: 92, y: 18, "text-anchor": "end", transform: `translate(${k * 100} 778)` }, board).textContent = "abcdefgh"[k]; el("text", { x: 5, y: k * 100 + 17 }, board).textContent = 8 - k; }
  const gl = el("g", {}, board), gp = el("g", {}, board), gb = el("g", {}, board);

  function drawBoard(s, truth, last) {
    const id = s + truth + last;
    if (id === boardShown) return;
    boardShown = id;
    gl.replaceChildren(); gb.replaceChildren();
    if (last) for (const u of [last.slice(0, 2), last.slice(2, 4)]) { const [x, y] = sq(u.charCodeAt(0) - 97 + 8 * (u[1] - 1)); el("rect", { x, y, width: 100, height: 100, class: "last" }, gl); }
    // keep an element per piece letter so a moved piece slides instead of blinking
    const pool = {};
    for (const e of [...gp.children]) (pool[e.dataset.c] = pool[e.dataset.c] || []).push(e);
    const want = [];
    for (let q = 0; q < 64; q++) if (s[q] !== ".") want.push([s[q], q]);
    const left = want.filter(([c, q]) => { const k = (pool[c] || []).findIndex(e => +e.dataset.q === q); if (k < 0) return true; pool[c].splice(k, 1); return false; });
    for (const [c, q] of left) {
      let e = (pool[c] || []).pop();
      if (!e) { e = el("g", { class: "pc" }, gp); e.dataset.c = c; el("path", { d: icons[c.toUpperCase()], class: c < "a" ? "wp" : "bp", transform: "" }, e); }
      const [x, y] = sq(q); e.dataset.q = q; e.style.transform = `translate(${x}px,${y}px)`;
    }
    for (const c in pool) pool[c].forEach(e => e.remove());
    for (let q = 0; q < 64; q++) if (s[q] !== truth[q]) { const [x, y] = sq(q); el("rect", { x: x + 5, y: y + 5, width: 90, height: 90, class: "bad" }, gb); }
  }
  function fen(s) {
    const r = [];
    for (let k = 7; k >= 0; k--) r.push(s.slice(k * 8, k * 8 + 8).replace(/\.+/g, m => m.length));
    return r.join("/");
  }

  /* ---- moves ---- */
  function buildMoves() {
    const ol = $("#moves"); ol.replaceChildren();
    D.moves.forEach((m, k) => {
      if (k % 2 === 0) { const li = document.createElement("li"), n = document.createElement("span"); n.textContent = k / 2 + 1; li.append(n); ol.append(li); }
      const b = document.createElement("button"); b.type = "button"; b.textContent = m.san; b.onclick = () => { pause(); show(Math.min(D.n - 1, m.f + 3), true); }; ol.lastChild.append(b); m.el = b;
    });
  }

  /* ---- lanes ---- */
  function series(key) { // -> steps of [frame, white, black]
    const k = D.keys.indexOf(key);
    if (k >= 0) { const T = D[mode]; return T.f.map((f, j) => [f, T.m[j][k], T.m[j][k + D.keys.length]]); }
    if (key === "dist") return [[0, 0, 0], ...D.moves.map(m => [m.f, ...m.dist])];
    if (key === "tempo") return D.moves.map((m, j) => [m.f, j % 2 ? null : m.secs, j % 2 ? m.secs : null]);
    if (!D.engine) return [];
    return D.engine.rows.map((r, j) => { const v = r.cp === null ? (r.mate === 0 ? (r.winner === "w" ? 10 : -10) : Math.sign(r.mate) * 10) : Math.max(-10, Math.min(10, r.cp / 100)); return [j ? D.moves[j - 1].f : 0, v, 0, r]; });
  }
  function drawLanes() {
    for (const L of LANES) {
      const box = $(`[data-lane=${L[0]}]`), svg = $("svg", box), S = series(L[0]); L.S = S;
      svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${D.n} 100`);
      const derived = D.keys.indexOf(L[0]) < 0;
      box.classList.toggle("off", mode === "raw" && derived);
      if (!S.length) continue;
      if (L[0] === "tempo") {
        const mx = Math.max(...S.map(s => s[1] ?? s[2]));
        el("line", { x1: 0, x2: D.n, y1: 50, y2: 50, class: "mid" }, svg);
        for (const [f, w, b] of S) { const h = 46 * (w ?? b) / mx; el("line", { x1: f, x2: f, y1: 50, y2: w === null ? 50 + h : 50 - h, class: w === null ? "tk" : "tw", style: "stroke-width:4" }, svg); }
        continue;
      }
      const all = S.flatMap(s => [s[1], s[2]]), one = L[0] === "eval";
      const lo = one ? -10 : Math.min(...all), hi = one ? 10 : Math.max(...all), y = v => (94 - 88 * (v - lo) / ((hi - lo) || 1)).toFixed(1);
      const path = c => S.map((s, j) => `${j ? `H${s[0]}V` : `M${s[0]} `}${y(s[c])}`).join("") + `H${D.n}`;
      for (const [cls, w] of [["aw", 1], ["ak", -1]]) { // ribbon shaded by whoever leads
        let d = ""; S.forEach((s, j) => { const x1 = j + 1 < S.length ? S[j + 1][0] : D.n; if ((s[1] - s[2]) * w > 0) d += `M${s[0]} ${y(s[1])}H${x1}V${y(s[2])}H${s[0]}Z`; });
        el("path", { d, class: cls }, svg);
      }
      if (one) el("line", { x1: 0, x2: D.n, y1: y(0), y2: y(0), class: "mid" }, svg); else el("path", { d: path(2), class: "tk" }, svg);
      el("path", { d: path(1), class: "tw" }, svg);
    }
  }
  function laneValues(f) {
    for (const L of LANES) {
      const v = $(`[data-lane=${L[0]}] .val`), S = L.S; if (!S || !S.length) { for (const c of v.children) c.textContent = "n/a"; continue; }
      if (L[0] === "tempo") { const past = S.filter(s => s[0] <= f), g = c => { const p = past.filter(s => s[c] !== null).pop(); return p ? p[c].toFixed(1) : "0.0"; }; v.children[0].textContent = g(1); v.children[1].textContent = g(2); continue; }
      const s = S[at(S.map(x => x[0]), f)];
      if (L[0] === "eval") { const r = s[3]; v.children[0].textContent = r.cp === null ? (r.mate === 0 ? "mate" : `mate in ${Math.abs(r.mate)}`) : (r.cp > 0 ? "+" : "") + (r.cp / 100).toFixed(1); continue; }
      v.children[0].textContent = s[1].toFixed(L[3]); v.children[1].textContent = s[2].toFixed(L[3]);
    }
  }

  /* ---- one frame ---- */
  function show(f, jump) {
    f = Math.max(0, Math.min(D.n - 1, f));
    if (jump && !fake) { const go = () => { video.currentTime = f / D.fps + .02; }; video.readyState ? go() : video.addEventListener("loadedmetadata", go, { once: true }); }
    if (jump) { f0 = f; t0 = performance.now(); }
    if (f === i) return;
    i = f; seek.value = f; lanes.style.setProperty("--p", f / (D.n - 1));
    const T = D[mode], s = T.b[at(T.f, f)], truth = D.truth.b[at(D.truth.f, f)], n = nMoves(f);
    drawBoard(s, truth, mode === "beam" && n ? D.moves[n - 1].uci : "");
    let wrong = 0; for (let q = 0; q < 64; q++) wrong += s[q] !== truth[q];
    let hands = 0; for (const h of D.hand) hands += h <= f; const hand = hands % 2 === 1;
    const tl = $("#truth"); tl.replaceChildren();
    if (wrong) { const b = document.createElement("b"); b.textContent = `${wrong} square${wrong > 1 ? "s" : ""} wrong`; tl.append(b, hand ? " while a hand is over the board" : " compared with the true position"); }
    else tl.textContent = "Every square matches the true position";
    $("#fen").textContent = fen(s);
    D.moves.forEach((m, k) => { m.el.className = k === n - 1 ? "now" : k >= n ? "todo" : ""; });
    if (n) { const e = D.moves[n - 1].el, c = $(".sheet .scroll"), y = e.parentNode.offsetTop; if (y < c.scrollTop || y > c.scrollTop + c.clientHeight - 40) c.scrollTop = y - c.clientHeight / 2; }
    const mm = x => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`; $("#clock").textContent = `${mm(f / D.fps)} / ${mm(D.n / D.fps)}`;
    seek.setAttribute("aria-valuetext", `${mm(f / D.fps)}, after ${n} moves`);
    laneValues(f); drawBoxes(f);
  }
  const A64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", n64 = c => A64.indexOf(c);
  function unpack(s) { // 10 characters per box: class, confidence, x0 y0 x1 y1 (two digits each)
    const out = [];
    for (let k = 0; k + 10 <= s.length; k += 10) {
      out.push(n64(s[k]), Math.round(n64(s[k + 1]) / 63 * 100));
      for (let j = 2; j < 10; j += 2) out.push(n64(s[k + j]) * 64 + n64(s[k + j + 1]));
    }
    return out;
  }
  function drawBoxes(f) {
    const g = cv.getContext("2d"), b = unpack(D.boxes[f] || ""); g.clearRect(0, 0, cv.width, cv.height);
    if (!$("#showboxes").checked) return;
    g.lineWidth = 2; g.font = "700 17px 'Barlow Condensed',sans-serif";
    for (let k = 0; k < b.length; k += 6) {
      const c = b[k], [x0, y0, x1, y1] = b.slice(k + 2, k + 6), col = c > 11 ? "#ff5a1f" : c < 6 ? "#ffffff" : "#0b120e";
      g.globalAlpha = .45 + .55 * b[k + 1] / 100; g.strokeStyle = col; g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      if (c === 13) continue;
      const t = CLS[c], w = g.measureText(t).width + 8; g.fillStyle = col; g.fillRect(x0 - 1, y0 - 17, w, 18); g.fillStyle = c > 11 || c < 6 ? "#0b120e" : "#fff"; g.fillText(t, x0 + 3, y0 - 3);
    }
    g.globalAlpha = 1;
  }

  /* ---- transport ---- */
  const now = () => fake ? f0 + (performance.now() - t0) / 1000 * D.fps * +$("#speed").value : video.currentTime * D.fps;
  function tick() { if (!playing) return; const f = Math.floor(now()); if (f >= D.n - 1 || (!fake && video.ended)) { show(D.n - 1); pause(); return; } show(f); requestAnimationFrame(tick); }
  function play() {
    if (i >= D.n - 2) show(0, true);
    playing = true; $("#play").textContent = "Pause"; t0 = performance.now(); f0 = i; video.playbackRate = +$("#speed").value;
    const p = fake ? null : video.play(); if (p) p.catch(e => { if (e.name !== "AbortError") fake = true; t0 = performance.now(); f0 = i; });
    requestAnimationFrame(tick);
  }
  function pause() { playing = false; $("#play").textContent = "Play"; video.pause(); }
  const step = d => { pause(); const n = nMoves(i), k = Math.max(0, Math.min(D.moves.length, n + d)); show(k ? Math.min(D.n - 1, D.moves[k - 1].f + 3) : 0, true); };
  $("#play").onclick = () => playing ? pause() : play();
  $("#prev").onclick = () => step(-1); $("#next").onclick = () => step(1);
  $("#speed").onchange = () => { video.playbackRate = +$("#speed").value; t0 = performance.now(); f0 = i; };
  $("#showboxes").onchange = () => drawBoxes(i);
  seek.oninput = () => { pause(); show(+seek.value, true); };
  video.addEventListener("error", () => { fake = true; });
  document.querySelectorAll("[name=reader]").forEach(r => r.onchange = () => { mode = r.value; boardShown = ""; drawLanes(); const f = i; i = -1; show(f); });
  document.querySelectorAll("[name=clip]").forEach(r => r.onchange = () => load(r.value).catch(fail));
  lanes.addEventListener("pointerdown", e => {
    const p = e.target.closest(".plot"); if (!p) return; pause();
    const go = v => { const r = p.getBoundingClientRect(); show(Math.round((v.clientX - r.left) / r.width * (D.n - 1)), true); };
    go(e); const up = () => { removeEventListener("pointermove", go); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
    addEventListener("pointermove", go); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });
  document.addEventListener("keydown", e => {
    if (!D || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    else if (e.key === " ") {
      if (e.target.tagName === "BUTTON") return;
      e.preventDefault();
      playing ? pause() : play();
    }
  });
  function fail() { $("#fallback").hidden = false; $("#player").hidden = true; document.documentElement.classList.remove("js"); video.controls = true; }
  window.boardsight = { seek: f => { pause(); show(f, true); }, state: () => ({ i, mode, playing, fake, n: D && D.n, t: video.currentTime }) };
  load("opera").then(() => { $("#fallback").hidden = true; }).catch(fail);
})();
