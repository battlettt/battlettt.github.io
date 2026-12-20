/* RecallFold zero-dependency 3D structural viewer (HTML5 Canvas 2D perspective renderer).
 * Supports trackball orbit, zoom, keyboard navigation, pLDDT / error / domain / rainbow
 * coloring, superposed RCSB experimental overlay with mismatch vectors, spring fly-to
 * variant focus, 4.5 A local contact shells, and PAE residue-pair highlights.
 */

(function (global) {
  "use strict";

  const REDUCED_MOTION =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function isDark() {
    return document.documentElement.getAttribute("data-theme") === "dark";
  }

  function plddtColor(score, dark) {
    if (score >= 90) return dark ? "#4b9cff" : "#0053d6";
    if (score >= 70) return dark ? "#5fc5f8" : "#2f9ee0";
    if (score >= 50) return dark ? "#f5bc3d" : "#d99216";
    return dark ? "#ff6b42" : "#d94826";
  }

  function errorColor(err, dark) {
    if (err === null || err === undefined) return dark ? "rgba(130,148,168,0.28)" : "rgba(120,132,146,0.28)";
    if (err <= 1.0) return dark ? "#34d399" : "#15803d";
    if (err <= 2.0) return dark ? "#38bdf8" : "#0284c7";
    if (err <= 4.0) return dark ? "#fbbf24" : "#d97706";
    return dark ? "#f87171" : "#dc2626";
  }

  function domainColor(kind, idx, dark) {
    const orderedPalette = dark
      ? ["#4b9cff", "#2dd4bf", "#60a5fa", "#34d399"]
      : ["#0053d6", "#0d7a7e", "#1d4ed8", "#047857"];
    if (kind === "ordered") return orderedPalette[idx % orderedPalette.length];
    if (kind === "transmembrane") return dark ? "#f59e0b" : "#b45309";
    if (kind === "signal") return dark ? "#94a3b8" : "#64748b";
    return dark ? "#f87171" : "#c2410c";
  }

  function rainbowColor(t, dark) {
    const hue = Math.round(215 - t * 205);
    const sat = dark ? 78 : 74;
    const lig = dark ? 60 : 44;
    return `hsl(${hue}, ${sat}%, ${lig}%)`;
  }

  function hexOrCssWithAlpha(css, alpha) {
    if (css.startsWith("rgba(")) return css;
    if (css.startsWith("#") && css.length === 7) {
      const r = parseInt(css.slice(1, 3), 16);
      const g = parseInt(css.slice(3, 5), 16);
      const b = parseInt(css.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
    }
    return css;
  }

  class ProteinViewer3D {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.callbacks = callbacks || {};

      this.data = null;
      this.expIndex = 0;
      this.colorMode = "plddt"; // plddt | error | domain | rainbow
      this.showExperiment = true;
      this.showVectors = false;
      this.showVariants = true;
      this.autoSpin = !REDUCED_MOTION;

      // Camera state
      this.rotX = -0.28;
      this.rotY = 0.55;
      this.zoom = 1.0;
      this.targetZoom = 1.0;
      this.pan = [0, 0, 0];
      this.targetPan = [0, 0, 0];

      // Interactive state
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.hoveredResIdx = null;
      this.selectedVariantPos = null;
      this.paePair = null; // [resA, resB] 1-indexed
      this.screenPoints = [];
      this.animId = null;
      this.lastTime = 0;
      this.pulsePhase = 0;

      this._bindEvents();
      this._resize();
      this._startLoop();
    }

    setStructure(structData) {
      this.data = structData;
      this.expIndex = 0;
      this.selectedVariantPos = null;
      this.hoveredResIdx = null;
      this.paePair = null;
      this._buildResidueLookups();
      this.resetView(true);
    }

    _buildResidueLookups() {
      const d = this.data;
      if (!d) return;
      const n = d.sequence_length;
      this.domainLookup = new Array(n).fill(null);
      let ordCount = 0;
      d.domains.forEach((dom) => {
        const idx = dom.kind === "ordered" ? ordCount++ : 0;
        for (let r = Math.max(1, dom.start); r <= Math.min(n, dom.end); r++) {
          this.domainLookup[r - 1] = { name: dom.name, kind: dom.kind, ordIdx: idx };
        }
      });
      this._rebuildExpLookup();
    }

    _rebuildExpLookup() {
      const d = this.data;
      this.expErrorMap = new Map();
      this.expCoordMap = new Map();
      if (!d || !d.experiments || !d.experiments.length) return;
      const exp = d.experiments[this.expIndex] || d.experiments[0];
      for (let i = 0; i < exp.af_resnums.length; i++) {
        const r = exp.af_resnums[i];
        this.expErrorMap.set(r, exp.errors[i]);
        this.expCoordMap.set(r, exp.exp_ca[i]);
      }
    }

    setExperimentIndex(idx) {
      this.expIndex = idx;
      this._rebuildExpLookup();
      this.render();
    }

    setColorMode(mode) {
      this.colorMode = mode;
      this.render();
    }

    setShowExperiment(flag) {
      this.showExperiment = Boolean(flag);
      this.render();
    }

    setShowVectors(flag) {
      this.showVectors = Boolean(flag);
      this.render();
    }

    setAutoSpin(flag) {
      this.autoSpin = Boolean(flag);
    }

    setPaePair(pair) {
      this.paePair = pair;
      this.render();
    }

    resetView(immediate) {
      this.selectedVariantPos = null;
      this.targetPan = [0, 0, 0];
      this.targetZoom = 1.0;
      if (immediate || REDUCED_MOTION) {
        this.pan = [0, 0, 0];
        this.zoom = 1.0;
        this.rotX = -0.28;
        this.rotY = 0.55;
      }
      this.render();
    }

    focusVariant(canonicalPos) {
      if (!this.data) return;
      const idx = canonicalPos - 1;
      if (idx < 0 || idx >= this.data.af_ca.length) return;
      this.selectedVariantPos = canonicalPos;
      const pt = this.data.af_ca[idx];
      this.targetPan = [-pt[0], -pt[1], -pt[2]];
      this.targetZoom = Math.min(2.35, Math.max(1.55, this.data.bounding_radius / 34.0));
      this.autoSpin = false;
      if (this.callbacks.onSpinChange) this.callbacks.onSpinChange(false);
      if (REDUCED_MOTION) {
        this.pan = [...this.targetPan];
        this.zoom = this.targetZoom;
      }
      this.render();
    }

    zoomBy(factor) {
      this.targetZoom = Math.max(0.55, Math.min(5.0, this.targetZoom * factor));
      if (REDUCED_MOTION) this.zoom = this.targetZoom;
      this.render();
    }

    _resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(240, Math.round(rect.height));
      if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
      }
      this.width = w;
      this.height = h;
      this.dpr = dpr;
    }

    _bindEvents() {
      const c = this.canvas;
      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(() => {
          this._resize();
          this.render();
        });
        this._ro.observe(c);
      } else {
        window.addEventListener("resize", () => {
          this._resize();
          this.render();
        });
      }

      const onPointerDown = (e) => {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.autoSpin = false;
        if (this.callbacks.onSpinChange) this.callbacks.onSpinChange(false);
        if (c.setPointerCapture && e.pointerId !== undefined) {
          try { c.setPointerCapture(e.pointerId); } catch (_) {}
        }
      };

      const onPointerMove = (e) => {
        const rect = c.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        if (this.dragging) {
          const dx = e.clientX - this.lastX;
          const dy = e.clientY - this.lastY;
          this.lastX = e.clientX;
          this.lastY = e.clientY;
          this.rotY += dx * 0.0085;
          this.rotX = Math.max(-1.45, Math.min(1.45, this.rotX + dy * 0.0085));
          this.render();
        } else {
          this._pickResidue(mx, my);
        }
      };

      const onPointerUp = () => {
        this.dragging = false;
      };

      c.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      c.addEventListener("pointerleave", () => {
        if (!this.dragging) {
          this.hoveredResIdx = null;
          if (this.callbacks.onHoverResidue) this.callbacks.onHoverResidue(null);
          this.render();
        }
      });

      c.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const factor = e.deltaY > 0 ? 0.9 : 1.11;
          this.zoomBy(factor);
        },
        { passive: false }
      );

      c.addEventListener("keydown", (e) => {
        const step = 0.14;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          this.autoSpin = false;
          this.rotY -= step;
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          this.autoSpin = false;
          this.rotY += step;
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          this.autoSpin = false;
          this.rotX = Math.max(-1.45, this.rotX - step);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          this.autoSpin = false;
          this.rotX = Math.min(1.45, this.rotX + step);
        } else if (e.key === "+" || e.key === "=") {
          e.preventDefault();
          this.zoomBy(1.15);
        } else if (e.key === "-") {
          e.preventDefault();
          this.zoomBy(0.87);
        } else if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          this.resetView(false);
        } else if (e.key === " ") {
          e.preventDefault();
          this.autoSpin = !this.autoSpin;
          if (this.callbacks.onSpinChange) this.callbacks.onSpinChange(this.autoSpin);
        }
        this.render();
      });
    }

    _pickResidue(mx, my) {
      if (!this.data || !this.screenPoints.length) return;
      let bestIdx = null;
      let bestDist2 = 196; // 14px radius
      for (let i = 0; i < this.screenPoints.length; i++) {
        const sp = this.screenPoints[i];
        const dx = sp.x - mx;
        const dy = sp.y - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist2) {
          bestDist2 = d2;
          bestIdx = i;
        }
      }
      if (bestIdx !== this.hoveredResIdx) {
        this.hoveredResIdx = bestIdx;
        if (this.callbacks.onHoverResidue) {
          if (bestIdx === null) {
            this.callbacks.onHoverResidue(null);
          } else {
            const resnum = this.data.resnums[bestIdx];
            const dom = this.domainLookup[bestIdx];
            this.callbacks.onHoverResidue({
              resnum,
              aa: this.data.seq[bestIdx],
              plddt: this.data.plddt[bestIdx],
              domain: dom ? dom.name : "Unannotated region",
              expError: this.expErrorMap.has(resnum) ? this.expErrorMap.get(resnum) : null,
            });
          }
        }
        this.render();
      }
    }

    _project(xyz, cosY, sinY, cosX, sinX, scale, fov, cx, cy) {
      const px = xyz[0] + this.pan[0];
      const py = xyz[1] + this.pan[1];
      const pz = xyz[2] + this.pan[2];

      const x1 = px * cosY + pz * sinY;
      const z1 = -px * sinY + pz * cosY;
      const y2 = py * cosX - z1 * sinX;
      const z2 = py * sinX + z1 * cosX;

      const depth = fov / Math.max(18, fov - z2);
      return {
        x: cx + x1 * scale * depth,
        y: cy - y2 * scale * depth,
        z: z2,
        depth,
      };
    }

    _startLoop() {
      const tick = (now) => {
        const dt = Math.min(0.05, (now - (this.lastTime || now)) / 1000);
        this.lastTime = now;
        let dirty = false;

        if (this.autoSpin && !this.dragging && !REDUCED_MOTION) {
          this.rotY += dt * 0.24;
          dirty = true;
        }

        // Spring interpolation for smooth variant fly-to and zoom
        const ease = REDUCED_MOTION ? 1.0 : Math.min(1.0, dt * 7.5);
        for (let k = 0; k < 3; k++) {
          const diff = this.targetPan[k] - this.pan[k];
          if (Math.abs(diff) > 0.02) {
            this.pan[k] += diff * ease;
            dirty = true;
          }
        }
        const zDiff = this.targetZoom - this.zoom;
        if (Math.abs(zDiff) > 0.002) {
          this.zoom += zDiff * ease;
          dirty = true;
        }

        if (this.selectedVariantPos !== null && !REDUCED_MOTION) {
          this.pulsePhase += dt * 2.8;
          dirty = true;
        }

        if (dirty && this.data) {
          this.render();
        }
        this.animId = window.requestAnimationFrame(tick);
      };
      this.animId = window.requestAnimationFrame(tick);
    }

    render() {
      const ctx = this.ctx;
      const d = this.data;
      if (!ctx || !d) return;
      this._resize();

      const dark = isDark();
      const w = this.width;
      const h = this.height;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Subtle archival-slate radial stage background (no purple gradients)
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      if (dark) {
        grad.addColorStop(0, "#17222e");
        grad.addColorStop(1, "#0b1016");
      } else {
        grad.addColorStop(0, "#fdfcf9");
        grad.addColorStop(1, "#ebe6db");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle laboratory scale grid
      ctx.strokeStyle = dark ? "rgba(148,163,184,0.06)" : "rgba(30,41,59,0.045)";
      ctx.lineWidth = 1;
      const gridStep = 44;
      for (let gx = (w % gridStep) / 2; gx < w; gx += gridStep) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = (h % gridStep) / 2; gy < h; gy += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const cosY = Math.cos(this.rotY);
      const sinY = Math.sin(this.rotY);
      const cosX = Math.cos(this.rotX);
      const sinX = Math.sin(this.rotX);

      const radius = Math.max(18, d.bounding_radius || 40);
      const baseScale = (Math.min(w, h) * 0.42) / radius;
      const scale = baseScale * this.zoom;
      const fov = radius * 3.8;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Project all AlphaFold CA coordinates
      const n = d.af_ca.length;
      const proj = new Array(n);
      for (let i = 0; i < n; i++) {
        proj[i] = this._project(d.af_ca[i], cosY, sinY, cosX, sinX, scale, fov, cx, cy);
      }
      this.screenPoints = proj;

      // Collect depth-sorted draw primitives
      const drawList = [];

      // 1. AlphaFold backbone segments
      for (let i = 0; i < n - 1; i++) {
        const p1 = proj[i];
        const p2 = proj[i + 1];
        const zMid = 0.5 * (p1.z + p2.z);
        let col;
        if (this.colorMode === "plddt") {
          col = plddtColor(0.5 * (d.plddt[i] + d.plddt[i + 1]), dark);
        } else if (this.colorMode === "error") {
          const e1 = this.expErrorMap.get(d.resnums[i]);
          col = errorColor(e1, dark);
        } else if (this.colorMode === "domain") {
          const dom = this.domainLookup[i];
          col = dom ? domainColor(dom.kind, dom.ordIdx, dark) : (dark ? "#64748b" : "#94a3b8");
        } else {
          col = rainbowColor(i / Math.max(1, n - 1), dark);
        }
        drawList.push({
          z: zMid,
          kind: "af_seg",
          p1,
          p2,
          color: col,
          isDisordered: d.plddt[i] < 50 && d.plddt[i + 1] < 50,
        });
      }

      // 2. Experimental overlay (superposed RCSB PDB chain)
      const activeExp = d.experiments && d.experiments.length ? d.experiments[this.expIndex] || d.experiments[0] : null;
      if (this.showExperiment && activeExp) {
        const expProj = activeExp.exp_ca.map((xyz) =>
          this._project(xyz, cosY, sinY, cosX, sinX, scale, fov, cx, cy)
        );
        const expCol = dark ? "#2dd4bf" : "#0b7276";
        for (let i = 0; i < expProj.length - 1; i++) {
          const r1 = activeExp.af_resnums[i];
          const r2 = activeExp.af_resnums[i + 1];
          // Skip drawing tube across unresolved experimental gaps
          if (r2 - r1 > 2) continue;
          const raw1 = activeExp.exp_ca[i];
          const raw2 = activeExp.exp_ca[i + 1];
          const d3 = Math.hypot(raw1[0] - raw2[0], raw1[1] - raw2[1], raw1[2] - raw2[2]);
          if (d3 > 5.8) continue;
          drawList.push({
            z: 0.5 * (expProj[i].z + expProj[i + 1].z) + 0.15,
            kind: "exp_seg",
            p1: expProj[i],
            p2: expProj[i + 1],
            color: expCol,
          });
        }

        // Optional mismatch vectors connecting AF residue -> experimental residue
        if (this.showVectors) {
          const step = activeExp.af_resnums.length > 220 ? 2 : 1;
          for (let i = 0; i < activeExp.af_resnums.length; i += step) {
            const afPos = activeExp.af_resnums[i];
            const err = activeExp.errors[i];
            if (err < 1.2) continue;
            const pAf = proj[afPos - 1];
            const pEx = expProj[i];
            if (!pAf || !pEx) continue;
            drawList.push({
              z: 0.5 * (pAf.z + pEx.z) - 0.1,
              kind: "vec",
              p1: pAf,
              p2: pEx,
              err,
            });
          }
        }
      }

      // 3. Variant markers + 4.5 A contact shell when focused
      if (this.showVariants && d.variants) {
        for (const v of d.variants) {
          const idx = v.canonical_pos - 1;
          if (idx < 0 || idx >= n) continue;
          const pt = proj[idx];
          const isSelected = this.selectedVariantPos === v.canonical_pos;
          drawList.push({
            z: pt.z + 2.5,
            kind: "variant",
            pt,
            variant: v,
            selected: isSelected,
          });

          if (isSelected && v.heavy_atom_contacts_4_5A) {
            v.heavy_atom_contacts_4_5A.forEach((c, cRank) => {
              const cIdx = c.resnum - 1;
              if (cIdx < 0 || cIdx >= n) return;
              const cPt = proj[cIdx];
              drawList.push({
                z: 0.5 * (pt.z + cPt.z) + 1.8,
                kind: "contact",
                p1: pt,
                p2: cPt,
                contact: c,
                showLabel: cRank < 4,
              });
            });
          }
        }
      }

      // 4. PAE hovered pair arc
      if (this.paePair && this.paePair.length === 2) {
        const pA = proj[this.paePair[0] - 1];
        const pB = proj[this.paePair[1] - 1];
        if (pA && pB) {
          drawList.push({ z: Math.max(pA.z, pB.z) + 3.0, kind: "pae_pair", p1: pA, p2: pB });
        }
      }

      // Depth sort back-to-front
      drawList.sort((a, b) => a.z - b.z);

      const minZ = -radius * 1.2;
      const maxZ = radius * 1.2;
      const depthAlpha = (z) => {
        const t = Math.max(0, Math.min(1, (z - minZ) / Math.max(1, maxZ - minZ)));
        return 0.32 + 0.68 * t;
      };

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const placedLabels = [];

      function placeLabelNonOverlapping(x, y, tw, th) {
        let ly = y;
        for (let attempt = 0; attempt < 6; attempt++) {
          const hit = placedLabels.some(
            (b) => x < b.x + b.w + 4 && x + tw + 4 > b.x && ly - th < b.y + 3 && ly + 3 > b.y - b.h
          );
          if (!hit) break;
          ly += attempt % 2 === 0 ? -(th + 5) : (th + 5) * (attempt + 1);
        }
        placedLabels.push({ x, y: ly, w: tw, h: th });
        return { x, y: ly };
      }

      for (const item of drawList) {
        if (item.kind === "af_seg") {
          const alpha = depthAlpha(item.z) * (this.selectedVariantPos ? 0.85 : 0.96);
          const lw = (item.isDisordered ? 2.1 : 3.7) * Math.max(0.65, Math.min(1.6, item.p1.depth * Math.sqrt(this.zoom)));
          ctx.strokeStyle = hexOrCssWithAlpha(item.color, alpha);
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.moveTo(item.p1.x, item.p1.y);
          ctx.lineTo(item.p2.x, item.p2.y);
          ctx.stroke();

          // Subtle specular highlight on front-facing ordered backbone
          if (!item.isDisordered && alpha > 0.72) {
            ctx.strokeStyle = dark ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.28)";
            ctx.lineWidth = Math.max(0.8, lw * 0.28);
            ctx.beginPath();
            ctx.moveTo(item.p1.x - 0.5, item.p1.y - 0.5);
            ctx.lineTo(item.p2.x - 0.5, item.p2.y - 0.5);
            ctx.stroke();
          }
        } else if (item.kind === "exp_seg") {
          const alpha = Math.min(0.95, depthAlpha(item.z) + 0.08);
          const lw = 2.6 * Math.max(0.65, Math.min(1.45, item.p1.depth * Math.sqrt(this.zoom)));
          ctx.strokeStyle = hexOrCssWithAlpha(item.color, alpha);
          ctx.lineWidth = lw;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.moveTo(item.p1.x, item.p1.y);
          ctx.lineTo(item.p2.x, item.p2.y);
          ctx.stroke();
        } else if (item.kind === "vec") {
          ctx.save();
          ctx.strokeStyle = item.err > 4.0
            ? (dark ? "rgba(248,113,113,0.72)" : "rgba(220,38,38,0.62)")
            : (dark ? "rgba(251,191,36,0.68)" : "rgba(217,119,6,0.58)");
          ctx.lineWidth = 1.25;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(item.p1.x, item.p1.y);
          ctx.lineTo(item.p2.x, item.p2.y);
          ctx.stroke();
          ctx.restore();
        } else if (item.kind === "contact") {
          ctx.save();
          ctx.strokeStyle = dark ? "rgba(251,146,60,0.88)" : "rgba(180,83,9,0.82)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(item.p1.x, item.p1.y);
          ctx.lineTo(item.p2.x, item.p2.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Neighbor node & label
          ctx.fillStyle = dark ? "#fb923c" : "#b45309";
          ctx.beginPath();
          ctx.arc(item.p2.x, item.p2.y, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = dark ? "#0b1016" : "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          if (item.showLabel) {
            ctx.font = '600 10.5px "Cascadia Mono", Consolas, monospace';
            const lbl = `${item.contact.label} (${item.contact.min_dist_angstrom.toFixed(1)}A)`;
            const tw = ctx.measureText(lbl).width;
            const dx = item.p2.x - item.p1.x;
            const dy = item.p2.y - item.p1.y;
            const dLen = Math.max(1, Math.hypot(dx, dy));
            const rawX = item.p2.x + (dx / dLen) * 14 + (dx < 0 ? -tw - 8 : 6);
            const rawY = item.p2.y + (dy / dLen) * 10;
            const clampedX = Math.max(10, Math.min(w - tw - 16, rawX));
            const clampedY = Math.max(22, Math.min(h - 14, rawY));
            const pos = placeLabelNonOverlapping(clampedX, clampedY, tw + 8, 16);
            ctx.fillStyle = dark ? "rgba(11,16,22,0.88)" : "rgba(255,255,255,0.94)";
            ctx.fillRect(pos.x, pos.y - 12, tw + 8, 16);
            ctx.strokeStyle = dark ? "rgba(251,146,60,0.45)" : "rgba(180,83,9,0.4)";
            ctx.lineWidth = 1;
            ctx.strokeRect(pos.x, pos.y - 12, tw + 8, 16);
            ctx.fillStyle = dark ? "#fed7aa" : "#7c2d12";
            ctx.fillText(lbl, pos.x + 4, pos.y);
          }
          ctx.restore();
        } else if (item.kind === "variant") {
          const v = item.variant;
          const pt = item.pt;
          const r = item.selected ? 7.8 : 5.4;
          const fill =
            v.category === "protective"
              ? (dark ? "#34d399" : "#059669")
              : v.category === "functional"
              ? (dark ? "#fbbf24" : "#b45309")
              : (dark ? "#fb7185" : "#be123c");

          if (item.selected) {
            const pulse = REDUCED_MOTION ? 14 : 13 + Math.sin(this.pulsePhase) * 3.5;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pulse, 0, Math.PI * 2);
            ctx.strokeStyle = hexOrCssWithAlpha(fill, 0.55);
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = dark ? "#0b1016" : "#ffffff";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Clean floating tag with anti-collision
          ctx.font = item.selected
            ? '700 11.5px "Segoe UI", system-ui, sans-serif'
            : '600 10.5px "Segoe UI", system-ui, sans-serif';
          const tag = v.short_name;
          const tw = ctx.measureText(tag).width;
          const rawBx = Math.max(10, Math.min(w - tw - 18, pt.x + r + 7));
          const rawBy = Math.max(22, Math.min(h - 14, pt.y - 6));
          const pos = placeLabelNonOverlapping(rawBx, rawBy, tw + 10, 17);
          ctx.fillStyle = dark ? "rgba(15,23,32,0.9)" : "rgba(255,255,255,0.94)";
          ctx.fillRect(pos.x - 3, pos.y - 11, tw + 8, 16);
          ctx.strokeStyle = hexOrCssWithAlpha(fill, 0.65);
          ctx.lineWidth = 1;
          ctx.strokeRect(pos.x - 3, pos.y - 11, tw + 8, 16);
          ctx.fillStyle = dark ? "#f8fafc" : "#0f172a";
          ctx.fillText(tag, pos.x + 1, pos.y + 1);
        } else if (item.kind === "pae_pair") {
          ctx.save();
          ctx.strokeStyle = dark ? "#facc15" : "#b45309";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(item.p1.x, item.p1.y);
          ctx.lineTo(item.p2.x, item.p2.y);
          ctx.stroke();
          ctx.setLineDash([]);
          [item.p1, item.p2].forEach((p) => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
            ctx.fillStyle = dark ? "#facc15" : "#d97706";
            ctx.fill();
            ctx.strokeStyle = dark ? "#0b1016" : "#ffffff";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          });
          ctx.restore();
        }
      }

      // Highlight hovered residue ring on top
      if (this.hoveredResIdx !== null && proj[this.hoveredResIdx]) {
        const hp = proj[this.hoveredResIdx];
        ctx.beginPath();
        ctx.arc(hp.x, hp.y, 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = dark ? "#f8fafc" : "#0f172a";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Scale bar (10 Angstroms) in bottom-left of canvas
      const barPx = 10 * scale;
      if (barPx > 14 && barPx < w * 0.4) {
        const bx = 18;
        const by = h - 18;
        ctx.strokeStyle = dark ? "rgba(226,232,240,0.72)" : "rgba(15,23,42,0.68)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + barPx, by);
        ctx.moveTo(bx, by - 4);
        ctx.lineTo(bx, by + 4);
        ctx.moveTo(bx + barPx, by - 4);
        ctx.lineTo(bx + barPx, by + 4);
        ctx.stroke();
        ctx.font = '600 10.5px "Cascadia Mono", Consolas, monospace';
        ctx.fillStyle = dark ? "rgba(226,232,240,0.8)" : "rgba(15,23,42,0.75)";
        ctx.fillText("10 A", bx + barPx + 7, by + 3.5);
      }

      ctx.restore();
    }
  }

  global.ProteinViewer3D = ProteinViewer3D;
})(window);
