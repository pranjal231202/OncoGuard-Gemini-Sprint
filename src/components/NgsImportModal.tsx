import React, { useEffect } from 'react';
import { ArrowRight, FileText, Loader2, X } from 'lucide-react';

export const SAMPLE_NGS_SNIPPETS = [
  {
    id: 'nsclc-egfr-t790m',
    label: 'Sample 1: NSCLC EGFR T790M (Erlotinib progression)',
    text: 'DE-IDENTIFIED 2D NGS TUMOR PANEL — Stage IV Non-Small Cell Lung Cancer (Lung Adenocarcinoma). Clinical history: Radiographic progression after 11 months on first-line erlotinib (150 mg daily). Somatic findings: EGFR exon 20 p.T790M (c.2369C>T, VAF 18.4%) — acquired gatekeeper resistance mutation; co-occurring EGFR exon 19 deletion (p.E746_A750del, VAF 24.1%). TMB: 4 mut/Mb, MSS.',
  },
  {
    id: 'melanoma-braf-v600e',
    label: 'Sample 2: Melanoma BRAF V600E (Vemurafenib progression)',
    text: 'DE-IDENTIFIED 2D NGS TUMOR PANEL — Metastatic Cutaneous Melanoma (Stage IV M1c). Clinical history: Disease progression following 7 months of single-agent vemurafenib therapy. Somatic findings: BRAF exon 15 p.V600E (c.1799T>A, VAF 41.2%) — canonical kinase activation-loop driver; CDKN2A loss. TMB: 14 mut/Mb, MSS.',
  },
];

interface NgsImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  ngsReportText: string;
  onNgsReportTextChange: (val: string) => void;
  onParseNgsReport: () => void;
  isParsingNgs: boolean;
  ngsParseError: string | null;
}

export const NgsImportModal: React.FC<NgsImportModalProps> = ({
  isOpen,
  onClose,
  ngsReportText,
  onNgsReportTextChange,
  onParseNgsReport,
  isParsingNgs,
  ngsParseError,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isParsingNgs) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isParsingNgs, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ngs-import-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isParsingNgs) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-2xl shadow-slate-950/20 overflow-hidden">
        {/* Navy-to-Teal Header */}
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E3A5F] to-[#0F766E] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-sky-400/20 border border-sky-300/40 shrink-0 mt-0.5">
              <FileText className="w-4.5 h-4.5 text-sky-200" />
            </span>
            <div>
              <h2
                id="ngs-import-modal-title"
                className="text-[17px] font-bold text-white tracking-tight"
              >
                Import 2D NGS Report Text
              </h2>
              <p className="mt-0.5 text-sm text-slate-200">
                Extract gene, variant, and failing therapy to launch a 3D audit.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isParsingNgs}
            aria-label="Close NGS import dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              One-Click Sample Clinical Reports
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {SAMPLE_NGS_SNIPPETS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onNgsReportTextChange(sample.text)}
                  disabled={isParsingNgs}
                  className="w-full text-left rounded-xl border border-sky-200 bg-sky-50/60 hover:border-teal-500 hover:bg-teal-50/70 px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="ngs-modal-textarea"
              className="block text-sm font-bold text-slate-800 mb-1.5"
            >
              De-identified NGS snippet
            </label>
            <textarea
              id="ngs-modal-textarea"
              rows={5}
              value={ngsReportText}
              onChange={(e) => onNgsReportTextChange(e.target.value)}
              placeholder="Paste de-identified genomic findings (gene, mutation, failing drug, tumor type)..."
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15px] text-slate-900 leading-relaxed placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              De-identified genomic text only — never paste patient names, dates of birth, or MRNs.
            </p>
          </div>

          {ngsParseError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            >
              {ngsParseError}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isParsingNgs}
            className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-950 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onParseNgsReport}
            disabled={isParsingNgs || !ngsReportText.trim()}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-700 hover:to-teal-700 rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isParsingNgs ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Extracting &amp; Launching...</span>
              </>
            ) : (
              <>
                <span>Extract &amp; Launch 3D Audit</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
