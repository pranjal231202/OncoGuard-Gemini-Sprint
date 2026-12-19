import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Printer, ShieldAlert, X } from 'lucide-react';
import { BiophysicsTable } from './components/BiophysicsTable';
import { ProteinViewer, ProteinViewerHandle } from './components/ProteinViewer';
import { QCGuardrailBanner } from './components/QCGuardrailBanner';
import { Sidebar } from './components/Sidebar';
import { TrialsAndBriefCard } from './components/TrialsAndBriefCard';
import { loadAf3CifAsset } from './data/af3Structures';
import {
  EGFR_AF3_STATE_ORDER,
  EGFR_AF3_STATES,
  POC_PRESETS,
} from './data/pocPresets';
import {
  Af3StateKey,
  AlphaFoldMetadata,
  BiophysicsMetrics,
  ClinicalTrialStudy,
  PocPreset,
  SidebarTab,
} from './types/oncoguard';
import {
  fetchAlphaFoldStructure,
  fetchRecruitingTrials,
  resolveGeneOrUniProt,
} from './utils/api';
import { computeBiophysicsFromPdb, parseMutation } from './utils/biophysics';
import { downloadMtbBriefHtml } from './utils/exportMtbBrief';

export default function App() {
  const defaultPreset = POC_PRESETS[0];

  const [activeTab, setActiveTab] = useState<SidebarTab>('poc');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [activeAf3StateKey, setActiveAf3StateKey] =
    useState<Af3StateKey>('EGFR_T790M_AQ4');

  // Local / bundled / uploaded AF3 .cif files keyed by stateKey
  const [af3CifByState, setAf3CifByState] = useState<
    Partial<Record<Af3StateKey, { name: string; text: string }>>
  >({});
  const [loadingCifByState, setLoadingCifByState] = useState<
    Partial<Record<Af3StateKey, boolean>>
  >({});
  const [cifErrorByState, setCifErrorByState] = useState<
    Partial<Record<Af3StateKey, string>>
  >({});

  const af3CifRef = useRef(af3CifByState);
  af3CifRef.current = af3CifByState;

  const cifInFlightRef = useRef<Partial<Record<Af3StateKey, Promise<void>>>>({});

  // Live Target Lookup form inputs (defaulted as requested)
  const [geneInput, setGeneInput] = useState<string>('P00533');
  const [mutationInput, setMutationInput] = useState<string>('T790M');
  const [drugInput, setDrugInput] = useState<string>('Erlotinib');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Active target context displayed in the right workbench
  const [activeGeneSymbol, setActiveGeneSymbol] = useState<string>('EGFR');
  const [activeMutationRaw, setActiveMutationRaw] = useState<string>('T790M');
  const [activeMutationPos, setActiveMutationPos] = useState<number | null>(790);
  const [activeDrug, setActiveDrug] = useState<string>('Erlotinib');

  // Structure + Biophysics state
  const [pdbText, setPdbText] = useState<string | null>(null);
  const [afMetadata, setAfMetadata] = useState<AlphaFoldMetadata | null>(null);
  const [biophysics, setBiophysics] = useState<BiophysicsMetrics | null>(null);
  const [isLoadingStructure, setIsLoadingStructure] = useState<boolean>(false);
  const [structureError, setStructureError] = useState<string | null>(null);

  // Recruiting trials state
  const [trials, setTrials] = useState<ClinicalTrialStudy[]>([]);
  const [isLoadingTrials, setIsLoadingTrials] = useState<boolean>(false);
  const [trialsError, setTrialsError] = useState<string | null>(null);

  // Print snapshot & export toast state
  const [printSnapshot, setPrintSnapshot] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const viewerRef = useRef<ProteinViewerHandle | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const selectedPreset =
    POC_PRESETS.find((p) => p.id === selectedPresetId) || POC_PRESETS[0];
  const isEgfrPocMode =
    activeTab === 'poc' && selectedPreset.hasPrecomputedAf3;
  const activeAf3State = isEgfrPocMode
    ? EGFR_AF3_STATES[activeAf3StateKey]
    : null;

  const loadBundledCif = useCallback(async (stateKey: Af3StateKey) => {
    if (af3CifRef.current[stateKey]?.text) return;
    if (cifInFlightRef.current[stateKey]) {
      return cifInFlightRef.current[stateKey];
    }

    const promise = (async () => {
      setLoadingCifByState((prev) => ({ ...prev, [stateKey]: true }));
      setCifErrorByState((prev) => {
        const next = { ...prev };
        delete next[stateKey];
        return next;
      });

      try {
        const text = await loadAf3CifAsset(stateKey);
        setAf3CifByState((prev) => ({
          ...prev,
          [stateKey]: { name: `${stateKey}.cif`, text },
        }));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : `Failed to load ${stateKey}.cif`;
        console.error(`[OncoGuard] AF3 .cif auto-load failed for ${stateKey}:`, msg);
        setCifErrorByState((prev) => ({ ...prev, [stateKey]: msg }));
      } finally {
        setLoadingCifByState((prev) => ({ ...prev, [stateKey]: false }));
        delete cifInFlightRef.current[stateKey];
      }
    })();

    cifInFlightRef.current[stateKey] = promise;
    return promise;
  }, []);

  // Preload all 4 EGFR AF3 .cif files on initial page load
  useEffect(() => {
    void Promise.all(EGFR_AF3_STATE_ORDER.map((key) => loadBundledCif(key)));
  }, [loadBundledCif]);

  // Also ensure the active state's .cif is fetched whenever switching states in EGFR PoC mode
  useEffect(() => {
    if (isEgfrPocMode && !af3CifByState[activeAf3StateKey]?.text) {
      void loadBundledCif(activeAf3StateKey);
    }
  }, [isEgfrPocMode, activeAf3StateKey, af3CifByState, loadBundledCif]);

  const runTargetAnalysis = useCallback(
    async (rawGeneOrUniProt: string, rawMutation: string, rawDrug: string) => {
      const parsed = parseMutation(rawMutation);
      if (!parsed) {
        setValidationError(
          'Enter a valid missense substitution such as T790M, V600E, or T315I.'
        );
        return;
      }

      if (!rawGeneOrUniProt.trim()) {
        setValidationError('Enter a Gene symbol (e.g. EGFR) or UniProt ID (e.g. P00533).');
        return;
      }

      setValidationError(null);

      // Cancel any in-flight request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setActiveMutationRaw(parsed.raw);
      setActiveMutationPos(parsed.pos);
      setActiveDrug(rawDrug.trim() || 'Targeted Inhibitor');
      setIsLoadingStructure(true);
      setIsLoadingTrials(true);
      setStructureError(null);
      setTrialsError(null);

      try {
        const resolved = await resolveGeneOrUniProt(
          rawGeneOrUniProt,
          controller.signal
        );

        const { metadata, pdbText: downloadedPdb } = await fetchAlphaFoldStructure(
          resolved.uniprotId,
          controller.signal
        );

        if (controller.signal.aborted) return;

        const canonicalGene =
          metadata.gene && metadata.gene !== resolved.uniprotId
            ? metadata.gene
            : resolved.resolvedGene || rawGeneOrUniProt.trim().toUpperCase();

        setActiveGeneSymbol(canonicalGene);
        setAfMetadata(metadata);
        setPdbText(downloadedPdb);

        const computed = computeBiophysicsFromPdb(downloadedPdb, parsed, 5.0);
        setBiophysics(computed);
        setIsLoadingStructure(false);

        // Fetch recruiting clinical trials using resolved gene symbol + mutation
        try {
          const studies = await fetchRecruitingTrials(
            canonicalGene,
            parsed.raw,
            controller.signal
          );
          if (!controller.signal.aborted) {
            setTrials(studies);
            setIsLoadingTrials(false);
          }
        } catch (trialErr) {
          if ((trialErr as Error).name === 'AbortError') return;
          setTrials([]);
          setTrialsError(
            trialErr instanceof Error
              ? trialErr.message
              : 'Failed to load recruiting trials from ClinicalTrials.gov.'
          );
          setIsLoadingTrials(false);
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Unexpected error while analyzing target structure.';
        setStructureError(msg);
        setPdbText(null);
        setAfMetadata(null);
        setBiophysics(null);
        setIsLoadingStructure(false);

        // Still attempt ClinicalTrials lookup if user entered a likely gene symbol
        const fallbackGene = rawGeneOrUniProt.trim().toUpperCase();
        if (fallbackGene.length >= 2 && fallbackGene.length <= 12) {
          setActiveGeneSymbol(fallbackGene);
          try {
            const studies = await fetchRecruitingTrials(
              fallbackGene,
              parsed.raw,
              controller.signal
            );
            if (!controller.signal.aborted) {
              setTrials(studies);
              setIsLoadingTrials(false);
            }
          } catch (trialErr) {
            if ((trialErr as Error).name === 'AbortError') return;
            setTrials([]);
            setTrialsError(
              trialErr instanceof Error
                ? trialErr.message
                : 'Failed to load recruiting trials.'
            );
            setIsLoadingTrials(false);
          }
        } else {
          setTrials([]);
          setIsLoadingTrials(false);
        }
      }
    },
    []
  );

  // Load default PoC preset (EGFR T790M + Erlotinib) on initial mount
  useEffect(() => {
    runTargetAnalysis(
      defaultPreset.uniprotId,
      defaultPreset.mutation,
      defaultPreset.failingDrug
    );

    return () => {
      abortControllerRef.current?.abort();
    };
  }, [defaultPreset.failingDrug, defaultPreset.mutation, defaultPreset.uniprotId, runTargetAnalysis]);

  const handleSelectPreset = (preset: PocPreset) => {
    setSelectedPresetId(preset.id);
    setGeneInput(preset.uniprotId);
    setMutationInput(preset.mutation);
    setDrugInput(preset.failingDrug);
    runTargetAnalysis(preset.uniprotId, preset.mutation, preset.failingDrug);
  };

  const handleTabChange = (tab: SidebarTab) => {
    setActiveTab(tab);
    if (tab === 'poc') {
      runTargetAnalysis(
        selectedPreset.uniprotId,
        selectedPreset.mutation,
        selectedPreset.failingDrug
      );
    }
  };

  const handleUploadAf3Cif = (
    stateKey: Af3StateKey,
    fileName: string,
    cifText: string
  ) => {
    setAf3CifByState((prev) => ({
      ...prev,
      [stateKey]: { name: fileName, text: cifText },
    }));
    setCifErrorByState((prev) => {
      const next = { ...prev };
      delete next[stateKey];
      return next;
    });
  };

  const handleAnalyzeLookup = (e: React.FormEvent) => {
    e.preventDefault();
    runTargetAnalysis(geneInput, mutationInput, drugInput);
  };

  const handlePrintBrief = () => {
    const snap = viewerRef.current?.captureSnapshot() || null;
    setPrintSnapshot(snap);

    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }

    if (inIframe) {
      downloadMtbBriefHtml({
        geneSymbol: activeGeneSymbol,
        uniprotId: afMetadata?.uniprotId || geneInput,
        mutationRaw: activeMutationRaw,
        failingDrug: activeDrug,
        afMetadata,
        snapshotDataUri: snap,
        isEgfrPocMode,
        activeAf3StateKey,
        activeAf3State,
        hasPrecomputedAf3: selectedPreset.hasPrecomputedAf3,
        biophysics,
        trials,
        isUsingLocalAf3Cif: Boolean(
          isEgfrPocMode && af3CifByState[activeAf3StateKey]?.text
        ),
      });

      setExportToast(
        'Exported OncoGuard_MTB_Brief.html (AI Studio preview blocks native print; open the downloaded file to print/save PDF, or use direct print once published).'
      );
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setExportToast(null);
      }, 9000);
      return;
    }

    // Standalone published mode: flush PNG into print-only <img> and open print dialog
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  return (
    <div className="min-h-screen bg-white text-[#091D40] flex flex-col">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#top"
              className="text-lg font-bold tracking-tight text-[#091D40] whitespace-nowrap shrink-0"
            >
              OncoGuard
            </a>
            <span className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 rounded whitespace-nowrap shrink-0">
              <ShieldAlert className="w-3 h-3 text-[#FF5F07] shrink-0" />
              <span>Research / Decision-Support Only</span>
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            <a
              href="#viewer-section"
              className="hover:text-[#091D40] transition-colors whitespace-nowrap shrink-0"
            >
              3D Structure
            </a>
            <a
              href="#biophysics-section"
              className="hover:text-[#091D40] transition-colors whitespace-nowrap shrink-0"
            >
              Biophysics
            </a>
            <a
              href="#trials-section"
              className="hover:text-[#091D40] transition-colors whitespace-nowrap shrink-0"
            >
              Recruiting Trials
            </a>
            <a
              href="#clinical-brief-section"
              className="hover:text-[#091D40] transition-colors whitespace-nowrap shrink-0"
            >
              MTB Brief
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrintBrief}
              className="inline-flex items-center gap-2 rounded-md bg-[#091D40] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0e2a5c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Print / Export MTB Brief</span>
            </button>
          </div>
        </div>
      </header>

      {/* Print-Only Formal MTB Header */}
      <div className="hidden print-only mb-6 border-b-2 border-[#091D40] pb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#091D40]">
              OncoGuard — Molecular Tumor Board Structural Brief
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Downstream 3D Structural Interpretation Layer · Research / Decision-Support Only (Non-Diagnostic)
            </p>
          </div>
          <div className="text-right text-xs font-mono text-slate-600">
            <div>Generated: {new Date().toLocaleDateString()}</div>
            <div>
              Target: {activeGeneSymbol} ({afMetadata?.uniprotId || geneInput}) · {activeMutationRaw}
            </div>
            <div>Failing Drug: {activeDrug}</div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workbench */}
      <main
        id="top"
        className="flex-1 w-full max-w-[1440px] mx-auto px-6 py-6 print-full-width"
      >
        <div className="mb-5 pb-4 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-3 no-print">
          <div>
            <h1 className="text-base font-semibold text-[#091D40]">
              3D Structural Oncology Resistance Workbench
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Zero-GPU structural interpretation downstream of 2D NGS reports · AlphaFold DB + deterministic pocket biophysics + ClinicalTrials.gov
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 tabular-nums">
            Active Case:{' '}
            <span className="font-semibold text-[#091D40]">
              {activeGeneSymbol} {activeMutationRaw}
            </span>
            <span className="mx-1.5">·</span>
            <span>Failing Drug: {activeDrug}</span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Left Sidebar (~32%, sticky on desktop) */}
          <Sidebar
            activeTab={activeTab}
            onTabChange={handleTabChange}
            selectedPresetId={selectedPresetId}
            onSelectPreset={handleSelectPreset}
            activeAf3StateKey={activeAf3StateKey}
            onSelectAf3State={setActiveAf3StateKey}
            geneInput={geneInput}
            onGeneInputChange={setGeneInput}
            mutationInput={mutationInput}
            onMutationInputChange={setMutationInput}
            drugInput={drugInput}
            onDrugInputChange={setDrugInput}
            onAnalyzeLookup={handleAnalyzeLookup}
            isLoading={isLoadingStructure}
            validationError={validationError}
          />

          {/* Right Main Panel (~68%) */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-5 print-full-width">
            {/* 1. Top Card: Interactive 3Dmol.js WebGL Protein Viewer */}
            <ProteinViewer
              ref={viewerRef}
              pdbText={pdbText}
              metadata={afMetadata}
              mutationRaw={activeMutationRaw}
              mutationPos={activeMutationPos}
              neighbors5A={biophysics?.neighbors5A || []}
              isLoading={isLoadingStructure}
              error={structureError}
              failingDrug={activeDrug}
              isEgfrPocMode={isEgfrPocMode}
              activeAf3StateKey={activeAf3StateKey}
              onSelectAf3State={setActiveAf3StateKey}
              af3CifByState={af3CifByState}
              isLoadingCif={Boolean(loadingCifByState[activeAf3StateKey])}
              cifError={cifErrorByState[activeAf3StateKey] || null}
              onRetryLoadCif={() => void loadBundledCif(activeAf3StateKey)}
              onUploadAf3Cif={handleUploadAf3Cif}
              printSnapshot={printSnapshot}
            />

            {/* 3. Automated QC Guardrail Banner */}
            <QCGuardrailBanner
              biophysics={biophysics}
              mutationRaw={activeMutationRaw}
              isLoading={isLoadingStructure}
              activeAf3State={activeAf3State}
            />

            {/* 2. Middle Card: Deterministic Biophysics Table */}
            <BiophysicsTable
              biophysics={biophysics}
              mutationRaw={activeMutationRaw}
              isLoading={isLoadingStructure}
              activeAf3State={activeAf3State}
            />

            {/* 4. Bottom Card: Live Recruiting Trials + Clinical Brief Placeholder */}
            <TrialsAndBriefCard
              geneSymbol={activeGeneSymbol}
              mutationRaw={activeMutationRaw}
              failingDrug={activeDrug}
              trials={trials}
              isLoadingTrials={isLoadingTrials}
              trialsError={trialsError}
            />
          </div>
        </div>
      </main>

      {/* Subtle Scientific Scope Footer */}
      <footer className="border-t border-slate-200 bg-white mt-4">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Static AlphaFold 3 snapshots capture steric clash and pocket surface remodeling, not full conformational dynamics or binding free energy (ΔG).
          </span>
          <span className="font-mono text-slate-400">
            OncoGuard · Non-Diagnostic Research Workbench
          </span>
        </div>
      </footer>

      {/* Non-blocking Export Toast (shown in sandboxed iframe preview) */}
      {exportToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-md rounded-lg border border-slate-300 bg-[#091D40] text-white px-4 py-3 shadow-lg flex items-start gap-3"
        >
          <CheckCircle2 className="w-4 h-4 text-[#FF5F07] shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed flex-1">{exportToast}</p>
          <button
            type="button"
            onClick={() => setExportToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
