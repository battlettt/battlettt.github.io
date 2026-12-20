/* Draws the page from window.COOP. Each part is wrapped so one failure cannot blank the rest. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var D = window.COOP;

  function $(id) { return document.getElementById(id); }
  function part(name, fn) {
    try { fn(); } catch (err) { console.error("part failed: " + name, err); }
  }
  function el(tag, attrs, parent, text) {
    var node = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }
  function make(tag, cls, parent, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }
  function money(v) { return "$" + v.toFixed(2); }
  function signed(v) {
    var r = Math.round(v);
    return (r > 0 ? "+" : r < 0 ? "-" : "") + Math.abs(r) + "%";
  }
  function colour(country) { return country === "Canada" ? "var(--canada)" : "var(--usa)"; }

  /* Guilloche rosette, the pattern printed on cheques. */
  part("rosette", function () {
    var svg = document.querySelector(".rosette");
    for (var ring = 0; ring < 6; ring++) {
      var d = "";
      for (var i = 0; i <= 720; i++) {
        var t = (i / 720) * Math.PI * 2;
        var r = 38 + ring * 9 + 9 * Math.sin(12 * t + ring * 0.9);
        d += (i ? "L" : "M") + (r * Math.cos(t)).toFixed(1) + " " + (r * Math.sin(t)).toFixed(1);
      }
      el("path", { d: d + "Z" }, svg);
    }
  });

  if (!D || !window.Estimator) return; // the server-rendered figures stay on screen

  /* ---------- estimator ---------- */
  part("estimator", function () {
    var post = D.posterior, support = D.support, form = $("controls");
    var fields = {};
    ["family", "city", "term", "level", "company"].forEach(function (n) { fields[n] = form.elements[n]; });

    function fill(select, values, chosen) {
      select.textContent = "";
      values.forEach(function (v) {
        var o = document.createElement("option");
        o.value = v[0];
        o.textContent = v[1];
        select.appendChild(o);
      });
      if (values.some(function (v) { return v[0] === chosen; })) select.value = chosen;
      select.disabled = false;
    }
    function country() { return form.elements.country.value; }
    function cell(family) { return support.family_country[family + " | " + country()] || 0; }

    function fillByCountry(wantCity) {
      var families = Object.keys(post.family).sort(function (a, b) {
        return (a === "Other") - (b === "Other") || a.localeCompare(b);
      });
      fill(fields.family, families.map(function (f) { return [f, f + " (" + cell(f) + ")"]; }), fields.family.value);
      var cities = support.cities[country()].slice().sort(function (a, b) {
        return (a.indexOf("Elsewhere") === 0) - (b.indexOf("Elsewhere") === 0) || a.localeCompare(b);
      });
      var fallback = country() === "Canada" ? "Toronto, ON" : "San Francisco, CA";
      fill(fields.city, cities.map(function (c) { return [c, c + " (" + support.city_group[c] + ")"]; }),
        cities.indexOf(wantCity) >= 0 ? wantCity : fallback);
      var names = Object.keys(support.company).filter(function (c) {
        return support.company[c].countries.indexOf(country()) >= 0;
      }).sort(function (a, b) { return a.localeCompare(b); });
      fill(fields.company, [["", "A company the model has not seen"]].concat(names.map(function (c) {
        return [c, c + " (" + support.company[c].n + ")"];
      })), fields.company.value);
    }

    function counted(values, order) {
      return order.filter(function (v) { return support[values][v]; })
        .map(function (v) { return [v, v + " (" + support[values][v] + ")"]; });
    }
    fill(fields.term, counted("term", ["Summer 2027", "Fall 2027", "Winter 2027", "Spring 2027", "2027, term not stated"]), D.example.term);
    fill(fields.level, counted("level", ["Undergrad or unstated", "Masters or MBA", "PhD"]), D.example.level);
    fields.family.value = "";
    fillByCountry(D.example.city);
    fields.family.value = D.example.family;

    function ruler(result, level, cur) {
      var box = $("ruler");
      box.textContent = "";
      var W = 640, H = 74, scale = Math.max(1, W / Math.max(box.clientWidth, 1)), lo = result.ranges["0.9"][0], hi = result.ranges["0.9"][1];
      var min = Math.floor(lo * 0.85 / 5) * 5, max = Math.ceil(hi * 1.08 / 5) * 5;
      function x(v) { return 12 + ((v - min) / (max - min)) * (W - 24); }
      var svg = el("svg", { viewBox: "0 0 " + W + " " + (H + (scale > 1.3 ? 14 : 0)) }, box);
      var step = max - min > 80 ? 20 : max - min > 40 ? 10 : 5;
      for (var v = min; v <= max; v += 1) {
        var big = v % step === 0;
        el("line", { x1: x(v), x2: x(v), y1: 44, y2: big ? 58 : 50, "class": "axis", opacity: big ? 1 : 0.35 }, svg);
        if (big) el("text", { x: x(v), y: 70 + (scale > 1.3 ? 12 : 0), "text-anchor": "middle", "font-size": 12 * scale }, svg, "$" + v);
      }
      el("line", { x1: 12, x2: W - 12, y1: 44, y2: 44, "class": "axis" }, svg);
      var r = result.ranges[level];
      el("rect", { x: x(r[0]), y: 16, width: x(r[1]) - x(r[0]), height: 26, fill: colour(cur), opacity: 0.22 }, svg);
      [r[0], r[1]].forEach(function (e) {
        el("line", { x1: x(e), x2: x(e), y1: 10, y2: 44, stroke: colour(cur), "stroke-width": 2.5 }, svg);
      });
      el("line", { x1: x(result.median), x2: x(result.median), y1: 6, y2: 44, stroke: "var(--ink)", "stroke-width": 4 }, svg);
      box.setAttribute("aria-label", "Middle estimate " + money(result.median) + ", range " + money(r[0]) + " to " + money(r[1]) + " an hour");
    }

    function median(values) {
      var s = values.slice().sort(function (a, b) { return a - b; });
      return (s[Math.floor((s.length - 1) / 2)] + s[Math.ceil((s.length - 1) / 2)]) / 2;
    }

    function ledger(result, choice) {
      var body = $("ledger");
      body.textContent = "";
      var k = choice.country === "United States" ? post.usdcad : 1;
      var cur = choice.country === "United States" ? "USD" : "CAD";
      function row(label, value) {
        var tr = make("tr", "", body);
        var th = make("th", "", tr, label);
        th.scope = "row";
        make("td", "", tr, value);
      }
      var parts = result.parts;
      row("Typical summer undergrad posting in Canada", money(Math.exp(median(parts.start)) / k) + " " + cur);
      var steps = [
        ["country", "Country: " + choice.country + (cur === "USD" ? " (in USD)" : "")],
        ["role", "Role: " + choice.family],
        ["city", "City: " + choice.city],
        ["company", choice.company ? "Company: " + choice.company : "Company: unknown, so no shift"],
        ["term", "Term: " + choice.term],
        ["level", "Level: " + choice.level]
      ];
      steps.forEach(function (s) {
        var shift = s[0] === "company" && !choice.company ? 0 : median(parts[s[0]]);
        row(s[1], signed(Math.expm1(shift) * 100));
      });
      row("Middle estimate", money(result.median) + " " + cur);
    }

    function update() {
      var choice = { country: country(), family: fields.family.value, city: fields.city.value,
        term: fields.term.value, level: fields.level.value, company: fields.company.value || null };
      var level = form.elements.level_of.value;
      var result = window.Estimator.estimate(post, choice, post.usdcad);
      var cur = choice.country === "United States" ? "USD" : "CAD";
      var r = result.ranges[level], pct = Math.round(level * 100);
      $("median").textContent = money(result.median);
      $("unit").textContent = cur + " an hour, middle estimate";
      $("range").textContent = pct + "% range: " + money(r[0]) + " to " + money(r[1]);
      $("stub-where").textContent = [choice.family, choice.city, choice.term].join(", ");
      var held = D.coverage[choice.company ? "folds by posting" : "folds by company"][level];
      $("trust").textContent = "Tested on postings the model had not seen" +
        (choice.company ? "" : ", from companies it had not seen") + ": the " + pct +
        "% range held the real figure " + Math.round(held * 100) + "% of the time (n = " + D.coverage_n.toLocaleString("en-CA") + ").";
      var bits = [cell(choice.family) + " priced postings for this role in " + choice.country,
        support.city_group[choice.city] + " in this city group"];
      if (choice.company) bits.push(support.company[choice.company].n + " from this company");
      $("support").textContent = "Behind this estimate: " + bits.join(", ") + "." +
        (cell(choice.family) < 10 ? " Very few for this role, so it leans on the other roles." : "") +
        " Each step is the median shift, so they need not multiply exactly to the middle estimate.";
      ruler(result, level, choice.country);
      ledger(result, choice);
    }

    form.addEventListener("change", function (e) {
      if (e.target.name === "country") fillByCountry();
      else if (e.target.name === "family") fillByCountry(fields.city.value);
      update();
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    update();
  });

  /* ---------- partial pooling ---------- */
  part("pooling", function () {
    var box = $("pooling"), range = $("pool-range");
    var order = ["Company", "City", "Role within country", "Role"];
    var fills = order.map(function (name) {
      var row = make("div", "bar", box);
      make("span", "", row, name);
      var fillEl = make("i", "fill", make("span", "track", row));
      var num = make("span", "", row);
      return { k: D.effects.pooling_k[name], fill: fillEl, num: num };
    });
    function draw() {
      var n = +range.value;
      $("pool-n").textContent = n;
      fills.forEach(function (f) {
        var w = (100 * n) / (n + f.k);
        f.fill.style.width = w.toFixed(1) + "%";
        f.num.textContent = Math.round(w) + "%";
      });
    }
    range.disabled = false;
    range.addEventListener("input", draw);
    draw();
  });

  /* ---------- dot and whisker charts ---------- */
  function whiskers(box, rows, opts) {
    box.textContent = "";
    var narrow = box.clientWidth > 0 && box.clientWidth < 520;
    var W = narrow ? 360 : 760, label = narrow ? 0 : 290, lineH = narrow ? 46 : 24, top = 24;
    var fs = narrow ? 13 : 12;
    var H = top + rows.length * lineH + 6;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": opts.name }, box);
    var min = Math.min.apply(null, rows.map(function (r) { return r.low; }).concat(opts.ref));
    var max = Math.max.apply(null, rows.map(function (r) { return r.high; }).concat(opts.ref));
    var pad = (max - min) * 0.04;
    min -= pad; max += pad;
    var left = label + 8, right = W - 56;
    var t = opts.log ? Math.log : function (v) { return v; };
    function x(v) { return left + ((t(v) - t(min)) / (t(max) - t(min))) * (right - left); }
    if (opts.log) {
      min = Math.max(0.3, Math.min.apply(null, rows.map(function (r) { return r.low; })) * 0.92);
      max = Math.max.apply(null, rows.map(function (r) { return r.high; })) * 1.08;
    }
    opts.ticks(min, max).forEach(function (v) {
      el("line", { x1: x(v), x2: x(v), y1: top - 6, y2: H - 4, "class": v === opts.ref ? "axis" : "gridline" }, svg);
      el("text", { x: x(v), y: 11, "text-anchor": "middle", "font-size": narrow ? 12 : 11, "class": "quiet" }, svg, opts.tick(v));
    });
    rows.forEach(function (r, i) {
      var y = top + i * lineH + (narrow ? 30 : 12);
      var g = el("g", {}, svg);
      el("title", {}, g, r.label + ": " + opts.value(r.mid) + " (" + opts.value(r.low) + " to " + opts.value(r.high) + "), n = " + r.n);
      if (narrow) el("text", { x: 2, y: y - 14, "font-size": fs }, g, r.label + " (n " + r.n + ")");
      else el("text", { x: label, y: y + 4, "text-anchor": "end", "font-size": fs }, g, r.label + " (n " + r.n + ")");
      el("line", { x1: x(r.low), x2: x(r.high), y1: y, y2: y, stroke: r.colour, "stroke-width": 3, opacity: 0.45 }, g);
      el("circle", { cx: x(r.mid), cy: y, r: 5, fill: r.colour }, g);
      el("text", { x: W - 2, y: narrow ? y - 14 : y + 4, "text-anchor": "end", "font-size": fs }, g, opts.value(r.mid));
    });
  }

  var SHORT = { "Mechanical, civil and industrial": "Mech, civil, industrial", "Finance, accounting and legal": "Finance and legal",
    "Business, strategy and ops": "Business and ops", "Marketing, sales and comms": "Marketing and sales",
    "Public service and community": "Public service", "Hardware and electrical": "Hardware, electrical" };
  function percentTicks(min, max) {
    var step = max - min > 100 ? 40 : max - min > 50 ? 20 : 10;
    if (document.body.clientWidth < 560) step *= 1;
    var out = [];
    for (var v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
    return out;
  }
  var percent = { ref: 0, ticks: percentTicks, tick: signed, value: signed };
  function withName(name) { return Object.assign({ name: name }, percent); }
  function byCountry(list, key, minN) {
    var rows = [];
    ["Canada", "United States"].forEach(function (c) {
      list.filter(function (r) { return r.country === c && r.n >= minN && String(r[key]).indexOf("Elsewhere") !== 0; })
        .sort(function (a, b) { return b.pct - a.pct; })
        .forEach(function (r) {
          rows.push({ label: (key === "family" ? (SHORT[r.family] || r.family) + (c === "Canada" ? ", CA" : ", US") : r[key]), n: r.n, mid: r.pct, low: r.low, high: r.high, colour: colour(c) });
        });
    });
    return rows;
  }
  function legend(box) {
    var ul = make("ul", "key");
    ["Canada", "United States"].forEach(function (c) {
      var li = make("li", "", ul);
      make("i", "", li).style.background = colour(c);
      li.appendChild(document.createTextNode(c));
    });
    box.insertBefore(ul, box.firstChild);
  }

  var redraws = [];
  function chart(name, fn) {
    part(name, fn);
    redraws.push(function () { part(name, fn); });
  }
  chart("roles", function () {
    whiskers($("roles"), byCountry(D.effects.role_effects, "family", 10), withName("Role family effects on pay"));
    legend($("roles"));
  });
  chart("cities", function () {
    whiskers($("cities"), byCountry(D.effects.city_effects, "city", 8), withName("City effects on pay"));
    legend($("cities"));
  });
  chart("companies", function () {
    whiskers($("companies"), D.effects.company_effects.map(function (r) {
      return { label: r.company.length > 30 ? r.company.slice(0, 28) + "..." : r.company, n: r.n, mid: r.pooled_pct, low: r.low, high: r.high, colour: "var(--ink)" };
    }), withName("Company effects on pay"));
  });
  chart("cox", function () {
    var prefix = { family: "Role: ", country: "Place: ", level: "Level: ", sponsorship: "" };
    var other = { "U.S. Citizenship is Required": "US citizenship required", "Does Not Offer Sponsorship": "No sponsorship" };
    var rows = D.survival.cox.map(function (r) {
      var label = r.feature === "company volume" ? "Company posts twice as many"
        : (prefix[r.feature] || "") + (SHORT[r.value] || other[r.value] || r.value);
      return { label: label, n: r.n, mid: r.hazard_ratio, low: r.low, high: r.high, colour: "var(--ink)" };
    }).sort(function (a, b) { return b.mid - a.mid; });
    whiskers($("cox"), rows, { name: "Hazard ratios for closing", ref: 1, log: true,
      ticks: function (min, max) { return [0.5, 0.75, 1, 1.5, 2, 2.5].filter(function (v) { return v >= min && v <= max; }); },
      tick: function (v) { return v + "x"; }, value: function (v) { return v.toFixed(2); } });
    make("p", "note", $("cox"), "Reference groups: software roles, United States, undergraduate or unstated level, no sponsorship statement. A ratio of 1.50 means closing about half again as fast.");
  });

  /* ---------- survival curves ---------- */
  part("km", function () {
    var box = $("km"), picks = $("km-picks"), range = $("km-range");
    var LINES = ["var(--ink)", "var(--canada)", "var(--usa)", "#7a5ea8", "#2f8f6b"];
    var DASH = ["", "", "", "6 3", "2 3"];
    var group = "overall", chosen = [], curves;

    function defaults() {
      curves = D.survival.curves[group];
      var names = Object.keys(curves);
      chosen = group === "family" ? ["Software", "Data and ML", "Hardware and electrical"].filter(function (n) { return curves[n]; })
        : group === "country" ? ["Canada", "United States"] : names;
    }
    function style(name) {
      var i = chosen.indexOf(name);
      if (group === "country") return { c: name === "Canada" ? "var(--canada)" : name === "United States" ? "var(--usa)" : "var(--ink)", d: name.indexOf("Other") === 0 ? "6 3" : "" };
      return { c: LINES[i % LINES.length], d: DASH[i % DASH.length] };
    }
    function buttons() {
      picks.textContent = "";
      if (group === "overall") return;
      Object.keys(curves).forEach(function (name) {
        var b = make("button", "", picks);
        b.type = "button";
        var on = chosen.indexOf(name) >= 0;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        if (on) make("i", "", b).style.background = style(name).c;
        b.appendChild(document.createTextNode(name + " (" + curves[name].n.toLocaleString("en-CA") + ")"));
        b.addEventListener("click", function () {
          var at = chosen.indexOf(name);
          if (at >= 0) { if (chosen.length > 1) chosen.splice(at, 1); }
          else { chosen.push(name); if (chosen.length > 4) chosen.shift(); }
          buttons(); draw();
          var again = Array.prototype.filter.call(picks.children, function (n) { return n.textContent.indexOf(name + " (") === 0; })[0];
          if (again) again.focus();
        });
      });
    }
    function draw() {
      box.textContent = "";
      var narrow = box.clientWidth > 0 && box.clientWidth < 520;
      var W = narrow ? 360 : 760, H = narrow ? 260 : 330, L = 42, R = 8, T = 10, B = 38, day = +range.value;
      var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Share of postings still open by day. The table below lists the figures." }, box);
      function x(d) { return L + (d / 120) * (W - L - R); }
      function y(s) { return T + (1 - s) * (H - T - B); }
      [0, 0.25, 0.5, 0.75, 1].forEach(function (s) {
        el("line", { x1: L, x2: W - R, y1: y(s), y2: y(s), "class": "gridline" }, svg);
        el("text", { x: L - 6, y: y(s) + 4, "text-anchor": "end", "font-size": 11, "class": "quiet" }, svg, s * 100 + "%");
      });
      for (var d = 0; d <= 120; d += narrow ? 30 : 15) el("text", { x: x(d), y: H - 20, "text-anchor": "middle", "font-size": 11, "class": "quiet" }, svg, d);
      el("text", { x: (L + W) / 2, y: H - 3, "text-anchor": "middle", "font-size": 11, "class": "quiet" }, svg, "days since listed");
      var reads = [];
      chosen.forEach(function (name) {
        var c = curves[name], s = style(name);
        function steps(vals) {
          var p = "M" + x(0) + " " + y(vals[0]);
          for (var i = 1; i < vals.length && i <= 120; i++) p += "H" + x(i) + "V" + y(vals[i]);
          return p;
        }
        var n = Math.min(c.surv.length - 1, 120), band = steps(c.high);
        for (var i = n; i >= 0; i--) band += "L" + x(i) + " " + y(c.low[i]) + (i ? "L" + x(i) + " " + y(c.low[i - 1]) : "");
        el("path", { d: band + "Z", fill: s.c, opacity: 0.13 }, svg);
        el("path", { d: steps(c.surv), fill: "none", stroke: s.c, "stroke-width": 2.5, "stroke-dasharray": s.d }, svg);
        if (day <= n) {
          el("circle", { cx: x(day), cy: y(c.surv[day]), r: 4.5, fill: s.c }, svg);
          reads.push(name + ": " + Math.round(c.surv[day] * 100) + "% still open");
        } else reads.push(name + ": too few postings that old");
      });
      el("line", { x1: x(day), x2: x(day), y1: T, y2: H - B, "class": "axis", "stroke-dasharray": "3 3" }, svg);
      $("km-day").textContent = day;
      $("km-read").textContent = "Day " + day + ". " + reads.join(". ") + ".";
    }
    Array.prototype.forEach.call(document.querySelectorAll('input[name="km"]'), function (input) {
      input.disabled = false;
      input.addEventListener("change", function () { group = input.value; defaults(); buttons(); draw(); });
    });
    range.disabled = false;
    range.addEventListener("input", draw);
    function scrub(e) {
      var rect = box.querySelector("svg").getBoundingClientRect();
      var W = box.clientWidth < 520 ? 360 : 760;
      var at = ((e.clientX - rect.left) / rect.width) * W;
      range.value = Math.max(1, Math.min(120, Math.round(((at - 42) / (W - 50)) * 120)));
      draw();
    }
    box.addEventListener("pointermove", scrub);
    box.addEventListener("pointerdown", scrub);
    defaults(); buttons(); draw();
    redraws.push(draw);
  });

  /* Charts pick a narrow or wide layout, so redraw when the width class changes. */
  var narrowNow = window.innerWidth < 640;
  window.addEventListener("resize", function () {
    var narrow = window.innerWidth < 640;
    if (narrow !== narrowNow) { narrowNow = narrow; redraws.forEach(function (f) { f(); }); }
  });
  Array.prototype.forEach.call(document.querySelectorAll("details"), function (d) {
    d.addEventListener("toggle", function () { if (d.open) redraws.forEach(function (f) { f(); }); });
  });
})();
