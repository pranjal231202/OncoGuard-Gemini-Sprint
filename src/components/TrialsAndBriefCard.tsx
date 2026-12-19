import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  AlphaMissenseVariantSummary,
  ClinicalBriefAudience,
  ClinicalBriefResult,
  ClinicalTrialStudy,
} from '../types/oncoguard';

export interface ClinicalBriefUiError {
  message: string;
  code: string;
  retryable: boolean;
}

interface TrialsPanelProps {
  geneSymbol: string;
  mutationRaw: string;
  trials: ClinicalTrialStudy[];
  isLoadingTrials: boolean;
  trialsError: string | null;
}

interface ClinicalBriefPanelProps {
  geneSymbol: string;
  mutationRaw: string;
  failingDrug: string;
  trialsCount: number;
  isEgfrPocMode: boolean;
  isLoadingStructure: boolean;
  alphaMissenseSummary?: AlphaMissenseVariantSummary | null;
  briefAudience: ClinicalBriefAudience;
  onBriefAudienceChange: (audience: ClinicalBriefAudience) => void;
  clinicalBrief: ClinicalBriefResult | null;
  isGeneratingBrief: boolean;
  briefError: ClinicalBriefUiError | null;
  onGenerateBrief: () => void;
}

const BRIEF_CARD_STYLES = [
  {
    code: '01',
    topBar: 'border-t-4 border-t-[#E11D48]',
    badge: 'bg-rose-100 text-rose-800 border border-rose-200',
    bullet: 'bg-[#E11D48]',
  },
  {
    code: '02',
    topBar: 'border-t-4 border-t-teal-600',
    badge: 'bg-teal-100 text-teal-800 border border-teal-200',
    bullet: 'bg-teal-600',
  },
  {
    code: '03',
    topBar: 'border-t-4 border-t-[#4F46E5]',
    badge: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
    bullet: 'bg-[#4F46E5]',
  },
];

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

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInlineFormatting(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#0F172A]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[13px] bg-indigo-50 text-indigo-950 px-1.5 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderSectionMarkdown(
  content: string,
  bulletClass = 'bg-indigo-600'
): React.ReactNode {
  const lines = content
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const blocks: Array<
    { type: 'bullets'; items: string[] } | { type: 'paragraph'; text: string }
  > = [];

  for (const line of lines) {
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'bullets') {
        last.items.push(bulletMatch[1].trim());
      } else {
        blocks.push({ type: 'bullets', items: [bulletMatch[1].trim()] });
      }
    } else {
      blocks.push({ type: 'paragraph', text: line.replace(/^#{1,4}\s+/, '') });
    }
  }

  return (
    <div className="space-y-3 text-[15px] text-[#1E293B] leading-[1.6]">
      {blocks.map((block, bIdx) =>
        block.type === 'bullets' ? (
          <ul key={bIdx} className="space-y-2.5">
            {block.items.map((item, iIdx) => (
              <li key={iIdx} className="flex items-start gap-2.5">
                <span
                  className={`mt-2 h-2 w-2 rounded-full shrink-0 ${bulletClass}`}
                  aria-hidden="true"
                />
                <span>{renderInlineFormatting(item)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={bIdx}>{renderInlineFormatting(block.text)}</p>
        )
      )}
    </div>
  );
}

const AUDIENCE_LABELS: Record<ClinicalBriefAudience, string> = {
  oncologist: 'Clinical Oncologist',
  structural_biologist: 'Structural Biologist',
};

export const TrialsPanel: React.FC<TrialsPanelProps> = ({
  geneSymbol,
  mutationRaw,
  trials,
  isLoadingTrials,
  trialsError,
}) => {
  return (
    <section
      id="trials-section"
      className="bg-white border border-slate-200/90 border-t-4 border-t-emerald-600 rounded-2xl shadow-md shadow-slate-900/5 overflow-hidden print-break-inside-avoid"
    >
      <div className="px-6 py-4 border-b border-emerald-100 bg-emerald-50/55 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[18px] font-bold text-slate-900">
            Live Recruiting Trials
          </h2>
          <span className="text-sm font-medium text-slate-600">
            ClinicalTrials.gov matches for{' '}
            <span className="font-mono font-bold text-teal-900">
              {geneSymbol} {mutationRaw}
            </span>
          </span>
        </div>
        <span className="rounded-full bg-emerald-600 px-3.5 py-1 font-mono text-xs font-bold text-white tabular-nums">
          {isLoadingTrials
            ? 'Querying...'
            : `${trials.length} ${trials.length === 1 ? 'Study' : 'Studies'}`}
        </span>
      </div>

      {isLoadingTrials ? (
        <div className="px-6 py-10 flex items-center gap-3 text-[15px] text-slate-600">
          <Loader2 className="w-5 h-5 text-emerald-600 animate-spin shrink-0" />
          <span>Fetching recruiting trials from ClinicalTrials.gov...</span>
        </div>
      ) : trialsError ? (
        <div className="p-6">
          <div className="border border-rose-200 bg-rose-50 rounded-xl p-4 text-[15px] text-rose-800">
            {trialsError}
          </div>
        </div>
      ) : trials.length === 0 ? (
        <div className="px-6 py-10 text-[15px] text-slate-600">
          No recruiting trials returned for{' '}
          <span className="font-mono font-bold text-slate-900">
            {geneSymbol} {mutationRaw}
          </span>
          . Try broadening directly on ClinicalTrials.gov by gene symbol.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[15px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-6 font-bold whitespace-nowrap">NCT ID</th>
                <th className="py-3.5 px-4 font-bold">Study Title</th>
                <th className="py-3.5 px-4 font-bold whitespace-nowrap">Phase</th>
                <th className="py-3.5 px-6 font-bold whitespace-nowrap text-right">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trials.map((study) => {
                const trialUrl = `https://clinicaltrials.gov/study/${encodeURIComponent(
                  study.nctId
                )}`;
                const hasSafeTrialUrl =
                  Boolean(study.nctId) && isSafeExternalUrl(trialUrl);
                return (
                  <tr
                    key={study.nctId}
                    className="hover:bg-emerald-50/35 transition-colors align-top"
                  >
                    <td className="py-4 px-6 font-mono font-bold whitespace-nowrap">
                      {hasSafeTrialUrl ? (
                        <a
                          href={trialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-teal-700 hover:text-[#F97316] hover:underline transition-colors"
                        >
                          <span>{study.nctId}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 no-print" />
                        </a>
                      ) : (
                        <span className="text-slate-700">{study.nctId}</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-[#1E293B] leading-[1.55]">
                      {study.briefTitle}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 font-mono text-xs font-bold text-sky-800">
                        {formatPhases(study.phases)}
                      </span>
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap text-right">
                      <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-300 px-3 py-0.5 font-mono text-xs font-bold text-emerald-800">
                        {study.overallStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export const ClinicalBriefPanel: React.FC<ClinicalBriefPanelProps> = ({
  geneSymbol,
  mutationRaw,
  failingDrug,
  trialsCount,
  isEgfrPocMode,
  isLoadingStructure,
  alphaMissenseSummary = null,
  briefAudience,
  onBriefAudienceChange,
  clinicalBrief,
  isGeneratingBrief,
  briefError,
  onGenerateBrief,
}) => {
  const [showContextDetails, setShowContextDetails] = useState(false);

  const audienceMismatch =
    Boolean(clinicalBrief) && clinicalBrief?.audience !== briefAudience;
  const safeCitations = (clinicalBrief?.citations ?? []).filter((c) =>
    isSafeExternalUrl(c.url)
  );
  const safeSuggestions = (clinicalBrief?.searchSuggestions ?? []).filter((s) =>
    isSafeExternalUrl(s.url)
  );

  return (
    <section
      id="clinical-brief-section"
      className="bg-white border border-slate-200/90 rounded-2xl shadow-md shadow-slate-900/5 overflow-hidden"
    >
      {/* Bold Indigo-Teal Accent Header */}
      <div className="print-ink-header bg-gradient-to-r from-[#0F172A] via-[#1E3A5F] to-[#0F766E] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-white">
              Molecular Tumor Board Clinical Brief
            </h2>
            <span className="rounded-full bg-white/15 border border-white/25 px-3 py-0.5 font-mono text-xs font-bold text-teal-100">
              {geneSymbol} {mutationRaw} · {failingDrug || 'Targeted therapy'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-200">
            Grounded therapeutic synthesis combining verified 3D metrics and live Google Search.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
          {/* Audience Toggle */}
          <div
            role="group"
            aria-label="Brief target audience"
            className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 p-1 text-sm"
          >
            <button
              type="button"
              onClick={() => onBriefAudienceChange('oncologist')}
              disabled={isGeneratingBrief}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                briefAudience === 'oncologist'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-100 hover:text-white'
              }`}
            >
              Clinical Oncologist
            </button>
            <button
              type="button"
              onClick={() => onBriefAudienceChange('structural_biologist')}
              disabled={isGeneratingBrief}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                briefAudience === 'structural_biologist'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-100 hover:text-white'
              }`}
            >
              Structural Biologist
            </button>
          </div>

          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={isGeneratingBrief || (isLoadingStructure && !isEgfrPocMode)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shadow-sm ${
              clinicalBrief && !audienceMismatch
                ? 'bg-white/15 border border-white/30 text-white hover:bg-white/25'
                : 'bg-[#F97316] text-white hover:bg-orange-600'
            }`}
          >
            {isGeneratingBrief ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Synthesizing...</span>
              </>
            ) : clinicalBrief ? (
              <>
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>
                  {audienceMismatch
                    ? `Regenerate (${AUDIENCE_LABELS[briefAudience]})`
                    : 'Regenerate'}
                </span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 shrink-0" />
                <span>Generate Clinical Brief</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Grounding Context Bar */}
      <div className="no-print px-6 py-3 border-b border-slate-200 bg-[#EEF2FF]/65 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs font-semibold">
          <span className="text-indigo-900">
            {isEgfrPocMode ? 'AF3 4-state metrics' : 'AF2 PDB biophysics'}
          </span>
          <span className="text-indigo-300" aria-hidden="true">·</span>
          <span className="text-teal-800">{trialsCount} recruiting trials</span>
          {alphaMissenseSummary?.score !== null &&
            alphaMissenseSummary?.score !== undefined && (
              <>
                <span className="text-indigo-300" aria-hidden="true">·</span>
                <span className="text-[#7C3AED]">
                  AlphaMissense {alphaMissenseSummary.score.toFixed(3)}
                </span>
              </>
            )}
        </div>
        <button
          type="button"
          onClick={() => setShowContextDetails((prev) => !prev)}
          aria-expanded={showContextDetails}
          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-800 hover:text-indigo-950 cursor-pointer"
        >
          <span>Grounding details</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              showContextDetails ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {showContextDetails && (
        <div className="no-print px-6 py-3.5 border-b border-slate-200 bg-slate-50 text-sm text-slate-700 leading-relaxed">
          All distances, SASA deltas, BLOSUM62 scores, and AlphaMissense values are computed deterministically before synthesis and passed as structured facts alongside Google Search grounding. Output is for research and decision support only.
        </div>
      )}

      <div className="p-6 space-y-5 bg-[#F8FAFC]/60">
        {/* Error State */}
        {briefError && (
          <div
            role="alert"
            className={`no-print rounded-xl border px-5 py-4 flex flex-wrap items-start justify-between gap-3 text-[15px] ${
              briefError.code === 'MODEL_OVERLOADED' ||
              briefError.code === 'QUOTA_EXCEEDED' ||
              briefError.code === 'RATE_LIMITED'
                ? 'border-amber-300 bg-[#FFFBEB] text-amber-950'
                : 'border-rose-300 bg-[#FFF1F2] text-rose-900'
            }`}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold">
                  {briefError.code === 'MODEL_OVERLOADED'
                    ? 'Service temporarily overloaded (503)'
                    : briefError.code === 'RATE_LIMITED'
                      ? 'Per-IP rate limit reached (429)'
                      : briefError.code === 'QUOTA_EXCEEDED'
                        ? 'Rate limit or quota reached (429)'
                        : 'Clinical brief generation unavailable'}
                </div>
                <p>{briefError.message}</p>
              </div>
            </div>
            {briefError.retryable && (
              <button
                type="button"
                onClick={onGenerateBrief}
                disabled={isGeneratingBrief}
                className="inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-white px-3.5 py-2 text-sm font-bold hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Loading Skeleton */}
        {isGeneratingBrief && (
          <div className="space-y-4" aria-live="polite">
            <div className="flex items-center gap-2.5 text-[15px] font-medium text-slate-700">
              <Loader2 className="w-5 h-5 text-indigo-600 animate-spin shrink-0" />
              <span>
                Grounding{' '}
                <span className="font-mono font-bold text-slate-900">
                  {geneSymbol} {mutationRaw}
                </span>{' '}
                against OncoKB, CIViC, NCCN, and PubMed...
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {[
                'Resistance Mechanism',
                'Alternative Inhibitors',
                'MTB Actionability & Trials',
              ].map((title, idx) => {
                const st = BRIEF_CARD_STYLES[idx];
                return (
                  <div
                    key={title}
                    className={`bg-white border border-slate-200 ${st.topBar} rounded-xl p-5 shadow-sm space-y-3 animate-pulse`}
                  >
                    <div className="text-[16px] font-bold text-slate-400">
                      {st.code}. {title}
                    </div>
                    <div className="h-3 bg-slate-200 rounded w-5/6" />
                    <div className="h-3 bg-slate-200 rounded w-full" />
                    <div className="h-3 bg-slate-200 rounded w-4/5" />
                    <div className="h-3 bg-slate-200 rounded w-2/3" />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pre-Generation 3-Card Preview */}
        {!clinicalBrief && !isGeneratingBrief && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {[
              {
                title: 'Resistance Mechanism',
                desc: 'Links steric clash, pocket SASA drop, and AlphaMissense score to peer-reviewed resistance biology.',
              },
              {
                title: 'Alternative Inhibitors',
                desc: 'Surfaces FDA-approved and NCCN/OncoKB-supported next-generation covalent or allosteric classes.',
              },
              {
                title: 'MTB Actionability & Trials',
                desc: 'Aligns recruiting ClinicalTrials.gov NCT studies with structural QC confidence guardrails.',
              },
            ].map((card, idx) => {
              const st = BRIEF_CARD_STYLES[idx];
              return (
                <div
                  key={card.title}
                  className={`bg-white border border-slate-200 ${st.topBar} rounded-xl p-5 shadow-sm`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${st.badge}`}
                    >
                      {st.code}
                    </span>
                    <h3 className="text-[16px] font-bold text-slate-900">
                      {card.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-[15px] text-slate-600 leading-[1.6]">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Generated 3-Card Brief (01 Crimson, 02 Emerald/Teal, 03 Royal Indigo) */}
        {clinicalBrief && !isGeneratingBrief && (
          <div className="space-y-5">
            {audienceMismatch && (
              <div className="no-print rounded-xl border border-amber-300 bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-amber-950">
                Showing <strong>{AUDIENCE_LABELS[clinicalBrief.audience]}</strong> brief. Click{' '}
                <strong>Regenerate</strong> to re-synthesize for{' '}
                <strong>{AUDIENCE_LABELS[briefAudience]}</strong>.
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {clinicalBrief.sections.map((section, idx) => {
                const st = BRIEF_CARD_STYLES[idx] || BRIEF_CARD_STYLES[idx % 3];
                const cleanTitle = section.title.replace(/^0?[1-3]\.\s*/, '');
                return (
                  <article
                    key={section.id}
                    className={`bg-white border border-slate-200 ${st.topBar} rounded-xl p-5 shadow-sm flex flex-col gap-3.5 print-break-inside-avoid`}
                  >
                    <header className="pb-3 border-b border-slate-100 flex items-start gap-2.5">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold shrink-0 mt-0.5 ${st.badge}`}
                      >
                        {st.code}
                      </span>
                      <h3 className="text-[16px] font-bold text-[#0F172A] leading-snug">
                        {cleanTitle}
                      </h3>
                    </header>
                    <div className="flex-1">
                      {renderSectionMarkdown(section.content, st.bullet)}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Bright Interactive Teal/Indigo Pill Chips for Verified Google Search Citations */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-3.5 print-break-inside-avoid">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <Globe className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>Verified Google Search Citations</span>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                  {safeCitations.length}{' '}
                  {safeCitations.length === 1 ? 'source' : 'sources'} ·{' '}
                  {new Date(clinicalBrief.generatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {safeCitations.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {safeCitations.map((citation, idx) => {
                    const showDistinctDomain =
                      citation.domain &&
                      citation.title.toLowerCase() !==
                        citation.domain.toLowerCase();
                    return (
                      <a
                        key={`${citation.url}-${idx}`}
                        href={citation.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-center gap-2 max-w-full rounded-full border border-indigo-200 bg-indigo-50/75 hover:border-teal-500 hover:bg-teal-50 hover:shadow-xs px-3.5 py-1.5 text-sm text-indigo-950 transition-all"
                      >
                        <span className="font-semibold truncate max-w-[280px] group-hover:text-teal-950">
                          {citation.title}
                        </span>
                        {showDistinctDomain && (
                          <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 group-hover:text-teal-700 shrink-0">
                            {citation.domain}
                          </span>
                        )}
                        <ExternalLink className="w-3.5 h-3.5 text-indigo-600 group-hover:text-teal-700 shrink-0 no-print" />
                      </a>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No external web citations were returned for this response.
                </p>
              )}

              {safeSuggestions.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-500 mr-1">
                    Explore further:
                  </span>
                  {safeSuggestions.map((suggestion, idx) => (
                    <a
                      key={`${suggestion.url}-${idx}`}
                      href={suggestion.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50/50 hover:border-teal-500 hover:bg-teal-100/70 px-3 py-1 text-xs font-semibold text-teal-900 transition-colors"
                    >
                      {suggestion.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-600 leading-relaxed print-break-inside-avoid">
              {clinicalBrief.disclaimer}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
