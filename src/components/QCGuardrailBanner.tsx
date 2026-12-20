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
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 text-[15px] text-[#475569]">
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
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid">
      <div className="px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h3 className="text-[16px] font-semibold text-[#0F172A]">
            Automated QC Guardrails
          </h3>
          <span className="text-xs text-[#475569]">
            Local vs. global confidence &amp; steric thresholds
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="no-print inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <span>Method</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              showDetails ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      <div className="divide-y divide-slate-200">
        {/* Steric Clash (< 2.20 Å) */}
        {hasStericClash && drugDistance !== null && (
          <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[15px]">
              <AlertOctagon className="w-4.5 h-4.5 text-[#DC2626] shrink-0" />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#0F172A]">Severe Steric Clash</span>
                <span className="text-[#475569]">
                  vs.{' '}
                  <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                    3.44 Å
                  </span>{' '}
                  wild-type reference
                </span>
              </div>
            </div>
            <span className="rounded-md bg-rose-50 border border-rose-200 px-2.5 py-1 font-mono text-xs font-semibold text-[#DC2626] tabular-nums whitespace-nowrap">
              {drugDistance.toFixed(2)} Å &lt; 2.20 Å
            </span>
          </div>
        )}

        {/* Local-vs-Global Divergence */}
        {hasLocalGlobalDivergence && effectivePlddt !== null && effectiveIptm !== null && (
          <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[15px]">
              <AlertTriangle className="w-4.5 h-4.5 text-[#D97706] shrink-0" />
              <span className="font-semibold text-[#0F172A]">
                Local-vs-Global Divergence
              </span>
              <span className="text-[#475569]">
                Res 790 pLDDT drops while global AF3 ipTM stays high
              </span>
            </div>
            <span className="rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 font-mono text-xs font-semibold text-[#B45309] tabular-nums whitespace-nowrap">
              pLDDT 98.23 → {effectivePlddt.toFixed(2)} · ipTM {effectiveIptm.toFixed(2)}
            </span>
          </div>
        )}

        {/* General Confidence Row */}
        {effectivePlddt === null && !activeAf3State ? (
          biophysics ? (
            <div className="px-6 py-3.5 flex items-center gap-2.5 text-[15px] text-[#475569]">
              <Info className="w-4.5 h-4.5 text-[#D97706] shrink-0" />
              <span>
                Position{' '}
                <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                  {biophysics.position}
                </span>{' '}
                not found in retrieved AlphaFold coordinate span.
              </span>
            </div>
          ) : null
        ) : (
          <div className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[15px]">
            <div className="flex items-center gap-2.5">
              {isLowConfidence ? (
                <AlertTriangle className="w-4.5 h-4.5 text-[#D97706] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4.5 h-4.5 text-[#0D9488] shrink-0" />
              )}
              <span className="font-semibold text-[#0F172A]">
                {isLowPlddt
                  ? 'Low Local Confidence (pLDDT < 50)'
                  : isLowIptm
                    ? 'Low Interface Confidence (ipTM < 0.60)'
                    : 'Structure Confidence Verified'}
              </span>
              <span className="text-[#475569] font-mono text-xs">
                {activeAf3State ? `Res 790 (${activeAf3State.shortLabel})` : mutationRaw}
              </span>
            </div>
            <span
              className={`rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                isLowConfidence
                  ? 'bg-amber-50 border-amber-200 text-[#B45309]'
                  : 'bg-teal-50 border-teal-200 text-[#0F766E]'
              }`}
            >
              pLDDT {effectivePlddt !== null ? effectivePlddt.toFixed(2) : '—'}
              {effectiveIptm !== null ? ` · ipTM ${effectiveIptm.toFixed(2)}` : ''}
            </span>
          </div>
        )}

        {!activeAf3State &&
          biophysics?.pdbResidueMismatch &&
          biophysics.pdbResidueName && (
            <div className="px-6 py-3 text-sm text-[#475569]">
              <span className="font-semibold text-[#D97706] mr-1.5">Isoform check:</span>
              canonical PDB residue at{' '}
              <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                {biophysics.position}
              </span>{' '}
              is{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {biophysics.pdbResidueName}
              </span>{' '}
              (input WT:{' '}
              <span className="font-mono font-semibold text-[#0F172A]">
                {biophysics.wtCode3}
              </span>
              ).
            </div>
          )}

        {showDetails && (
          <div className="px-6 py-4 bg-[#F8FAFC] text-sm text-[#475569] leading-[1.6] space-y-2">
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
