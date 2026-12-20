"use strict";
// Race-style replay. All numbers come from data/*.json, written by the Python pipeline.

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const state = { summary: null, evaluation: null, days: new Map(), date: null, lap: 0, timer: null, request: 0 };

const num = (v, digits = 1) => (v === null || v === undefined ? "n/a" : v.toFixed(digits));
const signed = (v, digits = 2) => {
  if (v === null) return "n/a";
  const shown = Number(v.toFixed(digits)) || 0;   // never print "-0.0"
  return (shown > 0 ? "+" : "") + shown.toFixed(digits);
};
const times = (v) => (v === null ? "n/a" : v.toFixed(v >= 10 ? 0 : 1) + "x");
const clockOf = (lap) => {
  const m = lap * state.summary.lap_minutes;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

async function getJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

function showStatus(text) {
  $("status").textContent = text;
  $("status").hidden = !text;
}

// ---------- small SVG helpers ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const svg = (w, h, body, label) =>
  `<svg viewBox="0 0 ${w} ${h}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${body}</svg>`;
const widthOf = (el) => Math.max(280, Math.round(el.clientWidth || 600));
const line = (x1, y1, x2, y2, stroke, extra = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" ${extra}/>`;
const text = (x, y, content, anchor = "start") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(content)}</text>`;

function path(values, x, y, upto) {
  let d = "", pen = "M";
  for (let i = 0; i <= upto; i++) {
    if (values[i] === null) { pen = "M"; continue; }
    d += `${pen}${x(i).toFixed(1)},${y(values[i]).toFixed(1)}`;
    pen = "L";
  }
  return d;
}

function niceStep(span) {
  const rough = span / 4;
  const mag = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((k) => k * mag).find((s) => s >= rough);
}

function hourAxis(x, y, width, total) {
  const every = width < 500 ? 6 : 3;
  let out = "";
  for (let h = 0; h <= 24; h += every) {
    const px = x((h / 24) * total);
    out += text(px, y, `${String(h).padStart(2, "0")}h`, h === 0 ? "start" : h === 24 ? "end" : "middle");
  }
  return out;
}

// Click or drag on a time chart to move the playhead.
function makeSeekable(el, left, right) {
  const seek = (event) => {
    const box = el.getBoundingClientRect();
    const scale = widthOf(el) / box.width;
    const share = ((event.clientX - box.left) * scale - left) / (widthOf(el) - left - right);
    setLap(Math.round(share * 287));
  };
  el.style.cursor = "crosshair";
  el.style.touchAction = "pan-y";
  el.addEventListener("pointerdown", (e) => { stop(); seek(e); });
  el.addEventListener("pointermove", (e) => { if (e.buttons & 1) seek(e); });
}

// ---------- charts ----------
const PAD = { left: 44, right: 10 };

function drawPrice(day) {
  const el = $("price-chart"), w = widthOf(el), h = w < 500 ? 230 : 310, top = 10, bottom = 20;
  const lap = state.lap;
  const all = day.btc.change_pct.concat(day.eth.change_pct).filter((v) => v !== null);
  const lo = Math.min(0, ...all), hi = Math.max(0, ...all);
  const x = (i) => PAD.left + (i / 287) * (w - PAD.left - PAD.right);
  const y = (v) => top + ((hi - v) / (hi - lo || 1)) * (h - top - bottom);
  let body = "";
  const step = niceStep(hi - lo || 1);
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    body += line(PAD.left, y(v), w - PAD.right, y(v), "var(--hair)") + text(PAD.left - 6, y(v) + 4, `${+v.toFixed(2)}%`, "end");
  }
  body += line(PAD.left, y(0), w - PAD.right, y(0), "var(--soft)", 'stroke-dasharray="3 3"');
  for (const f of day.flags) {
    if (f.start > lap) continue;
    const end = Math.min(f.end, lap + 1);
    body += `<rect x="${x(f.start)}" y="${top}" width="${Math.max(2, x(end) - x(f.start))}" height="${h - top - bottom}" fill="var(--extreme)" opacity=".14"/>`;
  }
  for (const e of day.events) {
    if (e.kind === "release") {
      body += line(x(e.lap), top, x(e.lap), h - bottom, "var(--eth)", 'stroke-width="1.5" stroke-dasharray="6 4"');
    } else if (e.kind === "burst" && e.lap <= lap && day.btc.change_pct[e.lap] !== null) {
      const series = e.text.startsWith("ETH") ? day.eth : day.btc;
      const py = y(series.change_pct[e.lap]);
      body += `<path d="M${x(e.lap)},${py - 5}l5,5l-5,5l-5,-5z" fill="var(--hot)" stroke="var(--ink)" stroke-width="1"/>`;
    }
  }
  // Faint full day behind, bold up to the playhead.
  for (const [series, colour] of [[day.eth, "var(--eth)"], [day.btc, "var(--btc)"]]) {
    body += `<path d="${path(series.change_pct, x, y, 287)}" fill="none" stroke="${colour}" stroke-width="1" opacity=".22"/>`;
    body += `<path d="${path(series.change_pct, x, y, lap)}" fill="none" stroke="${colour}" stroke-width="2.2" stroke-linejoin="round"/>`;
    const v = series.change_pct[lap];
    if (v !== null) body += `<circle cx="${x(lap)}" cy="${y(v)}" r="4" fill="${colour}"/>`;
  }
  body += line(x(lap), top, x(lap), h - bottom, "var(--ink)", 'stroke-width="1"') + hourAxis(x, h - 4, w, 287);
  el.innerHTML = svg(w, h, body,
    `Percent change since the day opened, up to ${clockOf(lap)} UTC: Bitcoin ${signed(day.btc.change_pct[lap])}%, Ether ${signed(day.eth.change_pct[lap])}%.`);
}

function drawStints(day) {
  const el = $("stint-chart"), w = widthOf(el), barHeight = 22, gap = 6;
  const x = (i) => PAD.left + (i / 288) * (w - PAD.left - PAD.right);
  const lap = state.lap;
  let body = "", words = [];
  ["btc", "eth"].forEach((key, row) => {
    const y = row * (barHeight + gap);
    body += text(PAD.left - 6, y + 15, key.toUpperCase(), "end");
    body += `<rect x="${x(0)}" y="${y}" width="${x(288) - x(0)}" height="${barHeight}" fill="var(--hair)" opacity=".5"/>`;
    for (const s of day[key].stints) {
      if (s.start > lap) break;
      const wide = x(Math.min(s.end, lap + 1)) - x(s.start);
      body += `<rect x="${x(s.start)}" y="${y}" width="${Math.max(1, wide - 1.5)}" height="${barHeight}" fill="var(--${s.regime})"><title>${key.toUpperCase()} ${clockOf(s.start)}: ${s.regime}, ${s.ratio}x normal</title></rect>`;
      const letter = { calm: "C", normal: "N", hot: "H", extreme: "X" }[s.regime];
      if (wide > 12) {
        const label = wide > 56 ? `${letter} ${s.ratio.toFixed(1)}x` : letter;
        body += `<text x="${x(s.start) + 4}" y="${y + 15}" style="fill:${s.regime === "hot" ? "#17160f" : "#fff"};font-weight:700">${label}</text>`;
      }
      if (s.start <= lap && lap < s.end) words.push(`${key.toUpperCase()} is in a ${s.regime} stint`);
    }
  });
  el.innerHTML = svg(w, 2 * barHeight + gap, body, words.join(". "));
}

function drawPace(day) {
  const el = $("pace-chart"), w = widthOf(el), h = 120, top = 8, bottom = 18, lap = state.lap;
  const hi = Math.max(2, ...day.btc.pace.filter((v) => v !== null), ...day.eth.pace);
  const x = (i) => PAD.left + (i / 287) * (w - PAD.left - PAD.right);
  const y = (v) => top + (1 - v / hi) * (h - top - bottom);
  const band = day.btc.normal_p10.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("") +
    day.btc.normal_p90.map((v, i) => [i, v]).reverse().map(([i, v]) => `L${x(i)},${y(Math.min(v, hi))}`).join("") + "Z";
  let body = `<path d="${band}" fill="var(--normal)" opacity=".2"/>`;
  const step = niceStep(hi);
  for (let v = 0; v <= hi; v += step) body += line(PAD.left, y(v), w - PAD.right, y(v), "var(--hair)") + text(PAD.left - 6, y(v) + 4, `${+v.toFixed(1)}x`, "end");
  body += line(PAD.left, y(1), w - PAD.right, y(1), "var(--ink)", 'stroke-dasharray="4 3"');
  for (const [series, colour] of [[day.eth, "var(--eth)"], [day.btc, "var(--btc)"]]) {
    body += `<path d="${path(series.pace, x, y, lap)}" fill="none" stroke="${colour}" stroke-width="2"/>`;
  }
  body += line(x(lap), top, x(lap), h - bottom, "var(--ink)") + hourAxis(x, h - 3, w, 287);
  el.innerHTML = svg(w, h, body, `Bitcoin has traded ${times(day.btc.pace[lap])} the normal volume by ${clockOf(lap)} UTC.`);
}

function drawLapTimes(day) {
  const el = $("lap-chart"), w = widthOf(el), h = 170, top = 8, bottom = 18;
  const laps = day.btc.volume_laps, now = (state.lap + 1) * state.summary.lap_minutes * 60;
  const x = (s) => PAD.left + (s / 86400) * (w - PAD.left - PAD.right);
  const lo = Math.log10(Math.max(1, Math.min(...laps.map((l) => l.lap_time_s)) * 0.8));
  const hi = Math.log10(Math.max(3600, ...laps.map((l) => l.lap_time_s)));
  const y = (s) => top + (1 - (Math.log10(Math.max(s, 1)) - lo) / (hi - lo)) * (h - top - bottom);
  let body = "";
  for (const [s, name] of [[10, "10s"], [60, "1 min"], [900, "15 min"], [3600, "1 h"]]) {
    if (Math.log10(s) < lo || Math.log10(s) > hi) continue;
    body += line(PAD.left, y(s), w - PAD.right, y(s), s === 900 ? "var(--ink)" : "var(--hair)", s === 900 ? 'stroke-dasharray="4 3"' : "") +
      text(PAD.left - 6, y(s) + 4, name, "end");
  }
  const done = laps.filter((l) => l.start_s + l.laps * l.lap_time_s <= now);
  const fastest = done.reduce((best, l) => (!best || l.lap_time_s < best.lap_time_s ? l : best), null);
  for (const l of done) {
    const wide = Math.max(1, x(l.start_s + l.laps * l.lap_time_s) - x(l.start_s) - 0.3);
    const colour = l === fastest ? "var(--ink)" : l.move_pct >= 0 ? "var(--eth)" : "var(--btc)";
    body += `<rect x="${x(l.start_s)}" y="${y(l.lap_time_s)}" width="${wide}" height="${h - bottom - y(l.lap_time_s)}" fill="${colour}"/>`;
  }
  body += line(x(now), top, x(now), h - bottom, "var(--ink)") + hourAxis((i) => x((i / 287) * 86400), h - 3, w, 287);
  const completed = done.reduce((sum, l) => sum + l.laps, 0);
  const summary = fastest
    ? `${completed} volume laps done by ${clockOf(state.lap + 1 > 287 ? 288 : state.lap + 1)}. Fastest so far: ${fastest.lap_time_s} s.`
    : "No volume lap completed yet.";
  $("lap-summary").textContent = summary;
  el.innerHTML = svg(w, h, body, summary + " Teal bars are laps where price rose, orange where it fell.");
}

// ---------- panels ----------
function drawTower() {
  const lap = state.lap;
  const rows = state.summary.days
    .map((d) => ({ date: d.date, pace: d.pace[lap], change: d.change_pct[lap] }))
    .sort((a, b) => b.pace - a.pace);
  const tower = $("tower");
  if (!tower.children.length) {
    tower.innerHTML = '<div class="head" aria-hidden="true"><span>Pos</span><span>Day</span><span>Pace</span><span>Gap</span><span>BTC</span></div>';
    for (const d of state.summary.days) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "row";
      b.dataset.date = d.date;
      b.addEventListener("click", () => selectDay(d.date, state.lap));
      tower.appendChild(b);
    }
  }
  const before = new Map([...tower.querySelectorAll("button")].map((b) => [b, b.offsetTop]));
  const focused = document.activeElement;
  const leader = rows[0].pace;
  rows.forEach((r, i) => {
    const b = tower.querySelector(`[data-date="${r.date}"]`);
    const gap = i === 0 ? "leader" : "-" + (leader - r.pace).toFixed(2);
    b.innerHTML = `<span class="pos">${i + 1}</span><span>${r.date}</span><span>${r.pace.toFixed(2)}x</span><span>${gap}</span><span>${signed(r.change, 1)}%</span>`;
    b.setAttribute("aria-current", String(r.date === state.date));
    b.setAttribute("aria-label", `Position ${i + 1}, ${r.date}, volume pace ${r.pace.toFixed(2)} times normal, Bitcoin ${signed(r.change, 1)} percent`);
    tower.appendChild(b);
  });
  if (focused && tower.contains(focused)) focused.focus({ preventScroll: true });
  if (!reducedMotion.matches) {   // slide rows from their old position to the new one
    for (const [b, oldTop] of before) {
      const move = oldTop - b.offsetTop;
      if (move && b.animate) b.animate([{ transform: `translateY(${move}px)` }, { transform: "none" }], { duration: 250, easing: "ease-out" });
    }
  }
}

function ofiCell(v) {
  if (v === null) return "n/a";
  const half = Math.min(Math.abs(v), 1) * 50;
  return `${signed(v)}<span class="ofi"><i style="left:${v >= 0 ? 50 : 50 - half}%;width:${half}%"></i></span>`;
}

function drawDuel(day) {
  const lap = state.lap;
  const row = (name, fn) => `<tr><th scope="row">${name}</th><td>${fn(day.btc)}</td><td>${fn(day.eth)}</td></tr>`;
  const gap = day.eth.change_pct[lap] !== null && day.btc.change_pct[lap] !== null ? day.eth.change_pct[lap] - day.btc.change_pct[lap] : null;
  $("duel").innerHTML = `<table class="duel"><thead><tr><th scope="col">Measure</th><th scope="col" class="btc">BTC</th><th scope="col" class="eth">ETH</th></tr></thead><tbody>
    ${row("Since the open", (s) => signed(s.change_pct[lap]) + "%")}
    ${row("Volatility, x normal", (s) => times(s.rv_ratio[lap]))}
    ${row("Volume, x normal", (s) => times(s.volume_ratio[lap]))}
    ${row("Traded this lap", (s) => "$" + num(s.volume_musd[lap]) + "M")}
    ${row("Net buy (+) or sell (-) share", (s) => ofiCell(s.ofi[lap]))}
    ${row("Price move per dollar, x normal", (s) => times(s.illiquidity_ratio[lap]))}
    ${row("Impact, bps per $1M net", (s) => num(s.impact_bps_per_musd[lap], 2))}
  </tbody></table>
  <p class="note">${gap === null ? "" : `ETH is ${gap >= 0 ? "ahead of" : "behind"} BTC by ${Math.abs(gap).toFixed(2)} points since the open. `}Correlation over the last 30 minutes: ${num(day.correlation[lap], 2)}. Over the whole day ETH moved ${day.beta.value}x as much as BTC (95% interval ${day.beta.ci95[0]} to ${day.beta.ci95[1]}).</p>`;

  const score = day.score[lap], threshold = state.evaluation.threshold;
  const on = score !== null && score >= threshold;
  const scale = Math.max(threshold * 1.6, ...day.score.filter((v) => v !== null));
  const pct = (v) => Math.max(0, Math.min(100, (v / scale) * 100));
  $("detector").innerHTML = `<div class="meter${on ? " on" : ""}"><b>${on ? "&#9873; ABNORMAL LAP" : "Detector: no flag"}</b>
    <div class="bar" aria-hidden="true"><i style="width:${score === null ? 0 : pct(score)}%"></i><u style="left:${pct(threshold)}%"></u></div>
    <small>BTC score ${num(score, 2)}, flag line ${num(threshold, 2)} (set on 2021 to 2023). ${day.flagged_laps} of 288 laps flagged this day.</small></div>`;
}

function drawFeed(day) {
  const items = day.events.filter((e) => e.lap <= state.lap).reverse();
  const feed = $("feed");
  if (feed.dataset.key === `${day.date}:${items.length}`) return;
  feed.dataset.key = `${day.date}:${items.length}`;
  feed.innerHTML = items.length
    ? items.map((e) => `<li><button type="button" class="${e.kind}" data-lap="${e.lap}"><b>${clockOf(e.lap)}</b><span>${esc(e.text)}</span></button></li>`).join("")
    : '<li class="empty">Nothing to report yet.</li>';
  feed.scrollTop = 0;
}

function drawDayHead(day) {
  const s = day.btc.summary;
  const stat = (value, label) => `<div class="stat"><b>${value}</b><span>${label}</span></div>`;
  const context = day.context ? `${esc(day.context)} <a href="${esc(day.context_url)}">Source</a>` : "";
  $("day-head").innerHTML = `<p><span class="badge">${day.period === "held out" ? "held-out year" : day.period}</span>${context}</p>
    ${stat(signed(s.change_pct) + "%", "BTC, open to close")}
    ${stat(signed(s.low_pct, 1) + "%", "BTC lowest point")}
    ${stat("#" + s.volatility_rank, `most volatile of ${s.volatility_days} days`)}
    ${stat(times(s.volume_pace), "normal volume")}
    ${stat(s.volume_laps, "volume laps, normal is 96")}`;
}

// ---------- state ----------
function render() {
  const day = state.days.get(state.date);
  if (!day) return;
  $("scrub").value = state.lap;
  const label = `Lap ${state.lap + 1}/288  ${clockOf(state.lap)} UTC`;
  $("clock").textContent = label;
  $("scrub").setAttribute("aria-valuetext", label);
  drawTower();
  drawPrice(day);
  drawStints(day);
  drawPace(day);
  drawDuel(day);
  drawFeed(day);
  drawLapTimes(day);
}

let frame = 0;
function scheduleRender() {
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(); });
}

function setLap(lap) {
  state.lap = Math.max(0, Math.min(287, lap));
  scheduleRender();
}

function stop() {
  clearInterval(state.timer);
  state.timer = null;
  $("play").textContent = "Play";
  $("play").setAttribute("aria-pressed", "false");
}

function play() {
  if (state.timer) return stop();
  if (state.lap >= 287) state.lap = 0;
  $("play").textContent = "Pause";
  $("play").setAttribute("aria-pressed", "true");
  // Reduced motion: advance in one-hour steps, slowly, instead of animating.
  const [step, every] = reducedMotion.matches ? [12, 1500] : [1, 120];
  state.timer = setInterval(() => {
    setLap(state.lap + step);
    if (state.lap >= 287) stop();
  }, every);
}

async function selectDay(date, lap) {
  const request = ++state.request;
  try {
    if (!state.days.has(date)) state.days.set(date, await getJSON(`data/day-${date}.json`));
  } catch (error) {
    showStatus(`Could not load ${date}. Please reload the page.`);
    console.error(error);
    return;
  }
  if (request !== state.request) return;   // a newer click won
  state.date = date;
  showStatus("");
  for (const b of $("day-picker").children) b.setAttribute("aria-pressed", String(b.dataset.date === date));
  const day = state.days.get(date);
  drawDayHead(day);
  if (lap === undefined) {                  // open on the day's most abnormal lap
    lap = day.score.reduce((best, v, i) => (v !== null && v > (day.score[best] ?? -Infinity) ? i : best), 0);
  }
  history.replaceState(null, "", `#${date}`);
  setLap(lap);
}

// ---------- evaluation ----------
function drawEvaluation() {
  const ev = state.evaluation;
  const chosen = ev.detectors.find((d) => d.id === ev.chosen);
  const base = ev.detectors.find((d) => d.id === ev.best_naive_baseline);
  const diff = ev.chosen_minus_baseline_auc;
  const clearly = diff.ci95[0] > 0 ? "a real improvement" : diff.ci95[1] < 0 ? "a real shortfall" : "not a measurable difference";
  const topGap = ev.chosen_minus_baseline_equal_budget_hit_rate;
  const winner = topGap.ci95[1] < 0 ? "Here the simple baseline is clearly better."
    : topGap.ci95[0] > 0 ? "Here the chosen detector is clearly better." : "Neither is clearly better here.";
  $("verdict").textContent =
    `On held-out years the chosen detector scores ${chosen.test_auc.toFixed(3)}. The simple "volume spike" baseline scores ${base.test_auc.toFixed(3)}. ` +
    `The gap is ${signed(diff.value, 3)} (95% interval ${signed(diff.ci95[0], 3)} to ${signed(diff.ci95[1], 3)}): ${clearly}. ` +
    `The composite does not beat the simple volume spike. Allow each only its top 1% of laps and the baseline catches ${base.equal_budget_hit_rate.count} releases of ${base.equal_budget_hit_rate.of}, ` +
    `the chosen detector ${chosen.equal_budget_hit_rate.count}. ${winner}`;

  const hit = chosen.release_hit_rate, placebo = chosen.placebo_flag_rate, eth = ev.eth_check;
  $("operating").textContent =
    `At the flag line used in the replay, the detector catches ${hit.count} of ${hit.of} held-out releases and also fires on ` +
    `${placebo.count} of ${placebo.of} same-time laps on weekdays with no release. It flags ${(chosen.all_laps_flag_rate * 100).toFixed(2)}% of all held-out laps. ` +
    `It is deliberately strict: most releases move the market less than a crash does. ` +
    `Applied unchanged to ETH, its AUC is ${eth.test_auc.toFixed(3)}.`;
  drawAuc();
}

function drawAuc() {
  const ev = state.evaluation, el = $("auc-chart"), w = widthOf(el), row = 34, left = 8, right = 46;
  const lo = Math.floor(Math.min(...ev.detectors.map((d) => d.test_auc_ci95[0])) * 20) / 20;
  const x = (v) => left + ((v - lo) / (1 - lo)) * (w - left - right);
  const h = ev.detectors.length * row + 22;
  let body = "";
  for (let v = lo; v <= 1.0001; v += 0.05) {
    body += line(x(v), 0, x(v), h - 18, "var(--hair)") + text(x(v), h - 4, v.toFixed(2), "middle");
  }
  ev.detectors.forEach((d, i) => {
    const y = i * row + 24, chosen = d.id === ev.chosen;
    const colour = chosen ? "var(--btc)" : "var(--ink)";
    body += `<text x="${left}" y="${y - 9}" style="fill:var(--ink);font-weight:${chosen ? 700 : 400}">${esc(w < 560 ? d.short : d.label)}${chosen ? " (chosen)" : ""}</text>`;
    body += line(x(d.test_auc_ci95[0]), y, x(d.test_auc_ci95[1]), y, colour, 'stroke-width="3"');
    body += `<circle cx="${x(d.test_auc)}" cy="${y}" r="5" fill="${colour}"/>`;
    body += text(w, y + 4, d.test_auc.toFixed(3), "end");
  });
  el.innerHTML = svg(w, h, body);
}

// ---------- start ----------
async function start() {
  try {
    [state.summary, state.evaluation] = await Promise.all([getJSON("data/summary.json"), getJSON("data/evaluation.json")]);
  } catch (error) {
    showStatus("The replay data did not load, so only the written findings are shown below.");
    console.error(error);
    return;
  }
  for (const d of state.summary.days) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.date = d.date;
    b.innerHTML = `${d.date}<span>BTC ${signed(d.summary.change_pct, 1)}%, ${times(d.summary.volume_pace)} volume</span>`;
    b.addEventListener("click", () => { stop(); selectDay(d.date); });
    $("day-picker").appendChild(b);
  }
  $("trace-legend").innerHTML =
    '<span><i class="swatch" style="background:var(--btc)"></i>BTC</span><span><i class="swatch" style="background:var(--eth)"></i>ETH</span>' +
    '<span style="color:var(--extreme)">shaded: flagged</span><span>&#9670; burst</span><span>dashed line: scheduled release</span>';
  $("replay").hidden = false;
  $("scrub").addEventListener("input", (e) => { stop(); setLap(Number(e.target.value)); });
  $("prev").addEventListener("click", () => { stop(); setLap(state.lap - 1); });
  $("next").addEventListener("click", () => { stop(); setLap(state.lap + 1); });
  $("play").addEventListener("click", play);
  $("feed").addEventListener("click", (e) => {
    const button = e.target.closest("button[data-lap]");
    if (button) { stop(); setLap(Number(button.dataset.lap)); }
  });
  for (const id of ["price-chart", "stint-chart", "pace-chart", "lap-chart"]) makeSeekable($(id), PAD.left, PAD.right);
  drawEvaluation();
  const wanted = location.hash.slice(1);
  const known = state.summary.days.map((d) => d.date);
  await selectDay(known.includes(wanted) ? wanted : known.includes("2024-08-05") ? "2024-08-05" : known[0]);

  let width = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    scheduleRender();
    drawAuc();
  });
}

start().catch((error) => {
  console.error(error);
  showStatus("Something went wrong in the replay. The written findings below still apply.");
});
