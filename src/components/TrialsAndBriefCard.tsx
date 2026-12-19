import React from 'react';
import { ExternalLink, FileText, Loader2 } from 'lucide-react';
import { ClinicalTrialStudy } from '../types/oncoguard';

interface TrialsAndBriefCardProps {
  geneSymbol: string;
  mutationRaw: string;
  failingDrug: string;
  trials: ClinicalTrialStudy[];
  isLoadingTrials: boolean;
  trialsError: string | null;
}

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

export const TrialsAndBriefCard: React.FC<TrialsAndBriefCardProps> = ({
  geneSymbol,
  mutationRaw,
  failingDrug,
  trials,
  isLoadingTrials,
  trialsError,
}) => {
  return (
    <div className="flex flex-col gap-5">
      {/* Live Recruiting Trials Card */}
      <section
        id="trials-section"
        className="scroll-mt-24 bg-white border border-slate-200 rounded-lg overflow-hidden print-break-inside-avoid"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#091D40]">
              Live Recruiting Trials (ClinicalTrials.gov)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active recruiting studies matching{' '}
              <span className="font-mono text-[#091D40]">
                {geneSymbol} + {mutationRaw}
              </span>{' '}
              via ClinicalTrials.gov REST API v2.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {isLoadingTrials
              ? 'Querying...'
              : `${trials.length} ${trials.length === 1 ? 'study' : 'studies'} shown (max 5)`}
          </span>
        </div>

        <div className="p-5">
          {isLoadingTrials ? (
            <div className="flex items-center gap-2.5 py-4 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 text-[#FF5F07] animate-spin shrink-0" />
              <span>Fetching recruiting trials from ClinicalTrials.gov...</span>
            </div>
          ) : trialsError ? (
            <div className="border border-rose-200 bg-rose-50 rounded-md p-3.5 text-xs text-rose-800">
              {trialsError}
            </div>
          ) : trials.length === 0 ? (
            <div className="border border-slate-200 bg-slate-50/70 rounded-md p-4 text-xs text-slate-600">
              No currently recruiting trials returned for exact term{' '}
              <span className="font-mono font-medium text-[#091D40]">
                {geneSymbol} {mutationRaw}
              </span>
              . Try broadening the search directly on ClinicalTrials.gov by gene symbol.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-md overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">
                      NCT ID
                    </th>
                    <th className="py-2.5 px-3.5 font-semibold">Brief Title</th>
                    <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">
                      Phase
                    </th>
                    <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trials.map((study) => (
                    <tr
                      key={study.nctId}
                      className="hover:bg-slate-50/70 transition-colors align-top"
                    >
                      <td className="py-2.5 px-3.5 font-mono font-semibold whitespace-nowrap">
                        <a
                          href={`https://clinicaltrials.gov/study/${study.nctId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#FF5F07] hover:underline"
                        >
                          <span>{study.nctId}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 no-print" />
                        </a>
                      </td>
                      <td className="py-2.5 px-3.5 text-[#091D40] leading-relaxed">
                        {study.briefTitle}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-slate-700 whitespace-nowrap">
                        {formatPhases(study.phases)}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-emerald-700 font-medium whitespace-nowrap">
                        {study.overallStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Clinical Brief Placeholder Card */}
      <section
        id="clinical-brief-section"
        className="scroll-mt-24 bg-slate-50/60 border border-dashed border-slate-300 rounded-lg p-5 print-break-inside-avoid"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <FileText className="w-4 h-4 text-[#091D40] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#091D40]">
                Clinical Brief (Gemini + Search Grounding — connecting tomorrow)
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-2xl">
                Scheduled Molecular Tumor Board (MTB) evidence synthesis for{' '}
                <span className="font-mono font-medium text-[#091D40]">
                  {geneSymbol} {mutationRaw}
                </span>{' '}
                following progression on{' '}
                <span className="font-medium text-[#091D40]">
                  {failingDrug || 'prior targeted therapy'}
                </span>
                .
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
            Next Integration Phase
          </span>
        </div>

        <div className="mt-4 pt-3.5 border-t border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-white border border-slate-200 rounded-md p-3">
            <div className="font-medium text-[#091D40]">
              01. Resistance Literature Synthesis
            </div>
            <p className="mt-1 text-slate-500">
              Pending grounded NCCN / OncoKB &amp; peer-reviewed citation summary.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-md p-3">
            <div className="font-medium text-[#091D40]">
              02. Next-Generation Inhibitor Options
            </div>
            <p className="mt-1 text-slate-500">
              Pending structural class compatibility &amp; covalent / allosteric alternatives.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-md p-3">
            <div className="font-medium text-[#091D40]">
              03. MTB Actionability Notes
            </div>
            <p className="mt-1 text-slate-500">
              Pending trial eligibility cross-matching with structural confidence QC.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
