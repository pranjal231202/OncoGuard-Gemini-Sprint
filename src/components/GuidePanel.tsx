import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Database,
  FileUp,
  HelpCircle,
  Layers,
} from 'lucide-react';

interface GuidePanelProps {
  onGoToStructure: () => void;
  onOpenLibrary: () => void;
  onOpenNgsModal: () => void;
}

const QUICKSTART_STEPS = [
  {
    step: '01',
    title: 'Select or Import a Target',
    body: 'Search any human gene or UniProt ID in the query bar, browse the Structure Library, or click Import 2D NGS to auto-triage a report.',
  },
  {
    step: '02',
    title: 'Inspect the 3D Structure',
    body: 'Switch WT vs. Mutant drug-bound states with camera lock, or toggle pLDDT Confidence vs. AlphaMissense 3D coloring.',
  },
  {
    step: '03',
    title: 'Review Biophysics & Trials',
    body: 'Check pocket SASA/volume shifts, the ±15 residue profile chart, 19-AA pathogenicity heatmap, and live ClinicalTrials.gov matches.',
  },
  {
    step: '04',
    title: 'Generate & Export MTB Brief',
    body: 'Synthesize a grounded Molecular Tumor Board brief (Oncologist or Patient view) and export a standalone printable HTML report.',
  },
];

const METRIC_GLOSSARY = [
  {
    metric: 'Steric Clash (< 2.20 Å)',
    threshold: '< 2.20 Å heavy-atom overlap',
    explanation:
      'Minimum interatomic distance between the mutant gatekeeper side chain and bound inhibitor. Values below 2.20 Å indicate severe steric repulsion driving resistance.',
  },
  {
    metric: 'pLDDT vs. Global ipTM',
    threshold: 'pLDDT < 50 · ipTM < 0.60',
    explanation:
      'Per-residue local fold confidence (0–100) versus global interface accuracy (0–1). OncoGuard flags local residue pLDDT drops even when global AF3 ipTM stays high (e.g., 0.96).',
  },
  {
    metric: 'AlphaMissense Cutoffs',
    threshold: '< 0.340 · 0.340–0.564 · > 0.564',
    explanation:
      'Official DeepMind pathogenicity thresholds across all 19 amino-acid substitutions: < 0.340 Likely Benign, 0.340–0.564 Ambiguous, and > 0.564 Likely Pathogenic.',
  },
  {
    metric: 'Grounded AI Guardrails',
    threshold: 'Deterministic-first · Zero PHI',
    explanation:
      'All 3D distances, pocket SASA/volume, BLOSUM62, and AlphaMissense values are computed deterministically before Gemini summarizes citations with strict server-side key isolation.',
  },
];

export const GuidePanel: React.FC<GuidePanelProps> = ({
  onGoToStructure,
  onOpenLibrary,
  onOpenNgsModal,
}) => {
  return (
    <div className="space-y-5">
      {/* 1. What OncoGuard Does */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Workbench Guide</span>
            </div>
            <h1 className="text-[20px] font-bold tracking-tight text-[#0F172A]">
              Zero-GPU 3D Structural Interpretation Downstream of 2D NGS Reports
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              OncoGuard translates flat genomic mutation calls into interactive 3D structural
              evidence, deterministic pocket biophysics, AlphaMissense pathogenicity scoring,
              and live recruiting clinical trials directly in your browser. Every metric is
              calculated before grounded AI synthesis so Molecular Tumor Board reviewers can
              audit drug resistance mechanisms in seconds without local compute or GPU setup.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onGoToStructure}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Open 3D Viewer</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenLibrary}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F2952] bg-[#EDF3FA] hover:bg-[#DCE8F6] border border-[#D5E3F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Library</span>
            </button>
            <button
              type="button"
              onClick={onOpenNgsModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Import 2D NGS</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. 4-Step Quickstart Cards */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#475569] px-0.5">
          4-Step Quickstart Workflow
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {QUICKSTART_STEPS.map((item) => (
            <article
              key={item.step}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center rounded-md bg-[#091D40] px-2 py-0.5 font-mono text-xs font-semibold text-[#FF5F07] tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {item.title}
                  </h3>
                </div>
                <p className="mt-2.5 text-sm text-[#475569] leading-relaxed">
                  {item.body}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Two Data Modes Explained */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#475569] px-0.5">
          Automatic Smart-Routed Data Modes
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[#0F172A]">
                AF3 Drug-Bound Complex
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap">
                <Layers className="w-3 h-3" aria-hidden="true" />
                <span>Pre-Computed AF3</span>
              </span>
            </div>
            <ul className="space-y-2 text-sm text-[#475569] list-disc pl-5">
              <li>
                Loads pre-computed 4-state AlphaFold 3 ligand-bound complexes (WT &amp; Mutant,
                Apo &amp; Drug-Bound) automatically for validated benchmarks like{' '}
                <span className="font-mono text-xs font-semibold text-[#0F172A]">
                  EGFR T790M + Erlotinib
                </span>.
              </li>
              <li>
                Quantifies exact heavy-atom steric clash distance (3.44 Å → 1.60 Å), buried
                pocket SASA drop (-19.0%), pocket volume contraction, and local vs. global ipTM
                divergence.
              </li>
            </ul>
          </article>

          <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[#0F172A]">
                Live AlphaFold DB + AlphaMissense
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-50 border border-teal-200 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E] whitespace-nowrap">
                <Database className="w-3 h-3" aria-hidden="true" />
                <span>On-Demand Live</span>
              </span>
            </div>
            <ul className="space-y-2 text-sm text-[#475569] list-disc pl-5">
              <li>
                Streams canonical human protein coordinates from AlphaFold DB for any gene or
                UniProt accession and computes 5.0 Å atomic neighbors, BLOSUM62, charge,
                hydrophobicity, and volume shifts locally in-browser.
              </li>
              <li>
                Pulls live DeepMind AlphaMissense 19-amino-acid mutational sensitivity profiles
                and active recruiting studies from ClinicalTrials.gov with zero API keys.
              </li>
            </ul>
          </article>
        </div>
      </section>

      {/* 4. Mini Metric Glossary */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
            Mini Metric Glossary
          </h2>
          <span className="font-mono text-[11px] text-[#64748B]">
            Reference Thresholds
          </span>
        </div>
        <div className="divide-y divide-slate-200">
          {METRIC_GLOSSARY.map((row) => (
            <div
              key={row.metric}
              className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-baseline"
            >
              <div className="md:col-span-3 font-semibold text-sm text-[#0F172A]">
                {row.metric}
              </div>
              <div className="md:col-span-3 font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                {row.threshold}
              </div>
              <p className="md:col-span-6 text-sm text-[#475569] leading-relaxed">
                {row.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
