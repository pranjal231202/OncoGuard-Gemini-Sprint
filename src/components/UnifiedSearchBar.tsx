import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Database,
  Layers,
  Loader2,
  Search,
} from 'lucide-react';
import {
  AutocompleteTargetOption,
  fetchUniProtAutocomplete,
  findCuratedTarget,
  searchLocalOncologyCatalog,
} from '../data/oncologyCatalog';

export interface UnifiedSearchKpiProps {
  primaryLabel: string;
  primaryValue: string;
  primaryTone: 'danger' | 'teal' | 'neutral';
  secondaryLabel: string;
  secondaryValue: string;
  amLabel: string;
  amValue: string;
  amTone: 'danger' | 'amber' | 'teal' | 'neutral';
}

interface UnifiedSearchBarProps {
  geneInput: string;
  mutationInput: string;
  drugInput: string;
  onGeneInputChange: (val: string) => void;
  onMutationInputChange: (val: string) => void;
  onDrugInputChange: (val: string) => void;
  onSubmitAnalysis: (geneOrUniProt: string, mutation: string, drug: string) => void;
  onOpenLibrary: () => void;
  isLoading: boolean;
  validationError: string | null;
  dataTier: 'af3_complex' | 'live_af2';
  activeTargetSummary: {
    gene: string;
    uniprotId: string;
    mutation: string;
    drug: string;
  };
  kpis: UnifiedSearchKpiProps;
}

export const UnifiedSearchBar: React.FC<UnifiedSearchBarProps> = ({
  geneInput,
  mutationInput,
  drugInput,
  onGeneInputChange,
  onMutationInputChange,
  onDrugInputChange,
  onSubmitAnalysis,
  onOpenLibrary,
  isLoading,
  validationError,
  dataTier,
  activeTargetSummary,
  kpis,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const mutationInputRef = useRef<HTMLInputElement | null>(null);
  const drugInputRef = useRef<HTMLInputElement | null>(null);

  // Dropdown open states
  const [geneOpen, setGeneOpen] = useState(false);
  const [mutOpen, setMutOpen] = useState(false);
  const [drugOpen, setDrugOpen] = useState(false);

  // Highlight indices for keyboard navigation
  const [geneActiveIdx, setGeneActiveIdx] = useState(-1);
  const [mutActiveIdx, setMutActiveIdx] = useState(-1);
  const [drugActiveIdx, setDrugActiveIdx] = useState(-1);

  // Debounced live UniProt autocomplete results
  const [remoteOptions, setRemoteOptions] = useState<AutocompleteTargetOption[]>([]);
  const [isSearchingUniProt, setIsSearchingUniProt] = useState(false);

  // Close all dropdowns on outside click
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setGeneOpen(false);
        setMutOpen(false);
        setDrugOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Live debounced UniProtKB autocomplete (250ms, >= 2 chars)
  useEffect(() => {
    const trimmed = geneInput.trim();
    if (!geneOpen || trimmed.length < 2) {
      setRemoteOptions([]);
      setIsSearchingUniProt(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingUniProt(true);
      try {
        const fetched = await fetchUniProtAutocomplete(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setRemoteOptions(fetched);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingUniProt(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [geneInput, geneOpen]);

  // Merge & deduplicate local curated oncology targets + live UniProt results
  const geneSuggestions = useMemo(() => {
    const local = searchLocalOncologyCatalog(geneInput);
    const seen = new Set(local.map((o) => o.uniprotId.toUpperCase()));
    const merged: AutocompleteTargetOption[] = [...local];

    for (const remote of remoteOptions) {
      const key = remote.uniprotId.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(remote);
      }
    }
    return merged.slice(0, 10);
  }, [geneInput, remoteOptions]);

  // Contextual Mutation & Drug suggestions for the typed or currently active gene
  const contextualTarget = useMemo(
    () =>
      findCuratedTarget(geneInput) ||
      findCuratedTarget(activeTargetSummary.gene) ||
      findCuratedTarget(activeTargetSummary.uniprotId),
    [geneInput, activeTargetSummary.gene, activeTargetSummary.uniprotId]
  );

  const mutationSuggestions = useMemo(() => {
    const list = contextualTarget?.commonMutations || [];
    const q = mutationInput.trim().toUpperCase();
    if (!q || list.some((m) => m.toUpperCase() === q)) return list;
    const filtered = list.filter((m) => m.toUpperCase().includes(q));
    return filtered.length > 0 ? filtered : list;
  }, [contextualTarget, mutationInput]);

  const drugSuggestions = useMemo(() => {
    const list = contextualTarget?.commonDrugs || [];
    const q = drugInput.trim().toUpperCase();
    if (!q || list.some((d) => d.toUpperCase() === q)) return list;
    const filtered = list.filter((d) => d.toUpperCase().includes(q));
    return filtered.length > 0 ? filtered : list;
  }, [contextualTarget, drugInput]);

  const handleSelectGeneOption = (option: AutocompleteTargetOption) => {
    const selectedGene = option.gene || option.uniprotId;
    onGeneInputChange(selectedGene);
    setGeneOpen(false);
    setGeneActiveIdx(-1);

    // If this curated gene has canonical variants & drugs and current input doesn't belong to it,
    // pre-populate its top canonical mutation and therapy for zero-friction analysis
    if (option.commonMutations.length > 0) {
      const mutUpper = mutationInput.trim().toUpperCase();
      if (!option.commonMutations.some((m) => m.toUpperCase() === mutUpper)) {
        onMutationInputChange(option.commonMutations[0]);
      }
    }
    if (option.commonDrugs.length > 0) {
      const drugUpper = drugInput.trim().toUpperCase();
      if (!option.commonDrugs.some((d) => d.toUpperCase() === drugUpper)) {
        onDrugInputChange(option.commonDrugs[0]);
      }
    }

    mutationInputRef.current?.focus();
  };

  const handleSelectMutation = (mut: string) => {
    onMutationInputChange(mut);
    setMutOpen(false);
    setMutActiveIdx(-1);
    drugInputRef.current?.focus();
  };

  const handleSelectDrug = (drug: string) => {
    onDrugInputChange(drug);
    setDrugOpen(false);
    setDrugActiveIdx(-1);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGeneOpen(false);
    setMutOpen(false);
    setDrugOpen(false);
    onSubmitAnalysis(geneInput, mutationInput, drugInput);
  };

  const handleGeneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setGeneOpen(false);
      setGeneActiveIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!geneOpen) setGeneOpen(true);
      setGeneActiveIdx((prev) =>
        geneSuggestions.length === 0 ? -1 : (prev + 1) % geneSuggestions.length
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!geneOpen) setGeneOpen(true);
      setGeneActiveIdx((prev) =>
        geneSuggestions.length === 0
          ? -1
          : prev <= 0
            ? geneSuggestions.length - 1
            : prev - 1
      );
      return;
    }
    if (e.key === 'Enter' && geneOpen && geneActiveIdx >= 0 && geneSuggestions[geneActiveIdx]) {
      e.preventDefault();
      handleSelectGeneOption(geneSuggestions[geneActiveIdx]);
    }
  };

  const handleMutKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setMutOpen(false);
      setMutActiveIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!mutOpen) setMutOpen(true);
      setMutActiveIdx((prev) =>
        mutationSuggestions.length === 0 ? -1 : (prev + 1) % mutationSuggestions.length
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!mutOpen) setMutOpen(true);
      setMutActiveIdx((prev) =>
        mutationSuggestions.length === 0
          ? -1
          : prev <= 0
            ? mutationSuggestions.length - 1
            : prev - 1
      );
      return;
    }
    if (e.key === 'Enter' && mutOpen && mutActiveIdx >= 0 && mutationSuggestions[mutActiveIdx]) {
      e.preventDefault();
      handleSelectMutation(mutationSuggestions[mutActiveIdx]);
    }
  };

  const handleDrugKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setDrugOpen(false);
      setDrugActiveIdx(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!drugOpen) setDrugOpen(true);
      setDrugActiveIdx((prev) =>
        drugSuggestions.length === 0 ? -1 : (prev + 1) % drugSuggestions.length
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!drugOpen) setDrugOpen(true);
      setDrugActiveIdx((prev) =>
        drugSuggestions.length === 0
          ? -1
          : prev <= 0
            ? drugSuggestions.length - 1
            : prev - 1
      );
      return;
    }
    if (e.key === 'Enter' && drugOpen && drugActiveIdx >= 0 && drugSuggestions[drugActiveIdx]) {
      e.preventDefault();
      handleSelectDrug(drugSuggestions[drugActiveIdx]);
    }
  };

  const primaryToneClass =
    kpis.primaryTone === 'danger'
      ? 'text-[#DC2626]'
      : kpis.primaryTone === 'teal'
        ? 'text-[#0D9488]'
        : 'text-[#0F172A]';

  const amToneClass =
    kpis.amTone === 'danger'
      ? 'text-[#DC2626]'
      : kpis.amTone === 'amber'
        ? 'text-[#D97706]'
        : kpis.amTone === 'teal'
          ? 'text-[#0D9488]'
          : 'text-[#0F172A]';

  return (
    <div ref={barRef} className="no-print bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-5 py-3 space-y-2.5">
        {/* Row 1: Unified Target Query Bar + Library Button */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <form
            onSubmit={handleFormSubmit}
            className="flex flex-wrap items-center gap-2 flex-1 min-w-0"
            autoComplete="off"
          >
            {/* 1. Gene / Protein Search with Live Autocomplete */}
            <div className="relative flex-1 min-w-[210px] sm:max-w-[270px]">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="unified-gene-search"
                type="text"
                role="combobox"
                aria-expanded={geneOpen}
                aria-autocomplete="list"
                aria-controls="gene-autocomplete-listbox"
                aria-label="Gene or protein search"
                value={geneInput}
                onFocus={() => {
                  setGeneOpen(true);
                  setMutOpen(false);
                  setDrugOpen(false);
                  setGeneActiveIdx(-1);
                }}
                onChange={(e) => {
                  onGeneInputChange(e.target.value);
                  setGeneOpen(true);
                  setGeneActiveIdx(-1);
                }}
                onKeyDown={handleGeneKeyDown}
                placeholder="Gene / Protein (EGFR, BRAF, P00533)"
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-7 py-2 text-xs font-mono font-semibold text-[#0F172A] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15"
              />
              {isSearchingUniProt && (
                <Loader2
                  className="w-3.5 h-3.5 text-slate-400 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              )}

              {geneOpen && (
                <div
                  id="gene-autocomplete-listbox"
                  role="listbox"
                  className="absolute left-0 top-full mt-1.5 w-[340px] sm:w-[400px] max-w-[92vw] z-40 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden"
                >
                  <div className="px-3 py-1.5 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between text-[11px] font-medium text-[#475569]">
                    <span>
                      {geneInput.trim().length >= 2
                        ? 'Curated Oncology + Live UniProt (Human)'
                        : 'Curated Oncology Targets'}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      ↑↓ · Enter · Esc
                    </span>
                  </div>

                  {geneSuggestions.length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-[#475569]">
                      {isSearchingUniProt
                        ? 'Searching reviewed human proteins on UniProt...'
                        : 'No matching gene found. Enter a canonical UniProt ID (e.g., P00533) and press Analyze.'}
                    </div>
                  ) : (
                    <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {geneSuggestions.map((opt, idx) => {
                        const isHighlighted = idx === geneActiveIdx;
                        return (
                          <li key={`${opt.uniprotId}-${opt.gene}`} role="option" aria-selected={isHighlighted}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectGeneOption(opt);
                              }}
                              onMouseEnter={() => setGeneActiveIdx(idx)}
                              className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                                isHighlighted ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-[#0F172A]">
                                    {opt.gene}
                                  </span>
                                  <span className="font-mono text-xs text-[#475569] tabular-nums">
                                    {opt.uniprotId}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-xs text-[#64748B] truncate max-w-[260px]">
                                  {opt.proteinName}
                                </div>
                              </div>
                              <div className="shrink-0 flex items-center gap-1 pt-0.5">
                                {opt.hasPrecomputedAf3 ? (
                                  <span className="rounded-md bg-[#091D40] px-2 py-0.5 font-mono text-[10px] font-semibold text-white whitespace-nowrap">
                                    AF3 Complex
                                  </span>
                                ) : opt.source === 'uniprot' ? (
                                  <span className="rounded-md border border-slate-200 bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#475569] whitespace-nowrap">
                                    UniProt
                                  </span>
                                ) : null}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* 2. Mutation Field with Contextual Suggestions */}
            <div className="relative w-32 sm:w-36">
              <input
                ref={mutationInputRef}
                id="unified-mutation-input"
                type="text"
                role="combobox"
                aria-expanded={mutOpen && mutationSuggestions.length > 0}
                aria-autocomplete="list"
                aria-controls="mutation-autocomplete-listbox"
                aria-label="Mutation variant"
                value={mutationInput}
                onFocus={() => {
                  setMutOpen(true);
                  setGeneOpen(false);
                  setDrugOpen(false);
                  setMutActiveIdx(-1);
                }}
                onChange={(e) => {
                  onMutationInputChange(e.target.value);
                  setMutOpen(true);
                  setMutActiveIdx(-1);
                }}
                onKeyDown={handleMutKeyDown}
                placeholder="Mutation (T790M)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-semibold text-[#0F172A] placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15"
              />

              {mutOpen && mutationSuggestions.length > 0 && (
                <div
                  id="mutation-autocomplete-listbox"
                  role="listbox"
                  className="absolute left-0 top-full mt-1.5 w-56 z-40 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden"
                >
                  <div className="px-3 py-1.5 bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-medium text-[#475569]">
                    Common {contextualTarget?.gene} variants
                  </div>
                  <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                    {mutationSuggestions.map((mut, idx) => {
                      const isAf3Variant =
                        contextualTarget?.hasPrecomputedAf3 &&
                        contextualTarget.af3Mutations?.includes(mut);
                      const isHighlighted = idx === mutActiveIdx;
                      return (
                        <li key={mut} role="option" aria-selected={isHighlighted}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectMutation(mut);
                            }}
                            onMouseEnter={() => setMutActiveIdx(idx)}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                              isHighlighted ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span className="font-mono font-semibold text-[#0F172A]">
                              {mut}
                            </span>
                            {isAf3Variant && (
                              <span className="rounded-md bg-[#091D40] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                                AF3 Complex
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            {/* 3. Therapy / Drug Field with Contextual Suggestions */}
            <div className="relative w-36 sm:w-44">
              <input
                ref={drugInputRef}
                id="unified-drug-input"
                type="text"
                role="combobox"
                aria-expanded={drugOpen && drugSuggestions.length > 0}
                aria-autocomplete="list"
                aria-controls="drug-autocomplete-listbox"
                aria-label="Therapy or failing drug"
                value={drugInput}
                onFocus={() => {
                  setDrugOpen(true);
                  setGeneOpen(false);
                  setMutOpen(false);
                  setDrugActiveIdx(-1);
                }}
                onChange={(e) => {
                  onDrugInputChange(e.target.value);
                  setDrugOpen(true);
                  setDrugActiveIdx(-1);
                }}
                onKeyDown={handleDrugKeyDown}
                placeholder="Therapy / Drug"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:border-[#091D40] focus:outline-none focus:ring-2 focus:ring-[#091D40]/15"
              />

              {drugOpen && drugSuggestions.length > 0 && (
                <div
                  id="drug-autocomplete-listbox"
                  role="listbox"
                  className="absolute left-0 top-full mt-1.5 w-52 z-40 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden"
                >
                  <div className="px-3 py-1.5 bg-[#F8FAFC] border-b border-slate-200 text-[11px] font-medium text-[#475569]">
                    Targeted therapies ({contextualTarget?.gene})
                  </div>
                  <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                    {drugSuggestions.map((drug, idx) => {
                      const isHighlighted = idx === drugActiveIdx;
                      return (
                        <li key={drug} role="option" aria-selected={isHighlighted}>
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSelectDrug(drug);
                            }}
                            onMouseEnter={() => setDrugActiveIdx(idx)}
                            className={`w-full text-left px-3 py-2 text-xs font-medium text-[#0F172A] transition-colors cursor-pointer ${
                              isHighlighted ? 'bg-[#F8FAFC]' : 'bg-white hover:bg-[#F8FAFC]'
                            }`}
                          >
                            {drug}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>

            {/* 4. Analyze CTA (Crisp Cobalt Blue) */}
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg shadow-xs disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <span>Analyze</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>

            {/* 5. Structure Library Button */}
            <button
              type="button"
              onClick={onOpenLibrary}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F2952] bg-white hover:bg-[#EDF3FA] border border-slate-300 hover:border-[#1D4ED8]/40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Library</span>
            </button>
          </form>

          {/* Right: 3 Crisp Pure-White KPI Readouts with 3px Semantic Left Accent Bars */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className={`rounded-lg border border-slate-200 border-l-[3px] bg-white px-3 py-1.5 flex items-baseline gap-2 whitespace-nowrap ${
                kpis.primaryTone === 'danger'
                  ? 'border-l-[#DC2626]'
                  : 'border-l-[#1D4ED8]'
              }`}
            >
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">
                {kpis.primaryLabel}
              </span>
              <span className={`font-mono text-sm font-semibold tabular-nums ${primaryToneClass}`}>
                {kpis.primaryValue}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 border-l-[3px] border-l-[#1D4ED8] bg-white px-3 py-1.5 flex items-baseline gap-2 whitespace-nowrap">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">
                {kpis.secondaryLabel}
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                {kpis.secondaryValue}
              </span>
            </div>

            <div
              className={`rounded-lg border border-slate-200 border-l-[3px] bg-white px-3 py-1.5 flex items-baseline gap-2 whitespace-nowrap ${
                kpis.amTone === 'teal'
                  ? 'border-l-[#0D9488]'
                  : 'border-l-[#7C3AED]'
              }`}
            >
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#475569]">
                {kpis.amLabel}
              </span>
              <span className={`font-mono text-sm font-semibold tabular-nums ${amToneClass}`}>
                {kpis.amValue}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Active Target Summary + Clean Blue/Teal Data-Tier Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-[#475569]">
            <span className="font-medium text-[#64748B]">Active Audit:</span>
            <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
              {activeTargetSummary.gene} ({activeTargetSummary.uniprotId}) ·{' '}
              {activeTargetSummary.mutation}
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>
              Therapy: <strong className="font-medium text-[#0F172A]">{activeTargetSummary.drug}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {dataTier === 'af3_complex' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap">
                <Layers className="w-3 h-3 text-[#1D4ED8]" aria-hidden="true" />
                <span>AF3 Drug-Bound Complex</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-0.5 font-mono text-[11px] font-semibold text-[#0F766E] whitespace-nowrap">
                <Database className="w-3 h-3 text-[#0D9488]" aria-hidden="true" />
                <span>Live AF2 + AlphaMissense</span>
              </span>
            )}
          </div>
        </div>

        {validationError && (
          <p className="text-xs font-medium text-[#DC2626]">{validationError}</p>
        )}
      </div>
    </div>
  );
};
