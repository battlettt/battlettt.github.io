(function () {
  const PALETTE = ["#f0b429", "#3aa6a0", "#c4512c", "#8aa05a", "#6f8fbf", "#d4844a", "#c9a227", "#7d9a78", "#b56b6b", "#8d7a62"];
  const TOPIC_COLOR = {
    ai_agents: "#f0b429",
    ai_security: "#c4512c",
    distributed_systems: "#3aa6a0",
    student_careers: "#8aa05a",
    other: "#8d7a62",
  };
  const LANG_COLOR = {
    en: "#f0b429",
    ja: "#c4512c",
    pt: "#3aa6a0",
    es: "#8aa05a",
    de: "#6f8fbf",
    fr: "#d4844a",
    ko: "#c9a227",
    und: "#b56b6b",
    unlabelled: "#6c6257",
  };

  const state = {
    results: null,
    graph: { nodes: [], edges: [] },
    replay: [],
    colorBy: "community",
    community: "top",
    minWeight: 1,
    selected: null,
    live: null,
    replayTimer: null,
    pulses: [],
    reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };

  const $ = (id) => document.getElementById(id);

  function fmt(n, digits) {
    if (n === null || n === undefined || Number.isNaN(n)) return "n/a";
    const s = Number(n).toFixed(digits);
    return Number(s) === 0 ? (0).toFixed(digits) : s;
  }

  // Live mode labels accounts a1, a2, ... in the order they appear in this tab.
  // The map lives only in memory, holds at most 400 entries, is cleared when the
  // visitor presses Stop or Connect, and is never sent anywhere. The label is not a
  // hash of the DID, so nobody can recompute it from a known account.
  const liveLabels = new Map();
  let liveCount = 0;
  function liveLabel(did) {
    const key = String(did || "");
    if (!liveLabels.has(key)) {
      if (liveLabels.size >= 400) liveLabels.delete(liveLabels.keys().next().value);
      liveCount += 1;
      liveLabels.set(key, "a" + liveCount);
    }
    return liveLabels.get(key);
  }
  function resetLiveLabels() {
    liveLabels.clear();
    liveCount = 0;
  }

  function classifyTopic(text) {
    const t = (text || "").toLowerCase();
    if (/prompt injection|jailbreak|llm security|ai security|supply[- ]chain|plugin security|dependency confusion/.test(t)) return "ai_security";
    if (/ai agents?|agentic|model context protocol|\bmcp\b|claude code|langgraph|crewai/.test(t)) return "ai_agents";
    if (/distributed systems?|consensus|\braft\b|\bpaxos\b|kubernetes|\bk8s\b/.test(t)) return "distributed_systems";
    if (/internships?|new[- ]grads?|co-?ops?|entry[- ]level|cs students?/.test(t)) return "student_careers";
    return "other";
  }

  function layoutCommunities(nodes, bridgeIds) {
    const groups = {};
    const bridges = new Set(bridgeIds || []);
    nodes.forEach((n) => {
      n.drawn = false;
      const k = String(n.community);
      if (!groups[k]) groups[k] = [];
      groups[k].push(n);
    });
    Object.keys(groups).forEach((k) => {
      groups[k].sort((a, b) => (b.degree || 0) - (a.degree || 0));
      const kept = groups[k].slice(0, 42);
      groups[k].forEach((n) => {
        if ((bridges.has(n.id) || (n.topic && n.topic !== "other")) && !kept.includes(n)) kept.push(n);
      });
      groups[k] = kept;
      groups[k].forEach((n) => { n.drawn = true; });
    });
    const keys = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length || Number(a) - Number(b));
    const shown = keys.slice(0, 8);
    shown.forEach((k, i) => {
      const angle = (Math.PI * 2 * i) / shown.length - Math.PI / 2;
      const cx = 0.5 + 0.30 * Math.cos(angle);
      const cy = 0.5 + 0.30 * Math.sin(angle);
      const members = groups[k];
      members.forEach((n, j) => {
        const spin = (j * 2.399) % (Math.PI * 2);
        const rad = 0.025 + 0.10 * Math.sqrt((j + 1) / members.length);
        n.x = cx + rad * Math.cos(spin);
        n.y = cy + rad * Math.sin(spin);
      });
    });
    const extra = keys.slice(8);
    extra.forEach((k, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(1, extra.length) - Math.PI / 4;
      const cx = 0.5 + 0.43 * Math.cos(angle);
      const cy = 0.5 + 0.43 * Math.sin(angle);
      const members = groups[k];
      members.forEach((n, j) => {
        const spin = (j * 2.399) % (Math.PI * 2);
        const rad = 0.012 + 0.032 * Math.sqrt((j + 1) / members.length);
        n.x = Math.min(0.96, Math.max(0.04, cx + rad * Math.cos(spin)));
        n.y = Math.min(0.96, Math.max(0.04, cy + rad * Math.sin(spin)));
      });
    });
  }

  function colorFor(node) {
    if (state.colorBy === "lang") return LANG_COLOR[node.lang] || "#8d7a62";
    if (state.colorBy === "topic") return TOPIC_COLOR[node.topic] || "#8d7a62";
    return PALETTE[Math.abs(node.community) % PALETTE.length];
  }

  function visibleNodes() {
    const drawn = state.graph.nodes.filter((n) => n.drawn !== false);
    if (state.community === "all") return drawn;
    if (state.community === "top") {
      const counts = {};
      state.graph.nodes.forEach((n) => {
        counts[n.community] = (counts[n.community] || 0) + 1;
      });
      const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || Number(a) - Number(b)).slice(0, 8);
      const keep = new Set(top.map(String));
      return drawn.filter((n) => keep.has(String(n.community)));
    }
    return drawn.filter((n) => String(n.community) === String(state.community));
  }

  function drawGraph() {
    const canvas = $("graph");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const nodes = visibleNodes();
    const ids = new Set(nodes.map((n) => n.id));
    const byId = Object.fromEntries(state.graph.nodes.map((n) => [n.id, n]));
    const isLight = window.matchMedia("(prefers-color-scheme: light)").matches;
    const inkColor = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#fff6e4";
    ctx.lineWidth = 1;
    state.graph.edges.forEach((e) => {
      if (e.w < state.minWeight) return;
      if (!ids.has(e.s) || !ids.has(e.t)) return;
      const a = byId[e.s];
      const b = byId[e.t];
      ctx.strokeStyle = isLight ? "rgba(154,78,34,0.34)" : "rgba(212,132,74,0.28)";
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.stroke();
    });
    nodes.forEach((n) => {
      const r = 3.2 + Math.min(7, Math.sqrt(n.degree || 1));
      ctx.beginPath();
      ctx.fillStyle = colorFor(n);
      ctx.arc(n.x * w, n.y * h, r, 0, Math.PI * 2);
      ctx.fill();
      if (state.selected === n.id) {
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    });
  }

  function drawLegend() {
    const legend = $("legend");
    legend.innerHTML = "";
    const nodes = visibleNodes();
    const key = state.colorBy === "community" ? "community" : state.colorBy;
    const counts = {};
    nodes.forEach((n) => {
      const k = String(n[key]);
      counts[k] = (counts[k] || 0) + 1;
    });
    const keys = Object.keys(counts).sort((a, b) =>
      state.colorBy === "community" ? Number(a) - Number(b) : a.localeCompare(b)
    );
    keys.forEach((k) => {
      const row = document.createElement("div");
      const sw = document.createElement("span");
      sw.className = "swatch";
      const fake = { community: Number(k), lang: k, topic: k };
      sw.style.background = colorFor(state.colorBy === "community" ? { community: Number(k) } : fake);
      row.appendChild(sw);
      const label = state.colorBy === "community" ? "Community " + k : k;
      row.appendChild(document.createTextNode(label + " · " + counts[k]));
      legend.appendChild(row);
    });
  }

  function nf(n) {
    return n === null || n === undefined ? "n/a" : Number(n).toLocaleString("en-US");
  }

  function fillFindings() {
    const r = state.results;
    if (!r) return;
    const c = r.counts || {};
    const col = r.collection || {};
    const mod = r.modularity || {};
    const al = r.alignment || {};
    const lang = al.language || {};
    const cov = r.label_coverage || {};
    const focus = al.focus_accounts || {};
    const test = focus.concentration_test || {};
    const seeds = al.language_over_louvain_seeds || {};
    const fTopic = focus.topic || {};
    const fTopicNullNmi = focus.topic_null_nmi || {};
    const fTopicNullAmi = focus.topic_null_ami || {};
    const fLang = focus.language || {};
    const minutes = col.jetstream_elapsed_seconds ? col.jetstream_elapsed_seconds / 60 : null;
    $("m-window").textContent = minutes ? fmt(minutes, 0) + " min" : "n/a";
    $("m-nodes").textContent = c.core_nodes != null ? nf(c.core_nodes) : "n/a";
    $("m-mod").textContent = fmt(mod.observed, 2) + " vs " + fmt(mod.null_mean, 2);
    $("m-lang").textContent = fmt(lang.ami, 2);
    $("m-topic").textContent = nf(cov.topic_non_other_accounts) + " of " + nf(lang.n);

    $("answer").textContent =
      "In this " + fmt(minutes, 0) + " minute sample, interaction communities align strongly with language: AMI " +
      fmt(lang.ami, 3) + " (NMI " + fmt(lang.nmi, 3) + "; " + fmt(seeds.ami_min, 3) + " to " + fmt(seeds.ami_max, 3) +
      " across eight Louvain seeds) against " + fmt((al.language_null_ami || {}).mean, 3) +
      " shuffled, with modularity " + fmt(mod.observed, 3) + " vs " + fmt(mod.null_mean, 3) +
      " on degree-preserving rewires. Topic is sparse and much weaker: only " +
      nf(cov.topic_non_other_accounts) + " of " + nf(lang.n) +
      " labelled core accounts have a focus topic as their main topic. The " + nf(focus.accounts) +
      " core accounts that wrote any focus post (" + nf(focus.jetstream_focus_accounts) + " live, " +
      nf(focus.search_focus_accounts) + " from search; " + fmt((focus.english_share || 0) * 100, 1) +
      "% English) span " + nf(focus.communities_spanned) + " communities with borderline concentration (" +
      fmt(test.concentration, 3) + " vs " + fmt(test.null_mean, 3) + " matched null, p " +
      fmt(test.p_at_least_as_concentrated, 3) + ") and modest topic AMI " + fmt(fTopic.ami, 3) +
      " (raw NMI " + fmt(fTopic.nmi, 3) + " vs shuffled mean " + fmt(fTopicNullNmi.mean, 3) +
      ", language AMI " + fmt(fLang.ami, 3) + ").";

    const limFocus = $("lim-focus");
    if (limFocus && focus.accounts != null) {
      limFocus.textContent =
        "the " + nf(focus.accounts) + " focus-topic core accounts (" +
        fmt((focus.from_search_share_of_focus_posts || 0) * 100, 1) +
        "% of all focus posts came from AppView search)";
    }
    const limCore = $("lim-core");
    if (limCore && c.core_nodes != null && c.giant_nodes != null && c.graph_nodes_raw != null) {
      const dropGiant = (1 - c.core_nodes / c.giant_nodes) * 100;
      const dropRaw = (1 - c.core_nodes / c.graph_nodes_raw) * 100;
      const recip = (c.directed_reciprocity || 0) * 100;
      limCore.textContent =
        "only " + fmt(recip, 1) + "% of directed edges are reciprocated, and the core drops " +
        fmt(dropGiant, 1) + "% of giant-component accounts and " +
        fmt(dropRaw, 1) + "% of all raw graph accounts";
    }
  }

  function fillFilters() {
    const sel = $("comm-filter");
    const ids = Array.from(new Set(state.graph.nodes.map((n) => n.community))).sort((a, b) => a - b);
    ids.forEach((id) => {
      const opt = document.createElement("option");
      opt.value = String(id);
      opt.textContent = "Community " + id;
      sel.appendChild(opt);
    });
  }

  function fillBridges() {
    const list = $("bridges");
    list.innerHTML = "";
    ((state.results && state.results.bridges) || []).forEach((b) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = b.id + " · community " + b.community + " · participation " + fmt(b.participation, 3);
      btn.addEventListener("click", () => selectNode(b.id));
      li.appendChild(btn);
      list.appendChild(li);
    });
  }

  function fillBars() {
    const host = $("bars");
    host.innerHTML = "";
    const langs = (state.results && state.results.language_counts_jetstream) || {};
    const topics = (state.results && state.results.focus_topic_counts) || {};
    const rows = [];
    Object.entries(langs).slice(0, 6).forEach(([k, v]) => rows.push(["lang " + k, v]));
    Object.entries(topics).forEach(([k, v]) => rows.push([k, v]));
    const max = Math.max(1, ...rows.map((r) => r[1]));
    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "bar";
      row.innerHTML = "<span></span><span class='track'><span class='fill'></span></span><span></span>";
      row.children[0].textContent = label;
      row.children[1].firstChild.style.width = Math.round((value / max) * 100) + "%";
      row.children[2].textContent = nf(value);
      host.appendChild(row);
    });
  }

  function selectNode(id) {
    state.selected = id;
    const node = state.graph.nodes.find((n) => n.id === id);
    if (!node) {
      $("picked").textContent = "Bridge " + id + " is outside the drawn core.";
      return;
    }
    const visible = visibleNodes().some((n) => n.id === id);
    if (!visible) {
      state.community = String(node.community);
      $("comm-filter").value = state.community;
      if ($("comm-filter").value !== state.community) {
        const opt = document.createElement("option");
        opt.value = state.community;
        opt.textContent = "Community " + state.community;
        $("comm-filter").appendChild(opt);
        $("comm-filter").value = state.community;
      }
      drawLegend();
    }
    $("picked").textContent =
      node.id + " sits in community " + node.community +
      ", majority language " + node.lang +
      ", majority topic " + node.topic +
      ", degree bin ~" + nf(node.degree) +
      ", participation " + fmt(node.bridge, 3) + ".";
    drawGraph();
  }

  function canvasPoint(evt) {
    const canvas = $("graph");
    const rect = canvas.getBoundingClientRect();
    const x = ((evt.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((evt.clientY - rect.top) / rect.height) * canvas.height;
    return { x, y };
  }

  function nearestNode(x, y) {
    let best = null;
    let bestD = 18;
    visibleNodes().forEach((n) => {
      const dx = n.x * $("graph").width - x;
      const dy = n.y * $("graph").height - y;
      const d = Math.hypot(dx, dy);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    });
    return best;
  }

  function pushTicker(text) {
    const li = document.createElement("li");
    li.textContent = text;
    $("ticker").prepend(li);
    while ($("ticker").children.length > 12) $("ticker").removeChild($("ticker").lastChild);
  }

  function drawPulse() {
    const canvas = $("pulse");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    state.pulses.forEach((p, i) => {
      ctx.fillStyle = TOPIC_COLOR[p.topic] || "#d4844a";
      const x = 20 + ((p.t || i) % 90) * 10;
      const y = 30 + (i % 6) * 22;
      ctx.fillRect(x % (canvas.width - 16), y, 8, 8);
    });
  }

  function handleEvent(ev, source) {
    const topic = ev.topic || "other";
    const lang = ev.lang || "und";
    state.pulses.push({ topic, t: Date.now() / 80 });
    if (state.pulses.length > 40) state.pulses.shift();
    const actor = ev.actor || "unknown";
    const target = ev.target ? " -> " + ev.target : "";
    pushTicker(source + " · " + (ev.kind || "event") + " · " + actor + target + " · " + lang + " · " + topic);
    drawPulse();
  }

  function stopAll() {
    resetLiveLabels();
    if (state.live) {
      try { state.live.close(); } catch (e) { /* ignore */ }
      state.live = null;
    }
    if (state.replayTimer) {
      clearInterval(state.replayTimer);
      state.replayTimer = null;
    }
  }

  function playReplay() {
    stopAll();
    if (!state.replay.length) {
      $("live-status").textContent = "Recorded replay is missing. Live mode may still work.";
      return;
    }
    if (state.reduced) {
      // Reduced motion: show a static page of events and let the visitor opt in to playback.
      state.replay.slice(0, 12).forEach((ev) => handleEvent(ev, "replay"));
      $("live-status").textContent = "Reduced motion is on, so the replay is paused. Press Play recorded replay to start it.";
      state.reducedPlayed = true;
      return;
    }
    let i = 0;
    const speed = Number($("replay-speed").value) || 8;
    $("live-status").textContent = "Playing recorded replay from this collection. Accounts are numbered r1, r2 for this replay only and carry no timestamps.";
    state.replayTimer = setInterval(() => {
      handleEvent(state.replay[i % state.replay.length], "replay");
      i += 1;
    }, Math.max(40, 400 / speed));
  }

  function connectLive() {
    stopAll();
    $("live-status").textContent = "Opening public Jetstream from this browser.";
    let ws;
    let lastShown = 0;
    try {
      ws = new WebSocket(
        "wss://jetstream2.us-east.bsky.network/subscribe?wantedCollections=app.bsky.feed.post&wantedCollections=app.bsky.feed.repost"
      );
    } catch (err) {
      $("live-status").textContent = "Live socket could not start. Falling back to recorded replay.";
      playReplay();
      return;
    }
    const timeout = setTimeout(() => {
      if (ws.readyState !== 1) {
        $("live-status").textContent = "Live Jetstream timed out. Falling back to recorded replay.";
        try { ws.close(); } catch (e) { /* ignore */ }
        playReplay();
      }
    }, 8000);
    ws.addEventListener("open", () => {
      clearTimeout(timeout);
      $("live-status").textContent = "Live Jetstream connected from your browser. Nothing is stored or sent on. Accounts are numbered a1, a2 for this tab only; post text is classified in memory and never shown.";
    });
    ws.addEventListener("message", (msg) => {
      // The firehose is about forty events a second. Show at most five a second.
      const now = Date.now();
      if (now - lastShown < 200) return;
      let event;
      try { event = JSON.parse(msg.data); } catch (e) { return; }
      if (event.kind !== "commit" || !event.commit || event.commit.operation !== "create") return;
      const rec = event.commit.record || {};
      lastShown = now;
      if (event.commit.collection === "app.bsky.feed.post") {
        const langs = rec.langs || [];
        handleEvent(
          {
            kind: "post",
            actor: liveLabel(event.did),
            lang: (langs[0] || "und").split("-")[0],
            topic: classifyTopic(rec.text || ""),
          },
          "live"
        );
      } else if (event.commit.collection === "app.bsky.feed.repost") {
        handleEvent(
          {
            kind: "repost",
            actor: liveLabel(event.did),
            lang: "und",
            topic: "other",
          },
          "live"
        );
      }
    });
    ws.addEventListener("error", () => {
      clearTimeout(timeout);
      $("live-status").textContent = "Live Jetstream failed. Falling back to recorded replay.";
      playReplay();
    });
    ws.addEventListener("close", () => {
      if (state.live === ws) $("live-status").textContent = "Live socket closed. Recorded replay is still available.";
    });
    state.live = ws;
  }

  async function loadJson(path) {
    const res = await fetch(path);
    if (!res.ok) throw new Error(path + " " + res.status);
    return res.json();
  }

  async function boot() {
    try {
      const [results, graph, replay] = await Promise.all([
        loadJson("data/results.json"),
        loadJson("data/graph.json"),
        loadJson("data/replay.json"),
      ]);
      state.results = results;
      state.graph = graph;
      state.replay = replay;
      layoutCommunities(state.graph.nodes, ((state.results && state.results.bridges) || []).map((b) => b.id));
      fillFindings();
      fillFilters();
      fillBridges();
      fillBars();
      drawLegend();
      drawGraph();
      drawPulse();
      playReplay();
    } catch (err) {
      $("answer").textContent =
        "The results files could not be loaded. The method and privacy notes on this page still describe the study. " +
        String(err);
      $("live-status").textContent = "Replay data missing. Live mode can still be tried.";
    }
  }

  $("color-by").addEventListener("change", (e) => {
    state.colorBy = e.target.value;
    drawLegend();
    drawGraph();
  });
  $("comm-filter").addEventListener("change", (e) => {
    state.community = e.target.value;
    drawLegend();
    drawGraph();
  });
  $("min-weight").addEventListener("input", (e) => {
    state.minWeight = Number(e.target.value);
    drawGraph();
  });
  $("reset-view").addEventListener("click", () => {
    state.community = "top";
    state.colorBy = "community";
    state.minWeight = 1;
    $("comm-filter").value = "top";
    $("color-by").value = "community";
    $("min-weight").value = "1";
    drawLegend();
    drawGraph();
  });
  $("graph").addEventListener("click", (evt) => {
    const p = canvasPoint(evt);
    const node = nearestNode(p.x, p.y);
    if (node) selectNode(node.id);
  });
  $("graph").addEventListener("keydown", (evt) => {
    if (evt.key === "Enter" || evt.key === " ") {
      evt.preventDefault();
      const nodes = visibleNodes();
      if (nodes[0]) selectNode(nodes[0].id);
    }
  });
  $("go-live").addEventListener("click", connectLive);
  $("go-replay").addEventListener("click", () => { state.reduced = false; playReplay(); });
  $("replay-speed").addEventListener("input", () => {
    if (state.replayTimer) playReplay();
  });
  $("stop-live").addEventListener("click", () => {
    stopAll();
    $("live-status").textContent = "Stopped.";
  });

  boot();
})();
