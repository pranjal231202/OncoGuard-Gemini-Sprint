import {
  EGFR_AF3_STATE_ORDER,
  EGFR_AF3_STATES,
} from '../data/pocPresets';
import {
  Af3StateKey,
  Af3StateMetrics,
  AlphaFoldMetadata,
  BiophysicsMetrics,
  ClinicalTrialStudy,
} from '../types/oncoguard';
import { AMINO_ACIDS } from './biophysics';

const CODE3_TO_INFO = Object.values(AMINO_ACIDS).reduce(
  (acc, item) => {
    acc[item.code3] = item;
    return acc;
  },
  {} as Record<string, (typeof AMINO_ACIDS)[string]>
);

function escapeHtml(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSigned(val: number, decimals = 1): string {
  const fixed = val.toFixed(decimals);
  return val > 0 ? `+${fixed}` : fixed;
}

function formatPhases(phases: string[]): string {
  if (!phases || phases.length === 0) return 'Not Applicable';
  return phases
    .map((p) =>
      p
        .replace(/^PHASE/i, 'Phase ')
        .replace('EARLY_PHASE1', 'Early Phase 1')
        .replace('_', ' ')
    )
    .join(' / ');
}

export interface ExportMtbBriefParams {
  geneSymbol: string;
  uniprotId: string;
  mutationRaw: string;
  failingDrug: string;
  afMetadata: AlphaFoldMetadata | null;
  snapshotDataUri: string | null;
  isEgfrPocMode: boolean;
  activeAf3StateKey: Af3StateKey;
  activeAf3State: Af3StateMetrics | null;
  hasPrecomputedAf3: boolean;
  biophysics: BiophysicsMetrics | null;
  trials: ClinicalTrialStudy[];
  isUsingLocalAf3Cif: boolean;
}

export function buildMtbBriefHtml(params: ExportMtbBriefParams): string {
  const {
    geneSymbol,
    uniprotId,
    mutationRaw,
    failingDrug,
    afMetadata,
    snapshotDataUri,
    isEgfrPocMode,
    activeAf3StateKey,
    activeAf3State,
    biophysics,
    trials,
    isUsingLocalAf3Cif,
  } = params;

  const generatedDate = new Date().toLocaleString();
  const effectivePlddt = activeAf3State
    ? activeAf3State.res790_plddt
    : biophysics?.mutationPlddt ?? null;
  const effectiveIptm = activeAf3State ? activeAf3State.iptm : null;
  const drugDistance = activeAf3State?.min_res790_to_drug_dist_A ?? null;
  const hasStericClash = drugDistance !== null && drugDistance < 2.2;
  const isLowPlddt = effectivePlddt !== null && effectivePlddt < 50;
  const isLowIptm = effectiveIptm !== null && effectiveIptm < 0.6;
  const isLowConfidence = isLowPlddt || isLowIptm;

  const snapshotHtml = snapshotDataUri
    ? `<div class="snapshot-wrap">
         <img src="${snapshotDataUri}" alt="3Dmol Structural Snapshot of ${escapeHtml(geneSymbol)} ${escapeHtml(mutationRaw)}" class="snapshot-img" />
         <div class="snapshot-caption">
           ${
             isUsingLocalAf3Cif && activeAf3State
               ? `AlphaFold 3 Structure: ${escapeHtml(activeAf3State.shortLabel)} · Local Res 95 = UniProt 790 (+695) · T790/M790 (Orange), Erlotinib AQ4 (Emerald Green)`
               : `AlphaFold DB Structure (${escapeHtml(uniprotId)}) · Gatekeeper ${escapeHtml(mutationRaw)} highlighted in orange · Colored by pLDDT confidence`
           }
         </div>
       </div>`
    : `<div class="empty-box">3D viewer snapshot was not available at export time.</div>`;

  const qcClashHtml =
    hasStericClash && drugDistance !== null
      ? `<div class="alert alert-danger">
           <strong>Steric Clash Detected (&lt; 2.2 Å)</strong> — Closest heavy-atom distance between
           <code>Res 790 (${escapeHtml(activeAf3State?.variant)})</code> and
           ${escapeHtml(activeAf3State?.ligand)} is <strong>${drugDistance.toFixed(2)} Å</strong>
           (severe van der Waals overlap vs. 3.44 Å in WT+AQ4).
         </div>`
      : '';

  const qcConfidenceHtml = `
    <div class="alert ${isLowConfidence ? 'alert-warn' : 'alert-ok'}">
      <strong>${
        isLowPlddt
          ? 'Low-Confidence Region (pLDDT < 50) — pocket geometry may be unreliable.'
          : isLowIptm
            ? 'Low Interface Confidence (ipTM < 0.60) — complex geometry may be unreliable.'
            : 'High/Medium Confidence'
      }</strong>
      · Residue <code>${escapeHtml(
        activeAf3State ? `790 (${activeAf3State.shortLabel})` : mutationRaw
      )}</code>
      pLDDT: <strong>${effectivePlddt !== null ? effectivePlddt.toFixed(2) : '—'}</strong>
      ${effectiveIptm !== null ? ` · AF3 ipTM: <strong>${effectiveIptm.toFixed(2)}</strong>` : ''}
    </div>
  `;

  const deltaAuditHtml = isEgfrPocMode
    ? `<section class="card">
         <div class="card-header">
           <h2>Delta Audit: WT+AQ4 vs. T790M+AQ4</h2>
           <span class="badge badge-danger">Steric Clash</span>
         </div>
         <div class="card-body grid-4">
           <div class="metric-box metric-danger">
             <div class="metric-label">Severe Steric Clash</div>
             <div class="metric-value">3.44 Å → 1.60 Å</div>
             <div class="metric-sub">-1.84 Å heavy-atom clash</div>
           </div>
           <div class="metric-box">
             <div class="metric-label">Buried Pocket SASA Loss</div>
             <div class="metric-value">295.61 → 239.52 Å²</div>
             <div class="metric-sub">-56.09 Å² (-19.0%)</div>
           </div>
           <div class="metric-box">
             <div class="metric-label">Pocket Constriction</div>
             <div class="metric-value">178.5 → 163.3 Å³</div>
             <div class="metric-sub">6.0 → 5.4 waters</div>
           </div>
           <div class="metric-box metric-warn">
             <div class="metric-label">Local vs. Global QC Insight</div>
             <div class="metric-value">98.23 → 90.03 (-8.20)</div>
             <div class="metric-sub">Global AF3 ipTM (0.96) masks the clash; granular distance &amp; SASA expose it.</div>
           </div>
         </div>
       </section>

       <section class="card">
         <div class="card-header">
           <h2>4-State AlphaFold 3 Structural Matrix (EGFR T790M + Erlotinib)</h2>
           <span class="mono-muted">Active State: ${escapeHtml(activeAf3State?.shortLabel || '')}</span>
         </div>
         <div class="card-body">
           <table>
             <thead>
               <tr>
                 <th>State</th>
                 <th>pTM</th>
                 <th>ipTM</th>
                 <th>Min PAE (Å)</th>
                 <th>Res 790 pLDDT</th>
                 <th>Mean pLDDT</th>
                 <th>Pocket SASA (Unbound → Complex)</th>
                 <th>Buried SASA</th>
                 <th>Volume (Å³) / Waters</th>
                 <th>790–Drug Dist</th>
               </tr>
             </thead>
             <tbody>
               ${EGFR_AF3_STATE_ORDER.map((key) => {
                 const s = EGFR_AF3_STATES[key];
                 const isSel = key === activeAf3StateKey;
                 const isClash =
                   s.min_res790_to_drug_dist_A !== null &&
                   s.min_res790_to_drug_dist_A < 2.2;
                 return `<tr class="${isSel ? 'row-active' : ''}">
                   <td><strong>${escapeHtml(s.shortLabel)}</strong>${isSel ? ' <span class="tag-active">Active</span>' : ''}</td>
                   <td class="mono">${s.ptm.toFixed(2)}</td>
                   <td class="mono">${s.iptm !== null ? s.iptm.toFixed(2) : 'Apo'}</td>
                   <td class="mono">${s.interface_pae_min_A !== null ? s.interface_pae_min_A.toFixed(2) : 'Apo'}</td>
                   <td class="mono">${s.res790_plddt.toFixed(2)}</td>
                   <td class="mono">${s.mean_plddt.toFixed(2)}</td>
                   <td class="mono">${s.pocket_sasa_unbound_A2.toFixed(2)} → ${s.pocket_sasa_complex_A2.toFixed(2)} Å²</td>
                   <td class="mono">${s.buried_pocket_sasa_A2.toFixed(2)} Å²</td>
                   <td class="mono">${s.pocket_volume_A3.toFixed(1)} Å³ / ${s.estimated_water_molecules.toFixed(1)}</td>
                   <td class="mono ${isClash ? 'text-danger' : ''}">${s.min_res790_to_drug_dist_A !== null ? `${s.min_res790_to_drug_dist_A.toFixed(2)} Å` : 'Unbound'}</td>
                 </tr>`;
               }).join('')}
             </tbody>
           </table>
         </div>
       </section>`
    : '';

  const biophysicsDeltasHtml = biophysics
    ? `<div class="grid-4" style="margin-bottom: 16px;">
         <div class="metric-box">
           <div class="metric-label">BLOSUM62 Substitution</div>
           <div class="metric-value">${formatSigned(biophysics.blosum62, 0)}</div>
           <div class="metric-sub">${escapeHtml(biophysics.blosumInterpretation)}</div>
         </div>
         <div class="metric-box">
           <div class="metric-label">Net Charge Change (pH 7.4)</div>
           <div class="metric-value">${formatSigned(biophysics.chargeDelta, 1)}</div>
           <div class="metric-sub">${biophysics.wtCharge} → ${biophysics.mutCharge} (${escapeHtml(biophysics.chargeSummary)})</div>
         </div>
         <div class="metric-box">
           <div class="metric-label">Hydrophobicity Shift (KD)</div>
           <div class="metric-value">${formatSigned(biophysics.hydrophobicityDelta, 2)}</div>
           <div class="metric-sub">${biophysics.wtHydrophobicity} → ${biophysics.mutHydrophobicity} · ${escapeHtml(biophysics.hydrophobicitySummary)}</div>
         </div>
         <div class="metric-box">
           <div class="metric-label">Side-Chain Volume Delta</div>
           <div class="metric-value">${formatSigned(biophysics.volumeDelta, 1)} Å³</div>
           <div class="metric-sub">${biophysics.wtVolume} → ${biophysics.mutVolume} Å³ · ${escapeHtml(biophysics.volumeSummary)}</div>
         </div>
       </div>`
    : '';

  const neighborTableHtml = activeAf3State
    ? `<table>
         <thead>
           <tr>
             <th>Residue</th>
             <th>UniProt Position</th>
             <th>Chemical Class</th>
             <th>Contact Status</th>
             <th style="text-align:right;">Min Distance (Å)</th>
           </tr>
         </thead>
         <tbody>
           ${activeAf3State.neighbors_5A_of_res790
             .map((n) => {
               const info = CODE3_TO_INFO[n.residue];
               return `<tr class="${n.isNewMutantContact ? 'row-orange' : ''}">
                 <td class="mono"><strong>${escapeHtml(n.residue)} (${escapeHtml(info?.code1 || '?')})</strong></td>
                 <td class="mono">${n.uniprot_pos}</td>
                 <td>${escapeHtml(info?.propertyClass || 'Residue')}</td>
                 <td>${n.isNewMutantContact ? '<span class="badge badge-orange">New Mutant Contact</span>' : '<span class="muted">Canonical shell</span>'}</td>
                 <td class="mono" style="text-align:right;"><strong>${n.min_dist_A.toFixed(2)} Å</strong></td>
               </tr>`;
             })
             .join('')}
         </tbody>
       </table>`
    : biophysics && biophysics.neighbors5A.length > 0
      ? `<table>
           <thead>
             <tr>
               <th>Residue</th>
               <th>Position</th>
               <th>Chain</th>
               <th>Closest Atom Contact</th>
               <th>Chemical Class</th>
               <th style="text-align:right;">Min Distance (Å)</th>
             </tr>
           </thead>
           <tbody>
             ${biophysics.neighbors5A
               .map(
                 (n) => `<tr>
                   <td class="mono"><strong>${escapeHtml(n.resName)} (${escapeHtml(n.resCode1)})</strong></td>
                   <td class="mono">${n.resSeq}</td>
                   <td class="mono">${escapeHtml(n.chainId)}</td>
                   <td class="mono">${escapeHtml(n.closestAtomTarget)} ↔ ${escapeHtml(n.closestAtomNeighbor)}</td>
                   <td>${escapeHtml(n.propertyClass)}</td>
                   <td class="mono" style="text-align:right;"><strong>${n.minDistance.toFixed(2)} Å</strong></td>
                 </tr>`
               )
               .join('')}
           </tbody>
         </table>`
      : `<div class="empty-box">No 5.0 Å neighboring residue contacts available.</div>`;

  const trialsHtml =
    trials.length > 0
      ? `<table>
           <thead>
             <tr>
               <th>NCT ID</th>
               <th>Brief Title</th>
               <th>Phase</th>
               <th>Status</th>
             </tr>
           </thead>
           <tbody>
             ${trials
               .map(
                 (t) => `<tr>
                   <td class="mono"><a href="https://clinicaltrials.gov/study/${encodeURIComponent(t.nctId)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t.nctId)}</a></td>
                   <td>${escapeHtml(t.briefTitle)}</td>
                   <td class="mono">${escapeHtml(formatPhases(t.phases))}</td>
                   <td class="mono text-ok">${escapeHtml(t.overallStatus)}</td>
                 </tr>`
               )
               .join('')}
           </tbody>
         </table>`
      : `<div class="empty-box">No currently recruiting trials returned for ${escapeHtml(geneSymbol)} ${escapeHtml(mutationRaw)}.</div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OncoGuard MTB Brief — ${escapeHtml(geneSymbol)} ${escapeHtml(mutationRaw)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      background: #ffffff;
      color: #091d40;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
      line-height: 1.5;
    }
    .container { max-width: 1020px; margin: 0 auto; }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      margin-bottom: 20px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
    }
    .print-btn {
      appearance: none;
      border: 0;
      border-radius: 6px;
      background: #091d40;
      color: #ffffff;
      padding: 9px 16px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .print-btn:hover { background: #102a5c; }
    .header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      margin-bottom: 18px;
      border-bottom: 2px solid #091d40;
    }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .disclaimer {
      display: inline-block;
      margin-top: 4px;
      padding: 2px 8px;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      background: #f8fafc;
      font-size: 11px;
      font-weight: 600;
      color: #334155;
    }
    .header-meta { text-align: right; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #475569; }
    .card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      margin-bottom: 16px;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 10px 16px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .card-header h2 { margin: 0; font-size: 13px; font-weight: 700; color: #091d40; }
    .card-body { padding: 14px 16px; }
    .mono, code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .mono-muted { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #64748b; }
    .muted { color: #94a3b8; }
    .snapshot-wrap { text-align: center; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; }
    .snapshot-img { max-width: 100%; max-height: 360px; object-fit: contain; display: block; margin: 0 auto; }
    .snapshot-caption { margin-top: 8px; font-size: 11px; color: #475569; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .alert {
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 12px;
      font-size: 12px;
      break-inside: avoid;
    }
    .alert-danger { background: #fff1f2; border: 1px solid #fda4af; color: #881337; }
    .alert-warn { background: #fffbeb; border: 1px solid #fcd34d; color: #78350f; }
    .alert-ok { background: #ecfdf5; border: 1px solid #a7f3d0; color: #064e3b; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .metric-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; background: #f8fafc; }
    .metric-danger { border-color: #fecdd3; background: #fff1f2; }
    .metric-warn { border-color: #fde68a; background: #fffbeb; }
    .metric-label { font-size: 11px; color: #64748b; font-weight: 500; }
    .metric-value { font-size: 15px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin-top: 4px; color: #091d40; }
    .metric-sub { font-size: 11px; color: #475569; margin-top: 3px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; color: #fff; }
    .badge-danger { background: #e11d48; }
    .badge-orange { background: #ff5f07; }
    .tag-active { display: inline-block; margin-left: 4px; padding: 1px 6px; border-radius: 4px; background: #ff5f07; color: #fff; font-size: 10px; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { padding: 7px 9px; border-bottom: 1px solid #e2e8f0; text-align: left; vertical-align: top; }
    th { background: #f8fafc; font-weight: 600; color: #475569; }
    .row-active { background: #fff7ed; }
    .row-orange { background: #fff7ed; }
    .text-danger { color: #be123c; font-weight: 700; }
    .text-ok { color: #047857; font-weight: 600; }
    a { color: #ff5f07; text-decoration: none; font-weight: 600; }
    .empty-box { padding: 12px; border: 1px solid #e2e8f0; border-radius: 6px; background: #f8fafc; color: #64748b; }
    .footer { margin-top: 18px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; gap: 12px; }
    @media (max-width: 780px) { .grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
      @page { size: A4 portrait; margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="toolbar no-print">
      <div style="font-size:12px; color:#334155;">
        <strong>OncoGuard Exported MTB Brief</strong> — Ready for offline review or PDF printing.
      </div>
      <button type="button" class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <header class="header">
      <div>
        <div class="brand">OncoGuard — Molecular Tumor Board Structural Brief</div>
        <div class="disclaimer">Research / Decision-Support Only · Non-Diagnostic Structural Interpretation Layer</div>
      </div>
      <div class="header-meta">
        <div><strong>Target:</strong> ${escapeHtml(geneSymbol)} (${escapeHtml(afMetadata?.uniprotId || uniprotId)}) · ${escapeHtml(mutationRaw)}</div>
        <div><strong>Failing Drug:</strong> ${escapeHtml(failingDrug)}</div>
        <div><strong>Generated:</strong> ${escapeHtml(generatedDate)}</div>
      </div>
    </header>

    ${qcClashHtml}
    ${qcConfidenceHtml}

    <section class="card">
      <div class="card-header">
        <h2>3D Structural Context Snapshot</h2>
        <span class="mono-muted">${escapeHtml(geneSymbol)} ${escapeHtml(mutationRaw)} · ${escapeHtml(failingDrug)}</span>
      </div>
      <div class="card-body">
        ${snapshotHtml}
      </div>
    </section>

    ${deltaAuditHtml}

    <section class="card">
      <div class="card-header">
        <h2>Deterministic Biophysics &amp; 5.0 Å Pocket Neighborhood</h2>
        <span class="mono-muted">${activeAf3State ? `AF3 State: ${escapeHtml(activeAf3State.shortLabel)}` : `PDB Shell (${escapeHtml(mutationRaw)})`}</span>
      </div>
      <div class="card-body">
        ${biophysicsDeltasHtml}
        ${neighborTableHtml}
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <h2>Live Recruiting Trials (ClinicalTrials.gov)</h2>
        <span class="mono-muted">${escapeHtml(geneSymbol)} + ${escapeHtml(mutationRaw)}</span>
      </div>
      <div class="card-body">
        ${trialsHtml}
      </div>
    </section>

    <footer class="footer">
      <span>Static AlphaFold 3 snapshots capture steric clash and pocket surface remodeling, not full conformational dynamics or binding free energy (ΔG).</span>
      <span class="mono">OncoGuard</span>
    </footer>
  </div>
</body>
</html>`;
}

export function downloadMtbBriefHtml(params: ExportMtbBriefParams): void {
  const html = buildMtbBriefHtml(params);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'OncoGuard_MTB_Brief.html';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
