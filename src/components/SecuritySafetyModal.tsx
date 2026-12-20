import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface SecuritySafetyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAFEGUARDS = [
  {
    number: '01',
    title: 'Server-only API key proxy',
    description:
      'GEMINI_API_KEY stays strictly in server-side process.env inside Express (/api/*), never bundled into browser code or returned in errors.',
  },
  {
    number: '02',
    title: 'Rate limiting & schema validation',
    description:
      'Enforces 15 requests/min per IP (HTTP 429), a 50 KB JSON body cap, control-character stripping, and strict data-to-instruction separation.',
  },
  {
    number: '03',
    title: 'Deterministic structural grounding',
    description:
      'Distances, pocket SASA/volume, BLOSUM62, and AlphaMissense scores are computed deterministically prior to literature synthesis.',
  },
  {
    number: '04',
    title: 'Automated QC confidence guardrails',
    description:
      'Flags local residue pLDDT drops masked by high global AF3 ipTM, low-confidence spans (pLDDT < 50 / ipTM < 0.60), and < 2.20 Å clashes.',
  },
  {
    number: '05',
    title: 'Privacy-by-design',
    description:
      'Processes only de-identified gene, mutation, and drug inputs with zero PHI storage and stateless Gemini requests (store: false).',
  },
  {
    number: '06',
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
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden rounded-xl bg-[#F8FAFC] border border-slate-200 shadow-xl">
        {/* Solid Deep Navy Header */}
        <div className="shrink-0 bg-[#091D40] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 border border-white/15 shrink-0 mt-0.5">
              <ShieldCheck className="w-4.5 h-4.5 text-teal-300" />
            </span>
            <div>
              <h2
                id="security-safety-modal-title"
                className="text-[16px] font-semibold text-white"
              >
                Security &amp; AI Safety Architecture
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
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

        {/* Scrollable 6 Crisp Pure-White Cards */}
        <div className="flex-1 overflow-y-auto px-6 pt-6 pb-7 grid grid-cols-1 md:grid-cols-2 gap-4">
          {SAFEGUARDS.map((item) => (
            <article
              key={item.number}
              className="bg-white border border-slate-200 rounded-lg p-4"
            >
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs font-semibold text-[#091D40]">
                  {item.number}
                </span>
                <h3 className="text-[14px] font-semibold text-[#0F172A]">
                  {item.title}
                </h3>
              </div>
              <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                {item.description}
              </p>
            </article>
          ))}
        </div>

        {/* HTTP Security Headers Footer with Generous Bottom Padding */}
        <div className="shrink-0 px-6 pt-4 pb-6 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#475569]">
            <span className="font-sans font-semibold text-[#0F172A]">Active Headers:</span>
            <span className="rounded-md bg-[#F8FAFC] border border-slate-200 px-2 py-0.5">
              X-Content-Type-Options: nosniff
            </span>
            <span className="rounded-md bg-[#F8FAFC] border border-slate-200 px-2 py-0.5">
              Referrer-Policy: strict-origin-when-cross-origin
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#091D40] hover:bg-[#102A5C] rounded-lg transition-colors cursor-pointer shrink-0"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
