import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileUp,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BiophysicsTable, getNeedleLeftClass } from './components/BiophysicsTable';
import { NgsImportModal, SAMPLE_NGS_SNIPPETS } from './components/NgsImportModal';
import { ProteinViewer, ProteinViewerHandle } from './components/ProteinViewer';
import { QCGuardrailBanner } from './components/QCGuardrailBanner';
import { SecuritySafetyModal } from './components/SecuritySafetyModal';
import {
  ClinicalBriefPanel,
  ClinicalBriefUiError,
  TrialsPanel,
} from './components/TrialsAndBriefCard';
import { loadAf3CifAsset } from './data/af3Structures';
import {
  EGFR_AF3_STATE_ORDER,
  EGFR_AF3_STATES,
  POC_PRESETS,
} from './data/pocPresets';
import {
  Af3StateKey,
  AlphaFoldMetadata,
  AlphaMissenseProteinData,
  BiophysicsMetrics,
  ClinicalBriefAudience,
  ClinicalBriefRequestPayload,
  ClinicalBriefResult,
  ClinicalTrialStudy,
  NgsParseResult,
  PocPreset,
  SidebarTab,
} from './types/oncoguard';
import {
  extractAlphaMissenseSummary,
  fetchAlphaMissenseData,
} from './utils/alphaMissense';
import {
  ClinicalBriefApiError,
  fetchAlphaFoldStructure,
  fetchRecruitingTrials,
  parseNgsReport,
  requestClinicalBrief,
  resolveGeneOrUniProt,
} from './utils/api';
import { computeBiophysicsFromPdb, parseMutation } from './utils/biophysics';
import { downloadMtbBriefHtml } from './utils/exportMtbBrief';

type WorkspaceTab = 'structure' | 'biophysics' | 'trials' | 'brief';

function formatSigned(val: number, decimals = 1): string {
  const fixed = val.toFixed(decimals);
  return val > 0 ? `+${fixed}` : fixed;
}

export default function App() {
  const defaultPreset = POC_PRESETS[0];

  const [activeTab, setActiveTab] = useState<SidebarTab>('poc');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('structure');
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

  // Live Target Lookup form inputs
  const [geneInput, setGeneInput] = useState<string>('P00533');
  const [mutationInput, setMutationInput] = useState<string>('T790M');
  const [drugInput, setDrugInput] = useState<string>('Erlotinib');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Active target context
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

  // AlphaMissense state (cached client-side by UniProt ID)
  const [alphaMissenseData, setAlphaMissenseData] =
    useState<AlphaMissenseProteinData | null>(null);
  const [isLoadingAlphaMissense, setIsLoadingAlphaMissense] =
    useState<boolean>(false);
  const [alphaMissenseError, setAlphaMissenseError] = useState<string | null>(null);

  // Recruiting trials state
  const [trials, setTrials] = useState<ClinicalTrialStudy[]>([]);
  const [isLoadingTrials, setIsLoadingTrials] = useState<boolean>(false);
  const [trialsError, setTrialsError] = useState<string | null>(null);

  // Grounded MTB Clinical Brief state
  const [briefAudience, setBriefAudience] =
    useState<ClinicalBriefAudience>('oncologist');
  const [clinicalBrief, setClinicalBrief] =
    useState<ClinicalBriefResult | null>(null);
  const [isGeneratingBrief, setIsGeneratingBrief] = useState<boolean>(false);
  const [briefError, setBriefError] = useState<ClinicalBriefUiError | null>(null);

  // Cached 3D snapshot (persists across workspace tabs for full export)
  const [printSnapshot, setPrintSnapshot] = useState<string | null>(null);
  const cachedSnapshotRef = useRef<string | null>(null);

  // Modals, collapsible mechanism detail & export toast
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState<boolean>(false);
  const [isNgsModalOpen, setIsNgsModalOpen] = useState<boolean>(false);
  const [showRailDetails, setShowRailDetails] = useState<boolean>(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  // 2D NGS Report -> 3D Auto-Triage state
  const [ngsReportText, setNgsReportText] = useState<string>('');
  const [isParsingNgs, setIsParsingNgs] = useState<boolean>(false);
  const [ngsParseError, setNgsParseError] = useState<string | null>(null);
  const [ngsTriageResult, setNgsTriageResult] = useState<{
    data: NgsParseResult;
    routedToPoc: boolean;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const viewerRef = useRef<ProteinViewerHandle | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const briefAbortControllerRef = useRef<AbortController | null>(null);
  const ngsAbortControllerRef = useRef<AbortController | null>(null);

  const selectedPreset =
    POC_PRESETS.find((p) => p.id === selectedPresetId) || POC_PRESETS[0];
  const isEgfrPocMode =
    activeTab === 'poc' && selectedPreset.hasPrecomputedAf3;
  const activeAf3State = isEgfrPocMode
    ? EGFR_AF3_STATES[activeAf3StateKey]
    : null;

  const alphaMissenseSummary = useMemo(
    () =>
      extractAlphaMissenseSummary(
        alphaMissenseData,
        parseMutation(activeMutationRaw)
      ),
    [alphaMissenseData, activeMutationRaw]
  );

  const handleSnapshotCaptured = useCallback((uri: string) => {
    cachedSnapshotRef.current = uri;
    setPrintSnapshot(uri);
  }, []);

  const handleSwitchWorkspaceTab = useCallback(
    (nextTab: WorkspaceTab) => {
      if (workspaceTab === 'structure' && nextTab !== 'structure') {
        const snap = viewerRef.current?.captureSnapshot();
        if (snap) {
          cachedSnapshotRef.current = snap;
          setPrintSnapshot(snap);
        }
      }
      setWorkspaceTab(nextTab);
    },
    [workspaceTab]
  );

  useEffect(() => {
    if (workspaceTab === 'structure') {
      viewerRef.current?.resizeAndRender();
    }
  }, [workspaceTab]);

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

  useEffect(() => {
    void Promise.all(EGFR_AF3_STATE_ORDER.map((key) => loadBundledCif(key)));
  }, [loadBundledCif]);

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
          'Enter a valid missense mutation (e.g. T790M, V600E, T315I).'
        );
        return;
      }

      if (!rawGeneOrUniProt.trim()) {
        setValidationError('Enter a Gene symbol (EGFR) or UniProt ID (P00533).');
        return;
      }

      setValidationError(null);

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (briefAbortControllerRef.current) {
        briefAbortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setClinicalBrief(null);
      setBriefError(null);
      setIsGeneratingBrief(false);

      setActiveMutationRaw(parsed.raw);
      setActiveMutationPos(parsed.pos);
      setActiveDrug(rawDrug.trim() || 'Targeted Inhibitor');
      setIsLoadingStructure(true);
      setIsLoadingTrials(true);
      setIsLoadingAlphaMissense(true);
      setStructureError(null);
      setTrialsError(null);
      setAlphaMissenseData(null);
      setAlphaMissenseError(null);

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

        const alphaMissensePromise = fetchAlphaMissenseData(
          metadata.uniprotId || resolved.uniprotId,
          metadata.amAnnotationsUrl,
          controller.signal
        )
          .then((amData) => {
            if (!controller.signal.aborted) {
              setAlphaMissenseData(amData);
              setAlphaMissenseError(null);
              setIsLoadingAlphaMissense(false);
            }
          })
          .catch((amErr) => {
            if ((amErr as Error).name === 'AbortError') return;
            if (!controller.signal.aborted) {
              setAlphaMissenseData(null);
              setAlphaMissenseError(
                amErr instanceof Error
                  ? amErr.message
                  : 'AlphaMissense annotations unavailable.'
              );
              setIsLoadingAlphaMissense(false);
            }
          });

        const trialsPromise = fetchRecruitingTrials(
          canonicalGene,
          parsed.raw,
          controller.signal
        )
          .then((studies) => {
            if (!controller.signal.aborted) {
              setTrials(studies);
              setIsLoadingTrials(false);
            }
          })
          .catch((trialErr) => {
            if ((trialErr as Error).name === 'AbortError') return;
            setTrials([]);
            setTrialsError(
              trialErr instanceof Error
                ? trialErr.message
                : 'Failed to load recruiting trials from ClinicalTrials.gov.'
            );
            setIsLoadingTrials(false);
          });

        await Promise.all([alphaMissensePromise, trialsPromise]);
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
        setAlphaMissenseData(null);
        setAlphaMissenseError('AlphaFold DB target resolution did not succeed.');
        setIsLoadingAlphaMissense(false);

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

  useEffect(() => {
    runTargetAnalysis(
      defaultPreset.uniprotId,
      defaultPreset.mutation,
      defaultPreset.failingDrug
    );

    return () => {
      abortControllerRef.current?.abort();
      briefAbortControllerRef.current?.abort();
      ngsAbortControllerRef.current?.abort();
    };
  }, [
    defaultPreset.failingDrug,
    defaultPreset.mutation,
    defaultPreset.uniprotId,
    runTargetAnalysis,
  ]);

  const handleSelectPreset = (preset: PocPreset) => {
    setSelectedPresetId(preset.id);
    setGeneInput(preset.uniprotId);
    setMutationInput(preset.mutation);
    setDrugInput(preset.failingDrug);
    runTargetAnalysis(preset.uniprotId, preset.mutation, preset.failingDrug);
  };

  const handleModeChange = (mode: SidebarTab) => {
    setActiveTab(mode);
    setValidationError(null);
    briefAbortControllerRef.current?.abort();
    setClinicalBrief(null);
    setBriefError(null);
    setIsGeneratingBrief(false);
    if (mode === 'poc') {
      runTargetAnalysis(
        selectedPreset.uniprotId,
        selectedPreset.mutation,
        selectedPreset.failingDrug
      );
    }
  };

  // Judge 1-Click Demo Presets
  const handleDemoEgfrClash = () => {
    const egfr = POC_PRESETS[0];
    setActiveTab('poc');
    setSelectedPresetId(egfr.id);
    setActiveAf3StateKey('EGFR_T790M_AQ4');
    setGeneInput(egfr.uniprotId);
    setMutationInput(egfr.mutation);
    setDrugInput(egfr.failingDrug);
    setWorkspaceTab('structure');
    if (activeGeneSymbol !== 'EGFR' || activeMutationRaw !== 'T790M') {
      void runTargetAnalysis(egfr.uniprotId, egfr.mutation, egfr.failingDrug);
    }
  };

  const handleDemoBrafLive = () => {
    setActiveTab('lookup');
    setGeneInput('BRAF');
    setMutationInput('V600E');
    setDrugInput('Vemurafenib');
    setWorkspaceTab('structure');
    void runTargetAnalysis('BRAF', 'V600E', 'Vemurafenib');
  };

  const handleDemoOpenNgsSample = () => {
    setNgsReportText(SAMPLE_NGS_SNIPPETS[0].text);
    setNgsParseError(null);
    setIsNgsModalOpen(true);
  };

  const handleGenerateBrief = useCallback(async () => {
    if (briefAbortControllerRef.current) {
      briefAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    briefAbortControllerRef.current = controller;

    setIsGeneratingBrief(true);
    setBriefError(null);

    const effectivePlddt = activeAf3State
      ? activeAf3State.res790_plddt
      : biophysics?.mutationPlddt ?? null;
    const effectiveIptm = activeAf3State ? activeAf3State.iptm : null;
    const drugDistance = activeAf3State?.min_res790_to_drug_dist_A ?? null;
    const hasStericClash = drugDistance !== null && drugDistance < 2.2;
    const isLowPlddt = effectivePlddt !== null && effectivePlddt < 50;
    const isLowIptm = effectiveIptm !== null && effectiveIptm < 0.6;

    const qcLabel = isLowPlddt
      ? 'Low-Confidence Region (pLDDT < 50) — pocket geometry may be unreliable.'
      : isLowIptm
        ? 'Low Interface Confidence (ipTM < 0.60) — complex geometry may be unreliable.'
        : effectivePlddt === null && !activeAf3State
          ? 'Residue position not found in retrieved AlphaFold PDB coordinate span.'
          : 'High/Medium Confidence';

    const sequenceMismatchNote =
      !activeAf3State && biophysics?.pdbResidueMismatch && biophysics.pdbResidueName
        ? `Canonical AlphaFold PDB residue at position ${biophysics.position} is ${biophysics.pdbResidueName} (input WT was ${biophysics.wtCode3}).`
        : null;

    const payload: ClinicalBriefRequestPayload = {
      audience: briefAudience,
      geneSymbol: activeGeneSymbol,
      uniprotId: afMetadata?.uniprotId || geneInput.trim().toUpperCase(),
      mutationRaw: activeMutationRaw,
      failingDrug: activeDrug,
      mode: isEgfrPocMode ? 'af3_poc' : 'live_lookup',
      qcStatus: {
        label: qcLabel,
        plddt: effectivePlddt,
        iptm: effectiveIptm,
        stericClashDetected: hasStericClash,
        stericClashDistanceA: drugDistance,
        sequenceMismatchNote,
      },
      trials: trials.map((t) => ({
        nctId: t.nctId,
        briefTitle: t.briefTitle,
        phases: t.phases,
        overallStatus: t.overallStatus,
      })),
    };

    if (isEgfrPocMode && activeAf3State) {
      const wtDrug = EGFR_AF3_STATES.EGFR_WT_AQ4;
      const mutDrug = EGFR_AF3_STATES.EGFR_T790M_AQ4;
      const mutApo = EGFR_AF3_STATES.EGFR_T790M_apo;

      const newlyCrowdedNeighbors = [
        ...mutDrug.neighbors_5A_of_res790
          .filter((n) => n.isNewMutantContact)
          .map((n) => ({
            residue: n.residue,
            uniprot_pos: n.uniprot_pos,
            min_dist_A: n.min_dist_A,
            state: mutDrug.shortLabel,
          })),
        ...mutApo.neighbors_5A_of_res790
          .filter((n) => n.isNewMutantContact)
          .map((n) => ({
            residue: n.residue,
            uniprot_pos: n.uniprot_pos,
            min_dist_A: n.min_dist_A,
            state: mutApo.shortLabel,
          })),
      ];

      payload.af3Context = {
        activeStateLabel: activeAf3State.shortLabel,
        activeStateKey: activeAf3State.key,
        activePtm: activeAf3State.ptm,
        activeIptm: activeAf3State.iptm,
        activeInterfacePaeMinA: activeAf3State.interface_pae_min_A,
        activeRes790Plddt: activeAf3State.res790_plddt,
        activeMeanPlddt: activeAf3State.mean_plddt,
        activeBuriedSasaA2: activeAf3State.buried_pocket_sasa_A2,
        activePocketVolumeA3: activeAf3State.pocket_volume_A3,
        activeWaters: activeAf3State.estimated_water_molecules,
        activeDrugDistA: activeAf3State.min_res790_to_drug_dist_A,
        wtDrugDistA: wtDrug.min_res790_to_drug_dist_A ?? 3.44,
        mutDrugDistA: mutDrug.min_res790_to_drug_dist_A ?? 1.6,
        wtBuriedSasaA2: wtDrug.buried_pocket_sasa_A2,
        mutBuriedSasaA2: mutDrug.buried_pocket_sasa_A2,
        wtPocketVolumeA3: wtDrug.pocket_volume_A3,
        mutPocketVolumeA3: mutDrug.pocket_volume_A3,
        wtRes790Plddt: wtDrug.res790_plddt,
        mutRes790Plddt: mutDrug.res790_plddt,
        mutGlobalIptm: mutDrug.iptm ?? 0.96,
        newlyCrowdedNeighbors,
        activeNeighbors5A: activeAf3State.neighbors_5A_of_res790,
      };
    }

    if (biophysics) {
      payload.biophysicsContext = {
        blosum62: biophysics.blosum62,
        blosumInterpretation: biophysics.blosumInterpretation,
        wtCharge: biophysics.wtCharge,
        mutCharge: biophysics.mutCharge,
        chargeDelta: biophysics.chargeDelta,
        chargeSummary: biophysics.chargeSummary,
        wtHydrophobicity: biophysics.wtHydrophobicity,
        mutHydrophobicity: biophysics.mutHydrophobicity,
        hydrophobicityDelta: biophysics.hydrophobicityDelta,
        hydrophobicitySummary: biophysics.hydrophobicitySummary,
        wtVolume: biophysics.wtVolume,
        mutVolume: biophysics.mutVolume,
        volumeDelta: biophysics.volumeDelta,
        volumeSummary: biophysics.volumeSummary,
        mutationPlddt: biophysics.mutationPlddt,
        neighbors5A: biophysics.neighbors5A.map((n) => ({
          resName: n.resName,
          resSeq: n.resSeq,
          chainId: n.chainId,
          minDistance: n.minDistance,
          closestAtomTarget: n.closestAtomTarget,
          closestAtomNeighbor: n.closestAtomNeighbor,
          propertyClass: n.propertyClass,
        })),
      };
    }

    if (
      alphaMissenseSummary &&
      (alphaMissenseSummary.score !== null ||
        alphaMissenseSummary.positionMeanScore !== null)
    ) {
      payload.alphaMissenseContext = {
        variant: alphaMissenseSummary.variant,
        variantScore: alphaMissenseSummary.score,
        variantClass: alphaMissenseSummary.classificationLabel,
        positionMeanScore: alphaMissenseSummary.positionMeanScore,
        positionMeanClass: alphaMissenseSummary.positionMeanClassLabel,
        likelyPathogenicCount: alphaMissenseSummary.likelyPathogenicCount,
        totalSubstitutionsAtPos:
          alphaMissenseSummary.positionSubstitutions.length,
      };
    }

    try {
      const result = await requestClinicalBrief(payload, controller.signal);
      if (!controller.signal.aborted) {
        setClinicalBrief(result);
        setIsGeneratingBrief(false);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      if (err instanceof ClinicalBriefApiError) {
        setBriefError({
          message: err.message,
          code: err.code,
          retryable: err.retryable,
        });
      } else {
        setBriefError({
          message:
            err instanceof Error
              ? err.message
              : 'Unexpected error while generating the Clinical Brief.',
          code: 'UNKNOWN_ERROR',
          retryable: true,
        });
      }
      setIsGeneratingBrief(false);
    }
  }, [
    activeAf3State,
    activeDrug,
    activeGeneSymbol,
    activeMutationRaw,
    afMetadata?.uniprotId,
    alphaMissenseSummary,
    biophysics,
    briefAudience,
    geneInput,
    isEgfrPocMode,
    trials,
  ]);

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

  const handleParseNgsReport = useCallback(async () => {
    const trimmed = ngsReportText.trim();
    if (!trimmed) {
      setNgsParseError('Paste a de-identified NGS snippet or load a sample.');
      return;
    }

    if (ngsAbortControllerRef.current) {
      ngsAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    ngsAbortControllerRef.current = controller;

    setIsParsingNgs(true);
    setNgsParseError(null);

    try {
      const parsed = await parseNgsReport(trimmed, controller.signal);
      if (controller.signal.aborted) return;

      const resolvedTargetInput = parsed.uniprotId || parsed.gene;
      const resolvedDrug = parsed.failingDrug || 'Targeted Inhibitor';

      setGeneInput(resolvedTargetInput);
      setMutationInput(parsed.mutation);
      setDrugInput(resolvedDrug);
      setValidationError(null);

      const isEgfrT790m =
        (parsed.gene.toUpperCase() === 'EGFR' ||
          parsed.uniprotId.toUpperCase() === 'P00533') &&
        parsed.mutation.toUpperCase() === 'T790M';

      setNgsTriageResult({ data: parsed, routedToPoc: isEgfrT790m });
      setIsParsingNgs(false);
      setIsNgsModalOpen(false);
      setWorkspaceTab('structure');

      if (isEgfrT790m) {
        const egfrPreset = POC_PRESETS[0];
        setActiveTab('poc');
        setSelectedPresetId(egfrPreset.id);
        setActiveAf3StateKey('EGFR_T790M_AQ4');
        void runTargetAnalysis(
          egfrPreset.uniprotId,
          egfrPreset.mutation,
          resolvedDrug || egfrPreset.failingDrug
        );
      } else {
        setActiveTab('lookup');
        void runTargetAnalysis(resolvedTargetInput, parsed.mutation, resolvedDrug);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setNgsParseError(
        err instanceof Error
          ? err.message
          : 'Unable to extract structured variant data from the NGS report.'
      );
      setIsParsingNgs(false);
    }
  }, [ngsReportText, runTargetAnalysis]);

  const handlePrintBrief = () => {
    const liveSnap = viewerRef.current?.captureSnapshot() || null;
    const snap = liveSnap || cachedSnapshotRef.current || printSnapshot || null;
    if (snap) {
      cachedSnapshotRef.current = snap;
      setPrintSnapshot(snap);
    }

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
        alphaMissenseSummary,
        trials,
        clinicalBrief,
        isUsingLocalAf3Cif: Boolean(
          isEgfrPocMode && af3CifByState[activeAf3StateKey]?.text
        ),
      });

      setExportToast(
        'Exported OncoGuard_MTB_Brief.html with 3D snapshot, biophysics, AlphaMissense, trials, and clinical brief.'
      );
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setExportToast(null);
      }, 7000);
      return;
    }

    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  // Derived concise KPI values for Case Strip & Summary Rail
  const drugDist = activeAf3State?.min_res790_to_drug_dist_A ?? null;
  const hasClash = drugDist !== null && drugDist < 2.2;
  const effectivePlddt = activeAf3State
    ? activeAf3State.res790_plddt
    : biophysics?.mutationPlddt ?? null;
  const effectiveIptm = activeAf3State ? activeAf3State.iptm : null;
  const isLowConfidence =
    (effectivePlddt !== null && effectivePlddt < 50) ||
    (effectiveIptm !== null && effectiveIptm < 0.6);
  const hasDivergence =
    Boolean(activeAf3State) && activeAf3State?.key === 'EGFR_T790M_AQ4';

  const amScore = alphaMissenseSummary?.score ?? null;
  const amClass = alphaMissenseSummary?.classification ?? null;
  const amBadgeBg =
    amClass === 'likely_pathogenic'
      ? 'bg-[#E11D48] text-white'
      : amClass === 'ambiguous'
        ? 'bg-amber-500 text-white'
        : amClass === 'likely_benign'
          ? 'bg-teal-600 text-white'
          : 'bg-slate-200 text-slate-700';
  const amShortLabel =
    amClass === 'likely_pathogenic'
      ? 'Pathogenic'
      : amClass === 'ambiguous'
        ? 'Ambiguous'
        : amClass === 'likely_benign'
          ? 'Benign'
          : null;

  const sasaDeltaLabel = activeAf3State
    ? activeAf3State.key === 'EGFR_T790M_AQ4'
      ? '-19.0%'
      : activeAf3State.buried_pocket_sasa_A2 === 0
        ? 'Apo'
        : '295.6 Å²'
    : effectivePlddt !== null
      ? effectivePlddt.toFixed(1)
      : '—';

  const uniprotDisplay = afMetadata?.uniprotId || geneInput.trim().toUpperCase();

  return (
    <div className="min-h-screen bg-[#EEF4FA] text-[#1E293B] flex flex-col">
      {/* 1. Deep Navy-to-Ocean-Teal Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-gradient-to-r from-[#0F172A] via-[#1E3A5F] to-[#0F766E] text-white shadow-md shadow-slate-900/15">
        <div className="h-[64px] max-w-[1440px] mx-auto px-5 flex items-center justify-between gap-4">
          {/* Brand Mark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/10 border border-white/20">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 shrink-0"
                fill="none"
                aria-hidden="true"
              >
                <polygon
                  points="12,2.5 20,7.2 20,16.8 12,21.5 4,16.8 4,7.2"
                  stroke="#5EEAD4"
                  strokeWidth="1.9"
                />
                <circle cx="12" cy="12" r="3" fill="#F97316" />
                <line x1="12" y1="2.5" x2="12" y2="9" stroke="#93C5FD" strokeWidth="1.5" />
                <line x1="14.6" y1="13.5" x2="20" y2="16.8" stroke="#93C5FD" strokeWidth="1.5" />
                <line x1="9.4" y1="13.5" x2="4" y2="16.8" stroke="#93C5FD" strokeWidth="1.5" />
              </svg>
            </span>
            <span className="text-[19px] font-extrabold tracking-tight text-white whitespace-nowrap">
              OncoGuard
            </span>
          </div>

          {/* Bright White/Teal Mode Switcher */}
          <div
            role="tablist"
            aria-label="Workbench mode"
            className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/20 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'poc'}
              onClick={() => handleModeChange('poc')}
              className={`px-3.5 py-1.5 text-sm font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'poc'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-teal-100 hover:text-white'
              }`}
            >
              4-State PoC
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lookup'}
              onClick={() => handleModeChange('lookup')}
              className={`px-3.5 py-1.5 text-sm font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'lookup'
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-teal-100 hover:text-white'
              }`}
            >
              Live Target
            </button>
          </div>

          {/* Right Actions: Sky-Blue Import 2D NGS, Security Shield, Coral-Orange Export Brief */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsNgsModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-bold text-white bg-sky-500 hover:bg-sky-400 rounded-xl shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Import 2D NGS</span>
              <span className="sm:hidden">NGS</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSecurityModalOpen(true)}
              title="Security & AI Safety"
              aria-label="Security and AI Safety"
              className="inline-flex items-center justify-center w-9 h-9 text-teal-100 bg-white/10 border border-white/20 rounded-xl hover:bg-white/20 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={handlePrintBrief}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-[#F97316] hover:bg-orange-600 rounded-xl shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Export Brief</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Slim Case Strip: Active Target + 3 Judge 1-Click Demo Chips + 3 KPI Pills */}
      <div className="no-print bg-white border-b border-slate-200/90 shadow-2xs">
        <div className="max-w-[1440px] mx-auto px-5 py-3 flex flex-col gap-2.5">
          {/* Row A: Case Selector / Lookup Form + 3 High-Contrast KPI Pills */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {activeTab === 'poc' ? (
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <label htmlFor="case-preset-select" className="sr-only">
                  Benchmark case
                </label>
                <select
                  id="case-preset-select"
                  value={selectedPreset.id}
                  onChange={(e) => {
                    const found = POC_PRESETS.find((p) => p.id === e.target.value);
                    if (found) handleSelectPreset(found);
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                >
                  {POC_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.title}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600">
                  <span className="font-mono font-bold text-indigo-800">
                    {uniprotDisplay}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span className="font-mono font-bold text-slate-900">
                    {activeMutationRaw}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>
                    Failing <strong className="text-slate-900">{activeDrug}</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                <form
                  onSubmit={handleAnalyzeLookup}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    id="input-gene-uniprot"
                    type="text"
                    value={geneInput}
                    onChange={(e) => setGeneInput(e.target.value)}
                    placeholder="Gene / UniProt (BRAF)"
                    aria-label="Gene or UniProt ID"
                    className="w-36 sm:w-44 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <input
                    id="input-mutation"
                    type="text"
                    value={mutationInput}
                    onChange={(e) => setMutationInput(e.target.value)}
                    placeholder="Mutation (V600E)"
                    aria-label="Mutation"
                    className="w-28 sm:w-32 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <input
                    id="input-failing-drug"
                    type="text"
                    value={drugInput}
                    onChange={(e) => setDrugInput(e.target.value)}
                    placeholder="Failing drug"
                    aria-label="Failing drug"
                    className="w-36 sm:w-40 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="submit"
                    disabled={isLoadingStructure}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-700 hover:to-teal-700 rounded-xl disabled:opacity-50 transition-all cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    <span>{isLoadingStructure ? 'Loading...' : 'Analyze'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
                {validationError && (
                  <p className="text-sm font-medium text-rose-700">{validationError}</p>
                )}
              </div>
            )}

            {/* 3 Scannable Semantic KPI Pills */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm whitespace-nowrap ${
                  hasClash
                    ? 'border-rose-300 bg-[#FFF1F2]'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <span className="font-semibold text-slate-600">
                  {activeAf3State ? '790–Drug' : 'Vol Δ'}
                </span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    hasClash
                      ? 'text-[#E11D48]'
                      : drugDist !== null
                        ? 'text-emerald-700'
                        : 'text-slate-900'
                  }`}
                >
                  {activeAf3State
                    ? drugDist !== null
                      ? `${drugDist.toFixed(2)} Å${hasClash ? ' Clash' : ''}`
                      : 'Apo'
                    : biophysics
                      ? `${formatSigned(biophysics.volumeDelta, 1)} Å³`
                      : '—'}
                </span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-[#EEF2FF] px-3.5 py-1.5 text-sm whitespace-nowrap">
                <span className="font-semibold text-indigo-900">
                  {activeAf3State ? 'SASA Δ' : 'pLDDT'}
                </span>
                <span className="font-mono font-bold tabular-nums text-[#4F46E5]">
                  {sasaDeltaLabel}
                </span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-[#F5F3FF] px-3.5 py-1.5 text-sm whitespace-nowrap">
                <span className="font-semibold text-[#7C3AED]">AlphaMissense</span>
                <span className="font-mono font-bold tabular-nums text-slate-900">
                  {isLoadingAlphaMissense
                    ? 'Loading...'
                    : amScore !== null
                      ? `${amScore.toFixed(3)}${amShortLabel ? ` · ${amShortLabel}` : ''}`
                      : 'N/A'}
                </span>
              </div>
            </div>
          </div>

          {/* Row B: 3 Clean, Colorful 1-Click Judge Demo Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mr-1">
              1-Click Judge Demos:
            </span>
            <button
              type="button"
              onClick={handleDemoEgfrClash}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-[#FFF1F2] hover:bg-rose-100 hover:border-rose-400 px-3.5 py-1 text-xs font-bold text-rose-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-[#E11D48] shrink-0" aria-hidden="true" />
              <span>EGFR T790M · 3D Clash (PoC)</span>
            </button>
            <button
              type="button"
              onClick={handleDemoBrafLive}
              className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-[#F5F3FF] hover:bg-violet-100 hover:border-violet-400 px-3.5 py-1 text-xs font-bold text-violet-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-[#7C3AED] shrink-0" aria-hidden="true" />
              <span>BRAF V600E · Live AF2 + AlphaMissense</span>
            </button>
            <button
              type="button"
              onClick={handleDemoOpenNgsSample}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 hover:bg-sky-100 hover:border-sky-400 px-3.5 py-1 text-xs font-bold text-sky-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-sky-500 shrink-0" aria-hidden="true" />
              <span>Try 2D NGS Auto-Triage</span>
            </button>
          </div>
        </div>

        {/* Dismissible 1-Line NGS Auto-Triage Confirmation Strip */}
        {ngsTriageResult && (
          <div className="border-t border-teal-200 bg-teal-50/80">
            <div className="max-w-[1440px] mx-auto px-5 py-2.5 flex items-center justify-between gap-3 text-sm text-teal-950">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-bold">
                  {ngsTriageResult.routedToPoc
                    ? 'NGS Auto-Triaged → 4-State AF3 PoC'
                    : 'NGS Auto-Triaged'}
                </span>
                <span className="font-mono font-bold text-teal-900">
                  {ngsTriageResult.data.gene} {ngsTriageResult.data.mutation}
                </span>
                <span className="text-teal-300" aria-hidden="true">·</span>
                <span className="truncate">{ngsTriageResult.data.cancerType}</span>
                <span className="text-teal-300" aria-hidden="true">·</span>
                <span>Failing {ngsTriageResult.data.failingDrug}</span>
              </div>
              <button
                type="button"
                onClick={() => setNgsTriageResult(null)}
                aria-label="Dismiss NGS auto-triage notice"
                className="text-teal-700 hover:text-teal-950 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Formal MTB Header */}
      <div className="hidden print-only mb-6 border-b-2 border-slate-900 pb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              OncoGuard — Molecular Tumor Board Structural Brief
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              3D Structural Decision-Support Workbench · Non-Diagnostic Research Use Only
            </p>
          </div>
          <div className="text-right text-xs font-mono text-slate-600">
            <div>{new Date().toLocaleDateString()}</div>
            <div>
              {activeGeneSymbol} ({uniprotDisplay}) · {activeMutationRaw}
            </div>
            <div>Failing: {activeDrug}</div>
          </div>
        </div>
      </div>

      {/* 3. Vibrant 4-Tab Workspace Navigation Bar (Gradient Active Pill + Colored Count Badges) */}
      <div className="no-print max-w-[1440px] w-full mx-auto px-5 pt-5">
        <nav
          role="tablist"
          aria-label="Workbench views"
          className="bg-white border border-slate-200/90 rounded-2xl p-1.5 shadow-sm flex items-center gap-1.5 overflow-x-auto"
        >
          {[
            {
              id: 'structure' as WorkspaceTab,
              label: '3D Structure',
              badge: activeAf3State ? activeAf3State.shortLabel : null,
              badgeActive: 'bg-white/20 text-white',
              badgeIdle: 'bg-slate-100 text-slate-700',
            },
            {
              id: 'biophysics' as WorkspaceTab,
              label: 'Biophysics & AlphaMissense',
              badge: amScore !== null ? amScore.toFixed(2) : null,
              badgeActive: 'bg-white/20 text-white',
              badgeIdle: 'bg-violet-100 text-violet-800',
            },
            {
              id: 'trials' as WorkspaceTab,
              label: 'Recruiting Trials',
              badge: isLoadingTrials ? '…' : String(trials.length),
              badgeActive: 'bg-emerald-400 text-slate-950',
              badgeIdle: 'bg-emerald-100 text-emerald-800',
            },
            {
              id: 'brief' as WorkspaceTab,
              label: 'MTB Clinical Brief',
              badge: clinicalBrief ? 'Ready' : null,
              badgeActive: 'bg-white/20 text-white',
              badgeIdle: 'bg-teal-100 text-teal-800',
            },
          ].map((tab) => {
            const isSelected = workspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSwitchWorkspaceTab(tab.id)}
                className={`px-4 py-2.5 text-[15px] font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                  isSelected
                    ? 'bg-gradient-to-r from-indigo-600 to-teal-600 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                      isSelected ? tab.badgeActive : tab.badgeIdle
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 4. Main Workspace Stage */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 py-5 print-full-width">
        {/* TAB 1: 3D Structure (~68% Viewer + ~32% High-Impact Semantic Summary Rail) */}
        <div
          className={
            workspaceTab === 'structure'
              ? 'block'
              : 'hidden print-show-all'
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Breathable 3Dmol.js Viewer */}
            <div className="lg:col-span-8 min-w-0">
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
                onSnapshotCaptured={handleSnapshotCaptured}
                alphaMissenseData={alphaMissenseData}
                isLoadingAlphaMissense={isLoadingAlphaMissense}
              />
            </div>

            {/* Right Semantic KPI Summary Rail (Big Extrabold Mono Metrics) */}
            <aside className="lg:col-span-4 flex flex-col gap-4">
              {isEgfrPocMode ? (
                <>
                  {/* 1. Steric Clash / Resistance Card (#FFF1F2 + #E11D48 + Pulsing Dot) */}
                  <div className="rounded-2xl bg-[#FFF1F2] border border-rose-200 border-l-4 border-l-[#E11D48] p-5 shadow-md shadow-rose-900/5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#E11D48]" />
                        </span>
                        <span className="text-[15px] font-bold text-rose-950">
                          Severe Steric Clash
                        </span>
                      </div>
                      <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                        -1.84 Å
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-baseline gap-2.5">
                      <span className="text-[34px] leading-none font-mono font-extrabold text-[#E11D48] tabular-nums">
                        1.60 Å
                      </span>
                      <span className="text-sm font-mono font-semibold text-rose-800/80 tabular-nums">
                        vs. 3.44 Å WT
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-rose-950/85 leading-snug">
                      Met790 heavy-atom overlap below 2.20 Å threshold.
                    </p>
                  </div>

                  {/* 2. Pocket SASA & Volume Card (#EEF2FF + #4F46E5 + Before->After Bar) */}
                  <div className="rounded-2xl bg-[#EEF2FF] border border-indigo-200 border-l-4 border-l-[#4F46E5] p-5 shadow-md shadow-indigo-900/5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold text-indigo-950">
                        Pocket SASA &amp; Volume
                      </span>
                      <span className="font-mono text-xs font-bold text-[#4F46E5]">
                        -8.5% Vol
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline gap-2.5">
                      <span className="text-[32px] leading-none font-mono font-extrabold text-[#4F46E5] tabular-nums">
                        -19.0%
                      </span>
                      <span className="text-sm font-mono font-semibold text-indigo-900/80 tabular-nums">
                        295.6 → 239.5 Å²
                      </span>
                    </div>

                    {/* Visual Before -> After Progress Bar */}
                    <div className="mt-3 space-y-1.5">
                      <div className="h-2 w-full rounded-full bg-sky-200/80 overflow-hidden">
                        <div className="h-full w-full rounded-full bg-sky-500" />
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-indigo-200/80 overflow-hidden">
                        <div className="h-full w-[81%] rounded-full bg-gradient-to-r from-[#4F46E5] to-indigo-500" />
                      </div>
                      <div className="flex justify-between text-xs font-mono font-semibold text-indigo-900/80 tabular-nums pt-0.5">
                        <span>178.5 → 163.3 Å³</span>
                        <span>6.0 → 5.4 H₂O</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Live Mode Card 1: Side-Chain Volume & BLOSUM62 */}
                  <div className="rounded-2xl bg-[#EEF2FF] border border-indigo-200 border-l-4 border-l-[#4F46E5] p-5 shadow-md shadow-indigo-900/5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold text-indigo-950">
                        Side-Chain Volume Shift
                      </span>
                      {biophysics && (
                        <span className="rounded-full bg-white border border-indigo-200 px-2.5 py-0.5 font-mono text-xs font-bold text-[#4F46E5]">
                          BLOSUM {formatSigned(biophysics.blosum62, 0)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 text-[32px] leading-none font-mono font-extrabold text-[#4F46E5] tabular-nums">
                      {biophysics ? `${formatSigned(biophysics.volumeDelta, 1)} Å³` : '—'}
                    </div>
                    <p className="mt-2 text-sm text-indigo-950/85">
                      {biophysics
                        ? `${biophysics.volumeSummary} · ${biophysics.blosumInterpretation}`
                        : 'Awaiting AlphaFold DB coordinates'}
                    </p>
                  </div>
                </>
              )}

              {/* 3. AlphaMissense Pathogenicity Card (#F5F3FF + #7C3AED + Gradient Gauge) */}
              <div className="rounded-2xl bg-[#F5F3FF] border border-violet-200 border-l-4 border-l-[#7C3AED] p-5 shadow-md shadow-violet-900/5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-violet-950">
                    AlphaMissense Score
                  </span>
                  {amShortLabel && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${amBadgeBg}`}>
                      {amShortLabel}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-[32px] leading-none font-mono font-extrabold text-[#7C3AED] tabular-nums">
                    {isLoadingAlphaMissense
                      ? '…'
                      : amScore !== null
                        ? amScore.toFixed(3)
                        : 'N/A'}
                  </span>
                  <span className="text-sm font-mono font-medium text-violet-800/70">
                    / 1.000
                  </span>
                </div>

                {amScore !== null && (
                  <div className="mt-3 relative h-2.5 w-full rounded-full bg-gradient-to-r from-teal-500 via-amber-400 to-rose-600">
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-5 rounded-full bg-[#0F172A] border-2 border-white shadow-sm ${getNeedleLeftClass(
                        amScore
                      )}`}
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>

              {/* 4. Warm Amber QC Guardrail Card (#FFFBEB + #D97706) + View Full Biophysics */}
              <div className="rounded-2xl bg-[#FFFBEB] border border-amber-300/90 border-l-4 border-l-[#D97706] p-4 shadow-sm space-y-3">
                <div className="flex items-start gap-2.5">
                  {hasClash ? (
                    <AlertOctagon className="w-5 h-5 text-[#E11D48] shrink-0 mt-0.5" />
                  ) : hasDivergence || isLowConfidence ? (
                    <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                  <div className="text-sm leading-snug">
                    <div className="font-bold text-slate-900">
                      {hasClash
                        ? 'QC Alert: Local pLDDT drops -8.20'
                        : isLowConfidence
                          ? 'QC Warning: Low confidence span'
                          : effectivePlddt !== null
                            ? `QC Verified · pLDDT ${effectivePlddt.toFixed(1)}`
                            : 'QC Guardrail Ready'}
                    </div>
                    {hasDivergence && (
                      <p className="mt-0.5 text-xs text-amber-950/85">
                        Global ipTM 0.96 masks the local gatekeeper clash.
                      </p>
                    )}
                  </div>
                </div>

                {activeTab === 'poc' && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowRailDetails((prev) => !prev)}
                      aria-expanded={showRailDetails}
                      className="no-print inline-flex items-center gap-1 text-xs font-bold text-amber-900 hover:text-slate-950 cursor-pointer"
                    >
                      <span>Mechanism note</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          showRailDetails ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {showRailDetails && (
                      <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                        {selectedPreset.resistanceMechanism}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleSwitchWorkspaceTab('biophysics')}
                  className="no-print w-full inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-amber-300 px-4 py-2 text-sm font-bold text-slate-900 hover:bg-amber-100/60 transition-colors cursor-pointer"
                >
                  <span>View Full Biophysics &amp; Heatmap</span>
                  <ArrowRight className="w-4 h-4 text-[#4F46E5]" />
                </button>
              </div>
            </aside>
          </div>
        </div>

        {/* TAB 2: Biophysics & AlphaMissense */}
        <div
          className={
            workspaceTab === 'biophysics'
              ? 'space-y-6'
              : 'hidden print-show-all mt-6 space-y-6'
          }
        >
          <QCGuardrailBanner
            biophysics={biophysics}
            mutationRaw={activeMutationRaw}
            isLoading={isLoadingStructure}
            activeAf3State={activeAf3State}
          />
          <BiophysicsTable
            biophysics={biophysics}
            mutationRaw={activeMutationRaw}
            isLoading={isLoadingStructure}
            activeAf3State={activeAf3State}
            activeAf3StateKey={activeAf3StateKey}
            onSelectAf3State={setActiveAf3StateKey}
            selectedPreset={selectedPreset}
            isPocMode={activeTab === 'poc'}
            alphaMissenseSummary={alphaMissenseSummary}
            isLoadingAlphaMissense={isLoadingAlphaMissense}
            alphaMissenseError={alphaMissenseError}
          />
        </div>

        {/* TAB 3: Recruiting Trials */}
        <div
          className={
            workspaceTab === 'trials'
              ? 'block'
              : 'hidden print-show-all mt-6'
          }
        >
          <TrialsPanel
            geneSymbol={activeGeneSymbol}
            mutationRaw={activeMutationRaw}
            trials={trials}
            isLoadingTrials={isLoadingTrials}
            trialsError={trialsError}
          />
        </div>

        {/* TAB 4: MTB Clinical Brief */}
        <div
          className={
            workspaceTab === 'brief'
              ? 'block'
              : 'hidden print-show-all mt-6'
          }
        >
          <ClinicalBriefPanel
            geneSymbol={activeGeneSymbol}
            mutationRaw={activeMutationRaw}
            failingDrug={activeDrug}
            trialsCount={trials.length}
            isEgfrPocMode={isEgfrPocMode}
            isLoadingStructure={isLoadingStructure}
            alphaMissenseSummary={alphaMissenseSummary}
            briefAudience={briefAudience}
            onBriefAudienceChange={setBriefAudience}
            clinicalBrief={clinicalBrief}
            isGeneratingBrief={isGeneratingBrief}
            briefError={briefError}
            onGenerateBrief={() => void handleGenerateBrief()}
          />
        </div>
      </main>

      {/* Clean Scientific Scope Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Research &amp; decision-support only (non-diagnostic). Static AF3 snapshots measure geometry, not binding ΔG.
          </span>
          <span className="font-mono font-semibold text-slate-400">OncoGuard</span>
        </div>
      </footer>

      {/* Modals */}
      <NgsImportModal
        isOpen={isNgsModalOpen}
        onClose={() => setIsNgsModalOpen(false)}
        ngsReportText={ngsReportText}
        onNgsReportTextChange={(val) => {
          setNgsReportText(val);
          if (ngsParseError) setNgsParseError(null);
        }}
        onParseNgsReport={() => void handleParseNgsReport()}
        isParsingNgs={isParsingNgs}
        ngsParseError={ngsParseError}
      />

      <SecuritySafetyModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
      />

      {/* Export Confirmation Toast */}
      {exportToast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-md rounded-2xl border border-teal-400/30 bg-[#0F172A] text-white px-4 py-3.5 shadow-xl flex items-start gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <p className="text-sm leading-relaxed flex-1">{exportToast}</p>
          <button
            type="button"
            onClick={() => setExportToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
