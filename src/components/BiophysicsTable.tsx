import React, { useState } from 'react';
import { ChevronDown, Info, Loader2 } from 'lucide-react';
import { EGFR_AF3_STATES } from '../data/pocPresets';
import { AMINO_ACIDS } from '../utils/biophysics';
import {
  ALPHAMISSENSE_BENIGN_CUTOFF,
  ALPHAMISSENSE_PATHOGENIC_CUTOFF,
  ALPHAMISSENSE_TAKEAWAY,
} from '../utils/alphaMissense';
import {
  Af3StateKey,
  Af3StateMetrics,
  AlphaMissenseClass,
  AlphaMissenseProteinData,
  AlphaMissenseVariantSummary,
  BiophysicsMetrics,
  PocPreset,
} from '../types/oncoguard';
import {
  LocalSequenceProfileChart,
  WtVsMutantComparisonChart,
} from './ScientificCharts';

interface BiophysicsTableProps {
  biophysics: BiophysicsMetrics | null;
  mutationRaw: string;
  mutationPos?: number | null;
  pdbText?: string | null;
  isLoading: boolean;
  activeAf3State: Af3StateMetrics | null;
  activeAf3StateKey?: Af3StateKey;
  onSelectAf3State?: (key: Af3StateKey) => void;
  selectedPreset?: PocPreset | null;
  isPocMode?: boolean;
  alphaMissenseData?: AlphaMissenseProteinData | null;
  alphaMissenseSummary: AlphaMissenseVariantSummary | null;
  isLoadingAlphaMissense: boolean;
  alphaMissenseError: string | null;
}

const CODE3_TO_INFO = Object.values(AMINO_ACIDS).reduce(
  (acc, item) => {
    acc[item.code3] = item;
    return acc;
  },
  {} as Record<string, (typeof AMINO_ACIDS)[string]>
);

function formatSigned(val: number, decimals = 1): string {
  const fixed = val.toFixed(decimals);
  return val > 0 ? `+${fixed}` : fixed;
}

function getBadgeClasses(cls: AlphaMissenseClass | null): string {
  if (cls === 'likely_pathogenic') {
    return 'bg-rose-50 border border-rose-200 text-[#DC2626]';
  }
  if (cls === 'ambiguous') {
    return 'bg-amber-50 border border-amber-200 text-[#B45309]';
  }
  if (cls === 'likely_benign') {
    return 'bg-teal-50 border border-teal-200 text-[#0F766E]';
  }
  return 'bg-slate-100 border border-slate-200 text-[#475569]';
}

function getHeatmapCellClasses(score: number): string {
  if (score > ALPHAMISSENSE_PATHOGENIC_CUTOFF) {
    if (score >= 0.9) return 'bg-[#991B1B] text-white';
    if (score >= 0.72) return 'bg-[#DC2626] text-white';
    return 'bg-[#EF4444] text-white';
  }
  if (score >= ALPHAMISSENSE_BENIGN_CUTOFF) {
    return score >= 0.45
      ? 'bg-[#D97706] text-white'
      : 'bg-[#F59E0B] text-[#0F172A]';
  }
  return score <= 0.15 ? 'bg-[#0F766E] text-white' : 'bg-[#0D9488] text-white';
}

// Static Tailwind left-position buckets (2% steps) for exact gauge marker needle without inline styles
const LEFT_PERCENT_CLASSES: Record<number, string> = {
  0: 'left-[0%]',
  2: 'left-[2%]',
  4: 'left-[4%]',
  6: 'left-[6%]',
  8: 'left-[8%]',
  10: 'left-[10%]',
  12: 'left-[12%]',
  14: 'left-[14%]',
  16: 'left-[16%]',
  18: 'left-[18%]',
  20: 'left-[20%]',
  22: 'left-[22%]',
  24: 'left-[24%]',
  26: 'left-[26%]',
  28: 'left-[28%]',
  30: 'left-[30%]',
  32: 'left-[32%]',
  34: 'left-[34%]',
  36: 'left-[36%]',
  38: 'left-[38%]',
  40: 'left-[40%]',
  42: 'left-[42%]',
  44: 'left-[44%]',
  46: 'left-[46%]',
  48: 'left-[48%]',
  50: 'left-[50%]',
  52: 'left-[52%]',
  54: 'left-[54%]',
  56: 'left-[56%]',
  58: 'left-[58%]',
  60: 'left-[60%]',
  62: 'left-[62%]',
  64: 'left-[64%]',
  66: 'left-[66%]',
  68: 'left-[68%]',
  70: 'left-[70%]',
  72: 'left-[72%]',
  74: 'left-[74%]',
  76: 'left-[76%]',
  78: 'left-[78%]',
  80: 'left-[80%]',
  82: 'left-[82%]',
  84: 'left-[84%]',
  86: 'left-[86%]',
  88: 'left-[88%]',
  90: 'left-[90%]',
  92: 'left-[92%]',
  94: 'left-[94%]',
  96: 'left-[96%]',
  98: 'left-[98%]',
  100: 'left-[100%]',
};

export function getNeedleLeftClass(score: number): string {
  const clamped = Math.max(0, Math.min(1, score));
  const bucket = Math.round((clamped * 100) / 2) * 2;
  return LEFT_PERCENT_CLASSES[bucket] || 'left-[50%]';
}

export const BiophysicsTable: React.FC<BiophysicsTableProps> = ({
  biophysics,
  mutationRaw,
  mutationPos = null,
  pdbText = null,
  isLoading,
  activeAf3State,
  activeAf3StateKey,
  onSelectAf3State,
  selectedPreset = null,
  isPocMode = false,
  alphaMissenseData = null,
  alphaMissenseSummary,
  isLoadingAlphaMissense,
  alphaMissenseError,
}) => {
  const [showAmNote, setShowAmNote] = useState(false);
  const isShowingAf3Shell = Boolean(activeAf3State);
  const effectivePos =
    mutationPos ?? alphaMissenseSummary?.pos ?? biophysics?.position ?? null;

  return (
    <div id="biophysics-section" className="space-y-5">
      {/* Visualization A: Publication-Grade WT vs. Mutant Structural Comparison (PoC Mode) */}
      {isPocMode && selectedPreset?.hasPrecomputedAf3 && (
        <WtVsMutantComparisonChart />
      )}

      {/* Visualization B: Local Sequence Context Profile (±15 Residues, Both Modes) */}
      <LocalSequenceProfileChart
        alphaMissenseData={alphaMissenseData}
        pdbText={pdbText}
        mutationPos={effectivePos}
        mutationRaw={mutationRaw}
        isLoadingAlphaMissense={isLoadingAlphaMissense}
      />

      {/* AlphaMissense Pathogenicity Card */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              AlphaMissense Pathogenicity
            </h2>
            <span className="text-xs text-[#475569]">
              Google DeepMind · AlphaFold DB (CC-BY-4.0)
            </span>
          </div>
          <div className="flex items-center gap-3">
            {alphaMissenseSummary && (
              <span className="font-mono text-xs font-semibold text-[#091D40] tabular-nums">
                {alphaMissenseSummary.uniprotId} · {alphaMissenseSummary.variant}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAmNote((prev) => !prev)}
              aria-expanded={showAmNote}
              className="no-print inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Method</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  showAmNote ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {isLoadingAlphaMissense ? (
          <div className="px-6 py-7 flex items-center gap-2.5 text-[15px] text-[#475569]">
            <Loader2 className="w-4.5 h-4.5 text-[#091D40] animate-spin shrink-0" />
            <span>Loading AlphaMissense pathogenicity matrix from AlphaFold DB...</span>
          </div>
        ) : alphaMissenseSummary &&
          (alphaMissenseSummary.score !== null ||
            alphaMissenseSummary.positionMeanScore !== null) ? (
          <div className="divide-y divide-slate-200">
            {/* Two Score Panels with Segmented Threshold Bar */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-6 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Variant Score ({alphaMissenseSummary.variant})
                  </span>
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${getBadgeClasses(
                      alphaMissenseSummary.classification
                    )}`}
                  >
                    {alphaMissenseSummary.classificationLabel || 'Not scored'}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-[30px] leading-none font-mono font-semibold tabular-nums ${
                      alphaMissenseSummary.classification === 'likely_pathogenic'
                        ? 'text-[#DC2626]'
                        : alphaMissenseSummary.classification === 'ambiguous'
                          ? 'text-[#D97706]'
                          : alphaMissenseSummary.classification === 'likely_benign'
                            ? 'text-[#0D9488]'
                            : 'text-[#0F172A]'
                    }`}
                  >
                    {alphaMissenseSummary.score !== null
                      ? alphaMissenseSummary.score.toFixed(3)
                      : '—'}
                  </span>
                  <span className="text-sm font-mono text-[#64748B]">/ 1.000</span>
                </div>

                {alphaMissenseSummary.score !== null && (
                  <div className="space-y-1.5 pt-1">
                    <div className="relative h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
                      <div className="w-[34%] h-full bg-[#0D9488]" />
                      <div className="w-[22.4%] h-full bg-[#D97706]" />
                      <div className="w-[43.6%] h-full bg-[#DC2626]" />
                      <div
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-4.5 rounded-xs bg-[#091D40] border-2 border-white shadow-xs ${getNeedleLeftClass(
                          alphaMissenseSummary.score
                        )}`}
                        title={`Active variant score: ${alphaMissenseSummary.score.toFixed(3)}`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                      <span>0.00 Benign</span>
                      <span>0.340 · 0.564</span>
                      <span>1.00 Pathogenic</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Mean Residue Sensitivity (Pos {alphaMissenseSummary.pos})
                  </span>
                  {alphaMissenseSummary.positionMeanClassLabel && (
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-xs font-semibold ${getBadgeClasses(
                        alphaMissenseSummary.positionMeanClass
                      )}`}
                    >
                      {alphaMissenseSummary.positionMeanClassLabel}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-[30px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                    {alphaMissenseSummary.positionMeanScore !== null
                      ? alphaMissenseSummary.positionMeanScore.toFixed(3)
                      : '—'}
                  </span>
                  <span className="text-xs font-mono text-[#475569] tabular-nums">
                    {alphaMissenseSummary.likelyPathogenicCount} Path ·{' '}
                    {alphaMissenseSummary.ambiguousCount} Amb ·{' '}
                    {alphaMissenseSummary.likelyBenignCount} Ben
                  </span>
                </div>

                {alphaMissenseSummary.positionMeanScore !== null && (
                  <div className="space-y-1.5 pt-1">
                    <div className="relative h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100">
                      <div className="w-[34%] h-full bg-[#0D9488]" />
                      <div className="w-[22.4%] h-full bg-[#D97706]" />
                      <div className="w-[43.6%] h-full bg-[#DC2626]" />
                      <div
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-4.5 rounded-xs bg-[#091D40] border-2 border-white shadow-xs ${getNeedleLeftClass(
                          alphaMissenseSummary.positionMeanScore
                        )}`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                      <span>19 substitutions evaluated</span>
                      <span>Position mean</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 19-Amino-Acid Mutational Heatmap Strip */}
            {alphaMissenseSummary.positionSubstitutions.length > 0 && (
              <div className="p-6 space-y-3 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-[#0F172A]">
                    19-Amino-Acid Mutational Scan — {alphaMissenseSummary.wt}
                    {alphaMissenseSummary.pos}
                  </span>
                  <span className="font-mono text-xs text-[#475569] tabular-nums">
                    Active Mutant:{' '}
                    <strong className="text-[#091D40]">
                      {alphaMissenseSummary.variant}
                    </strong>
                    {alphaMissenseSummary.score !== null
                      ? ` (${alphaMissenseSummary.score.toFixed(3)})`
                      : ''}
                  </span>
                </div>

                <div
                  className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-19 gap-1.5"
                  role="list"
                  aria-label={`AlphaMissense scores across 19 substitutions at position ${alphaMissenseSummary.pos}`}
                >
                  {alphaMissenseSummary.positionSubstitutions.map((sub) => {
                    const isActiveMutant = sub.mut === alphaMissenseSummary.mut;
                    const label =
                      sub.classification === 'likely_pathogenic'
                        ? 'Likely Pathogenic'
                        : sub.classification === 'ambiguous'
                          ? 'Ambiguous'
                          : 'Likely Benign';
                    return (
                      <div
                        key={sub.variant}
                        role="listitem"
                        title={`${sub.variant}: ${sub.score.toFixed(3)} (${label})`}
                        className={`relative rounded-md px-1 py-2 text-center font-mono transition-transform duration-150 ${getHeatmapCellClasses(
                          sub.score
                        )} ${
                          isActiveMutant
                            ? 'ring-2 ring-[#091D40] ring-offset-2 z-10 font-bold'
                            : ''
                        }`}
                      >
                        <div className="text-xs font-semibold leading-none">
                          {sub.mut}
                        </div>
                        <div className="mt-1 text-[10px] leading-none opacity-95 tabular-nums">
                          {sub.score.toFixed(2)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0D9488] inline-block" />
                      <span>Likely Benign (&lt; 0.340)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#D97706] inline-block" />
                      <span>Ambiguous (0.340–0.564)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[2px] bg-[#DC2626] inline-block" />
                      <span>Likely Pathogenic (&gt; 0.564)</span>
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    Outlined: {alphaMissenseSummary.variant}
                  </span>
                </div>
              </div>
            )}

            {showAmNote && (
              <div className="px-6 py-4 bg-[#F8FAFC] text-sm text-[#475569] leading-[1.6]">
                {ALPHAMISSENSE_TAKEAWAY}
              </div>
            )}
          </div>
        ) : (
          <div className="px-6 py-5 flex items-center gap-2.5 text-[15px] text-[#475569]">
            <Info className="w-4.5 h-4.5 text-slate-400 shrink-0" />
            <span>
              AlphaMissense unavailable for this target
              {alphaMissenseError ? ` (${alphaMissenseError})` : '.'}
            </span>
          </div>
        )}
      </section>

      {/* 4-State Matrix Table (PoC Mode) */}
      {isPocMode && selectedPreset && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                4-State AlphaFold 3 Matrix
              </h2>
              <span className="text-xs text-[#475569]">
                Select any row to update the active 3D state
              </span>
            </div>
            <span className="font-mono text-xs font-semibold text-[#091D40] tabular-nums">
              {selectedPreset.uniprotId} · {selectedPreset.mutation}
            </span>
          </div>

          {selectedPreset.hasPrecomputedAf3 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[14px]">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#475569]">
                    <th className="py-3 px-6 font-semibold">AF3 State</th>
                    <th className="py-3 px-4 font-semibold text-right">pTM / ipTM</th>
                    <th className="py-3 px-4 font-semibold text-right">Res 790 pLDDT</th>
                    <th className="py-3 px-4 font-semibold text-right">790–Drug</th>
                    <th className="py-3 px-4 font-semibold text-right">Buried SASA</th>
                    <th className="py-3 px-6 font-semibold text-right">Volume / H₂O</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedPreset.states.map((state) => {
                    const key = state.stateKey as Af3StateKey;
                    const m = EGFR_AF3_STATES[key];
                    const isSelected = activeAf3StateKey === key;
                    const hasClash =
                      m.min_res790_to_drug_dist_A !== null &&
                      m.min_res790_to_drug_dist_A < 2.2;
                    return (
                      <tr
                        key={state.id}
                        onClick={() => onSelectAf3State?.(key)}
                        className={`transition-colors cursor-pointer ${
                          isSelected ? 'bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#0F172A]">
                              {state.label}
                            </span>
                            {isSelected && (
                              <span className="rounded-md bg-[#091D40] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                                Active
                              </span>
                            )}
                            {hasClash && (
                              <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DC2626]">
                                Clash
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-right text-[#475569]">
                          {m.ptm.toFixed(2)} / {m.iptm !== null ? m.iptm.toFixed(2) : 'Apo'}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium tabular-nums text-right text-[#0F172A]">
                          {m.res790_plddt.toFixed(2)}
                        </td>
                        <td
                          className={`py-3.5 px-4 font-mono font-semibold tabular-nums text-right ${
                            hasClash
                              ? 'text-[#DC2626]'
                              : m.min_res790_to_drug_dist_A !== null
                                ? 'text-[#0D9488]'
                                : 'text-slate-400'
                          }`}
                        >
                          {m.min_res790_to_drug_dist_A !== null
                            ? `${m.min_res790_to_drug_dist_A.toFixed(2)} Å`
                            : 'Unbound'}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium tabular-nums text-right text-[#0F172A]">
                          {m.buried_pocket_sasa_A2.toFixed(2)} Å²
                        </td>
                        <td className="py-3.5 px-6 font-mono tabular-nums text-right text-[#475569]">
                          {m.pocket_volume_A3.toFixed(1)} Å³ · {m.estimated_water_molecules.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-5 text-[15px] text-[#475569]">
              Live AlphaFold DB mode active for {selectedPreset.title}. Pre-computed 4-state AF3 complex metrics are available on the EGFR T790M benchmark.
            </div>
          )}
        </section>
      )}

      {/* Physicochemical Deltas & 5.0 Å Neighbor Shell */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Physicochemical Deltas &amp; 5.0 Å Shell
            </h2>
            <span className="text-xs text-[#475569]">
              {isShowingAf3Shell && activeAf3State
                ? `AlphaFold 3 state: ${activeAf3State.shortLabel}`
                : 'Deterministic atomic neighborhood'}
            </span>
          </div>
          {biophysics && (
            <span className="rounded-md bg-[#F8FAFC] border border-slate-200 px-2.5 py-1 font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
              {biophysics.wtCode3} ({biophysics.wtCode1}) → {biophysics.mutCode3} ({biophysics.mutCode1}) · pos {biophysics.position}
            </span>
          )}
        </div>

        {isLoading && !isShowingAf3Shell ? (
          <div className="p-6 text-[15px] text-[#475569]">
            Computing 5.0 Å neighbor distances from atomic coordinates...
          </div>
        ) : !biophysics && !isShowingAf3Shell ? (
          <div className="p-6 text-[15px] text-[#475569]">
            No biophysics metrics available for the current target.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {/* 4-Column Monospace Metric Strip */}
            {biophysics && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    BLOSUM62
                  </div>
                  <div className="mt-2 text-[26px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatSigned(biophysics.blosum62, 0)}
                  </div>
                  <div className="mt-1.5 text-xs text-[#475569]">
                    {biophysics.blosumInterpretation}
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Net Charge (pH 7.4)
                  </div>
                  <div className="mt-2 text-[26px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatSigned(biophysics.chargeDelta, 1)}
                  </div>
                  <div className="mt-1.5 text-xs font-mono text-[#475569] tabular-nums">
                    {biophysics.wtCharge} → {biophysics.mutCharge} ({biophysics.chargeSummary})
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Hydrophobicity (KD)
                  </div>
                  <div className="mt-2 text-[26px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatSigned(biophysics.hydrophobicityDelta, 2)}
                  </div>
                  <div className="mt-1.5 text-xs text-[#475569]">
                    <span className="font-mono tabular-nums">
                      {biophysics.wtHydrophobicity} → {biophysics.mutHydrophobicity}
                    </span>{' '}
                    · {biophysics.hydrophobicitySummary}
                  </div>
                </div>

                <div className="p-5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Side-Chain Volume
                  </div>
                  <div className="mt-2 text-[26px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                    {formatSigned(biophysics.volumeDelta, 1)}
                    <span className="text-xs font-medium text-[#64748B] ml-1">Å³</span>
                  </div>
                  <div className="mt-1.5 text-xs text-[#475569]">
                    <span className="font-mono tabular-nums">
                      {biophysics.wtVolume} → {biophysics.mutVolume} Å³
                    </span>{' '}
                    · {biophysics.volumeSummary}
                  </div>
                </div>
              </div>
            )}

            {/* 5.0 Å Neighboring Residue Shell Table */}
            {isShowingAf3Shell && activeAf3State ? (
              <div>
                <div className="px-6 py-3 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    5.0 Å Neighbor Shell · {activeAf3State.shortLabel}
                  </span>
                  <span className="font-mono font-semibold text-[#475569] tabular-nums">
                    {activeAf3State.neighbors_5A_of_res790.length} contacts (&le; 5.00 Å)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[14px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-white text-xs uppercase tracking-wider text-[#475569]">
                        <th className="py-3 px-6 font-semibold">Residue</th>
                        <th className="py-3 px-4 font-semibold">Position</th>
                        <th className="py-3 px-4 font-semibold">Chemical Class</th>
                        <th className="py-3 px-4 font-semibold">Contact Status</th>
                        <th className="py-3 px-6 font-semibold text-right">
                          Min Distance (Å)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeAf3State.neighbors_5A_of_res790.map((neighbor) => {
                        const info = CODE3_TO_INFO[neighbor.residue];
                        return (
                          <tr
                            key={`${activeAf3State.key}-${neighbor.uniprot_pos}`}
                            className="hover:bg-[#F8FAFC]"
                          >
                            <td className="py-3 px-6 font-mono font-semibold text-[#0F172A]">
                              {neighbor.residue} ({info?.code1 || '?'})
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-[#475569]">
                              {neighbor.uniprot_pos}
                            </td>
                            <td className="py-3 px-4 text-[#475569]">
                              {info?.propertyClass || 'Residue'}
                            </td>
                            <td className="py-3 px-4">
                              {neighbor.isNewMutantContact ? (
                                <span className="inline-flex items-center rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-semibold text-[#DC2626] whitespace-nowrap">
                                  New Mutant Contact
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Canonical shell
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-6 font-mono font-semibold tabular-nums text-right text-[#0F172A]">
                              {neighbor.min_dist_A.toFixed(2)} Å
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : biophysics ? (
              <div>
                <div className="px-6 py-3 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    5.0 Å Neighbor Shell · {mutationRaw}
                  </span>
                  <span className="font-mono font-semibold text-[#475569] tabular-nums">
                    {biophysics.neighbors5A.length}{' '}
                    {biophysics.neighbors5A.length === 1 ? 'contact' : 'contacts'} (&le; 5.00 Å)
                  </span>
                </div>

                {!biophysics.pdbResidueFound ? (
                  <div className="p-6 text-[15px] text-[#475569]">
                    Position {biophysics.position} is absent from the retrieved PDB coordinate span.
                  </div>
                ) : biophysics.neighbors5A.length === 0 ? (
                  <div className="p-6 text-[15px] text-[#475569]">
                    No neighboring residues detected within 5.0 Å of residue {biophysics.position}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[14px]">
                      <thead>
                        <tr className="border-y border-slate-200 bg-white text-xs uppercase tracking-wider text-[#475569]">
                          <th className="py-3 px-6 font-semibold">Residue</th>
                          <th className="py-3 px-4 font-semibold">Position</th>
                          <th className="py-3 px-4 font-semibold">Chain</th>
                          <th className="py-3 px-4 font-semibold">Atom Pair</th>
                          <th className="py-3 px-4 font-semibold">Chemical Class</th>
                          <th className="py-3 px-6 font-semibold text-right">
                            Min Distance (Å)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {biophysics.neighbors5A.map((neighbor) => (
                          <tr
                            key={`${neighbor.chainId}-${neighbor.resSeq}`}
                            className="hover:bg-[#F8FAFC]"
                          >
                            <td className="py-3 px-6 font-mono font-semibold text-[#0F172A]">
                              {neighbor.resName} ({neighbor.resCode1})
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-[#475569]">
                              {neighbor.resSeq}
                            </td>
                            <td className="py-3 px-4 font-mono text-[#475569]">
                              {neighbor.chainId}
                            </td>
                            <td className="py-3 px-4 font-mono text-[#475569]">
                              {neighbor.closestAtomTarget} ↔ {neighbor.closestAtomNeighbor}
                            </td>
                            <td className="py-3 px-4 text-[#475569]">
                              {neighbor.propertyClass}
                            </td>
                            <td className="py-3 px-6 font-mono font-semibold tabular-nums text-right text-[#0F172A]">
                              {neighbor.minDistance.toFixed(2)} Å
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
};
