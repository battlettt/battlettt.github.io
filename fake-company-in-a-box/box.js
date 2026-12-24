import {
  generateWorld,
  worldSummary,
  checkSync,
  naiveSnapshot,
  projectTool,
  worldStory,
  netRevenueUsdCents,
  TEMPLATES,
  TEMPLATE_PARAMS,
  messFromPreset,
  MESS_DESCRIPTIONS,
} from "./engine.js";
import { createScene, webglAvailable } from "./scene.js";

const AS_OF = "2026-10-22";
const $ = (id) => document.getElementById(id);

const state = {
  world: null,
  day: AS_OF,
  days: [],
  open: false,
  hunting: false,
  marked: new Set(),
  playing: null,
  cooked: false,
  scene: null,
};

function esc(s) {
  return String(s ?? "")
    .replace(/\u2014/g, " - ")
    .replace(/\u2013/g, "-")
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function money(cents, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, trailingZeroDisplay: "stripIfInteger" }).format(cents / 100);
}

function fillTemplates() {
  const host = $("template-stamps");
  host.innerHTML = TEMPLATES.map((t) => `<button type="button" class="stamp-btn${t === "saas" ? " on" : ""}" data-template="${t}">${esc(TEMPLATE_PARAMS[t].label)}</button>`).join("");
}

function bindStamps() {
  $("template-stamps").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-template]");
    if (!btn) return;
    $("template").value = btn.dataset.template;
    for (const b of $("template-stamps").querySelectorAll(".stamp-btn")) b.classList.toggle("on", b === btn);
  });
  document.querySelectorAll("[data-size]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("size").value = btn.dataset.size;
      document.querySelectorAll("[data-size]").forEach((b) => b.classList.toggle("on", b === btn));
    });
  });
  document.querySelectorAll("[data-mess]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("mess").value = btn.dataset.mess;
      document.querySelectorAll("[data-mess]").forEach((b) => b.classList.toggle("on", b === btn));
    });
  });
}

function specFromForm() {
  return {
    template: $("template").value,
    size: $("size").value,
    seed: $("seed").value.trim() || "crate-0042",
    asOf: AS_OF,
    mess: messFromPreset($("mess").value),
    scenarios: ["payment-run-fails", "quarter-end-rush"],
  };
}

function dayList(world) {
  const out = [];
  let d = world.spec.startDate;
  while (d <= world.spec.asOf) {
    out.push(d);
    const dt = new Date(`${d}T00:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() + 1);
    d = dt.toISOString().slice(0, 10);
  }
  return out;
}

function asOfRecords(world, day) {
  const recs = [];
  for (const c of world.customers) {
    if (c.createdOn > day) continue;
    recs.push({
      id: c.id,
      kind: "customer",
      room: c.stage === "prospect" ? "sales" : "billing",
      date: c.createdOn,
      title: c.name.trim(),
      mess: c.mess.length > 0,
      row: c,
    });
  }
  for (const d of world.deals) {
    if (d.createdOn > day) continue;
    recs.push({ id: d.id, kind: "deal", room: "sales", date: d.createdOn, title: d.name, mess: false, row: d });
  }
  for (const inv of world.invoices) {
    if (inv.issuedOn > day) continue;
    recs.push({ id: inv.id, kind: "invoice", room: "billing", date: inv.issuedOn, title: inv.number, mess: inv.mess.length > 0, row: inv });
  }
  for (const p of world.payments) {
    if (p.paidOn > day) continue;
    recs.push({
      id: p.id,
      kind: "payment",
      room: "billing",
      date: p.paidOn,
      title: `${p.outcome} ${money(p.amount, p.currency)}`,
      mess: p.outcome === "failed",
      failed: p.outcome === "failed",
      row: p,
    });
  }
  for (const r of world.refunds) {
    if (r.refundedOn > day) continue;
    recs.push({ id: r.id, kind: "refund", room: "billing", date: r.refundedOn, title: `refund ${money(r.amount, r.currency)}`, mess: r.partial, row: r });
  }
  for (const t of world.tickets) {
    if (t.openedOn > day) continue;
    recs.push({ id: t.id, kind: "ticket", room: "support", date: t.openedOn, title: t.subject, mess: false, row: t });
  }
  recs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return recs;
}

function plantedIds(world) {
  const ids = new Set();
  for (const item of world.answerKey.items) for (const id of item.worldIds) ids.add(id);
  return ids;
}

function projectionBlock(world, id) {
  const tools = ["stripe", "quickbooks", "hubspot"];
  const rows = [];
  for (const tool of tools) {
    const hit = projectTool(world, tool).find((it) => it.key === id);
    if (!hit) {
      rows.push(`<tr><th>${tool}</th><td>not in this tool</td></tr>`);
      continue;
    }
    const d = hit.data;
    const bits = [];
    if (d.name) bits.push(`name ${d.name}`);
    if (d.email) bits.push(`email ${d.email}`);
    if (d.number) bits.push(`number ${d.number}`);
    if (d.total != null) bits.push(`total ${money(d.total, d.currency)}`);
    if (d.amount != null) bits.push(`amount ${money(d.amount, d.currency || "USD")}`);
    if (d.subject) bits.push(d.subject);
    bits.push(`stand-in id ${tool}:${hit.kind}:${id}`);
    rows.push(`<tr><th>${esc(tool)}</th><td>${esc(bits.join(" · "))}</td></tr>`);
  }
  return `<table class="rowtbl"><caption>What Stripe, QuickBooks and HubSpot would hold. Remote ids are assigned on load; until then the world id is the matching key.</caption>${rows.join("")}</table>`;
}

function inspect(rec) {
  if (!rec) return;
  $("inspect-empty").hidden = true;
  $("inspect").classList.remove("empty");
  const body = $("inspect-body");
  body.hidden = false;
  const row = rec.row;
  const fields = Object.entries(row)
    .filter(([k]) => !["presence", "overrides", "customFields"].includes(k))
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(typeof v === "object" ? JSON.stringify(v) : v)}</td></tr>`)
    .join("");
  const answers = state.world.answerKey.items.filter((a) => a.worldIds.includes(rec.id));
  const ans = state.hunting ? `<p>Marked in pink. Click it again to unmark it.</p>` : answers.length
    ? `<p><strong>Answer key.</strong> ${answers.map((a) => esc(a.description)).join(" ")}</p>`
    : `<p>This row is not named in the answer key.</p>`;
  body.innerHTML = `<p class="mono">${esc(rec.kind)} ${esc(rec.id)}</p><table class="rowtbl">${fields}</table>${projectionBlock(state.world, rec.id)}${ans}`;
  if (state.hunting) {
    if (state.marked.has(rec.id)) state.marked.delete(rec.id);
    else state.marked.add(rec.id);
    state.scene?.mark(rec.id, state.marked.has(rec.id));
    renderSlips();
  }
}

function renderLabel() {
  const w = state.world;
  const s = worldSummary(w);
  $("company-name").textContent = w.company.name;
  $("company-domain").textContent = w.company.emailDomain;
  $("asof-label").textContent = state.day;
  const rev = netRevenueUsdCents(w, state.day);
  const shown = state.cooked ? rev.net + rev.failed : rev.net;
  const rows = [
    ["Customers", w.customers.filter((c) => c.stage === "customer" && c.createdOn <= state.day).length],
    ["Invoices", w.invoices.filter((i) => i.issuedOn <= state.day).length],
    ["Payments", w.payments.filter((p) => p.paidOn <= state.day).length],
    ["Failed", w.payments.filter((p) => p.paidOn <= state.day && p.outcome === "failed").length],
    ["Refunds", w.refunds.filter((r) => r.refundedOn <= state.day).length],
    ["Tickets", w.tickets.filter((t) => t.openedOn <= state.day).length],
    ["Planted problems", w.answerKey.items.length],
    ["Net revenue", money(shown)],
  ];
  $("manifest").innerHTML = rows.map(([k, v]) => `<div class="${k === "Net revenue" ? (state.cooked ? "net cooked" : "net") : ""}"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
  $("track").textContent = `FCB-${w.id.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)}`;
  const plate = document.querySelector("slowly-plate");
  if (plate) plate.setAttribute("proof", `${w.answerKey.items.length} planted problems, seed ${w.spec.seed}`);
  if (!state.open) {
    state.scene?.setLabel({ company: w.company.name, domain: w.company.emailDomain, lines: rows.filter(([k]) => k !== "Net revenue" && k !== "Planted problems").map(([k, v]) => `${k} ${v}`) });
  }
}

function renderSlips() {
  if (!$("slips").open) return;
  const recs = asOfRecords(state.world, state.day).slice(0, 80);
  $("slip-list").innerHTML = recs
    .map((r) => `<li><button type="button" data-id="${esc(r.id)}" class="${state.marked.has(r.id) ? "marked" : ""}">${esc(r.date)} · ${esc(r.kind)} · ${esc(r.title)}</button></li>`)
    .join("");
}

function setDay(day) {
  state.day = day;
  $("day-read").textContent = day;
  renderLabel();
  renderSlips();
  state.scene?.setDay(day);
}

function pack() {
  $("company-name").textContent = "Packing…";
  const world = generateWorld(specFromForm());
  state.world = world;
  state.days = dayList(world);
  state.marked = new Set();
  state.hunting = false;
  state.cooked = false;
  $("hunt-grade").disabled = true;
  $("hunt-score").hidden = true;
  $("rev-score").hidden = true;
  $("check-report").hidden = true;
  const slider = $("day");
  slider.min = "0";
  slider.max = String(state.days.length - 1);
  slider.value = String(state.days.length - 1);
  stopPlaying();
  state.scene?.cook(false);
  if (state.open) state.scene?.setLabel({ company: world.company.name, domain: world.company.emailDomain, lines: [] });
  state.scene?.setWorld(world, asOfRecords(world, "9999-12-31"));
  setDay(world.spec.asOf);
  $("hint").textContent = state.open ? "Drag the day, or click anything in the office." : "Drag along the tape, or press the button.";
  $("live").textContent = `${world.company.name} packed from seed ${world.spec.seed}.`;
}

function gradeHunt() {
  const planted = plantedIds(state.world);
  let hit = 0, miss = 0, falseMark = 0;
  for (const item of state.world.answerKey.items) {
    if (item.worldIds.some((id) => state.marked.has(id))) hit++;
    else miss++;
  }
  for (const id of state.marked) if (!planted.has(id)) falseMark++;
  const total = state.world.answerKey.items.length;
  const score = total ? Math.round((hit / total) * 1000) / 10 : 100;
  $("hunt-score").hidden = false;
  $("hunt-score").textContent = `Found ${hit} of ${total} answer-key items (${score}). Missed ${miss}. False marks ${falseMark}. Live grade against the generated answer key.`;
}

function gradeRevenue() {
  const guess = Number($("rev-guess").value);
  const truth = netRevenueUsdCents(state.world, state.day);
  const dollars = truth.net / 100;
  $("rev-score").hidden = false;
  if (!Number.isFinite(guess)) {
    $("rev-score").textContent = "Enter a dollar amount.";
    return;
  }
  const ok = Math.abs(guess - dollars) < 0.02;
  $("rev-score").textContent = ok
    ? `Correct. Net USD revenue is ${dollars.toFixed(2)}. Gross ${ (truth.gross / 100).toFixed(2) }, refunds ${ (truth.refunded / 100).toFixed(2) }.`
    : `Not yet. True net USD revenue is ${dollars.toFixed(2)}. Gross ${ (truth.gross / 100).toFixed(2) }, refunds ${ (truth.refunded / 100).toFixed(2) }. Failed charges total ${ (truth.failed / 100).toFixed(2) } and do not count.`;
}

function runCheck() {
  const snap = naiveSnapshot(state.world, "quickbooks");
  const report = checkSync(state.world, snap);
  const lines = [
    `QuickBooks sync  score ${report.score}/100  ${report.counts.pass} pass, ${report.counts.warn} warn, ${report.counts.fail} fail`,
    ...Object.entries(report.coverage).map(([k, v]) => `${k}: ${v.found}/${v.expected}`),
    ...report.items.filter((i) => i.status !== "pass").slice(0, 12).map((i) => `${i.status}: ${i.message}`),
  ];
  $("check-report").hidden = false;
  $("check-report").textContent = lines.join("\n");
}

function bootScene() {
  const canvas = $("view");
  if (!webglAvailable()) {
    canvas.hidden = true;
    $("fallback").hidden = false;
    return;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  state.scene = createScene(canvas, { reducedMotion: reduced, onOpen: opened, onReady: () => { if (!reduced) play(true); } });
  canvas.addEventListener("click", (e) => {
    if (!state.open) return;
    const rec = state.scene.pick(e.clientX, e.clientY);
    if (rec) inspect(rec);
    else $("inspect").classList.add("empty");
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") $("inspect").classList.add("empty"); });
  // name whatever is under the pointer
  let queued = null;
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || !state.open) return;
    if (!queued) requestAnimationFrame(() => {
      const rec = state.scene.pick(queued.clientX, queued.clientY), tip = $("tip");
      tip.hidden = !rec;
      if (rec) {
        tip.textContent = `${rec.kind === "customer" && rec.row.stage === "prospect" ? "lead" : rec.kind}: ${rec.title}`;
        tip.style.transform = `translate(${Math.min(queued.clientX + 16, innerWidth - tip.offsetWidth - 12)}px, ${queued.clientY - 40}px)`;
        canvas.style.cursor = "pointer";
      }
      queued = null;
    });
    queued = e;
  });
  canvas.addEventListener("pointerleave", () => { $("tip").hidden = true; });
}

function openBox() {
  if (state.scene) state.scene.cutTape();
  else opened();
}

/* Runs once the knife reaches the far side, whether the visitor cut it by hand or pressed the button. */
function opened() {
  state.open = true;
  document.body.classList.add("opened");
  $("cut").disabled = true;
  if (state.scene && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("day").value = "0";           // the office starts empty and fills from its first day
    setDay(state.days[0]);
  }
  $("live").textContent = "Tape cut. The company is open.";
}

/* The whole history takes about 20 seconds, however long it is. */
const PLAY_MS = 20000;
function stopPlaying() {
  if (state.playing) cancelAnimationFrame(state.playing);
  state.playing = null;
  $("play").textContent = "Play";
}
function play(fromStart) {
  stopPlaying();
  const end = state.days.length - 1;
  let from = Number($("day").value);
  if (fromStart || from >= end) from = 0;
  let t0 = null, shown = -1;
  const step = (now) => {
    t0 ??= now;
    const i = Math.min(end, Math.floor(from + ((now - t0) / PLAY_MS) * end));
    if (i !== shown) { shown = i; $("day").value = String(i); setDay(state.days[i]); }
    if (i >= end) { stopPlaying(); $("live").textContent = `${state.world.company.name} has reached ${state.day}.`; return; }
    state.playing = requestAnimationFrame(step);
  };
  $("play").textContent = "Pause";
  state.playing = requestAnimationFrame(step);
}

fillTemplates();
bindStamps();
bootScene();
if (window.FAKECO_WORLD) {
  const w = window.FAKECO_WORLD;
  $("seed").value = w.spec.seed;
  $("template").value = w.spec.template;
  $("size").value = w.spec.size === "large" ? "medium" : w.spec.size;
  for (const b of $("template-stamps").querySelectorAll(".stamp-btn")) b.classList.toggle("on", b.dataset.template === w.spec.template);
}
pack();
if (window.FAKECO_WORLD) {
  state.world = window.FAKECO_WORLD;
  state.days = dayList(state.world);
  const slider = $("day");
  slider.max = String(state.days.length - 1);
  slider.value = String(state.days.length - 1);
  state.scene?.setWorld(state.world, asOfRecords(state.world, "9999-12-31"));
  setDay(state.world.spec.asOf);
}

$("cut").addEventListener("click", openBox);
$("slips").addEventListener("toggle", renderSlips);
$("pack-form").addEventListener("submit", (e) => {
  e.preventDefault();
  pack();
  $("pack").open = false;
  if (state.open && state.scene) play(true);
});
$("day").addEventListener("input", () => {
  stopPlaying();
  const i = Number($("day").value);
  setDay(state.days[i] ?? state.world.spec.asOf);
});
$("play").addEventListener("click", () => (state.playing ? stopPlaying() : play(false)));
$("slip-list").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-id]");
  if (!btn) return;
  const rec = asOfRecords(state.world, state.day).find((r) => r.id === btn.dataset.id);
  inspect(rec);
});
$("hunt-start").addEventListener("click", () => {
  state.hunting = true;
  state.marked = new Set();
  $("hunt-grade").disabled = false;
  $("live").textContent = "Hunt started. Mark slips that you think are planted problems.";
  renderSlips();
});
$("hunt-grade").addEventListener("click", () => { gradeHunt(); state.hunting = false; });
$("rev-grade").addEventListener("click", gradeRevenue);
$("run-check").addEventListener("click", runCheck);

document.querySelector("slowly-break")?.addEventListener("slowly-break", () => {
  if (state.cooked) return;
  stopPlaying();
  state.cooked = true;
  state.scene?.cook(true);
  $("recheck").hidden = false;
  renderLabel();
  window.Slowly?.state("broken", "Failed charges were counted as revenue.");
  $("break-note").textContent = `${money(netRevenueUsdCents(state.world, state.day).failed)} that never cleared is now in the drawer.`;
});
$("recheck").addEventListener("click", () => {
  const truth = netRevenueUsdCents(state.world, state.day);
  state.cooked = false;
  state.scene?.cook(false);
  $("recheck").hidden = true;
  renderLabel();
  window.Slowly?.state("held", "The engine recomputed net revenue from succeeded payments only.");
  $("break-note").textContent = `Caught. Net revenue is ${money(truth.net)}. The failed charges are back in the red bin.`;
});

window.addEventListener("beforeunload", () => {
  stopPlaying();
  state.scene?.dispose();
});
