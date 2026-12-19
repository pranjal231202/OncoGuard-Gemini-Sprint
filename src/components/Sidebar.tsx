import React from 'react';
import { AlertOctagon, ArrowRight, Check, FlaskConical, Search } from 'lucide-react';
import { EGFR_AF3_STATES, POC_PRESETS } from '../data/pocPresets';
import { Af3StateKey, PocPreset, SidebarTab } from '../types/oncoguard';

interface SidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  selectedPresetId: string;
  onSelectPreset: (preset: PocPreset) => void;
  activeAf3StateKey: Af3StateKey;
  onSelectAf3State: (key: Af3StateKey) => void;
  geneInput: string;
  onGeneInputChange: (val: string) => void;
  mutationInput: string;
  onMutationInputChange: (val: string) => void;
  drugInput: string;
  onDrugInputChange: (val: string) => void;
  onAnalyzeLookup: (e: React.FormEvent) => void;
  isLoading: boolean;
  validationError: string | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  selectedPresetId,
  onSelectPreset,
  activeAf3StateKey,
  onSelectAf3State,
  geneInput,
  onGeneInputChange,
  mutationInput,
  onMutationInputChange,
  drugInput,
  onDrugInputChange,
  onAnalyzeLookup,
  isLoading,
  validationError,
}) => {
  const activePreset =
    POC_PRESETS.find((p) => p.id === selectedPresetId) || POC_PRESETS[0];

  return (
    <aside className="no-print w-full lg:w-[32%] lg:min-w-[350px] lg:max-w-[440px] shrink-0 flex flex-col gap-4 lg:sticky lg:top-20 self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto pr-0.5">
      {/* Segmented Mode Selector */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-1 grid grid-cols-2 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onTabChange('poc')}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'poc'
              ? 'bg-white text-[#091D40] border border-slate-200'
              : 'text-slate-600 hover:text-[#091D40]'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5 shrink-0" />
          <span>4-State Audit (PoC)</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('lookup')}
          className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'lookup'
              ? 'bg-white text-[#091D40] border border-slate-200'
              : 'text-slate-600 hover:text-[#091D40]'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span>Live Target Lookup</span>
        </button>
      </div>

      {activeTab === 'poc' ? (
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#091D40]">
              Validated PoC Resistance Cases
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Select a kinase resistance benchmark to inspect its 4-state structural audit and pocket biophysics.
            </p>
          </div>

          <div>
            <label
              htmlFor="poc-preset-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Benchmark Complex
            </label>
            <select
              id="poc-preset-select"
              value={activePreset.id}
              onChange={(e) => {
                const found = POC_PRESETS.find((p) => p.id === e.target.value);
                if (found) onSelectPreset(found);
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#091D40] focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15 cursor-pointer"
            >
              {POC_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.title}
                </option>
              ))}
            </select>
          </div>

          {/* Delta Audit Summary Strip (EGFR T790M + Erlotinib PoC) */}
          {activePreset.hasPrecomputedAf3 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#091D40]">
                  Delta Audit: WT+AQ4 vs. T790M+AQ4
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap shrink-0">
                  <AlertOctagon className="w-3 h-3 shrink-0" />
                  <span>Steric Clash</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs">
                <div className="bg-white border border-rose-200 rounded-md px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-rose-800">
                      Severe Steric Clash
                    </span>
                    <span className="font-mono font-bold text-rose-700 tabular-nums">
                      3.44 Å → 1.60 Å
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-rose-700 tabular-nums mt-0.5">
                    -1.84 Å heavy-atom clash
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#091D40]">
                      Buried Pocket SASA Loss
                    </span>
                    <span className="font-mono font-semibold text-[#091D40] tabular-nums">
                      295.61 → 239.52 Å²
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 tabular-nums mt-0.5">
                    -56.09 Å² (-19.0%)
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-md px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#091D40]">
                      Pocket Constriction
                    </span>
                    <span className="font-mono font-semibold text-[#091D40] tabular-nums">
                      178.5 → 163.3 Å³
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 tabular-nums mt-0.5">
                    6.0 → 5.4 waters
                  </div>
                </div>

                <div className="bg-white border border-amber-200 rounded-md px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#091D40]">
                      Local vs. Global QC Insight
                    </span>
                    <span className="font-mono font-semibold text-amber-800 tabular-nums">
                      98.23 → 90.03 (-8.20)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-700 mt-1">
                    Res 790 pLDDT drops <span className="font-mono tabular-nums">98.23 → 90.03 (-8.20)</span> while global ipTM remains <span className="font-mono tabular-nums">0.96</span>.
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-[#091D40]">
                    Global AF3 ipTM masks the resistance clash; granular pocket distance &amp; SASA expose it.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 4-State Structural Matrix */}
          <div className="border-t border-slate-100 pt-3.5">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2.5">
              <span className="font-semibold text-[#091D40]">
                4-State Structural Matrix
              </span>
              <span className="font-mono tabular-nums">
                {activePreset.uniprotId} · {activePreset.mutation}
              </span>
            </div>

            {activePreset.hasPrecomputedAf3 ? (
              <div className="grid grid-cols-1 gap-2.5">
                {activePreset.states.map((state) => {
                  const key = state.stateKey as Af3StateKey;
                  const metrics = EGFR_AF3_STATES[key];
                  const isSelected = activeAf3StateKey === key;
                  const hasClash =
                    metrics.min_res790_to_drug_dist_A !== null &&
                    metrics.min_res790_to_drug_dist_A < 2.2;

                  return (
                    <button
                      key={state.id}
                      type="button"
                      onClick={() => onSelectAf3State(key)}
                      className={`w-full text-left border rounded-md p-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#FF5F07] bg-orange-50/30 ring-1 ring-[#FF5F07]/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-[#091D40] truncate">
                            {state.label}
                          </span>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#FF5F07] px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              <span>Active</span>
                            </span>
                          )}
                          {hasClash && (
                            <span className="inline-flex items-center rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap shrink-0">
                              Clash
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                          {state.complexLabel}
                        </span>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 grid grid-cols-3 gap-x-2 gap-y-2 text-[11px]">
                        <div>
                          <span className="block text-slate-400">pTM</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.ptm.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">ipTM</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.iptm !== null ? metrics.iptm.toFixed(2) : 'Apo'}
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Min PAE</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.interface_pae_min_A !== null
                              ? `${metrics.interface_pae_min_A.toFixed(2)} Å`
                              : 'Apo'}
                          </span>
                        </div>

                        <div>
                          <span className="block text-slate-400">Res 790 pLDDT</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.res790_plddt.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Mean pLDDT</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.mean_plddt.toFixed(2)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">790–Drug Dist</span>
                          <span
                            className={`font-mono font-semibold tabular-nums ${
                              hasClash ? 'text-rose-700' : 'text-[#091D40]'
                            }`}
                          >
                            {metrics.min_res790_to_drug_dist_A !== null
                              ? `${metrics.min_res790_to_drug_dist_A.toFixed(2)} Å`
                              : 'Unbound'}
                          </span>
                        </div>

                        <div className="col-span-2">
                          <span className="block text-slate-400">
                            Pocket SASA (Unbound → Complex)
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.pocket_sasa_unbound_A2.toFixed(2)} →{' '}
                            {metrics.pocket_sasa_complex_A2.toFixed(2)} Å²
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Buried SASA</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.buried_pocket_sasa_A2.toFixed(2)} Å²
                          </span>
                        </div>

                        <div className="col-span-2">
                          <span className="block text-slate-400">Pocket Volume</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.pocket_volume_A3.toFixed(1)} Å³
                          </span>
                        </div>
                        <div>
                          <span className="block text-slate-400">Est. Waters</span>
                          <span className="font-mono font-semibold tabular-nums text-[#091D40]">
                            {metrics.estimated_water_molecules.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {activePreset.states.map((state) => (
                  <div
                    key={state.id}
                    className="border border-slate-200 rounded-md p-3 bg-slate-50/70"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#091D40]">
                        {state.label}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {state.complexLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{state.subtitle}</p>
                    <div className="mt-2.5 pt-2 border-t border-slate-200/80 text-[11px] font-medium text-[#091D40]">
                      Live AlphaFold 2 DB Mode (Run AF3 4-State to unlock pocket SASA)
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-3">
            <div className="text-xs font-medium text-[#091D40] mb-1">
              Canonical Resistance Mechanism
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {activePreset.resistanceMechanism}
            </p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={onAnalyzeLookup}
          className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col gap-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#091D40]">
              Live Target Lookup
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Query AlphaFold DB coordinates, compute deterministic pocket biophysics, and pull recruiting trials from ClinicalTrials.gov.
            </p>
          </div>

          <div>
            <label
              htmlFor="input-gene-uniprot"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Gene / UniProt ID
            </label>
            <input
              id="input-gene-uniprot"
              type="text"
              value={geneInput}
              onChange={(e) => onGeneInputChange(e.target.value)}
              placeholder="e.g., P00533 or EGFR"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#091D40] font-mono placeholder:font-sans placeholder:text-slate-400 focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Accepts UniProt accessions (P00533, P00519) or HGNC symbols (BRAF, ALK).
            </p>
          </div>

          <div>
            <label
              htmlFor="input-mutation"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Mutation
            </label>
            <input
              id="input-mutation"
              type="text"
              value={mutationInput}
              onChange={(e) => onMutationInputChange(e.target.value)}
              placeholder="e.g., T790M"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#091D40] font-mono placeholder:font-sans placeholder:text-slate-400 focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15"
            />
          </div>

          <div>
            <label
              htmlFor="input-failing-drug"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Failing Drug
            </label>
            <input
              id="input-failing-drug"
              type="text"
              value={drugInput}
              onChange={(e) => onDrugInputChange(e.target.value)}
              placeholder="e.g., Erlotinib"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#091D40] placeholder:text-slate-400 focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15"
            />
          </div>

          {validationError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {validationError}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="mt-1 inline-flex items-center justify-center gap-2 rounded-md bg-[#FF5F07] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e55304] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>{isLoading ? 'Analyzing Structure...' : 'Analyze'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <div className="border-t border-slate-100 pt-3">
            <div className="text-[11px] font-medium text-slate-500 mb-2">
              Quick Benchmark Examples
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { gene: 'P00533', mut: 'T790M', drug: 'Erlotinib' },
                { gene: 'BRAF', mut: 'V600E', drug: 'Vemurafenib' },
                { gene: 'ALK', mut: 'G1202R', drug: 'Crizotinib' },
                { gene: 'KRAS', mut: 'G12C', drug: 'Sotorasib' },
              ].map((ex) => (
                <button
                  key={`${ex.gene}-${ex.mut}`}
                  type="button"
                  onClick={() => {
                    onGeneInputChange(ex.gene);
                    onMutationInputChange(ex.mut);
                    onDrugInputChange(ex.drug);
                  }}
                  className="px-2.5 py-1 text-[11px] font-mono rounded border border-slate-200 bg-slate-50 text-[#091D40] hover:border-[#091D40]/40 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  {ex.gene} {ex.mut}
                </button>
              ))}
            </div>
          </div>
        </form>
      )}
    </aside>
  );
};
