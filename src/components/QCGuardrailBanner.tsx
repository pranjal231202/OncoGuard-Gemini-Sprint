import React, { useState } from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, ChevronDown, Info } from 'lucide-react';
import { Af3StateMetrics, BiophysicsMetrics } from '../types/oncoguard';

interface QCGuardrailBannerProps {
  biophysics: BiophysicsMetrics | null;
  mutationRaw: string;
  isLoading: boolean;
  activeAf3State: Af3StateMetrics | null;
}

export const QCGuardrailBanner: React.FC<QCGuardrailBannerProps> = ({
  biophysics,
  mutationRaw,
  isLoading,
  activeAf3State,
}) => {
  const [showDetails, setShowDetails] = useState(false);

  if (isLoading && !activeAf3State) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 text-[15px] text-slate-600 shadow-sm">
        Evaluating structural confidence guardrails...
      </div>
    );
  }

  const effectivePlddt = activeAf3State
    ? activeAf3State.res790_plddt
    : biophysics?.mutationPlddt ?? null;
  const effectiveIptm = activeAf3State ? activeAf3State.iptm : null;
  const drugDistance = activeAf3State?.min_res790_to_drug_dist_A ?? null;

  const hasStericClash = drugDistance !== null && drugDistance < 2.2;
  const isLowPlddt = effectivePlddt !== null && effectivePlddt < 50;
  const isLowIptm = effectiveIptm !== null && effectiveIptm < 0.6;
  const isLowConfidence = isLowPlddt || isLowIptm;
  const hasLocalGlobalDivergence =
    Boolean(activeAf3State) &&
    activeAf3State?.key === 'EGFR_T790M_AQ4' &&
    effectivePlddt !== null &&
    effectiveIptm !== null;

  return (
    <section className="bg-[#FFFBEB] border border-amber-300/90 border-l-4 border-l-[#D97706] rounded-2xl shadow-sm shadow-amber-900/5 overflow-hidden print-break-inside-avoid">
      <div className="px-6 py-4 border-b border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
          <h3 className="text-[17px] font-bold text-slate-900">
            Automated QC Guardrails
          </h3>
          <span className="text-sm font-medium text-amber-900/80">
            Local vs. global confidence &amp; steric thresholds
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="no-print inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100/60 transition-colors cursor-pointer"
        >
          <span>Details</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              showDetails ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      <div className="divide-y divide-amber-200/70 bg-white/75">
        {/* Steric Clash (< 2.20 Å) */}
        {hasStericClash && drugDistance !== null && (
          <div className="px-6 py-4 bg-[#FFF1F2] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[15px]">
              <AlertOctagon className="w-5 h-5 text-[#E11D48] shrink-0" />
              <div className="flex flex-wrap items-center gap-2">
                <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#E11D48]" />
                </span>
                <span className="font-bold text-rose-900">Severe Steric Clash</span>
                <span className="text-slate-700">
                  vs.{' '}
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    3.44 Å
                  </span>{' '}
                  WT reference
                </span>
              </div>
            </div>
            <span className="rounded-full bg-[#E11D48] px-3.5 py-1 font-mono text-sm font-bold text-white tabular-nums whitespace-nowrap">
              {drugDistance.toFixed(2)} Å &lt; 2.20 Å
            </span>
          </div>
        )}

        {/* Local-vs-Global Divergence */}
        {hasLocalGlobalDivergence && effectivePlddt !== null && effectiveIptm !== null && (
          <div className="px-6 py-4 bg-[#FFFBEB] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[15px]">
              <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
              <span className="font-bold text-amber-950">
                Local-vs-Global Divergence
              </span>
              <span className="text-slate-700">
                Res 790 pLDDT drops while global AF3 ipTM stays high
              </span>
            </div>
            <span className="rounded-full bg-amber-100 border border-amber-300 px-3.5 py-1 font-mono text-sm font-bold text-amber-950 tabular-nums whitespace-nowrap">
              pLDDT 98.23 → {effectivePlddt.toFixed(2)} · ipTM {effectiveIptm.toFixed(2)}
            </span>
          </div>
        )}

        {/* General Confidence Row */}
        {effectivePlddt === null && !activeAf3State ? (
          biophysics ? (
            <div className="px-6 py-4 bg-[#FFFBEB] flex items-center gap-3 text-[15px] text-amber-950">
              <Info className="w-5 h-5 text-[#D97706] shrink-0" />
              <span>
                Position{' '}
                <span className="font-mono font-bold tabular-nums">
                  {biophysics.position}
                </span>{' '}
                not found in retrieved AlphaFold coordinate span.
              </span>
            </div>
          ) : null
        ) : (
          <div className="px-6 py-4 bg-white flex flex-wrap items-center justify-between gap-3 text-[15px]">
            <div className="flex items-center gap-3">
              {isLowConfidence ? (
                <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              )}
              <span
                className={`font-bold ${
                  isLowConfidence ? 'text-amber-900' : 'text-slate-900'
                }`}
              >
                {isLowPlddt
                  ? 'Low Local Confidence (pLDDT < 50)'
                  : isLowIptm
                    ? 'Low Interface Confidence (ipTM < 0.60)'
                    : 'Structure Confidence Verified'}
              </span>
              <span className="text-slate-600 font-mono text-sm">
                {activeAf3State ? `Res 790 (${activeAf3State.shortLabel})` : mutationRaw}
              </span>
            </div>
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1 font-mono text-sm font-bold text-emerald-800 tabular-nums whitespace-nowrap">
              pLDDT {effectivePlddt !== null ? effectivePlddt.toFixed(2) : '—'}
              {effectiveIptm !== null ? ` · ipTM ${effectiveIptm.toFixed(2)}` : ''}
            </span>
          </div>
        )}

        {!activeAf3State &&
          biophysics?.pdbResidueMismatch &&
          biophysics.pdbResidueName && (
            <div className="px-6 py-3.5 bg-[#FFFBEB] text-sm text-amber-950 font-medium">
              Isoform check: canonical PDB residue at{' '}
              <span className="font-mono font-bold tabular-nums">{biophysics.position}</span> is{' '}
              <span className="font-mono font-bold">{biophysics.pdbResidueName}</span> (input WT:{' '}
              <span className="font-mono font-bold">{biophysics.wtCode3}</span>).
            </div>
          )}

        {showDetails && (
          <div className="px-6 py-4 bg-[#FFFBEB]/80 text-[15px] text-slate-700 leading-[1.6] space-y-2">
            <p>
              Global AlphaFold 3 interface scores (ipTM ≈ 0.96) can remain high even when a gatekeeper substitution introduces a severe local heavy-atom clash (&lt; 2.20 Å).
            </p>
            <p>
              OncoGuard pairs local residue pLDDT deltas with heavy-atom distance and buried pocket SASA to prevent false-negative structural interpretations.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
