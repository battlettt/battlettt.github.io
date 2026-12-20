/* RecallFold main application controller.
 * Loads all numbers strictly from pipeline-generated JSON files in ./data/.
 */

(function () {
  "use strict";

  const state = {
    indexData: null,
    structCache: new Map(),
    currentSlug: "apoe",
    currentStruct: null,
    currentExpIndex: 0,
    currentCohort: "excl_tau_7_proteins",
    viewer: null,
    paeChart: null,
    profileStrip: null,
  };

  const $ = (id) => document.getElementById(id);

  function fmt(num, digits) {
    if (num === null || num === undefined || Number.isNaN(num)) return "n/a";
    return Number(num).toFixed(digits);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showError(msg) {
    const el = $("load-error");
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function updateThemeButton() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const btn = $("theme-toggle");
    if (btn) {
      btn.textContent = dark ? "Light mode" : "Dark mode";
      btn.setAttribute("aria-pressed", String(dark));
    }
  }

  function initThemeToggle() {
    updateThemeButton();
    const btn = $("theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      const next = dark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try {
        localStorage.setItem("recallfold-theme", next);
      } catch (_) {}
      updateThemeButton();
      if (state.viewer) state.viewer.render();
      if (state.paeChart) state.paeChart.render();
      if (state.profileStrip) state.profileStrip.render();
    });
  }

  function renderHeadline() {
    const h = state.indexData.headline;
    const ml = state.indexData.lopo_evaluation.excl_tau_7_proteins;
    const plddtModel = ml.models.model_plddt_only;
    const tau = h.tau_monomer_vs_fibril;
    const vh = h.very_high_plddt90_excl_tau;
    const rho = h.spearman_plddt_vs_error_excl_tau;
    const nmr = h.apoe_full_length_nmr;

    $("headline-stats").innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Very-high pLDDT (&ge;90): typical lab error</div>
        <div class="stat-val">${fmt(vh.median_error_angstrom, 2)} A</div>
        <div class="stat-sub">Median over ${vh.n_residues.toLocaleString()} residues in 7 folded proteins. 95% CI [${fmt(vh.median_error_ci_95[0], 2)}, ${fmt(vh.median_error_ci_95[1], 2)}] A from resampling whole proteins</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Do low-confidence residues have larger errors?</div>
        <div class="stat-val">&rho; = ${fmt(rho.rho, 2)}</div>
        <div class="stat-sub">pLDDT vs lab error, ${rho.n_residues.toLocaleString()} residues, protein-level 95% CI [${fmt(rho.ci_95_protein_bootstrap[0], 2)}, ${fmt(rho.ci_95_protein_bootstrap[1], 2)}]. Negative in every protein</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Flagging bad residues in an unseen protein</div>
        <div class="stat-val">AUROC ${fmt(plddtModel.auroc.point, 2)}</div>
        <div class="stat-sub">Pooled, leave-one-protein-out, 95% CI [${fmt(plddtModel.auroc.ci_95[0], 2)}, ${fmt(plddtModel.auroc.ci_95[1], 2)}]. Within each protein: ${fmt(ml.macro_per_protein_auroc.plddt_only_fold_min, 2)} to ${fmt(ml.macro_per_protein_auroc.plddt_only_fold_max, 2)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Best folded match</div>
        <div class="stat-val">${escapeHtml(h.best_folded_rmsd.gene)} ${fmt(h.best_folded_rmsd.rmsd, 2)} A</div>
        <div class="stat-sub">PDB ${escapeHtml(h.best_folded_rmsd.pdb_id)} &middot; RMSD 95% CI [${fmt(h.best_folded_rmsd.ci_95[0], 2)}, ${fmt(h.best_folded_rmsd.ci_95[1], 2)}] A</div>
      </div>
      <div class="stat-card stat-card-wide">
        <div class="stat-label">Where one number misleads</div>
        <div class="stat-val">Tau ${fmt(tau.rmsd, 1)} A &middot; APOE ${fmt(nmr.global_rmsd_all_models_range[0], 1)} A</div>
        <div class="stat-sub">Tau: a lone predicted chain vs one chain of a ${escapeHtml(tau.pdb_id)} fibril, a different state, not an AlphaFold error. APOE: full-length prediction vs an NMR structure of a monomer-forcing mutant, where even the C-terminal domain fitted on its own is ${fmt(nmr.c_domain_rmsd_all_models_range[0], 0)} A off</div>
      </div>
    `;
  }

  function renderProteinStrip() {
    const strip = $("protein-strip");
    strip.innerHTML = state.indexData.proteins
      .map((p) => {
        const active = p.slug === state.currentSlug ? "active" : "";
        return `
          <button
            type="button"
            role="tab"
            aria-selected="${p.slug === state.currentSlug}"
            class="protein-pill ${active}"
            data-slug="${escapeHtml(p.slug)}"
          >
            <span class="pill-top">
              <span class="pill-gene">${escapeHtml(p.gene)}</span>
              <span class="pill-plddt">${fmt(p.mean_plddt, 1)}</span>
            </span>
            <span class="pill-axis">${escapeHtml(p.axis)}</span>
          </button>
        `;
      })
      .join("");

    strip.querySelectorAll(".protein-pill").forEach((btn) => {
      btn.addEventListener("click", () => selectProtein(btn.dataset.slug));
    });
  }

  function renderLegend(mode) {
    const el = $("legend-items");
    if (mode === "plddt") {
      el.innerHTML = `
        <span class="legend-dot"><span class="swatch" style="background:var(--plddt-vhigh)"></span>Very high (&ge;90)</span>
        <span class="legend-dot"><span class="swatch" style="background:var(--plddt-conf)"></span>Confident (70-90)</span>
        <span class="legend-dot"><span class="swatch" style="background:var(--plddt-low)"></span>Low (50-70)</span>
        <span class="legend-dot"><span class="swatch" style="background:var(--plddt-vlow)"></span>Very low (&lt;50)</span>
      `;
    } else if (mode === "error") {
      el.innerHTML = `
        <span class="legend-dot"><span class="swatch" style="background:#15803d"></span>&le;1.0 A</span>
        <span class="legend-dot"><span class="swatch" style="background:#0284c7"></span>1.0-2.0 A</span>
        <span class="legend-dot"><span class="swatch" style="background:#d97706"></span>2.0-4.0 A</span>
        <span class="legend-dot"><span class="swatch" style="background:#dc2626"></span>&gt;4.0 A</span>
        <span class="legend-dot"><span class="swatch" style="background:rgba(128,138,150,0.45)"></span>No lab coordinates</span>
      `;
    } else if (mode === "domain") {
      el.innerHTML = `
        <span class="legend-dot"><span class="swatch" style="background:var(--plddt-vhigh)"></span>Folded domain</span>
        <span class="legend-dot"><span class="swatch" style="background:var(--accent-func)"></span>Transmembrane</span>
        <span class="legend-dot"><span class="swatch" style="background:var(--plddt-vlow)"></span>Disordered region</span>
        <span class="legend-dot"><span class="swatch" style="background:#64748b"></span>Signal peptide</span>
      `;
    } else {
      el.innerHTML = `
        <span class="legend-dot"><span class="swatch" style="background:#1d4ed8"></span>N-terminus (start)</span>
        <span class="legend-dot"><span class="swatch" style="background:#0d9488"></span>Middle</span>
        <span class="legend-dot"><span class="swatch" style="background:#dc2626"></span>C-terminus (end)</span>
      `;
    }
  }

  function renderVariantDetail(variant) {
    const box = $("variant-detail");
    if (!variant) {
      box.innerHTML =
        "Select any variant chip above to zoom the 3D viewer onto that residue and highlight its 4.5 A local heavy-atom contacts.";
      return;
    }

    const contactsHtml = variant.heavy_atom_contacts_4_5A.length
      ? variant.heavy_atom_contacts_4_5A
          .map(
            (c) =>
              `<span class="contact-pill">${escapeHtml(c.label)} (${fmt(c.min_dist_angstrom, 1)} A)</span>`
          )
          .join("")
      : '<span class="contact-pill">No non-adjacent contacts within 4.5 A (exposed or disordered)</span>';

    const expStr =
      variant.exp_ca_error_angstrom !== null
        ? `${fmt(variant.exp_ca_error_angstrom, 2)} A vs PDB ${escapeHtml(variant.exp_pdb_id)}`
        : "Not resolved in experimental overlay";

    const numNote = variant.numbering_note
      ? `<p style="font-size:0.78rem; color:var(--ink-soft); margin:0.45rem 0 0;"><strong>Numbering note:</strong> ${escapeHtml(variant.numbering_note)}</p>`
      : "";

    box.innerHTML = `
      <h3>${escapeHtml(variant.label)} <span class="badge badge-${escapeHtml(variant.category)}">${escapeHtml(variant.category)}</span></h3>
      <p style="margin:0.25rem 0 0.5rem;">${escapeHtml(variant.clinical_effect)}</p>
      <div class="mono" style="font-size:0.76rem; color:var(--ink-muted);">
        pLDDT: <strong>${fmt(variant.plddt, 1)}</strong> (${escapeHtml(variant.plddt_band.replace("_", " "))}) &middot;
        Burial: <strong>${escapeHtml(variant.burial_class)}</strong> (${variant.ca_neighbors_10A} CA within 10 A) &middot;
        Lab shift: <strong>${expStr}</strong>
      </div>
      <div style="margin-top:0.55rem; font-size:0.76rem; font-weight:700; color:var(--ink-soft);">
        Local heavy-atom contacts (&le;4.5 A in AF model, n=${variant.n_contacts_4_5A}):
      </div>
      <div class="contact-pills">${contactsHtml}</div>
      ${numNote}
    `;
  }

  function renderInspector(pSum, structData) {
    $("insp-title").textContent = `${pSum.gene}: ${pSum.full_name}`;
    $("insp-meta").textContent = `UniProt ${pSum.uniprot} | AFDB v${pSum.afdb_version} | ${pSum.sequence_length} residues | ${pSum.axis}`;
    $("insp-plain").textContent = pSum.plain_summary;
    $("insp-lesson").textContent = pSum.structural_lesson;

    const exp = structData.experiments[state.currentExpIndex] || structData.experiments[0];
    $("hud-exp").textContent = `${exp.pdb_id} (${exp.method.split(" ")[0]}) | RMSD ${fmt(exp.rmsd_all, 2)} A | LDDT ${fmt(exp.lddt_ca, 1)}`;

    $("insp-metrics").innerHTML = `
      <div class="mini-metric">
        <div class="k">Mean pLDDT</div>
        <div class="v">${fmt(pSum.mean_plddt, 1)}</div>
        <div class="s">IQR ${fmt(pSum.plddt_iqr[0], 0)} to ${fmt(pSum.plddt_iqr[1], 0)}</div>
      </div>
      <div class="mini-metric">
        <div class="k">Lab RMSD</div>
        <div class="v">${fmt(exp.rmsd_all, 2)} A</div>
        <div class="s">95% CI [${fmt(exp.rmsd_ci_95[0], 2)}, ${fmt(exp.rmsd_ci_95[1], 2)}]</div>
      </div>
      <div class="mini-metric">
        <div class="k">LDDT-Ca</div>
        <div class="v">${fmt(exp.lddt_ca, 1)}</div>
        <div class="s">${exp.matched_residues} res in ${escapeHtml(exp.pdb_id)}</div>
      </div>
    `;

    const b = pSum.plddt_bands;
    $("insp-band-bar").innerHTML = `
      <div class="band-seg" style="width:${b.very_high_pct}%; background:var(--plddt-vhigh)" title="Very high: ${b.very_high_pct}%"></div>
      <div class="band-seg" style="width:${b.confident_pct}%; background:var(--plddt-conf)" title="Confident: ${b.confident_pct}%"></div>
      <div class="band-seg" style="width:${b.low_pct}%; background:var(--plddt-low)" title="Low: ${b.low_pct}%"></div>
      <div class="band-seg" style="width:${b.very_low_pct}%; background:var(--plddt-vlow)" title="Very low: ${b.very_low_pct}%"></div>
    `;
    $("insp-band-labels").innerHTML = `
      <span>&ge;90: ${fmt(b.very_high_pct, 1)}%</span>
      <span>70-90: ${fmt(b.confident_pct, 1)}%</span>
      <span>50-70: ${fmt(b.low_pct, 1)}%</span>
      <span>&lt;50: ${fmt(b.very_low_pct, 1)}%</span>
    `;

    // Populate experiment selector dropdown
    const sel = $("exp-select");
    sel.innerHTML = structData.experiments
      .map(
        (e, i) =>
          `<option value="${i}" ${i === state.currentExpIndex ? "selected" : ""}>${escapeHtml(e.pdb_id)}: ${escapeHtml(e.label)}</option>`
      )
      .join("");

    // Variant jump buttons
    const vWrap = $("variant-chips");
    vWrap.innerHTML = pSum.variants
      .map(
        (v, idx) =>
          `<button type="button" class="variant-chip ${escapeHtml(v.category)}" data-vidx="${idx}">${escapeHtml(v.short_name)}</button>`
      )
      .join("");

    vWrap.querySelectorAll(".variant-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.vidx);
        const variant = pSum.variants[idx];
        vWrap.querySelectorAll(".variant-chip").forEach((bEl) => bEl.classList.remove("active"));
        btn.classList.add("active");
        state.viewer.focusVariant(variant.canonical_pos);
        renderVariantDetail(variant);
      });
    });

    renderVariantDetail(null);

    // PAE domain breakdown beside PAE chart
    const pae = pSum.pae_stats;
    const interHtml =
      pae.mean_inter_ordered_pae !== null
        ? `<strong>${fmt(pae.mean_inter_ordered_pae, 1)} A</strong> (high values warn that relative orientation between domains is uncertain)`
        : "Single ordered or fully disordered chain (no inter-domain pair)";

    $("pae-domain-summary").innerHTML = `
      <div class="mini-metrics" style="margin-bottom:0.75rem;">
        <div class="mini-metric">
          <div class="k">Local PAE (&le;15 res)</div>
          <div class="v">${fmt(pae.mean_local_pae_15, 1)} A</div>
          <div class="s">Short-range precision</div>
        </div>
        <div class="mini-metric">
          <div class="k">Intra-domain PAE</div>
          <div class="v">${pae.mean_intra_ordered_pae !== null ? fmt(pae.mean_intra_ordered_pae, 1) + " A" : "None"}</div>
          <div class="s">Inside folded domains</div>
        </div>
        <div class="mini-metric">
          <div class="k">Inter-domain PAE</div>
          <div class="v">${pae.mean_inter_ordered_pae !== null ? fmt(pae.mean_inter_ordered_pae, 1) + " A" : "n/a"}</div>
          <div class="s">Between folded domains</div>
        </div>
      </div>
      <div style="font-size:0.84rem; color:var(--ink-muted);">
        <p style="margin:0 0 0.45rem;"><strong>Inter-domain takeaway for ${escapeHtml(pSum.gene)}:</strong> ${interHtml}.</p>
        <div class="contact-pills">
          ${pae.domains
            .map(
              (d) =>
                `<span class="contact-pill">${escapeHtml(d.name)} (${d.start}-${d.end}): PAE ${fmt(d.mean_intra_pae, 1)} A</span>`
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function renderSummaryTable() {
    const tbody = $("summary-tbody");
    tbody.innerHTML = state.indexData.proteins
      .map((p) => {
        const e = p.primary_experiment;
        const pae = p.pae_stats;
        const intra = pae.mean_intra_ordered_pae !== null ? fmt(pae.mean_intra_ordered_pae, 1) : "n/a";
        const inter = pae.mean_inter_ordered_pae !== null ? fmt(pae.mean_inter_ordered_pae, 1) : "n/a";
        const selected = p.slug === state.currentSlug ? "selected-row" : "";
        return `
          <tr class="clickable ${selected}" data-slug="${escapeHtml(p.slug)}" tabindex="0">
            <td><strong>${escapeHtml(p.gene)}</strong></td>
            <td>${escapeHtml(p.axis)}</td>
            <td class="mono">${p.sequence_length}</td>
            <td class="mono">${fmt(p.mean_plddt, 1)}</td>
            <td class="mono">${fmt(p.plddt_bands.very_low_pct, 1)}%</td>
            <td class="mono">${escapeHtml(e.pdb_id)}</td>
            <td class="mono">${e.matched_residues}</td>
            <td class="mono">${fmt(e.rmsd_all, 2)} A [${fmt(e.rmsd_ci_95[0], 2)}, ${fmt(e.rmsd_ci_95[1], 2)}]</td>
            <td class="mono">${fmt(e.lddt_ca, 1)}</td>
            <td class="mono">${intra} / ${inter} A</td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("tr").forEach((tr) => {
      const go = () => {
        selectProtein(tr.dataset.slug);
        $("main-workbench").scrollIntoView({ behavior: "smooth", block: "start" });
      };
      tr.addEventListener("click", go);
      tr.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          go();
        }
      });
    });
  }

  function renderMutantComparisons() {
    const wrap = $("mutant-cards");
    wrap.innerHTML = state.indexData.mutant_comparisons
      .map((m) => {
        const lostStr = m.lost_contacts.length
          ? m.lost_contacts.map((x) => `${x.label} (${fmt(x.dist_angstrom, 1)} A)`).join(", ")
          : "None at 4.5 A cutoff";
        const gainedStr = m.gained_contacts.length
          ? m.gained_contacts.map((x) => `${x.label} (${fmt(x.dist_angstrom, 1)} A)`).join(", ")
          : "None at 4.5 A cutoff";
        const pairsHtml = (m.watched_pair_distances || [])
          .map(
            (pd) =>
              `<div class="mono" style="font-size:0.75rem; margin-top:0.25rem;">` +
              `${escapeHtml(pd.pair)}: <strong>${fmt(pd.wt_min_dist_angstrom, 2)} A &rarr; ${fmt(pd.mut_min_dist_angstrom, 2)} A</strong> ` +
              `(${pd.delta_angstrom >= 0 ? "+" : ""}${fmt(pd.delta_angstrom, 2)} A)</div>`
          )
          .join("");

        const rc = m.replicate_check || {};
        let replicateHtml = "";
        if (rc.usable) {
          const pos = String(m.max_shift_within_25_res.canonical_pos);
          const within = (rc.wt_vs_wt.ca_shift_range || {})[pos];
          const across = (rc.wt_vs_mut.ca_shift_range || {})[pos];
          replicateHtml = within && across
            ? `<p class="replicate-note"><strong>Noise check:</strong> ${rc.n_wt_chains} wild-type and ${rc.n_mut_chains} mutant copies exist in these crystals. At ${escapeHtml(m.max_shift_within_25_res.label)}, wild-type copies differ from each other by ${fmt(within[0], 2)} to ${fmt(within[1], 2)} A, but wild type vs mutant differs by ${fmt(across[0], 2)} to ${fmt(across[1], 2)} A.</p>`
            : "";
        } else {
          replicateHtml = `<p class="replicate-note"><strong>Noise check:</strong> ${escapeHtml(rc.note || "No replicate chains.")} Resolutions: ${fmt(m.wt_resolution_angstrom, 1)} A vs ${fmt(m.mut_resolution_angstrom, 1)} A.</p>`;
        }

        return `
          <article class="card">
            <div class="eyebrow">${escapeHtml(m.wt_pdb)} vs ${escapeHtml(m.mut_pdb)} &middot; ${m.matched_common_residues} matched res</div>
            <h3>${escapeHtml(m.title)}</h3>
            <p style="font-size:0.85rem; color:var(--ink-muted); margin:0 0 0.65rem;">${escapeHtml(m.scientific_note)}</p>
            <div class="mini-metrics" style="grid-template-columns: repeat(2, minmax(0,1fr)); margin-bottom:0.65rem;">
              <div class="mini-metric">
                <div class="k">Backbone RMSD</div>
                <div class="v">${fmt(m.global_backbone_rmsd_angstrom, 2)} A</div>
                <div class="s">CI [${fmt(m.global_backbone_rmsd_ci_95[0], 2)}, ${fmt(m.global_backbone_rmsd_ci_95[1], 2)}]</div>
              </div>
              <div class="mini-metric">
                <div class="k">Max local shift</div>
                <div class="v">${fmt(m.max_shift_within_25_res.ca_shift_angstrom, 2)} A</div>
                <div class="s">at ${escapeHtml(m.max_shift_within_25_res.label)}</div>
              </div>
            </div>
            <div style="font-size:0.78rem; margin-bottom:0.45rem;">
              <div><strong>4.5 A contacts:</strong> WT ${m.wt_contact_count_4_5A} &rarr; Mutant ${m.mut_contact_count_4_5A}</div>
              <div><strong>Lost:</strong> <span class="mono">${escapeHtml(lostStr)}</span></div>
              <div><strong>Gained:</strong> <span class="mono">${escapeHtml(gainedStr)}</span></div>
            </div>
            <div style="border-top:1px solid var(--border); padding-top:0.45rem;">
              <div style="font-size:0.73rem; font-weight:700; text-transform:uppercase; color:var(--ink-soft);">Measured heavy-atom distances</div>
              ${pairsHtml}
            </div>
            ${replicateHtml}
          </article>
        `;
      })
      .join("");
  }

  function renderLopoSection() {
    const cohort = state.indexData.lopo_evaluation[state.currentCohort];
    $("lopo-cohort-meta").textContent =
      `${cohort.cohort_label}: ${cohort.n_matched_residues.toLocaleString()} matched residues across ${cohort.n_proteins} proteins ` +
      `(${fmt(cohort.prevalence_gt_2A_pct, 1)}% deviate > 2.0 A, ${cohort.n_positive_gt_2A} residues). Intervals come from resampling whole proteins.`;

    const rows = [
      ["baseline_prevalence", "Base-rate baseline (chance)"],
      ["baseline_sequence_only", "Sequence-only baseline (no AlphaFold scores)"],
      ["model_packing_only", "CA packing only (simple geometry)"],
      ["model_local_pae_only", "Local PAE only"],
      ["model_plddt_only", "AlphaFold pLDDT alone"],
      ["model_confidence_multi", "pLDDT + local PAE + CA packing"],
    ];

    $("lopo-tbody").innerHTML = rows
      .map(([key, label]) => {
        const m = cohort.models[key];
        if (!m) return "";
        const strong = key === "model_plddt_only" ? "font-weight:700;" : "";
        const iid = m.auroc.ci_95_residue_iid
          ? `<div class="mono sub-ci">naive residue CI [${fmt(m.auroc.ci_95_residue_iid[0], 2)}, ${fmt(m.auroc.ci_95_residue_iid[1], 2)}]</div>`
          : "";
        const bss = m.brier_skill_vs_prevalence
          ? `${fmt(m.brier_score.point, 3)}<div class="mono sub-ci">skill ${fmt(m.brier_skill_vs_prevalence.point, 2)} [${fmt(m.brier_skill_vs_prevalence.ci_95[0], 2)}, ${fmt(m.brier_skill_vs_prevalence.ci_95[1], 2)}]</div>`
          : fmt(m.brier_score.point, 3);
        return `
          <tr style="${strong}">
            <td>${escapeHtml(label)}</td>
            <td class="mono">${fmt(m.auroc.point, 2)} [${fmt(m.auroc.ci_95[0], 2)}, ${fmt(m.auroc.ci_95[1], 2)}]${iid}</td>
            <td class="mono">${fmt(m.average_precision.point, 2)}</td>
            <td class="mono">${bss}</td>
          </tr>
        `;
      })
      .join("");

    const macro = cohort.macro_per_protein_auroc;
    const sens = cohort.label_sensitivity || {};
    const lddt = sens.local_lddt_below_70;
    $("lopo-macro-note").innerHTML =
      `<strong>Inside each protein</strong> (${macro.n_folds_with_both_classes} proteins have both good and bad residues; ${escapeHtml(Object.entries(macro.n_positives_in_folds_used).map(([g, n]) => g + " " + n).join(", "))} bad residues each), ` +
      `pLDDT alone ranks residues with AUROC ${fmt(macro.plddt_only_fold_min, 2)} to ${fmt(macro.plddt_only_fold_max, 2)} (mean ${fmt(macro.model_plddt_only, 2)}); sequence-only gets ${fmt(macro.baseline_sequence_only, 2)}. ` +
      `Pooled across proteins the number is lower because a single global fit blames whole bent domains (BIN1) on residues AlphaFold was confident about. ` +
      (lddt
        ? `If "wrong" is defined without any global fit (local LDDT below 70), pooled pLDDT AUROC is ${fmt(lddt.plddt_only_pooled_auroc.point, 2)} [${fmt(lddt.plddt_only_pooled_auroc.ci_95[0], 2)}, ${fmt(lddt.plddt_only_pooled_auroc.ci_95[1], 2)}].`
        : "");

    const bandColors = ["var(--plddt-vhigh)", "var(--plddt-conf)", "var(--plddt-low)", "var(--plddt-vlow)"];
    $("calibration-bars").innerHTML = cohort.calibration_by_plddt_band
      .map((b, i) => {
        const ci = b.median_error_ci_95
          ? `95% CI [${fmt(b.median_error_ci_95[0], 2)}, ${fmt(b.median_error_ci_95[1], 2)}] A`
          : "too few residues for an interval";
        return `
          <div class="cal-row">
            <div><strong>${escapeHtml(b.band)}</strong><div class="mono" style="font-size:0.71rem; color:var(--ink-soft);">n=${b.n_residues} in ${b.n_proteins} proteins</div></div>
            <div class="cal-track">
              <div class="cal-fill" style="width:${Math.max(2, b.pct_deviating_gt_2A)}%; background:${bandColors[i % 4]};"></div>
            </div>
            <div class="mono" style="text-align:right;">
              <strong>${fmt(b.pct_deviating_gt_2A, 1)}%</strong> &gt;2A<br>
              <span style="font-size:0.71rem; color:var(--ink-soft);">median ${fmt(b.median_error_angstrom, 2)} A, ${ci}</span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderApoeNmr() {
    const n = state.indexData.headline.apoe_full_length_nmr;
    const el = $("apoe-nmr-panel");
    if (!n || !el) return;
    const subs = n.engineered_substitutions_vs_wild_type
      .map((x) => `${escapeHtml(x.af_aa)}${x.canonical_pos}${escapeHtml(x.exp_aa)}`)
      .join(", ");
    el.innerHTML = `
      <h3>Why does full-length APOE differ by ${fmt(n.global_rmsd_all_models_range[0], 1)} A from the NMR structure?</h3>
      <p>One big number hides the cause, so each part was fitted on its own (all ${n.n_nmr_models} NMR models, ${escapeHtml(n.pdb_id)}).</p>
      <div class="mini-metrics">
        <div class="mini-metric"><div class="k">N-terminal domain</div><div class="v">${fmt(n.n_domain_rmsd_all_models_range[0], 1)} to ${fmt(n.n_domain_rmsd_all_models_range[1], 1)} A</div><div class="s">${n.n_domain_residues} res, AlphaFold pLDDT ${fmt(n.mean_plddt_n_domain, 0)}</div></div>
        <div class="mini-metric"><div class="k">C-terminal domain, fitted alone</div><div class="v">${fmt(n.c_domain_rmsd_all_models_range[0], 0)} to ${fmt(n.c_domain_rmsd_all_models_range[1], 0)} A</div><div class="s">${n.c_domain_residues} res, AlphaFold pLDDT ${fmt(n.mean_plddt_c_domain, 0)}</div></div>
        <div class="mini-metric"><div class="k">Longest C-domain span</div><div class="v">${fmt(n.c_domain_longest_ca_distance_alphafold, 0)} vs ${fmt(n.c_domain_longest_ca_distance_nmr_range[0], 0)} A</div><div class="s">AlphaFold vs NMR</div></div>
      </div>
      <p>${escapeHtml(n.reading)} The NMR construct differs from natural APOE at ${subs} (canonical numbering). Only model 1 of the NMR ensemble is drawn in the 3D view.</p>
    `;
  }

  function renderAfServerJobs() {
    const jobs = state.indexData.af_server_jobs || [];
    $("afserver-jobs").innerHTML = jobs
      .map(
        (j) => `
          <article class="job-card">
            <span class="badge badge-pending">Not yet run</span>
            <span class="mono" style="font-size:0.72rem; color:var(--ink-soft); margin-left:0.4rem;">${j.n_jobs_in_file} job(s) &middot; ${j.total_residues_across_jobs} aa</span>
            <h3>${escapeHtml(j.title)}</h3>
            <p>${escapeHtml(j.question)}</p>
            <p style="font-size:0.78rem;"><strong>Why AFDB cannot do this:</strong> ${escapeHtml(j.why_afdb_cannot)}</p>
            <div class="mono" style="font-size:0.73rem; color:var(--accent-exp);">alphafold_server_jobs/${escapeHtml(j.filename)}</div>
          </article>
        `
      )
      .join("");
  }

  function renderFooter() {
    $("footer-disclaimer").textContent = state.indexData.project.medical_disclaimer;
    $("footer-sources").innerHTML = state.indexData.data_sources
      .map(
        (s) =>
          `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)}</a> (${escapeHtml(s.licence)})</li>`
      )
      .join("");
  }

  async function loadStructure(slug) {
    if (state.structCache.has(slug)) {
      return state.structCache.get(slug);
    }
    const resp = await fetch(`./data/structures/${encodeURIComponent(slug)}.json`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} while loading structure ${slug}`);
    const data = await resp.json();
    state.structCache.set(slug, data);
    return data;
  }

  async function selectProtein(slug, expIndexOverride) {
    try {
      state.currentSlug = slug;
      const structData = await loadStructure(slug);
      state.currentStruct = structData;
      state.currentExpIndex =
        typeof expIndexOverride === "number" && expIndexOverride < structData.experiments.length
          ? expIndexOverride
          : 0;

      const pSum = state.indexData.proteins.find((p) => p.slug === slug);
      renderProteinStrip();
      renderSummaryTable();
      state.viewer.setStructure(structData);
      if (state.currentExpIndex !== 0) {
        state.viewer.setExperimentIndex(state.currentExpIndex);
      }
      state.paeChart.setData(structData);
      state.profileStrip.setData(structData, state.currentExpIndex);
      renderInspector(pSum, structData);

      const spinBtn = $("btn-spin");
      spinBtn.classList.toggle("active", state.viewer.autoSpin);
      spinBtn.setAttribute("aria-pressed", String(state.viewer.autoSpin));
    } catch (err) {
      showError(`Could not load structure bundle for ${slug}: ${err.message}`);
    }
  }

  function bindControls() {
    // Color mode buttons
    document.querySelectorAll("[data-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-color]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mode = btn.dataset.color;
        state.viewer.setColorMode(mode);
        renderLegend(mode);
      });
    });

    // Experimental overlay selector
    $("exp-select").addEventListener("change", (e) => {
      state.currentExpIndex = Number(e.target.value);
      state.viewer.setExperimentIndex(state.currentExpIndex);
      state.profileStrip.setData(state.currentStruct, state.currentExpIndex);
      const pSum = state.indexData.proteins.find((p) => p.slug === state.currentSlug);
      renderInspector(pSum, state.currentStruct);
    });

    // Toggle experiment overlay
    $("toggle-exp").addEventListener("click", (e) => {
      const next = !state.viewer.showExperiment;
      state.viewer.setShowExperiment(next);
      e.target.classList.toggle("active", next);
      e.target.setAttribute("aria-pressed", String(next));
      e.target.textContent = next ? "Experiment ON" : "Experiment OFF";
    });

    // Toggle mismatch vectors
    $("toggle-vec").addEventListener("click", (e) => {
      const next = !state.viewer.showVectors;
      state.viewer.setShowVectors(next);
      e.target.classList.toggle("active", next);
      e.target.setAttribute("aria-pressed", String(next));
    });

    // Camera buttons
    $("btn-spin").addEventListener("click", (e) => {
      const next = !state.viewer.autoSpin;
      state.viewer.setAutoSpin(next);
      e.target.classList.toggle("active", next);
      e.target.setAttribute("aria-pressed", String(next));
    });
    $("btn-zoom-in").addEventListener("click", () => state.viewer.zoomBy(1.22));
    $("btn-zoom-out").addEventListener("click", () => state.viewer.zoomBy(0.82));
    $("btn-reset").addEventListener("click", () => {
      state.viewer.resetView(false);
      document.querySelectorAll(".variant-chip").forEach((b) => b.classList.remove("active"));
      renderVariantDetail(null);
    });

    // Spotlight shortcuts
    $("spotlight-tau").addEventListener("click", async () => {
      await selectProtein("mapt", 0);
      state.viewer.setShowVectors(true);
      $("toggle-vec").classList.add("active");
      $("toggle-vec").setAttribute("aria-pressed", "true");
      $("main-workbench").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("spotlight-apoe-hinge").addEventListener("click", async () => {
      await selectProtein("apoe", 1);
      state.viewer.setShowVectors(true);
      $("toggle-vec").classList.add("active");
      $("toggle-vec").setAttribute("aria-pressed", "true");
      $("main-workbench").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // LOPO cohort toggle
    document.querySelectorAll("[data-cohort]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-cohort]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.currentCohort = btn.dataset.cohort;
        renderLopoSection();
      });
    });
  }

  async function boot() {
    initThemeToggle();
    renderLegend("plddt");

    state.viewer = new window.ProteinViewer3D($("viewer-canvas"), {
      onHoverResidue: (info) => {
        const hud = $("hud-residue");
        if (!info) {
          hud.textContent = "Hover any residue or click a variant to inspect";
        } else {
          const errTxt = info.expError !== null ? ` | Lab err ${fmt(info.expError, 2)} A` : "";
          hud.textContent = `${info.aa}${info.resnum} | pLDDT ${fmt(info.plddt, 1)}${errTxt} | ${info.domain}`;
        }
      },
      onSpinChange: (spinning) => {
        const btn = $("btn-spin");
        if (btn) {
          btn.classList.toggle("active", spinning);
          btn.setAttribute("aria-pressed", String(spinning));
        }
      },
    });

    state.paeChart = new window.PaeHeatmap($("pae-canvas"), $("pae-readout"), (pair) => {
      state.viewer.setPaePair(pair);
    });

    state.profileStrip = new window.SequenceProfileStrip($("profile-canvas"), (pos) => {
      state.viewer.focusVariant(pos);
      if (state.currentStruct) {
        const idx = pos - 1;
        $("hud-residue").textContent =
          `Focused ${state.currentStruct.seq[idx]}${pos} | pLDDT ${fmt(state.currentStruct.plddt[idx], 1)}`;
      }
    });

    bindControls();

    try {
      const resp = await fetch("./data/index.json");
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.indexData = await resp.json();
      renderHeadline();
      renderMutantComparisons();
      renderApoeNmr();
      renderLopoSection();
      renderAfServerJobs();
      renderFooter();
      await selectProtein("apoe", 0);
    } catch (err) {
      showError(
        `Could not load ./data/index.json (${err.message}). If you opened index.html directly via file://, ` +
          `start a local static server from the project root (for example: python -m http.server 8000) and open /web/.`
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
