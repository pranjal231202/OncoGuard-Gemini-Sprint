import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface SecuritySafetyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAFEGUARDS = [
  {
    number: '01',
    accent: 'border-t-indigo-600',
    title: 'Server-only API key proxy',
    description:
      'GEMINI_API_KEY stays strictly in server-side process.env inside Express (/api/*), never bundled into browser code or returned in errors.',
  },
  {
    number: '02',
    accent: 'border-t-teal-600',
    title: 'Rate limiting & schema validation',
    description:
      'Enforces 15 requests/min per IP (HTTP 429), a 50 KB JSON body cap, control-character stripping, and strict data-to-instruction separation.',
  },
  {
    number: '03',
    accent: 'border-t-violet-600',
    title: 'Deterministic structural grounding',
    description:
      'Distances, pocket SASA/volume, BLOSUM62, and AlphaMissense scores are computed deterministically prior to literature synthesis.',
  },
  {
    number: '04',
    accent: 'border-t-amber-500',
    title: 'Automated QC confidence guardrails',
    description:
      'Flags local residue pLDDT drops masked by high global AF3 ipTM, low-confidence spans (pLDDT < 50 / ipTM < 0.60), and < 2.20 Å clashes.',
  },
  {
    number: '05',
    accent: 'border-t-emerald-600',
    title: 'Privacy-by-design',
    description:
      'Processes only de-identified gene, mutation, and drug inputs with zero PHI storage and stateless Gemini requests (store: false).',
  },
  {
    number: '06',
    accent: 'border-t-rose-600',
    title: 'XSS-safe export & link verification',
    description:
      'HTML-escapes all exported brief fields, validates http(s):// external links with rel="noopener noreferrer", and marks non-diagnostic scope.',
  },
];

export const SecuritySafetyModal: React.FC<SecuritySafetyModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-safety-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#EEF4FA] border border-slate-200 shadow-2xl shadow-slate-950/25">
        {/* Navy-to-Teal Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-[#0F172A] via-[#1E3A5F] to-[#0F766E] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-400/20 border border-emerald-300/40 shrink-0 mt-0.5">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
            </span>
            <div>
              <h2
                id="security-safety-modal-title"
                className="text-[17px] font-bold text-white tracking-tight"
              >
                Security &amp; AI Safety Architecture
              </h2>
              <p className="mt-0.5 text-sm text-slate-200">
                Six active safeguards enforced across API routing, grounding, and export.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Security and AI Safety modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 6 Crisp Elevated Cards */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {SAFEGUARDS.map((item) => (
            <article
              key={item.number}
              className={`bg-white border border-slate-200/90 border-t-4 ${item.accent} rounded-xl p-4 shadow-sm`}
            >
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs font-bold text-slate-400">
                  {item.number}
                </span>
                <h3 className="text-[15px] font-bold text-slate-900">
                  {item.title}
                </h3>
              </div>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {item.description}
              </p>
            </article>
          ))}
        </div>

        {/* HTTP Security Headers Footer */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600">
            <span className="font-sans font-bold text-slate-800">Active Headers:</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5">
              X-Content-Type-Options: nosniff
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5">
              Referrer-Policy: strict-origin-when-cross-origin
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-bold text-white bg-[#0F172A] hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
