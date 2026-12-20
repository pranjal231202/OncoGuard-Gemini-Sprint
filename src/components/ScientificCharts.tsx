import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { EGFR_AF3_STATES } from '../data/pocPresets';
import { AlphaMissenseProteinData } from '../types/oncoguard';
import {
  ALPHAMISSENSE_BENIGN_CUTOFF,
  ALPHAMISSENSE_PATHOGENIC_CUTOFF,
  classifyAlphaMissenseScore,
  formatAlphaMissenseClassLabel,
} from '../utils/alphaMissense';

/**
 * Extracts per-residue AlphaFold pLDDT scores (PDB B-factor column)
 * within [centerPos - halfWindow, centerPos + halfWindow].
 */
function extractPlddtWindow(
  pdbText: string | null,
  centerPos: number | null,
  halfWindow = 15
): Map<number, number> {
  const result = new Map<number, number>();
  if (!pdbText || centerPos === null || !Number.isFinite(centerPos)) {
    return result;
  }

  const minPos = Math.max(1, centerPos - halfWindow);
  const maxPos = centerPos + halfWindow;

  const caMap = new Map<number, number>();
  const sumMap = new Map<number, number>();
  const countMap = new Map<number, number>();

  const lines = pdbText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('ATOM  ') || line.length < 66) continue;

    const resSeq = Number.parseInt(line.slice(22, 26).trim(), 10);
    if (!Number.isFinite(resSeq) || resSeq < minPos || resSeq > maxPos) {
      continue;
    }

    const bFactor = Number.parseFloat(line.slice(60, 66).trim());
    if (!Number.isFinite(bFactor)) continue;

    const atomName = line.slice(12, 16).trim();
    if (atomName === 'CA' && !caMap.has(resSeq)) {
      caMap.set(resSeq, bFactor);
    }

    sumMap.set(resSeq, (sumMap.get(resSeq) ?? 0) + bFactor);
    countMap.set(resSeq, (countMap.get(resSeq) ?? 0) + 1);
  }

  for (let pos = minPos; pos <= maxPos; pos++) {
    if (caMap.has(pos)) {
      result.set(pos, caMap.get(pos)!);
    } else if (sumMap.has(pos)) {
      result.set(pos, sumMap.get(pos)! / (countMap.get(pos) || 1));
    }
  }

  return result;
}

function getScorePointColor(score: number): string {
  if (score > ALPHAMISSENSE_PATHOGENIC_CUTOFF) return '#DC2626';
  if (score >= ALPHAMISSENSE_BENIGN_CUTOFF) return '#D97706';
  return '#0D9488';
}

/* ============================================================================
 * VISUALIZATION A: Wild-Type vs. Mutant Structural Comparison (PoC Mode)
 * ========================================================================== */

export const WtVsMutantComparisonChart: React.FC = () => {
  const wt = EGFR_AF3_STATES.EGFR_WT_AQ4;
  const mut = EGFR_AF3_STATES.EGFR_T790M_AQ4;

  const wtDist = wt.min_res790_to_drug_dist_A ?? 3.44;
  const mutDist = mut.min_res790_to_drug_dist_A ?? 1.6;
  const distDelta = mutDist - wtDist; // -1.84

  const wtSasa = wt.buried_pocket_sasa_A2; // 295.61
  const mutSasa = mut.buried_pocket_sasa_A2; // 239.52
  const sasaDeltaPct = ((mutSasa - wtSasa) / wtSasa) * 100; // -19.0%

  const wtVol = wt.pocket_volume_A3; // 178.5
  const mutVol = mut.pocket_volume_A3; // 163.3
  const volDeltaPct = ((mutVol - wtVol) / wtVol) * 100; // -8.5%

  const wtPlddt = wt.res790_plddt; // 98.23
  const mutPlddt = mut.res790_plddt; // 90.03
  const plddtDelta = mutPlddt - wtPlddt; // -8.20

  const wtIptm = wt.iptm ?? 0.97;
  const mutIptm = mut.iptm ?? 0.96;
  const iptmDelta = mutIptm - wtIptm; // -0.01

  // Shared horizontal bar geometry for panels (a), (b), (c)
  const chartW = 380;
  const chartH = 122;
  const padL = 78;
  const padR = 56;
  const plotW = chartW - padL - padR;

  const distMax = 4.0;
  const sasaMax = 340;
  const volMax = 210;
  const clashX = padL + (2.2 / distMax) * plotW;

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Wild-Type vs. Mutant Structural Comparison
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Quantitative AlphaFold 3 complex delta audit: EGFR WT + Erlotinib (AQ4) vs. T790M + Erlotinib (AQ4)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#091D40] inline-block" />
            <span>WT + AQ4</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#DC2626] inline-block" />
            <span>T790M + AQ4</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 border-t-[1.5px] border-dashed border-[#DC2626] inline-block" />
            <span>2.20 Å Clash Cutoff</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 border-b border-slate-200 md:border-b-0">
        {/* Panel A: Min Heavy-Atom Distance (Å) */}
        <div className="p-5 md:border-r md:border-b border-slate-200">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#475569] mr-1.5">
                (a)
              </span>
              <span className="text-sm font-semibold text-[#0F172A]">
                Min Heavy-Atom Distance (Res 790–AQ4)
              </span>
            </div>
            <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#DC2626] tabular-nums">
              {distDelta.toFixed(2)} Å
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`Min heavy-atom distance: WT ${wtDist.toFixed(2)} Å versus T790M ${mutDist.toFixed(2)} Å, below 2.20 Å steric clash cutoff`}
          >
            {/* Gridlines */}
            {[0, 1, 2, 3, 4].map((tick) => {
              const x = padL + (tick / distMax) * plotW;
              return (
                <g key={tick}>
                  <line
                    x1={x}
                    y1={20}
                    x2={x}
                    y2={94}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={110}
                    textAnchor="middle"
                    className="fill-[#64748B] font-mono text-[10px]"
                  >
                    {tick.toFixed(1)} Å
                  </text>
                </g>
              );
            })}

            {/* WT Bar */}
            <text
              x={padL - 8}
              y={42}
              textAnchor="end"
              className="fill-[#334155] font-mono text-[11px] font-medium"
            >
              WT + AQ4
            </text>
            <rect
              x={padL}
              y={28}
              width={(wtDist / distMax) * plotW}
              height={20}
              rx={3}
              fill="#091D40"
            />
            <text
              x={padL + (wtDist / distMax) * plotW + 6}
              y={42}
              className="fill-[#0F172A] font-mono text-[11px] font-semibold"
            >
              {wtDist.toFixed(2)} Å
            </text>

            {/* Mutant Bar */}
            <text
              x={padL - 8}
              y={76}
              textAnchor="end"
              className="fill-[#DC2626] font-mono text-[11px] font-semibold"
            >
              T790M + AQ4
            </text>
            <rect
              x={padL}
              y={62}
              width={(mutDist / distMax) * plotW}
              height={20}
              rx={3}
              fill="#DC2626"
            />
            <text
              x={padL + (mutDist / distMax) * plotW + 6}
              y={76}
              className="fill-[#DC2626] font-mono text-[11px] font-semibold"
            >
              {mutDist.toFixed(2)} Å
            </text>

            {/* Vertical Dashed 2.20 Å Steric Clash Cutoff */}
            <line
              x1={clashX}
              y1={14}
              x2={clashX}
              y2={96}
              stroke="#DC2626"
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
            <text
              x={clashX}
              y={10}
              textAnchor="middle"
              className="fill-[#DC2626] font-mono text-[9.5px] font-semibold"
            >
              Steric Clash Cutoff (2.20 Å)
            </text>
          </svg>
        </div>

        {/* Panel B: Buried Pocket SASA (Å²) */}
        <div className="p-5 md:border-b border-slate-200">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#475569] mr-1.5">
                (b)
              </span>
              <span className="text-sm font-semibold text-[#0F172A]">
                Buried Pocket SASA
              </span>
            </div>
            <span className="rounded-md bg-orange-50 border border-orange-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#C2410C] tabular-nums">
              {sasaDeltaPct.toFixed(1)}% ({(mutSasa - wtSasa).toFixed(1)} Å²)
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`Buried pocket SASA: WT ${wtSasa.toFixed(2)} Å² versus T790M ${mutSasa.toFixed(2)} Å² (-19.0%)`}
          >
            {[0, 100, 200, 300].map((tick) => {
              const x = padL + (tick / sasaMax) * plotW;
              return (
                <g key={tick}>
                  <line
                    x1={x}
                    y1={20}
                    x2={x}
                    y2={94}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={110}
                    textAnchor="middle"
                    className="fill-[#64748B] font-mono text-[10px]"
                  >
                    {tick} Å²
                  </text>
                </g>
              );
            })}

            <text
              x={padL - 8}
              y={42}
              textAnchor="end"
              className="fill-[#334155] font-mono text-[11px] font-medium"
            >
              WT + AQ4
            </text>
            <rect
              x={padL}
              y={28}
              width={(wtSasa / sasaMax) * plotW}
              height={20}
              rx={3}
              fill="#091D40"
            />
            <text
              x={padL + (wtSasa / sasaMax) * plotW + 6}
              y={42}
              className="fill-[#0F172A] font-mono text-[11px] font-semibold"
            >
              {wtSasa.toFixed(1)}
            </text>

            <text
              x={padL - 8}
              y={76}
              textAnchor="end"
              className="fill-[#0F172A] font-mono text-[11px] font-semibold"
            >
              T790M + AQ4
            </text>
            <rect
              x={padL}
              y={62}
              width={(mutSasa / sasaMax) * plotW}
              height={20}
              rx={3}
              fill="#FF5F07"
            />
            <text
              x={padL + (mutSasa / sasaMax) * plotW + 6}
              y={76}
              className="fill-[#C2410C] font-mono text-[11px] font-semibold"
            >
              {mutSasa.toFixed(1)}
            </text>
          </svg>
        </div>

        {/* Panel C: Pocket Volume (Å³) */}
        <div className="p-5 md:border-r border-slate-200">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#475569] mr-1.5">
                (c)
              </span>
              <span className="text-sm font-semibold text-[#0F172A]">
                Pocket Volume &amp; Hydration
              </span>
            </div>
            <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#B45309] tabular-nums">
              {volDeltaPct.toFixed(1)}% ({(mutVol - wtVol).toFixed(1)} Å³)
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`Pocket volume: WT ${wtVol.toFixed(1)} Å³ versus T790M ${mutVol.toFixed(1)} Å³ (-8.5%)`}
          >
            {[0, 50, 100, 150, 200].map((tick) => {
              const x = padL + (tick / volMax) * plotW;
              return (
                <g key={tick}>
                  <line
                    x1={x}
                    y1={20}
                    x2={x}
                    y2={94}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={110}
                    textAnchor="middle"
                    className="fill-[#64748B] font-mono text-[10px]"
                  >
                    {tick} Å³
                  </text>
                </g>
              );
            })}

            <text
              x={padL - 8}
              y={42}
              textAnchor="end"
              className="fill-[#334155] font-mono text-[11px] font-medium"
            >
              WT + AQ4
            </text>
            <rect
              x={padL}
              y={28}
              width={(wtVol / volMax) * plotW}
              height={20}
              rx={3}
              fill="#091D40"
            />
            <text
              x={padL + (wtVol / volMax) * plotW + 6}
              y={42}
              className="fill-[#0F172A] font-mono text-[11px] font-semibold"
            >
              {wtVol.toFixed(1)} Å³
            </text>

            <text
              x={padL - 8}
              y={76}
              textAnchor="end"
              className="fill-[#0F172A] font-mono text-[11px] font-semibold"
            >
              T790M + AQ4
            </text>
            <rect
              x={padL}
              y={62}
              width={(mutVol / volMax) * plotW}
              height={20}
              rx={3}
              fill="#D97706"
            />
            <text
              x={padL + (mutVol / volMax) * plotW + 6}
              y={76}
              className="fill-[#B45309] font-mono text-[11px] font-semibold"
            >
              {mutVol.toFixed(1)} Å³
            </text>
          </svg>
          <div className="mt-1 text-[11px] font-mono text-[#475569] tabular-nums">
            Estimated cavity waters: {wt.estimated_water_molecules.toFixed(1)} →{' '}
            {mut.estimated_water_molecules.toFixed(1)} H₂O
          </div>
        </div>

        {/* Panel D: Local Res 790 pLDDT vs. Global AF3 ipTM */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <span className="font-mono text-[11px] font-semibold text-[#475569] mr-1.5">
                (d)
              </span>
              <span className="text-sm font-semibold text-[#0F172A]">
                Local Res 790 pLDDT vs. Global ipTM
              </span>
            </div>
            <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#B45309] tabular-nums">
              pLDDT {plddtDelta.toFixed(2)} · ipTM {iptmDelta.toFixed(2)}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`Local Res 790 pLDDT drops from ${wtPlddt.toFixed(2)} to ${mutPlddt.toFixed(2)} while global ipTM remains flat at ${wtIptm.toFixed(2)} versus ${mutIptm.toFixed(2)}`}
          >
            {/* Normalized 80-100 zoomed axis so the -8.20 pLDDT drop vs -0.01 ipTM flatness is crystal clear */}
            {[80, 85, 90, 95, 100].map((tick) => {
              const x = padL + ((tick - 80) / 20) * plotW;
              return (
                <g key={tick}>
                  <line
                    x1={x}
                    y1={16}
                    x2={x}
                    y2={94}
                    stroke="#E2E8F0"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={110}
                    textAnchor="middle"
                    className="fill-[#64748B] font-mono text-[10px]"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Group 1: Local Res 790 pLDDT */}
            <text
              x={padL - 8}
              y={35}
              textAnchor="end"
              className="fill-[#0F172A] font-mono text-[10.5px] font-semibold"
            >
              Res 790 pLDDT
            </text>
            <rect
              x={padL}
              y={20}
              width={Math.max(4, ((wtPlddt - 80) / 20) * plotW)}
              height={12}
              rx={2}
              fill="#091D40"
            />
            <text
              x={padL + ((wtPlddt - 80) / 20) * plotW + 5}
              y={30}
              className="fill-[#0F172A] font-mono text-[10px] font-semibold"
            >
              {wtPlddt.toFixed(2)}
            </text>

            <rect
              x={padL}
              y={35}
              width={Math.max(4, ((mutPlddt - 80) / 20) * plotW)}
              height={12}
              rx={2}
              fill="#D97706"
            />
            <text
              x={padL + ((mutPlddt - 80) / 20) * plotW + 5}
              y={45}
              className="fill-[#B45309] font-mono text-[10px] font-semibold"
            >
              {mutPlddt.toFixed(2)}
            </text>

            {/* Group 2: Global ipTM (x100 scale) */}
            <text
              x={padL - 8}
              y={76}
              textAnchor="end"
              className="fill-[#475569] font-mono text-[10.5px] font-medium"
            >
              Global ipTM
            </text>
            <rect
              x={padL}
              y={61}
              width={Math.max(4, ((wtIptm * 100 - 80) / 20) * plotW)}
              height={12}
              rx={2}
              fill="#091D40"
            />
            <text
              x={padL + ((wtIptm * 100 - 80) / 20) * plotW + 5}
              y={71}
              className="fill-[#0F172A] font-mono text-[10px] font-semibold"
            >
              {wtIptm.toFixed(2)}
            </text>

            <rect
              x={padL}
              y={76}
              width={Math.max(4, ((mutIptm * 100 - 80) / 20) * plotW)}
              height={12}
              rx={2}
              fill="#0D9488"
            />
            <text
              x={padL + ((mutIptm * 100 - 80) / 20) * plotW + 5}
              y={86}
              className="fill-[#0F766E] font-mono text-[10px] font-semibold"
            >
              {mutIptm.toFixed(2)}
            </text>
          </svg>
          <div className="mt-1 text-[11px] text-[#475569]">
            Zoomed axis (80–100 / 0.80–1.00): global ipTM masks local gatekeeper strain.
          </div>
        </div>
      </div>
    </section>
  );
};

/* ============================================================================
 * VISUALIZATION B: Local Sequence Context Profile (±15 Residues)
 * ========================================================================== */

interface LocalSequenceProfileChartProps {
  alphaMissenseData: AlphaMissenseProteinData | null;
  pdbText: string | null;
  mutationPos: number | null;
  mutationRaw: string;
  isLoadingAlphaMissense: boolean;
}

interface SequenceProfilePoint {
  pos: number;
  amScore: number | null;
  plddt: number | null;
}

export const LocalSequenceProfileChart: React.FC<LocalSequenceProfileChartProps> = ({
  alphaMissenseData,
  pdbText,
  mutationPos,
  mutationRaw,
  isLoadingAlphaMissense,
}) => {
  const [hoveredPos, setHoveredPos] = useState<number | null>(null);

  const plddtMap = useMemo(
    () => extractPlddtWindow(pdbText, mutationPos, 15),
    [pdbText, mutationPos]
  );

  const points = useMemo<SequenceProfilePoint[]>(() => {
    if (mutationPos === null || !Number.isFinite(mutationPos)) return [];
    const start = Math.max(1, mutationPos - 15);
    const end = mutationPos + 15;
    const rows: SequenceProfilePoint[] = [];
    for (let pos = start; pos <= end; pos++) {
      const amVal = alphaMissenseData?.meanScoreByPos.get(pos);
      const plddtVal = plddtMap.get(pos);
      rows.push({
        pos,
        amScore: typeof amVal === 'number' && Number.isFinite(amVal) ? amVal : null,
        plddt: typeof plddtVal === 'number' && Number.isFinite(plddtVal) ? plddtVal : null,
      });
    }
    return rows;
  }, [alphaMissenseData, plddtMap, mutationPos]);

  const hasAmSeries = points.some((p) => p.amScore !== null);
  const hasPlddtSeries = points.some((p) => p.plddt !== null);

  if (mutationPos === null) {
    return null;
  }

  // SVG Coordinate system
  const width = 840;
  const height = 248;
  const padL = 54;
  const padR = hasPlddtSeries ? 54 : 24;
  const padT = 32;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minPos = points.length > 0 ? points[0].pos : Math.max(1, mutationPos - 15);
  const maxPos = points.length > 0 ? points[points.length - 1].pos : mutationPos + 15;
  const span = Math.max(1, maxPos - minPos);

  const xForPos = (pos: number) => padL + ((pos - minPos) / span) * plotW;
  const yForAm = (score: number) => padT + (1 - Math.max(0, Math.min(1, score))) * plotH;
  const yForPlddt = (plddt: number) =>
    padT + (1 - Math.max(0, Math.min(100, plddt)) / 100) * plotH;

  // Build polyline path segments (skipping null gaps cleanly)
  const buildPolyline = (
    extractor: (p: SequenceProfilePoint) => number | null,
    yFn: (val: number) => number
  ): string => {
    const segs: string[] = [];
    let current: string[] = [];
    for (const pt of points) {
      const val = extractor(pt);
      if (val !== null) {
        current.push(`${xForPos(pt.pos).toFixed(1)},${yFn(val).toFixed(1)}`);
      } else if (current.length > 0) {
        segs.push(`M ${current.join(' L ')}`);
        current = [];
      }
    }
    if (current.length > 0) {
      segs.push(`M ${current.join(' L ')}`);
    }
    return segs.join(' ');
  };

  const amPath = hasAmSeries ? buildPolyline((p) => p.amScore, yForAm) : '';
  const plddtPath = hasPlddtSeries ? buildPolyline((p) => p.plddt, yForPlddt) : '';

  const activePoint =
    points.find((p) => p.pos === (hoveredPos ?? mutationPos)) ?? null;
  const centerX = xForPos(mutationPos);
  const pathCutoffY = yForAm(ALPHAMISSENSE_PATHOGENIC_CUTOFF);
  const benignCutoffY = yForAm(ALPHAMISSENSE_BENIGN_CUTOFF);
  const colWidth = plotW / Math.max(1, points.length - 1);

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Local Sequence Context Profile (±15 Residues)
          </h2>
          <p className="text-xs text-[#475569] mt-0.5">
            Per-residue AlphaMissense mean pathogenicity &amp; AlphaFold pLDDT flanking{' '}
            <span className="font-mono font-semibold text-[#0F172A]">{mutationRaw}</span>{' '}
            (Positions {minPos}–{maxPos})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#475569]">
          {hasAmSeries && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-[2px] bg-[#091D40] inline-block" />
              <span>AlphaMissense Mean</span>
            </span>
          )}
          {hasPlddtSeries && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-[1.5px] border-dashed border-[#64748B] inline-block" />
              <span>AlphaFold pLDDT</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] inline-block" />
            <span>&gt;0.564</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] inline-block" />
            <span>0.34–0.56</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488] inline-block" />
            <span>&lt;0.340</span>
          </span>
        </div>
      </div>

      {!hasAmSeries && !hasPlddtSeries ? (
        <div className="px-6 py-6 flex items-center gap-2.5 text-sm text-[#475569]">
          <Info className="w-4 h-4 text-slate-400 shrink-0" />
          <span>
            {isLoadingAlphaMissense
              ? 'Loading local residue profile data...'
              : 'Local ±15 residue AlphaMissense and pLDDT profiles are unavailable for this target.'}
          </span>
        </div>
      ) : (
        <div className="p-5">
          {/* Interactive Readout Bar (Zero-jitter live inspection) */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
              <span className="font-semibold text-[#0F172A]">
                {hoveredPos !== null ? 'Inspecting' : 'Mutation Site'}: Pos{' '}
                {activePoint?.pos ?? mutationPos}
                {(activePoint?.pos ?? mutationPos) === mutationPos
                  ? ` (${mutationRaw})`
                  : ''}
              </span>
              {activePoint?.amScore !== null && activePoint?.amScore !== undefined && (
                <span className="text-[#334155]">
                  AlphaMissense:{' '}
                  <strong
                    style={{ color: getScorePointColor(activePoint.amScore) }}
                  >
                    {activePoint.amScore.toFixed(3)}
                  </strong>{' '}
                  <span className="font-sans text-[#475569]">
                    ({formatAlphaMissenseClassLabel(classifyAlphaMissenseScore(activePoint.amScore))})
                  </span>
                </span>
              )}
              {activePoint?.plddt !== null && activePoint?.plddt !== undefined && (
                <span className="text-[#334155]">
                  pLDDT:{' '}
                  <strong className="text-[#091D40]">
                    {activePoint.plddt.toFixed(1)}
                  </strong>
                </span>
              )}
            </div>
            <span className="no-print text-[11px] text-[#64748B]">
              Hover any residue along the profile to inspect values
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full min-w-[540px] h-auto block select-none"
              role="img"
              aria-label={`Local sequence context profile from residue ${minPos} to ${maxPos} centered at ${mutationRaw}`}
              onMouseLeave={() => setHoveredPos(null)}
            >
              {/* Subtle horizontal gridlines & Y-axis ticks */}
              {[0, 0.25, 0.5, 0.75, 1.0].map((val) => {
                const y = yForAm(val);
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={width - padR}
                      y2={y}
                      stroke="#F1F5F9"
                      strokeWidth={1}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-[#64748B] font-mono text-[10px]"
                    >
                      {val.toFixed(2)}
                    </text>
                    {hasPlddtSeries && (
                      <text
                        x={width - padR + 8}
                        y={y + 3.5}
                        textAnchor="start"
                        className="fill-[#64748B] font-mono text-[10px]"
                      >
                        {Math.round(val * 100)}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Left & Right Axis Labels */}
              <text
                x={14}
                y={padT + plotH / 2}
                textAnchor="middle"
                transform={`rotate(-90 14 ${padT + plotH / 2})`}
                className="fill-[#475569] text-[10px] font-medium"
              >
                AlphaMissense (0–1)
              </text>
              {hasPlddtSeries && (
                <text
                  x={width - 12}
                  y={padT + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(90 ${width - 12} ${padT + plotH / 2})`}
                  className="fill-[#64748B] text-[10px] font-medium"
                >
                  pLDDT (0–100)
                </text>
              )}

              {/* Axis frame baseline */}
              <line
                x1={padL}
                y1={padT + plotH}
                x2={width - padR}
                y2={padT + plotH}
                stroke="#CBD5E1"
                strokeWidth={1}
              />

              {/* AlphaMissense Pathogenic (0.564) & Benign (0.340) horizontal cutoffs */}
              {hasAmSeries && (
                <>
                  <line
                    x1={padL}
                    y1={pathCutoffY}
                    x2={width - padR}
                    y2={pathCutoffY}
                    stroke="#DC2626"
                    strokeWidth={1}
                    strokeDasharray="4 3"
                    opacity={0.75}
                  />
                  <text
                    x={width - padR - 4}
                    y={pathCutoffY - 4}
                    textAnchor="end"
                    className="fill-[#DC2626] font-mono text-[9px] font-medium"
                  >
                    0.564 Pathogenic
                  </text>

                  <line
                    x1={padL}
                    y1={benignCutoffY}
                    x2={width - padR}
                    y2={benignCutoffY}
                    stroke="#0D9488"
                    strokeWidth={1}
                    strokeDasharray="4 3"
                    opacity={0.75}
                  />
                  <text
                    x={width - padR - 4}
                    y={benignCutoffY + 11}
                    textAnchor="end"
                    className="fill-[#0D9488] font-mono text-[9px] font-medium"
                  >
                    0.340 Benign
                  </text>
                </>
              )}

              {/* Active Mutation Vertical Crosshair */}
              <line
                x1={centerX}
                y1={padT - 8}
                x2={centerX}
                y2={padT + plotH}
                stroke="#FF5F07"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
              <rect
                x={centerX - 42}
                y={4}
                width={84}
                height={18}
                rx={4}
                fill="#091D40"
              />
              <text
                x={centerX}
                y={16}
                textAnchor="middle"
                className="fill-white font-mono text-[10px] font-semibold"
              >
                Pos {mutationPos}
              </text>

              {/* Hovered residue vertical hairline */}
              {hoveredPos !== null && hoveredPos !== mutationPos && (
                <line
                  x1={xForPos(hoveredPos)}
                  y1={padT}
                  x2={xForPos(hoveredPos)}
                  y2={padT + plotH}
                  stroke="#94A3B8"
                  strokeWidth={1}
                />
              )}

              {/* Secondary curve: AlphaFold pLDDT */}
              {hasPlddtSeries && plddtPath && (
                <path
                  d={plddtPath}
                  fill="none"
                  stroke="#64748B"
                  strokeWidth={1.6}
                  strokeDasharray="5 3"
                />
              )}

              {/* Primary curve: AlphaMissense mean pathogenicity */}
              {hasAmSeries && amPath && (
                <path
                  d={amPath}
                  fill="none"
                  stroke="#091D40"
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              )}

              {/* Data points */}
              {points.map((pt) => {
                const cx = xForPos(pt.pos);
                const isCenter = pt.pos === mutationPos;
                const isHovered = pt.pos === hoveredPos;

                return (
                  <g key={pt.pos}>
                    {pt.plddt !== null && (isHovered || isCenter) && (
                      <circle
                        cx={cx}
                        cy={yForPlddt(pt.plddt)}
                        r={isHovered ? 4 : 3.5}
                        fill="#FFFFFF"
                        stroke="#475569"
                        strokeWidth={1.75}
                      />
                    )}
                    {pt.amScore !== null && (
                      <circle
                        cx={cx}
                        cy={yForAm(pt.amScore)}
                        r={isCenter ? 5.5 : isHovered ? 4.8 : 3.2}
                        fill={getScorePointColor(pt.amScore)}
                        stroke={isCenter ? '#091D40' : '#FFFFFF'}
                        strokeWidth={isCenter ? 2 : 1.2}
                      />
                    )}
                  </g>
                );
              })}

              {/* X-Axis Residue Position Ticks (every 5 residues + active pos) */}
              {points.map((pt) => {
                const showTick =
                  pt.pos === minPos ||
                  pt.pos === maxPos ||
                  pt.pos === mutationPos ||
                  (pt.pos - mutationPos) % 5 === 0;
                if (!showTick) return null;
                const x = xForPos(pt.pos);
                const isCenter = pt.pos === mutationPos;
                return (
                  <g key={`tick-${pt.pos}`}>
                    <line
                      x1={x}
                      y1={padT + plotH}
                      x2={x}
                      y2={padT + plotH + 4}
                      stroke={isCenter ? '#FF5F07' : '#94A3B8'}
                      strokeWidth={isCenter ? 1.5 : 1}
                    />
                    <text
                      x={x}
                      y={padT + plotH + 17}
                      textAnchor="middle"
                      className={`font-mono text-[10px] ${
                        isCenter
                          ? 'fill-[#091D40] font-semibold'
                          : 'fill-[#64748B]'
                      }`}
                    >
                      {pt.pos}
                    </text>
                  </g>
                );
              })}

              {/* Invisible interactive columns for smooth hover */}
              {points.map((pt) => {
                const cx = xForPos(pt.pos);
                return (
                  <rect
                    key={`hit-${pt.pos}`}
                    x={cx - colWidth / 2}
                    y={padT}
                    width={Math.max(8, colWidth)}
                    height={plotH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredPos(pt.pos)}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </section>
  );
};
