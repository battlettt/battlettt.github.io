/* Interactive PAE Heatmap and per-residue pLDDT + Error sequence strip for RecallFold. */

(function (global) {
  "use strict";

  function isDark() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  function paeColor(val, maxPae, dark) {
    const t = Math.max(0, Math.min(1, val / Math.max(1, maxPae || 31.75)));
    if (dark) {
      // Deep teal-emerald (low PAE = confident relative position) -> dark obsidian (high PAE = uncertain)
      const r = Math.round(16 + t * 24);
      const g = Math.round(185 - t * 148);
      const b = Math.round(129 - t * 84);
      return `rgb(${r},${g},${b})`;
    }
    // Deep forest-teal (low PAE) -> warm archival paper (high PAE)
    const r = Math.round(11 + t * 234);
    const g = Math.round(118 + t * 124);
    const b = Math.round(112 + t * 122);
    return `rgb(${r},${g},${b})`;
  }

  class PaeHeatmap {
    constructor(canvas, readoutEl, onPairHover) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.readoutEl = readoutEl;
      this.onPairHover = onPairHover;
      this.data = null;
      this.hoverCell = null;
      this._bind();
    }

    setData(structData) {
      this.data = structData;
      this.hoverCell = null;
      this.render();
      if (this.readoutEl && structData) {
        this.readoutEl.textContent =
          "Hover or click any cell in the PAE matrix to inspect pairwise relative error and highlight both residues in 3D.";
      }
    }

    _bind() {
      const c = this.canvas;
      const updateFromEvent = (e) => {
        if (!this.data) return;
        const rect = c.getBoundingClientRect();
        const g = this.data.pae_grid_size;
        const padL = 26;
        const padB = 22;
        const plotW = Math.max(10, rect.width - padL - 6);
        const plotH = Math.max(10, rect.height - padB - 6);
        const x = e.clientX - rect.left - padL;
        const y = e.clientY - rect.top - 6;
        if (x < 0 || y < 0 || x >= plotW || y >= plotH) {
          this.hoverCell = null;
          if (this.onPairHover) this.onPairHover(null);
          this.render();
          return;
        }
        const col = Math.min(g - 1, Math.max(0, Math.floor((x / plotW) * g)));
        const row = Math.min(g - 1, Math.max(0, Math.floor((y / plotH) * g)));
        this.hoverCell = [row, col];
        const paeVal = this.data.pae_grid[row][col];
        const len = this.data.sequence_length;
        const resI = Math.min(len, Math.max(1, Math.round(((row + 0.5) / g) * len)));
        const resJ = Math.min(len, Math.max(1, Math.round(((col + 0.5) / g) * len)));
        if (this.readoutEl) {
          this.readoutEl.textContent =
            `Aligned residue ${this.data.seq[resI - 1]}${resI} vs scored residue ${this.data.seq[resJ - 1]}${resJ}: ` +
            `PAE = ${paeVal.toFixed(1)} A (lower is better; dark teal < 5 A means reliable relative placement).`;
        }
        if (this.onPairHover) this.onPairHover([resI, resJ]);
        this.render();
      };

      c.addEventListener("pointermove", updateFromEvent);
      c.addEventListener("click", updateFromEvent);
      c.addEventListener("pointerleave", () => {
        this.hoverCell = null;
        if (this.onPairHover) this.onPairHover(null);
        this.render();
      });
    }

    render() {
      const ctx = this.ctx;
      const d = this.data;
      if (!ctx || !d) return;

      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(180, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
      }

      const dark = isDark();
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const padL = 26;
      const padT = 6;
      const padR = 6;
      const padB = 22;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const g = d.pae_grid_size;
      const cw = plotW / g;
      const ch = plotH / g;

      for (let r = 0; r < g; r++) {
        for (let c = 0; c < g; c++) {
          ctx.fillStyle = paeColor(d.pae_grid[r][c], d.pae_max, dark);
          ctx.fillRect(padL + c * cw, padT + r * ch, cw + 0.4, ch + 0.4);
        }
      }

      // Draw ordered domain boxes along diagonal
      ctx.strokeStyle = dark ? "rgba(251,191,36,0.75)" : "rgba(180,83,9,0.75)";
      ctx.lineWidth = 1.25;
      const len = d.sequence_length;
      for (const dom of d.domains) {
        if (dom.kind !== "ordered" && dom.kind !== "transmembrane") continue;
        const s = ((dom.start - 1) / len) * plotW;
        const e = (dom.end / len) * plotW;
        const sy = ((dom.start - 1) / len) * plotH;
        const ey = (dom.end / len) * plotH;
        ctx.strokeRect(padL + s, padT + sy, e - s, ey - sy);
      }

      // Hover crosshair
      if (this.hoverCell) {
        const [hr, hc] = this.hoverCell;
        ctx.strokeStyle = dark ? "#facc15" : "#111827";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(padL + hc * cw, padT + hr * ch, cw, ch);
      }

      // Axes & ticks
      ctx.strokeStyle = dark ? "#334155" : "#cbd5e1";
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, padT, plotW, plotH);

      ctx.fillStyle = dark ? "#94a3b8" : "#475569";
      ctx.font = '500 10px "Cascadia Mono", Consolas, monospace';
      ctx.fillText("1", padL, padT + plotH + 14);
      const mid = String(Math.round(len / 2));
      ctx.fillText(mid, padL + plotW * 0.5 - 10, padT + plotH + 14);
      const endLbl = String(len);
      ctx.fillText(endLbl, padL + plotW - endLbl.length * 6, padT + plotH + 14);
      ctx.fillText("1", 4, padT + 10);
      ctx.fillText(endLbl, 2, padT + plotH);

      ctx.restore();
    }
  }

  class SequenceProfileStrip {
    constructor(canvas, onSelectResidue) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onSelectResidue = onSelectResidue;
      this.data = null;
      this.expIndex = 0;
      this._bind();
    }

    setData(structData, expIndex) {
      this.data = structData;
      this.expIndex = expIndex || 0;
      this.render();
    }

    _bind() {
      this.canvas.addEventListener("click", (e) => {
        if (!this.data || !this.onSelectResidue) return;
        const rect = this.canvas.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left - 26) / Math.max(10, rect.width - 34)));
        const pos = Math.min(this.data.sequence_length, Math.max(1, Math.round(frac * this.data.sequence_length)));
        this.onSelectResidue(pos);
      });
    }

    render() {
      const ctx = this.ctx;
      const d = this.data;
      if (!ctx || !d) return;

      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.round(rect.width));
      const h = Math.max(96, Math.round(rect.height));
      if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
      }

      const dark = isDark();
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const padL = 26;
      const padR = 8;
      const padT = 10;
      const padB = 20;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const n = d.sequence_length;

      // Threshold guide lines at pLDDT 90, 70, 50
      ctx.strokeStyle = dark ? "rgba(148,163,184,0.18)" : "rgba(15,23,42,0.1)";
      ctx.lineWidth = 1;
      ctx.font = '500 9.5px "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = dark ? "#94a3b8" : "#475569";
      [90, 70, 50].forEach((val) => {
        const y = padT + ph * (1 - val / 100);
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pw, y);
        ctx.stroke();
        ctx.fillText(String(val), 4, y + 3);
      });

      // Shaded experimental coverage span
      const exp = d.experiments && d.experiments[this.expIndex];
      if (exp && exp.af_resnums.length) {
        const s = exp.af_resnums[0];
        const e = exp.af_resnums[exp.af_resnums.length - 1];
        const x0 = padL + ((s - 1) / Math.max(1, n - 1)) * pw;
        const x1 = padL + ((e - 1) / Math.max(1, n - 1)) * pw;
        ctx.fillStyle = dark ? "rgba(45,212,191,0.12)" : "rgba(13,122,126,0.11)";
        ctx.fillRect(x0, padT, Math.max(2, x1 - x0), ph);
      }

      // pLDDT line colored by band
      for (let i = 0; i < n - 1; i++) {
        const x1 = padL + (i / Math.max(1, n - 1)) * pw;
        const x2 = padL + ((i + 1) / Math.max(1, n - 1)) * pw;
        const y1 = padT + ph * (1 - d.plddt[i] / 100);
        const y2 = padT + ph * (1 - d.plddt[i + 1] / 100);
        const sc = d.plddt[i];
        ctx.strokeStyle =
          sc >= 90 ? (dark ? "#4b9cff" : "#0053d6")
          : sc >= 70 ? (dark ? "#5fc5f8" : "#2f9ee0")
          : sc >= 50 ? (dark ? "#f5bc3d" : "#d99216")
          : (dark ? "#ff6b42" : "#d94826");
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Variant pins along top
      (d.variants || []).forEach((v) => {
        const xv = padL + ((v.canonical_pos - 1) / Math.max(1, n - 1)) * pw;
        ctx.fillStyle = v.category === "protective" ? (dark ? "#34d399" : "#059669") : (dark ? "#fb7185" : "#be123c");
        ctx.beginPath();
        ctx.arc(xv, padT + 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = dark ? "#94a3b8" : "#475569";
      ctx.fillText("N-term (1)", padL, h - 5);
      const rightTxt = `C-term (${n})`;
      ctx.fillText(rightTxt, padL + pw - rightTxt.length * 5.6, h - 5);

      ctx.restore();
    }
  }

  global.PaeHeatmap = PaeHeatmap;
  global.SequenceProfileStrip = SequenceProfileStrip;
})(window);
