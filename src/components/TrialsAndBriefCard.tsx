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

const BRIEF_SECTION_CODES = ['01', '02', '03'] as const;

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
        <strong key={idx} className="font-semibold text-[#0F172A]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[13px] bg-slate-100 text-[#091D40] px-1.5 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderSectionMarkdown(content: string): React.ReactNode {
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
    <div className="space-y-3 text-[15px] text-[#334155] leading-[1.6]">
      {blocks.map((block, bIdx) =>
        block.type === 'bullets' ? (
          <ul key={bIdx} className="space-y-2.5">
            {block.items.map((item, iIdx) => (
              <li key={iIdx} className="flex items-start gap-2.5">
                <span
                  className="mt-2.5 h-1.5 w-1.5 rounded-full bg-[#091D40] shrink-0"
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
      className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Live Recruiting Trials
          </h2>
          <span className="text-xs text-[#475569]">
            ClinicalTrials.gov matches for{' '}
            <span className="font-mono font-semibold text-[#0F172A]">
              {geneSymbol} {mutationRaw}
            </span>
          </span>
        </div>
        <span className="rounded-md bg-teal-50 border border-teal-200 px-2.5 py-1 font-mono text-xs font-semibold text-[#0F766E] tabular-nums">
          {isLoadingTrials
            ? 'Querying...'
            : `${trials.length} ${trials.length === 1 ? 'Study' : 'Studies'}`}
        </span>
      </div>

      {isLoadingTrials ? (
        <div className="px-6 py-10 flex items-center gap-2.5 text-[15px] text-[#475569]">
          <Loader2 className="w-4.5 h-4.5 text-[#091D40] animate-spin shrink-0" />
          <span>Fetching recruiting trials from ClinicalTrials.gov...</span>
        </div>
      ) : trialsError ? (
        <div className="p-6">
          <div className="border border-rose-200 bg-white rounded-lg p-4 text-[15px] text-[#DC2626]">
            {trialsError}
          </div>
        </div>
      ) : trials.length === 0 ? (
        <div className="px-6 py-10 text-[15px] text-[#475569]">
          No recruiting trials returned for{' '}
          <span className="font-mono font-semibold text-[#0F172A]">
            {geneSymbol} {mutationRaw}
          </span>
          . Try broadening directly on ClinicalTrials.gov by gene symbol.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[14px]">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#475569]">
                <th className="py-3 px-6 font-semibold whitespace-nowrap">NCT ID</th>
                <th className="py-3 px-4 font-semibold">Study Title</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Phase</th>
                <th className="py-3 px-6 font-semibold whitespace-nowrap text-right">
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
                    className="hover:bg-[#F8FAFC] transition-colors align-top"
                  >
                    <td className="py-3.5 px-6 font-mono font-semibold whitespace-nowrap">
                      {hasSafeTrialUrl ? (
                        <a
                          href={trialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[#091D40] hover:text-[#FF5F07] hover:underline transition-colors"
                        >
                          <span>{study.nctId}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 no-print" />
                        </a>
                      ) : (
                        <span className="text-[#0F172A]">{study.nctId}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A] leading-[1.55]">
                      {study.briefTitle}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md bg-[#F8FAFC] border border-slate-200 px-2.5 py-0.5 font-mono text-xs font-medium text-[#475569]">
                        {formatPhases(study.phases)}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 whitespace-nowrap text-right">
                      <span className="inline-flex items-center rounded-md bg-teal-50 border border-teal-200 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#0F766E]">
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
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Clean Authoritative White Header */}
      <div className="print-ink-header bg-white border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Molecular Tumor Board Clinical Brief
            </h2>
            <span className="rounded-md bg-[#F8FAFC] border border-slate-200 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#091D40]">
              {geneSymbol} {mutationRaw} · {failingDrug || 'Targeted therapy'}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#475569]">
            Grounded therapeutic synthesis combining deterministic 3D metrics and live Google Search.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Audience Toggle */}
          <div
            role="group"
            aria-label="Brief target audience"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => onBriefAudienceChange('oncologist')}
              disabled={isGeneratingBrief}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                briefAudience === 'oncologist'
                  ? 'bg-[#091D40] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Clinical Oncologist
            </button>
            <button
              type="button"
              onClick={() => onBriefAudienceChange('structural_biologist')}
              disabled={isGeneratingBrief}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                briefAudience === 'structural_biologist'
                  ? 'bg-[#091D40] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Structural Biologist
            </button>
          </div>

          <button
            type="button"
            onClick={onGenerateBrief}
            disabled={isGeneratingBrief || (isLoadingStructure && !isEgfrPocMode)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap ${
              clinicalBrief && !audienceMismatch
                ? 'border border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
                : 'bg-[#091D40] text-white hover:bg-[#102A5C]'
            }`}
          >
            {isGeneratingBrief ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Synthesizing...</span>
              </>
            ) : clinicalBrief ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {audienceMismatch
                    ? `Regenerate (${AUDIENCE_LABELS[briefAudience]})`
                    : 'Regenerate'}
                </span>
              </>
            ) : (
              <>
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>Generate Clinical Brief</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Grounding Context Bar */}
      <div className="no-print px-6 py-2.5 border-b border-slate-200 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono font-medium">
          <span className="text-[#0F172A]">
            {isEgfrPocMode ? 'AF3 4-state metrics' : 'AF2 PDB biophysics'}
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>{trialsCount} recruiting trials</span>
          {alphaMissenseSummary?.score !== null &&
            alphaMissenseSummary?.score !== undefined && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>AlphaMissense {alphaMissenseSummary.score.toFixed(3)}</span>
              </>
            )}
        </div>
        <button
          type="button"
          onClick={() => setShowContextDetails((prev) => !prev)}
          aria-expanded={showContextDetails}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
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
        <div className="no-print px-6 py-3.5 border-b border-slate-200 bg-white text-sm text-[#475569] leading-[1.6]">
          All distances, SASA deltas, BLOSUM62 scores, and AlphaMissense values are computed deterministically before synthesis and passed as structured facts alongside Google Search grounding. Output is for research and decision support only.
        </div>
      )}

      <div className="p-6 space-y-5 bg-white">
        {/* Error State */}
        {briefError && (
          <div
            role="alert"
            className="no-print rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-wrap items-start justify-between gap-3 text-[15px]"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  briefError.code === 'MODEL_OVERLOADED' ||
                  briefError.code === 'QUOTA_EXCEEDED' ||
                  briefError.code === 'RATE_LIMITED'
                    ? 'text-[#D97706]'
                    : 'text-[#DC2626]'
                }`}
              />
              <div className="space-y-0.5">
                <div className="font-semibold text-[#0F172A]">
                  {briefError.code === 'MODEL_OVERLOADED'
                    ? 'Service temporarily overloaded (503)'
                    : briefError.code === 'RATE_LIMITED'
                      ? 'Per-IP rate limit reached (429)'
                      : briefError.code === 'QUOTA_EXCEEDED'
                        ? 'Rate limit or quota reached (429)'
                        : 'Clinical brief generation unavailable'}
                </div>
                <p className="text-sm text-[#475569]">{briefError.message}</p>
              </div>
            </div>
            {briefError.retryable && (
              <button
                type="button"
                onClick={onGenerateBrief}
                disabled={isGeneratingBrief}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Calm Loading State (Zero pulsing boxes) */}
        {isGeneratingBrief && (
          <div className="space-y-4" aria-live="polite">
            <div className="flex items-center gap-2.5 text-[15px] font-medium text-[#0F172A]">
              <Loader2 className="w-4.5 h-4.5 text-[#091D40] animate-spin shrink-0" />
              <span>
                Grounding{' '}
                <span className="font-mono font-semibold">
                  {geneSymbol} {mutationRaw}
                </span>{' '}
                against OncoKB, CIViC, NCCN, and PubMed...
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {[
                'Resistance Mechanism',
                'Alternative Inhibitors',
                'MTB Actionability & Trials',
              ].map((title, idx) => (
                <div
                  key={title}
                  className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-400">
                    <span className="font-mono text-xs">{BRIEF_SECTION_CODES[idx]}</span>
                    <span>{title}</span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded w-5/6" />
                  <div className="h-2.5 bg-slate-100 rounded w-full" />
                  <div className="h-2.5 bg-slate-100 rounded w-4/5" />
                  <div className="h-2.5 bg-slate-100 rounded w-2/3" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pre-Generation 3-Card Preview */}
        {!clinicalBrief && !isGeneratingBrief && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
            ].map((card, idx) => (
              <div
                key={card.title}
                className="bg-white border border-slate-200 rounded-lg p-5"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#475569]">
                    {BRIEF_SECTION_CODES[idx]}
                  </span>
                  <h3 className="text-[15px] font-semibold text-[#0F172A]">
                    {card.title}
                  </h3>
                </div>
                <p className="mt-2.5 text-[15px] text-[#475569] leading-[1.6]">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Generated 3-Card Brief */}
        {clinicalBrief && !isGeneratingBrief && (
          <div className="space-y-5">
            {audienceMismatch && (
              <div className="no-print rounded-lg border border-amber-200 bg-white px-4 py-3 text-sm text-[#475569]">
                <span className="font-semibold text-[#D97706] mr-1.5">Audience changed:</span>
                Showing <strong>{AUDIENCE_LABELS[clinicalBrief.audience]}</strong> brief. Click{' '}
                <strong>Regenerate</strong> to re-synthesize for{' '}
                <strong>{AUDIENCE_LABELS[briefAudience]}</strong>.
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {clinicalBrief.sections.map((section, idx) => {
                const code = BRIEF_SECTION_CODES[idx] || `0${idx + 1}`;
                const cleanTitle = section.title.replace(/^0?[1-3]\.\s*/, '');
                return (
                  <article
                    key={section.id}
                    className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-3.5 print-break-inside-avoid"
                  >
                    <header className="pb-3 border-b border-slate-200 flex items-baseline gap-2">
                      <span className="font-mono text-xs font-semibold text-[#091D40] shrink-0">
                        {code}
                      </span>
                      <h3 className="text-[15px] font-semibold text-[#0F172A] leading-snug">
                        {cleanTitle}
                      </h3>
                    </header>
                    <div className="flex-1">
                      {renderSectionMarkdown(section.content)}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Verified Google Search Citations */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 print-break-inside-avoid">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
                  <Globe className="w-4 h-4 text-[#0D9488] shrink-0" />
                  <span>Verified Google Search Citations</span>
                </div>
                <span className="font-mono text-xs text-[#64748B] tabular-nums">
                  {safeCitations.length}{' '}
                  {safeCitations.length === 1 ? 'source' : 'sources'} ·{' '}
                  {new Date(clinicalBrief.generatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              {safeCitations.length > 0 ? (
                <div className="flex flex-wrap gap-2">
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
                        className="group inline-flex items-center gap-2 max-w-full rounded-md border border-slate-200 bg-[#F8FAFC] hover:border-[#091D40] hover:bg-white px-3 py-1.5 text-xs text-[#0F172A] transition-colors"
                      >
                        <span className="font-medium truncate max-w-[280px]">
                          {citation.title}
                        </span>
                        {showDistinctDomain && (
                          <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                            {citation.domain}
                          </span>
                        )}
                        <ExternalLink className="w-3 h-3 text-[#475569] group-hover:text-[#091D40] shrink-0 no-print" />
                      </a>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#475569]">
                  No external web citations were returned for this response.
                </p>
              )}

              {safeSuggestions.length > 0 && (
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#64748B] mr-1">
                    Related queries:
                  </span>
                  {safeSuggestions.map((suggestion, idx) => (
                    <a
                      key={`${suggestion.url}-${idx}`}
                      href={suggestion.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center rounded-md border border-slate-200 bg-white hover:border-[#091D40] px-2.5 py-1 text-xs font-medium text-[#334155] transition-colors"
                    >
                      {suggestion.label}
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-xs text-[#475569] leading-relaxed print-break-inside-avoid">
              {clinicalBrief.disclaimer}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
