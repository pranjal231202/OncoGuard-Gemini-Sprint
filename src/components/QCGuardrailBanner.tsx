import React from 'react';
import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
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
  if (isLoading && !activeAf3State) {
    return (
      <div className="border border-slate-200 bg-slate-50 rounded-lg px-4 py-3 text-xs text-slate-500">
        Evaluating Automated QC Guardrail from confidence scores...
      </div>
    );
  }

  // Determine effective pLDDT & ipTM (AF3 state takes precedence when active)
  const effectivePlddt = activeAf3State
    ? activeAf3State.res790_plddt
    : biophysics?.mutationPlddt ?? null;
  const effectiveIptm = activeAf3State ? activeAf3State.iptm : null;
  const drugDistance = activeAf3State?.min_res790_to_drug_dist_A ?? null;

  const hasStericClash = drugDistance !== null && drugDistance < 2.2;
  const isLowPlddt = effectivePlddt !== null && effectivePlddt < 50;
  const isLowIptm = effectiveIptm !== null && effectiveIptm < 0.6;
  const isLowConfidence = isLowPlddt || isLowIptm;

  return (
    <div className="flex flex-col gap-2.5 print-break-inside-avoid">
      {/* Steric Clash Guardrail (< 2.2 Å) */}
      {hasStericClash && drugDistance !== null && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-rose-950">
          <div className="flex items-start gap-2.5">
            <AlertOctagon className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <span className="font-bold text-rose-800">
                Steric Clash Detected (&lt; 2.2 Å)
              </span>
              <span className="mx-1.5 text-rose-300" aria-hidden="true">
                ·
              </span>
              <span>
                Closest heavy-atom distance between{' '}
                <span className="font-mono font-semibold">Res 790 ({activeAf3State?.variant})</span>{' '}
                and <span className="font-medium">{activeAf3State?.ligand}</span> is{' '}
                <span className="font-mono font-bold tabular-nums text-rose-800">
                  {drugDistance.toFixed(2)} Å
                </span>{' '}
                (severe van der Waals overlap vs. 3.44 Å in WT+AQ4).
              </span>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-rose-800 tabular-nums shrink-0">
            {drugDistance.toFixed(2)} Å &lt; 2.20 Å
          </span>
        </div>
      )}

      {/* Confidence QC Guardrail (pLDDT < 50 / ipTM < 0.6) */}
      {effectivePlddt === null && !activeAf3State ? (
        biophysics ? (
          <div className="border border-amber-300 bg-amber-50/70 rounded-lg px-4 py-3 flex items-start gap-3">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <span className="font-semibold">QC Guardrail Notice: </span>
              Residue position{' '}
              <span className="font-mono tabular-nums">{biophysics.position}</span>{' '}
              was not found in the retrieved AlphaFold PDB coordinate span. Verify isoform numbering or transcript alignment.
            </div>
          </div>
        ) : null
      ) : (
        <div
          className={`rounded-lg border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
            isLowConfidence
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isLowConfidence ? (
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div className="text-xs leading-relaxed">
              <span className="font-semibold">
                {isLowPlddt
                  ? 'Low-Confidence Region (pLDDT < 50) — pocket geometry may be unreliable.'
                  : isLowIptm
                    ? 'Low Interface Confidence (ipTM < 0.60) — complex geometry may be unreliable.'
                    : 'High/Medium Confidence'}
              </span>
              <span className="mx-1.5 text-slate-400" aria-hidden="true">
                ·
              </span>
              <span>
                Residue{' '}
                <span className="font-mono font-medium">
                  {activeAf3State ? `790 (${activeAf3State.shortLabel})` : mutationRaw}
                </span>{' '}
                pLDDT:{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {effectivePlddt !== null ? effectivePlddt.toFixed(2) : '—'}
                </span>
                {effectiveIptm !== null && (
                  <>
                    {' '}
                    · AF3 ipTM:{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {effectiveIptm.toFixed(2)}
                    </span>
                  </>
                )}
              </span>
              {!activeAf3State &&
                biophysics?.pdbResidueMismatch &&
                biophysics.pdbResidueName && (
                  <span className="block mt-1 text-amber-800">
                    Sequence Alignment Check: Canonical AlphaFold PDB residue at position{' '}
                    <span className="font-mono tabular-nums">{biophysics.position}</span> is{' '}
                    <span className="font-mono font-semibold">{biophysics.pdbResidueName}</span>{' '}
                    (input WT was <span className="font-mono font-semibold">{biophysics.wtCode3}</span>).
                  </span>
                )}
            </div>
          </div>

          <div className="text-xs font-mono font-semibold tabular-nums shrink-0">
            pLDDT {effectivePlddt !== null ? effectivePlddt.toFixed(2) : '—'}
            {effectiveIptm !== null ? ` · ipTM ${effectiveIptm.toFixed(2)}` : ''}
          </div>
        </div>
      )}
    </div>
  );
};
