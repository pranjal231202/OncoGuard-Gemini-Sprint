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
  AlphaMissenseVariantSummary,
  BiophysicsMetrics,
  PocPreset,
} from '../types/oncoguard';

interface BiophysicsTableProps {
  biophysics: BiophysicsMetrics | null;
  mutationRaw: string;
  isLoading: boolean;
  activeAf3State: Af3StateMetrics | null;
  activeAf3StateKey?: Af3StateKey;
  onSelectAf3State?: (key: Af3StateKey) => void;
  selectedPreset?: PocPreset | null;
  isPocMode?: boolean;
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
    return 'bg-[#E11D48] text-white';
  }
  if (cls === 'ambiguous') {
    return 'bg-amber-500 text-white';
  }
  if (cls === 'likely_benign') {
    return 'bg-teal-600 text-white';
  }
  return 'bg-slate-200 text-slate-700';
}

function getHeatmapCellClasses(score: number): string {
  if (score > ALPHAMISSENSE_PATHOGENIC_CUTOFF) {
    if (score >= 0.9) return 'bg-rose-700 text-white';
    if (score >= 0.72) return 'bg-rose-600 text-white';
    return 'bg-rose-500 text-white';
  }
  if (score >= ALPHAMISSENSE_BENIGN_CUTOFF) {
    return score >= 0.45
      ? 'bg-amber-500 text-white'
      : 'bg-amber-400 text-slate-900';
  }
  return score <= 0.15 ? 'bg-teal-700 text-white' : 'bg-teal-600 text-white';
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
  isLoading,
  activeAf3State,
  activeAf3StateKey,
  onSelectAf3State,
  selectedPreset = null,
  isPocMode = false,
  alphaMissenseSummary,
  isLoadingAlphaMissense,
  alphaMissenseError,
}) => {
  const [showAmNote, setShowAmNote] = useState(false);
  const isShowingAf3Shell = Boolean(activeAf3State);

  return (
    <div id="biophysics-section" className="space-y-6">
      {/* 1. AlphaMissense Pathogenicity Card — Soft Violet (#F5F3FF) with Purple (#7C3AED) Accent */}
      <section className="bg-white border border-violet-200/90 border-t-4 border-t-[#7C3AED] rounded-2xl shadow-md shadow-violet-900/5 overflow-hidden print-break-inside-avoid">
        <div className="px-6 py-4 border-b border-violet-200/70 bg-[#F5F3FF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-slate-900">
              AlphaMissense Pathogenicity
            </h2>
            <span className="rounded-full bg-white border border-violet-200 px-3 py-0.5 text-xs font-mono font-semibold text-[#7C3AED]">
              Google DeepMind · AlphaFold DB
            </span>
          </div>
          <div className="flex items-center gap-3">
            {alphaMissenseSummary && (
              <span className="font-mono text-sm font-bold text-violet-900 tabular-nums">
                {alphaMissenseSummary.uniprotId} · {alphaMissenseSummary.variant}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAmNote((prev) => !prev)}
              aria-expanded={showAmNote}
              className="no-print inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-white px-3 py-1 text-xs font-bold text-violet-900 hover:bg-violet-100/60 transition-colors cursor-pointer"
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
          <div className="px-6 py-8 flex items-center gap-2.5 text-[15px] text-slate-600">
            <Loader2 className="w-5 h-5 text-[#7C3AED] animate-spin shrink-0" />
            <span>Loading AlphaMissense pathogenicity matrix from AlphaFold DB...</span>
          </div>
        ) : alphaMissenseSummary &&
          (alphaMissenseSummary.score !== null ||
            alphaMissenseSummary.positionMeanScore !== null) ? (
          <div className="divide-y divide-slate-200">
            {/* Two Hero Score Panels with Smooth Teal -> Amber -> Crimson Gradient Gauge & Needle */}
            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-700">
                    Variant Score ({alphaMissenseSummary.variant})
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${getBadgeClasses(
                      alphaMissenseSummary.classification
                    )}`}
                  >
                    {alphaMissenseSummary.classificationLabel || 'Not scored'}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-[32px] leading-none font-mono font-extrabold text-slate-900 tabular-nums">
                    {alphaMissenseSummary.score !== null
                      ? alphaMissenseSummary.score.toFixed(3)
                      : '—'}
                  </span>
                  <span className="text-sm font-mono font-medium text-slate-400">
                    / 1.000
                  </span>
                </div>

                {alphaMissenseSummary.score !== null && (
                  <div className="space-y-2 pt-1">
                    <div className="relative h-3.5 w-full rounded-full bg-gradient-to-r from-teal-500 via-amber-400 to-rose-600 shadow-inner">
                      {/* Threshold ticks at 0.340 and 0.564 */}
                      <div
                        className="absolute top-0 bottom-0 left-[34%] w-0.5 bg-white/80"
                        title="0.340 Benign cutoff"
                        aria-hidden="true"
                      />
                      <div
                        className="absolute top-0 bottom-0 left-[56.4%] w-0.5 bg-white/80"
                        title="0.564 Pathogenic cutoff"
                        aria-hidden="true"
                      />
                      {/* Active Score Marker Needle */}
                      <div
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-6 rounded-full bg-[#0F172A] border-2 border-white shadow-md ${getNeedleLeftClass(
                          alphaMissenseSummary.score
                        )}`}
                        title={`Active variant score: ${alphaMissenseSummary.score.toFixed(3)}`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500 tabular-nums">
                      <span>0.00 Benign</span>
                      <span>0.34 · 0.56</span>
                      <span>1.00 Pathogenic</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-700">
                    Mean Residue Sensitivity (Pos {alphaMissenseSummary.pos})
                  </span>
                  {alphaMissenseSummary.positionMeanClassLabel && (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${getBadgeClasses(
                        alphaMissenseSummary.positionMeanClass
                      )}`}
                    >
                      {alphaMissenseSummary.positionMeanClassLabel}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-[32px] leading-none font-mono font-extrabold text-slate-900 tabular-nums">
                    {alphaMissenseSummary.positionMeanScore !== null
                      ? alphaMissenseSummary.positionMeanScore.toFixed(3)
                      : '—'}
                  </span>
                  <span className="text-sm font-mono font-semibold text-slate-600 tabular-nums">
                    {alphaMissenseSummary.likelyPathogenicCount} Path ·{' '}
                    {alphaMissenseSummary.ambiguousCount} Amb ·{' '}
                    {alphaMissenseSummary.likelyBenignCount} Ben
                  </span>
                </div>

                {alphaMissenseSummary.positionMeanScore !== null && (
                  <div className="space-y-2 pt-1">
                    <div className="relative h-3.5 w-full rounded-full bg-gradient-to-r from-teal-500 via-amber-400 to-rose-600 shadow-inner">
                      <div
                        className="absolute top-0 bottom-0 left-[34%] w-0.5 bg-white/80"
                        aria-hidden="true"
                      />
                      <div
                        className="absolute top-0 bottom-0 left-[56.4%] w-0.5 bg-white/80"
                        aria-hidden="true"
                      />
                      <div
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-6 rounded-full bg-[#0F172A] border-2 border-white shadow-md ${getNeedleLeftClass(
                          alphaMissenseSummary.positionMeanScore
                        )}`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500 tabular-nums">
                      <span>19 substitutions evaluated</span>
                      <span>Mean sensitivity</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 19-Amino-Acid Vibrant Mutational Heatmap Strip */}
            {alphaMissenseSummary.positionSubstitutions.length > 0 && (
              <div className="p-6 space-y-3.5 bg-[#F5F3FF]/35">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-slate-900">
                    19-Amino-Acid Mutational Heatmap — {alphaMissenseSummary.wt}
                    {alphaMissenseSummary.pos}
                  </span>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums">
                    Active Mutant:{' '}
                    <strong className="text-[#7C3AED]">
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
                        className={`relative rounded-lg px-1 py-2.5 text-center font-mono transition-transform duration-150 shadow-2xs ${getHeatmapCellClasses(
                          sub.score
                        )} ${
                          isActiveMutant
                            ? 'ring-2 ring-[#0F172A] ring-offset-2 z-10 font-bold -translate-y-0.5 shadow-md'
                            : 'hover:-translate-y-0.5'
                        }`}
                      >
                        <div className="text-xs font-bold leading-none">
                          {sub.mut}
                        </div>
                        <div className="mt-1.5 text-[10px] font-semibold leading-none opacity-95 tabular-nums">
                          {sub.score.toFixed(2)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
                  <div className="flex flex-wrap items-center gap-4 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
                      <span>Likely Benign (&lt; 0.340)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
                      <span>Ambiguous (0.340–0.564)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" />
                      <span>Likely Pathogenic (&gt; 0.564)</span>
                    </span>
                  </div>
                  <span className="font-mono font-bold text-slate-900">
                    Outlined: {alphaMissenseSummary.variant}
                  </span>
                </div>
              </div>
            )}

            {showAmNote && (
              <div className="px-6 py-4 bg-[#F5F3FF]/60 text-[15px] text-slate-700 leading-[1.6]">
                {ALPHAMISSENSE_TAKEAWAY}
              </div>
            )}
          </div>
        ) : (
          <div className="px-6 py-5 flex items-center gap-3 text-[15px] text-slate-600">
            <Info className="w-5 h-5 text-slate-400 shrink-0" />
            <span>
              AlphaMissense unavailable for this target
              {alphaMissenseError ? ` (${alphaMissenseError})` : '.'}
            </span>
          </div>
        )}
      </section>

      {/* 2. Pocket SASA & Volume Visual Comparison + 4-State Matrix (PoC Mode) */}
      {isPocMode && selectedPreset && (
        <section className="bg-white border border-indigo-200/90 border-t-4 border-t-[#4F46E5] rounded-2xl shadow-md shadow-indigo-900/5 overflow-hidden print-break-inside-avoid">
          <div className="px-6 py-4 border-b border-indigo-200/70 bg-[#EEF2FF] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[18px] font-bold text-slate-900">
                Pocket SASA &amp; 4-State Matrix
              </h2>
              <span className="text-sm font-medium text-indigo-900/80">
                Click any row to switch the active 3D state
              </span>
            </div>
            <span className="font-mono text-sm font-bold text-[#4F46E5] tabular-nums">
              {selectedPreset.uniprotId} · {selectedPreset.mutation}
            </span>
          </div>

          {selectedPreset.hasPrecomputedAf3 ? (
            <div className="divide-y divide-slate-200">
              {/* Visual Before -> After SASA & Volume Progress Comparison */}
              <div className="p-6 bg-[#EEF2FF]/40 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-slate-800">
                      Buried Pocket SASA Constriction
                    </span>
                    <span className="text-[28px] leading-none font-mono font-extrabold text-[#4F46E5] tabular-nums">
                      -19.0%
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <div className="flex justify-between text-xs font-mono font-semibold text-slate-600 mb-1">
                        <span>WT + Erlotinib (Baseline)</span>
                        <span>295.61 Å²</span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-indigo-100 overflow-hidden">
                        <div className="h-full w-full rounded-full bg-sky-500" />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-mono font-bold text-indigo-950 mb-1">
                        <span>T790M + Erlotinib (Contracted)</span>
                        <span>239.52 Å²</span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-indigo-100 overflow-hidden">
                        <div className="h-full w-[81%] rounded-full bg-gradient-to-r from-[#4F46E5] to-indigo-500" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-slate-800">
                      Pocket Volume &amp; Hydration Drop
                    </span>
                    <span className="text-[28px] leading-none font-mono font-extrabold text-teal-700 tabular-nums">
                      -8.5%
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <div className="flex justify-between text-xs font-mono font-semibold text-slate-600 mb-1">
                        <span>WT + Erlotinib (6.0 est. waters)</span>
                        <span>178.5 Å³</span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-teal-100 overflow-hidden">
                        <div className="h-full w-full rounded-full bg-cyan-500" />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs font-mono font-bold text-teal-950 mb-1">
                        <span>T790M + Erlotinib (5.4 est. waters)</span>
                        <span>163.3 Å³</span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-teal-100 overflow-hidden">
                        <div className="h-full w-[91%] rounded-full bg-gradient-to-r from-teal-600 to-emerald-500" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean 4-State Matrix Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[15px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-6 font-bold">AF3 State</th>
                      <th className="py-3.5 px-4 font-bold text-right">pTM / ipTM</th>
                      <th className="py-3.5 px-4 font-bold text-right">Res 790 pLDDT</th>
                      <th className="py-3.5 px-4 font-bold text-right">790–Drug</th>
                      <th className="py-3.5 px-4 font-bold text-right">Buried SASA</th>
                      <th className="py-3.5 px-6 font-bold text-right">Volume / H₂O</th>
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
                            isSelected
                              ? hasClash
                                ? 'bg-[#FFF1F2]'
                                : 'bg-[#EEF2FF]'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2.5">
                              <span className="font-bold text-slate-900">
                                {state.label}
                              </span>
                              {isSelected && (
                                <span className="rounded-full bg-[#4F46E5] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                                  Active
                                </span>
                              )}
                              {hasClash && (
                                <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white">
                                  Clash
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-4 font-mono font-medium tabular-nums text-right text-slate-700">
                            {m.ptm.toFixed(2)} / {m.iptm !== null ? m.iptm.toFixed(2) : 'Apo'}
                          </td>
                          <td className="py-4 px-4 font-mono font-semibold tabular-nums text-right text-slate-900">
                            {m.res790_plddt.toFixed(2)}
                          </td>
                          <td
                            className={`py-4 px-4 font-mono font-bold tabular-nums text-right ${
                              hasClash
                                ? 'text-[#E11D48]'
                                : m.min_res790_to_drug_dist_A !== null
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                            }`}
                          >
                            {m.min_res790_to_drug_dist_A !== null
                              ? `${m.min_res790_to_drug_dist_A.toFixed(2)} Å`
                              : 'Unbound'}
                          </td>
                          <td className="py-4 px-4 font-mono font-semibold tabular-nums text-right text-indigo-900">
                            {m.buried_pocket_sasa_A2.toFixed(2)} Å²
                          </td>
                          <td className="py-4 px-6 font-mono font-medium tabular-nums text-right text-slate-700">
                            {m.pocket_volume_A3.toFixed(1)} Å³ · {m.estimated_water_molecules.toFixed(1)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="px-6 py-5 text-[15px] text-slate-600">
              Live AlphaFold DB mode active for {selectedPreset.title}. Pre-computed 4-state AF3 complex metrics are available on the EGFR T790M benchmark.
            </div>
          )}
        </section>
      )}

      {/* 3. Physicochemical Deltas & 5.0 Å Neighbor Shell */}
      <section className="bg-white border border-slate-200/90 border-t-4 border-t-teal-600 rounded-2xl shadow-md shadow-slate-900/5 overflow-hidden print-break-inside-avoid">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-slate-900">
              Physicochemical Deltas &amp; 5.0 Å Shell
            </h2>
            <span className="text-sm font-medium text-slate-500">
              {isShowingAf3Shell && activeAf3State
                ? `AlphaFold 3 state: ${activeAf3State.shortLabel}`
                : 'Deterministic atomic neighborhood'}
            </span>
          </div>
          {biophysics && (
            <span className="rounded-full bg-white border border-slate-200 px-3.5 py-1 font-mono text-sm font-bold text-slate-800 tabular-nums">
              {biophysics.wtCode3} ({biophysics.wtCode1}) → {biophysics.mutCode3} ({biophysics.mutCode1}) · pos {biophysics.position}
            </span>
          )}
        </div>

        {isLoading && !isShowingAf3Shell ? (
          <div className="p-6 text-[15px] text-slate-600">
            Computing 5.0 Å neighbor distances from atomic coordinates...
          </div>
        ) : !biophysics && !isShowingAf3Shell ? (
          <div className="p-6 text-[15px] text-slate-600">
            No biophysics metrics available for the current target.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {/* 4-Column Extrabold Monospace Metric Strip */}
            {biophysics && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="p-6">
                  <div className="text-sm font-semibold text-slate-500">BLOSUM62</div>
                  <div className="mt-2 text-[30px] leading-none font-mono font-extrabold text-slate-900 tabular-nums">
                    {formatSigned(biophysics.blosum62, 0)}
                  </div>
                  <div className="mt-2 text-sm text-slate-600">
                    {biophysics.blosumInterpretation}
                  </div>
                </div>

                <div className="p-6">
                  <div className="text-sm font-semibold text-slate-500">
                    Net Charge (pH 7.4)
                  </div>
                  <div className="mt-2 text-[30px] leading-none font-mono font-extrabold text-slate-900 tabular-nums">
                    {formatSigned(biophysics.chargeDelta, 1)}
                  </div>
                  <div className="mt-2 text-sm font-mono text-slate-600 tabular-nums">
                    {biophysics.wtCharge} → {biophysics.mutCharge} ({biophysics.chargeSummary})
                  </div>
                </div>

                <div className="p-6">
                  <div className="text-sm font-semibold text-slate-500">
                    Hydrophobicity (KD)
                  </div>
                  <div className="mt-2 text-[30px] leading-none font-mono font-extrabold text-teal-700 tabular-nums">
                    {formatSigned(biophysics.hydrophobicityDelta, 2)}
                  </div>
                  <div className="mt-2 text-sm text-slate-600">
                    <span className="font-mono tabular-nums">
                      {biophysics.wtHydrophobicity} → {biophysics.mutHydrophobicity}
                    </span>{' '}
                    · {biophysics.hydrophobicitySummary}
                  </div>
                </div>

                <div className="p-6">
                  <div className="text-sm font-semibold text-slate-500">
                    Side-Chain Volume
                  </div>
                  <div className="mt-2 text-[30px] leading-none font-mono font-extrabold text-[#4F46E5] tabular-nums">
                    {formatSigned(biophysics.volumeDelta, 1)}
                    <span className="text-sm font-semibold text-slate-400 ml-1">Å³</span>
                  </div>
                  <div className="mt-2 text-sm text-slate-600">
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
                <div className="px-6 py-3.5 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-slate-900">
                    5.0 Å Neighbor Shell · {activeAf3State.shortLabel}
                  </span>
                  <span className="font-mono font-semibold text-[#4F46E5] tabular-nums">
                    {activeAf3State.neighbors_5A_of_res790.length} contacts (&le; 5.00 Å)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[15px]">
                    <thead>
                      <tr className="border-y border-slate-200 bg-white text-xs uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-6 font-bold">Residue</th>
                        <th className="py-3 px-4 font-bold">Position</th>
                        <th className="py-3 px-4 font-bold">Chemical Class</th>
                        <th className="py-3 px-4 font-bold">Contact Status</th>
                        <th className="py-3 px-6 font-bold text-right">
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
                            className={
                              neighbor.isNewMutantContact
                                ? 'bg-[#FFF1F2]/70 hover:bg-[#FFF1F2]'
                                : 'hover:bg-slate-50'
                            }
                          >
                            <td className="py-3.5 px-6 font-mono font-bold text-slate-900">
                              {neighbor.residue} ({info?.code1 || '?'})
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                              {neighbor.uniprot_pos}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">
                              {info?.propertyClass || 'Residue'}
                            </td>
                            <td className="py-3.5 px-4">
                              {neighbor.isNewMutantContact ? (
                                <span className="inline-flex items-center rounded-full bg-[#E11D48] px-3 py-0.5 text-xs font-bold text-white whitespace-nowrap">
                                  New Mutant Contact
                                </span>
                              ) : (
                                <span className="text-sm text-slate-400">
                                  Canonical shell
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-6 font-mono font-bold tabular-nums text-right text-slate-900">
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
                <div className="px-6 py-3.5 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-bold text-slate-900">
                    5.0 Å Neighbor Shell · {mutationRaw}
                  </span>
                  <span className="font-mono font-semibold text-[#4F46E5] tabular-nums">
                    {biophysics.neighbors5A.length}{' '}
                    {biophysics.neighbors5A.length === 1 ? 'contact' : 'contacts'} (&le; 5.00 Å)
                  </span>
                </div>

                {!biophysics.pdbResidueFound ? (
                  <div className="p-6 text-[15px] text-slate-600">
                    Position {biophysics.position} is absent from the retrieved PDB coordinate span.
                  </div>
                ) : biophysics.neighbors5A.length === 0 ? (
                  <div className="p-6 text-[15px] text-slate-600">
                    No neighboring residues detected within 5.0 Å of residue {biophysics.position}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[15px]">
                      <thead>
                        <tr className="border-y border-slate-200 bg-white text-xs uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-6 font-bold">Residue</th>
                          <th className="py-3 px-4 font-bold">Position</th>
                          <th className="py-3 px-4 font-bold">Chain</th>
                          <th className="py-3 px-4 font-bold">Atom Pair</th>
                          <th className="py-3 px-4 font-bold">Chemical Class</th>
                          <th className="py-3 px-6 font-bold text-right">
                            Min Distance (Å)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {biophysics.neighbors5A.map((neighbor) => (
                          <tr
                            key={`${neighbor.chainId}-${neighbor.resSeq}`}
                            className="hover:bg-slate-50"
                          >
                            <td className="py-3.5 px-6 font-mono font-bold text-slate-900">
                              {neighbor.resName} ({neighbor.resCode1})
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-slate-700">
                              {neighbor.resSeq}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-600">
                              {neighbor.chainId}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-slate-600">
                              {neighbor.closestAtomTarget} ↔ {neighbor.closestAtomNeighbor}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">
                              {neighbor.propertyClass}
                            </td>
                            <td className="py-3.5 px-6 font-mono font-bold tabular-nums text-right text-slate-900">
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
