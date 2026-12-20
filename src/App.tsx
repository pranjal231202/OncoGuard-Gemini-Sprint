import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileUp,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BiophysicsTable, getNeedleLeftClass } from './components/BiophysicsTable';
import { GuidePanel } from './components/GuidePanel';
import {
  SessionHistoryDrawer,
  StructureLibraryDrawer,
} from './components/LibraryAndHistoryDrawers';
import { NgsImportModal } from './components/NgsImportModal';
import { ProteinViewer, ProteinViewerHandle } from './components/ProteinViewer';
import { QCGuardrailBanner } from './components/QCGuardrailBanner';
import { SecuritySafetyModal } from './components/SecuritySafetyModal';
import {
  ClinicalBriefPanel,
  ClinicalBriefUiError,
  TrialsPanel,
} from './components/TrialsAndBriefCard';
import {
  UnifiedSearchBar,
  UnifiedSearchKpiProps,
} from './components/UnifiedSearchBar';
import { loadAf3CifAsset } from './data/af3Structures';
import {
  findCuratedTarget,
  StructureLibraryEntry,
} from './data/oncologyCatalog';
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
import {
  clearSessionHistory,
  loadSessionHistory,
  saveSessionHistoryItem,
  SessionHistoryItem,
} from './utils/sessionHistory';

type WorkspaceTab = 'structure' | 'biophysics' | 'trials' | 'brief' | 'guide';

function formatSigned(val: number, decimals = 1): string {
  const fixed = val.toFixed(decimals);
  return val > 0 ? `+${fixed}` : fixed;
}

export default function App() {
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('structure');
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

  // Unified target query bar inputs
  const [geneInput, setGeneInput] = useState<string>('EGFR');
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

  // Drawers, modals, collapsible mechanism detail & export toast
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [sessionHistory, setSessionHistory] = useState<SessionHistoryItem[]>(() =>
    loadSessionHistory()
  );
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

  // Smart Auto-Routing: detect built-in validated AF3/curated benchmark targets automatically
  const matchedPreset = useMemo(() => {
    const g = activeGeneSymbol.trim().toUpperCase();
    const u = (afMetadata?.uniprotId || '').trim().toUpperCase();
    const m = activeMutationRaw.trim().toUpperCase();
    if ((g === 'EGFR' || u === 'P00533') && m === 'T790M') {
      return POC_PRESETS[0];
    }
    if ((g === 'ABL1' || u === 'P00519') && m === 'T315I') {
      return POC_PRESETS[1];
    }
    return null;
  }, [activeGeneSymbol, afMetadata?.uniprotId, activeMutationRaw]);

  const isEgfrPocMode = Boolean(matchedPreset?.hasPrecomputedAf3);
  const activeAf3State = isEgfrPocMode
    ? EGFR_AF3_STATES[activeAf3StateKey]
    : null;
  const dataTier: 'af3_complex' | 'live_af2' = isEgfrPocMode
    ? 'af3_complex'
    : 'live_af2';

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

      const resolvedDrug = rawDrug.trim() || 'Targeted Inhibitor';
      setActiveMutationRaw(parsed.raw);
      setActiveMutationPos(parsed.pos);
      setActiveDrug(resolvedDrug);
      setIsLoadingStructure(true);
      setIsLoadingTrials(true);
      setIsLoadingAlphaMissense(true);
      setStructureError(null);
      setTrialsError(null);
      setAlphaMissenseData(null);
      setAlphaMissenseError(null);

      try {
        // Fast-path resolution for our curated oncology catalog; live UniProt lookup for any other protein
        const curated = findCuratedTarget(rawGeneOrUniProt);
        const resolved = curated
          ? { uniprotId: curated.uniprotId, resolvedGene: curated.gene }
          : await resolveGeneOrUniProt(rawGeneOrUniProt, controller.signal);

        const isTargetEgfrAf3 =
          (resolved.uniprotId.toUpperCase() === 'P00533' ||
            (resolved.resolvedGene || '').toUpperCase() === 'EGFR') &&
          parsed.raw.toUpperCase() === 'T790M';

        if (isTargetEgfrAf3) {
          setActiveAf3StateKey('EGFR_T790M_AQ4');
        }

        const { metadata, pdbText: downloadedPdb } = await fetchAlphaFoldStructure(
          resolved.uniprotId,
          controller.signal
        );

        if (controller.signal.aborted) return;

        const canonicalGene =
          metadata.gene && metadata.gene !== resolved.uniprotId
            ? metadata.gene
            : resolved.resolvedGene || rawGeneOrUniProt.trim().toUpperCase();
        const canonicalUniprot = metadata.uniprotId || resolved.uniprotId;

        setActiveGeneSymbol(canonicalGene);
        setAfMetadata(metadata);
        setPdbText(downloadedPdb);

        const computed = computeBiophysicsFromPdb(downloadedPdb, parsed, 5.0);
        setBiophysics(computed);
        setIsLoadingStructure(false);

        let fetchedAmData: AlphaMissenseProteinData | null = null;

        const alphaMissensePromise = fetchAlphaMissenseData(
          canonicalUniprot,
          metadata.amAnnotationsUrl,
          controller.signal
        )
          .then((amData) => {
            if (!controller.signal.aborted) {
              fetchedAmData = amData;
              setAlphaMissenseData(amData);
              setAlphaMissenseError(null);
              setIsLoadingAlphaMissense(false);
            }
          })
          .catch((amErr) => {
            if ((amErr as Error).name === 'AbortError') return;
            if (!controller.signal.aborted) {
              fetchedAmData = null;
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

        if (!controller.signal.aborted) {
          const finalIsAf3 =
            (canonicalGene.toUpperCase() === 'EGFR' ||
              canonicalUniprot.toUpperCase() === 'P00533') &&
            parsed.raw.toUpperCase() === 'T790M';

          let topMetricSummary = 'Structure Loaded';
          if (finalIsAf3) {
            topMetricSummary = '1.60 Å Clash · -19.0% SASA';
          } else {
            const amSnap = extractAlphaMissenseSummary(fetchedAmData, parsed);
            if (amSnap && amSnap.score !== null) {
              const shortCls =
                amSnap.classification === 'likely_pathogenic'
                  ? 'Pathogenic'
                  : amSnap.classification === 'ambiguous'
                    ? 'Ambiguous'
                    : amSnap.classification === 'likely_benign'
                      ? 'Benign'
                      : '';
              topMetricSummary = `AM ${amSnap.score.toFixed(2)}${shortCls ? ` · ${shortCls}` : ''}`;
            } else if (computed.mutationPlddt !== null) {
              topMetricSummary = `pLDDT ${computed.mutationPlddt.toFixed(1)}`;
            } else {
              topMetricSummary = `${formatSigned(computed.volumeDelta, 1)} Å³ Vol Δ`;
            }
          }

          setSessionHistory(
            saveSessionHistoryItem({
              gene: canonicalGene,
              uniprotId: canonicalUniprot,
              mutation: parsed.raw,
              drug: resolvedDrug,
              dataTier: finalIsAf3 ? 'AF3 Complex' : 'Live AF2',
              topMetricSummary,
            })
          );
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
    void runTargetAnalysis('EGFR', 'T790M', 'Erlotinib');

    return () => {
      abortControllerRef.current?.abort();
      briefAbortControllerRef.current?.abort();
      ngsAbortControllerRef.current?.abort();
    };
  }, [runTargetAnalysis]);

  const handleSelectLibraryEntry = useCallback(
    (entry: StructureLibraryEntry) => {
      setGeneInput(entry.gene);
      setMutationInput(entry.mutation);
      setDrugInput(entry.drug);
      setValidationError(null);
      setWorkspaceTab('structure');
      void runTargetAnalysis(entry.gene, entry.mutation, entry.drug);
    },
    [runTargetAnalysis]
  );

  const handleReloadHistoryItem = useCallback(
    (item: SessionHistoryItem) => {
      setGeneInput(item.gene);
      setMutationInput(item.mutation);
      setDrugInput(item.drug);
      setValidationError(null);
      setWorkspaceTab('structure');
      void runTargetAnalysis(item.uniprotId || item.gene, item.mutation, item.drug);
    },
    [runTargetAnalysis]
  );

  const handleClearHistory = useCallback(() => {
    setSessionHistory(clearSessionHistory());
  }, []);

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

      const resolvedDisplayGene = parsed.gene || parsed.uniprotId;
      const resolvedTargetInput = parsed.uniprotId || parsed.gene;
      const resolvedDrug = parsed.failingDrug || 'Targeted Inhibitor';

      setGeneInput(resolvedDisplayGene);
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
        setActiveAf3StateKey('EGFR_T790M_AQ4');
      }
      void runTargetAnalysis(resolvedTargetInput, parsed.mutation, resolvedDrug);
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
        hasPrecomputedAf3: Boolean(matchedPreset?.hasPrecomputedAf3),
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

  // Derived concise KPI values for Target Context Bar & Summary Rail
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
  const amBadgeClasses =
    amClass === 'likely_pathogenic'
      ? 'bg-rose-50 border border-rose-200 text-[#DC2626]'
      : amClass === 'ambiguous'
        ? 'bg-amber-50 border border-amber-200 text-[#B45309]'
        : amClass === 'likely_benign'
          ? 'bg-teal-50 border border-teal-200 text-[#0F766E]'
          : 'bg-slate-100 border border-slate-200 text-[#475569]';
  const amValueColor =
    amClass === 'likely_pathogenic'
      ? 'text-[#DC2626]'
      : amClass === 'ambiguous'
        ? 'text-[#D97706]'
        : amClass === 'likely_benign'
          ? 'text-[#0D9488]'
          : 'text-[#0F172A]';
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

  const unifiedKpis: UnifiedSearchKpiProps = {
    primaryLabel: activeAf3State ? '790–Drug' : 'Vol Δ',
    primaryValue: activeAf3State
      ? drugDist !== null
        ? `${drugDist.toFixed(2)} Å${hasClash ? ' Clash' : ''}`
        : 'Apo'
      : biophysics
        ? `${formatSigned(biophysics.volumeDelta, 1)} Å³`
        : '—',
    primaryTone: hasClash ? 'danger' : drugDist !== null ? 'teal' : 'neutral',
    secondaryLabel: activeAf3State ? 'SASA Δ' : 'pLDDT',
    secondaryValue: sasaDeltaLabel,
    amLabel: 'AlphaMissense',
    amValue: isLoadingAlphaMissense
      ? '…'
      : amScore !== null
        ? `${amScore.toFixed(3)}${amShortLabel ? ` · ${amShortLabel}` : ''}`
        : 'N/A',
    amTone:
      amClass === 'likely_pathogenic'
        ? 'danger'
        : amClass === 'ambiguous'
          ? 'amber'
          : amClass === 'likely_benign'
            ? 'teal'
            : 'neutral',
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* 1. Solid Deep Navy (#091D40) Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-[#091D40] text-white border-b border-white/10">
        <div className="h-[58px] max-w-[1440px] mx-auto px-5 flex items-center justify-between gap-4">
          {/* Bespoke 32x32 Hexagonal Shield Molecular Logo + OncoGuard Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              className="w-8 h-8 shrink-0"
              fill="none"
              aria-hidden="true"
            >
              {/* Translucent Sky-Cyan / White Hexagonal Shield */}
              <polygon
                points="16,2 28,8.8 28,23.2 16,30 4,23.2 4,8.8"
                fill="rgba(56, 189, 248, 0.16)"
                stroke="#7DD3FC"
                strokeOpacity="0.9"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <polygon
                points="16,4.8 25.5,10.2 25.5,21.8 16,27.2 6.5,21.8 6.5,10.2"
                fill="rgba(255, 255, 255, 0.05)"
                stroke="rgba(224, 242, 254, 0.3)"
                strokeWidth="0.85"
                strokeLinejoin="round"
              />
              {/* Subtle Target Ring */}
              <circle
                cx="16"
                cy="16"
                r="5.6"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              {/* 3-Node Molecular Bonds */}
              <line
                x1="16"
                y1="16"
                x2="16"
                y2="8.2"
                stroke="#E0F2FE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <line
                x1="16"
                y1="16"
                x2="22.8"
                y2="20"
                stroke="#E0F2FE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <line
                x1="16"
                y1="16"
                x2="9.2"
                y2="20"
                stroke="#E0F2FE"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              {/* 3 Satellite Nodes */}
              <circle cx="16" cy="8.2" r="2.1" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="0.75" />
              <circle cx="22.8" cy="20" r="2.1" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="0.75" />
              <circle cx="9.2" cy="20" r="2.1" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="0.75" />
              {/* Vibrant Orange (#FF5F07) Core Target Node */}
              <circle cx="16" cy="16" r="3.2" fill="#FF5F07" stroke="#FFFFFF" strokeWidth="1" />
            </svg>
            <div className="flex items-center gap-2.5">
              <span className="text-[18px] font-bold tracking-tight text-white whitespace-nowrap">
                OncoGuard
              </span>
              <span className="hidden sm:inline-flex items-center rounded-md bg-sky-400/15 border border-sky-300/25 px-2 py-0.5 text-[11px] font-medium text-sky-200 whitespace-nowrap">
                3D Structural MTB
              </span>
            </div>
          </div>

          {/* Right Controls: Library, History, Import 2D NGS, Security, Export CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Library</span>
            </button>

            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">History</span>
              {sessionHistory.length > 0 && (
                <span className="ml-0.5 rounded bg-white/15 px-1.5 py-0.25 font-mono text-[10px] font-semibold text-white tabular-nums">
                  {sessionHistory.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsNgsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Import 2D NGS</span>
              <span className="sm:hidden">NGS</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSecurityModalOpen(true)}
              title="Security & AI Safety"
              aria-label="Security and AI Safety"
              className="inline-flex items-center justify-center w-8 h-8 text-slate-200 bg-white/10 border border-white/15 rounded-lg hover:bg-white/15 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrintBrief}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#FF5F07] hover:bg-[#E55300] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Export Brief</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Unified Target Query Bar (Google-Style Autocomplete + Smart Auto-Routing + Hairline KPIs) */}
      <UnifiedSearchBar
        geneInput={geneInput}
        mutationInput={mutationInput}
        drugInput={drugInput}
        onGeneInputChange={(val) => {
          setGeneInput(val);
          if (validationError) setValidationError(null);
        }}
        onMutationInputChange={(val) => {
          setMutationInput(val);
          if (validationError) setValidationError(null);
        }}
        onDrugInputChange={setDrugInput}
        onSubmitAnalysis={(g, m, d) => void runTargetAnalysis(g, m, d)}
        onOpenLibrary={() => setIsLibraryOpen(true)}
        isLoading={isLoadingStructure}
        validationError={validationError}
        dataTier={dataTier}
        activeTargetSummary={{
          gene: activeGeneSymbol,
          uniprotId: uniprotDisplay,
          mutation: activeMutationRaw,
          drug: activeDrug,
        }}
        kpis={unifiedKpis}
      />

      {/* Dismissible 1-Line NGS Auto-Triage Confirmation Strip */}
      {ngsTriageResult && (
        <div className="no-print border-b border-slate-200 bg-[#F8FAFC]">
          <div className="max-w-[1440px] mx-auto px-5 py-2 flex items-center justify-between gap-3 text-xs text-[#0F172A]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
              <span className="font-semibold">
                {ngsTriageResult.routedToPoc
                  ? 'NGS Auto-Triaged → AF3 Drug-Bound Complex'
                  : 'NGS Auto-Triaged → Live AlphaFold DB'}
              </span>
              <span className="font-mono font-semibold text-[#091D40]">
                {ngsTriageResult.data.gene} {ngsTriageResult.data.mutation}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-[#475569] truncate">
                {ngsTriageResult.data.cancerType}
              </span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="text-[#475569]">
                Failing {ngsTriageResult.data.failingDrug}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNgsTriageResult(null)}
              aria-label="Dismiss NGS auto-triage notice"
              className="text-slate-400 hover:text-[#0F172A] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Print-Only Formal MTB Header */}
      <div className="hidden print-only mb-6 border-b-2 border-[#091D40] pb-4">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#091D40]">
              OncoGuard — Molecular Tumor Board Structural Brief
            </h1>
            <p className="text-xs text-[#475569] mt-0.5">
              3D Structural Decision-Support Workbench · Non-Diagnostic Research Use Only
            </p>
          </div>
          <div className="text-right text-xs font-mono text-[#475569]">
            <div>{new Date().toLocaleDateString()}</div>
            <div>
              {activeGeneSymbol} ({uniprotDisplay}) · {activeMutationRaw}
            </div>
            <div>Failing: {activeDrug}</div>
          </div>
        </div>
      </div>

      {/* 3. Translucent Blue Workflow Tab Tray + Right-Aligned "? Guide" Tab */}
      <div className="no-print bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-5 py-2.5">
          <nav
            role="tablist"
            aria-label="Workbench workflow steps"
            className="bg-[#EDF3FA] border border-[#D5E3F3] rounded-xl p-[6px] flex items-center gap-1.5 overflow-x-auto"
          >
            {[
              {
                id: 'structure' as WorkspaceTab,
                step: '01',
                label: '3D Structure',
                badge: null as string | null,
              },
              {
                id: 'biophysics' as WorkspaceTab,
                step: '02',
                label: 'Biophysics & Charts',
                badge: null as string | null,
              },
              {
                id: 'trials' as WorkspaceTab,
                step: '03',
                label: 'Recruiting Trials',
                badge: isLoadingTrials ? '…' : String(trials.length),
              },
              {
                id: 'brief' as WorkspaceTab,
                step: '04',
                label: 'MTB Clinical Brief',
                badge: clinicalBrief ? 'Ready' : null,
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
                  className={`px-3.5 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 ${
                    isSelected
                      ? 'bg-[#091D40] text-white font-semibold shadow-sm'
                      : 'bg-[rgba(29,78,216,0.08)] hover:bg-[rgba(29,78,216,0.16)] text-[#0F2952] font-semibold'
                  }`}
                >
                  <span
                    className={`font-mono text-xs tabular-nums font-bold ${
                      isSelected ? 'text-[#FF5F07]' : 'text-[#1D4ED8]'
                    }`}
                  >
                    {tab.step}
                  </span>
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                        isSelected
                          ? 'bg-white/15 border border-white/20 text-white'
                          : tab.id === 'trials'
                            ? 'bg-teal-50 border border-teal-200 text-[#0F766E]'
                            : 'bg-white/85 border border-blue-200/70 text-[#0F2952]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Right-Aligned Compact "? Guide" Tab */}
            <button
              type="button"
              role="tab"
              aria-selected={workspaceTab === 'guide'}
              onClick={() => handleSwitchWorkspaceTab('guide')}
              className={`ml-auto px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                workspaceTab === 'guide'
                  ? 'bg-[#091D40] text-white font-semibold shadow-sm'
                  : 'bg-slate-200/75 hover:bg-[rgba(29,78,216,0.14)] text-[#0F2952] border border-[#CBD9EC] font-semibold'
              }`}
            >
              <span
                className={`font-mono text-xs font-bold ${
                  workspaceTab === 'guide' ? 'text-[#38BDF8]' : 'text-[#1D4ED8]'
                }`}
                aria-hidden="true"
              >
                ?
              </span>
              <span>Guide</span>
            </button>
          </nav>
        </div>
      </div>

      {/* 4. Main Workspace Stage */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-5 py-6 print-full-width">
        {/* TAB 01: 3D Structure */}
        <div
          className={
            workspaceTab === 'structure'
              ? 'space-y-5'
              : 'hidden print-show-all space-y-5'
          }
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Primary 3Dmol.js Viewer */}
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

            {/* Pure-White Quantitative Summary Rail */}
            <aside className="lg:col-span-4 flex flex-col gap-4">
              {isEgfrPocMode ? (
                <>
                  {/* Card 1: Steric Clash Metric */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                        Res 790–Erlotinib Distance
                      </span>
                      <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#DC2626] tabular-nums">
                        -1.84 Å
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-baseline gap-2.5">
                      <span className="text-[30px] leading-none font-mono font-semibold text-[#DC2626] tabular-nums">
                        1.60 Å
                      </span>
                      <span className="text-xs font-mono text-[#475569] tabular-nums">
                        vs. 3.44 Å WT
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                      Met790 heavy-atom overlap below the 2.20 Å steric clash cutoff.
                    </p>
                  </div>

                  {/* Card 2: Pocket SASA & Volume */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                        Buried Pocket SASA
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#475569] tabular-nums">
                        -8.5% Vol
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-baseline gap-2.5">
                      <span className="text-[30px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                        -19.0%
                      </span>
                      <span className="text-xs font-mono text-[#475569] tabular-nums">
                        295.6 → 239.5 Å²
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="h-2 w-full rounded-xs bg-slate-100 overflow-hidden">
                        <div className="h-full w-full bg-[#091D40]" />
                      </div>
                      <div className="h-2 w-full rounded-xs bg-slate-100 overflow-hidden">
                        <div className="h-full w-[81%] bg-[#FF5F07]" />
                      </div>
                      <div className="flex justify-between text-xs font-mono text-[#475569] tabular-nums pt-0.5">
                        <span>178.5 → 163.3 Å³</span>
                        <span>6.0 → 5.4 H₂O</span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                      Side-Chain Volume Shift
                    </span>
                    {biophysics && (
                      <span className="rounded-md bg-[#F8FAFC] border border-slate-200 px-2 py-0.5 font-mono text-xs font-semibold text-[#0F172A]">
                        BLOSUM {formatSigned(biophysics.blosum62, 0)}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 text-[30px] leading-none font-mono font-semibold text-[#0F172A] tabular-nums">
                    {biophysics ? `${formatSigned(biophysics.volumeDelta, 1)} Å³` : '—'}
                  </div>
                  <p className="mt-2 text-sm text-[#475569]">
                    {biophysics
                      ? `${biophysics.volumeSummary} · ${biophysics.blosumInterpretation}`
                      : 'Awaiting AlphaFold DB coordinates'}
                  </p>
                </div>
              )}

              {/* Card 3: AlphaMissense Pathogenicity */}
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    AlphaMissense Score
                  </span>
                  {amShortLabel && (
                    <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${amBadgeClasses}`}>
                      {amShortLabel}
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-baseline gap-2">
                  <span className={`text-[30px] leading-none font-mono font-semibold tabular-nums ${amValueColor}`}>
                    {isLoadingAlphaMissense
                      ? '…'
                      : amScore !== null
                        ? amScore.toFixed(3)
                        : 'N/A'}
                  </span>
                  <span className="text-xs font-mono text-[#64748B]">/ 1.000</span>
                </div>

                {amScore !== null && (
                  <div className="mt-3 relative h-2 w-full rounded-full overflow-hidden flex bg-slate-100">
                    <div className="w-[34%] h-full bg-[#0D9488]" />
                    <div className="w-[22.4%] h-full bg-[#D97706]" />
                    <div className="w-[43.6%] h-full bg-[#DC2626]" />
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-4 rounded-xs bg-[#091D40] border-2 border-white ${getNeedleLeftClass(
                        amScore
                      )}`}
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>

              {/* Card 4: QC Guardrail Summary */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  {hasClash ? (
                    <AlertOctagon className="w-4.5 h-4.5 text-[#DC2626] shrink-0 mt-0.5" />
                  ) : hasDivergence || isLowConfidence ? (
                    <AlertTriangle className="w-4.5 h-4.5 text-[#D97706] shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4.5 h-4.5 text-[#0D9488] shrink-0 mt-0.5" />
                  )}
                  <div className="text-sm leading-snug">
                    <div className="font-semibold text-[#0F172A]">
                      {hasClash
                        ? 'QC Alert: Local pLDDT drops -8.20'
                        : isLowConfidence
                          ? 'QC Warning: Low confidence span'
                          : effectivePlddt !== null
                            ? `QC Verified · pLDDT ${effectivePlddt.toFixed(1)}`
                            : 'QC Guardrail Ready'}
                    </div>
                    {hasDivergence && (
                      <p className="mt-1 text-xs text-[#475569]">
                        Global AF3 ipTM (0.96) masks the local gatekeeper clash.
                      </p>
                    )}
                  </div>
                </div>

                {matchedPreset && (
                  <div className="pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowRailDetails((prev) => !prev)}
                      aria-expanded={showRailDetails}
                      className="no-print inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                    >
                      <span>Mechanism note</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          showRailDetails ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {showRailDetails && (
                      <p className="mt-2 text-xs text-[#475569] leading-relaxed">
                        {matchedPreset.resistanceMechanism}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>

          {/* Subtle Bottom-Right Guided Next Step Button */}
          <div className="no-print flex justify-end pt-1">
            <button
              type="button"
              onClick={() => handleSwitchWorkspaceTab('biophysics')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#091D40] hover:border-[#091D40] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Next Step: 02 Biophysics &amp; Charts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* TAB 02: Biophysics & Charts */}
        <div
          className={
            workspaceTab === 'biophysics'
              ? 'space-y-5'
              : 'hidden print-show-all mt-6 space-y-5'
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
            mutationPos={activeMutationPos}
            pdbText={pdbText}
            isLoading={isLoadingStructure}
            activeAf3State={activeAf3State}
            activeAf3StateKey={activeAf3StateKey}
            onSelectAf3State={setActiveAf3StateKey}
            selectedPreset={matchedPreset}
            isPocMode={Boolean(matchedPreset)}
            alphaMissenseData={alphaMissenseData}
            alphaMissenseSummary={alphaMissenseSummary}
            isLoadingAlphaMissense={isLoadingAlphaMissense}
            alphaMissenseError={alphaMissenseError}
          />

          <div className="no-print flex justify-end pt-1">
            <button
              type="button"
              onClick={() => handleSwitchWorkspaceTab('trials')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#091D40] hover:border-[#091D40] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Next Step: 03 Recruiting Trials</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* TAB 03: Recruiting Trials */}
        <div
          className={
            workspaceTab === 'trials'
              ? 'space-y-5'
              : 'hidden print-show-all mt-6 space-y-5'
          }
        >
          <TrialsPanel
            geneSymbol={activeGeneSymbol}
            mutationRaw={activeMutationRaw}
            trials={trials}
            isLoadingTrials={isLoadingTrials}
            trialsError={trialsError}
          />

          <div className="no-print flex justify-end pt-1">
            <button
              type="button"
              onClick={() => handleSwitchWorkspaceTab('brief')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#091D40] hover:border-[#091D40] hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>Next Step: 04 MTB Clinical Brief</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* TAB 04: MTB Clinical Brief */}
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

        {/* GUIDE TAB: Scannable Onboarding & Metric Glossary (Screen-Only) */}
        {workspaceTab === 'guide' && (
          <div className="no-print">
            <GuidePanel
              onGoToStructure={() => handleSwitchWorkspaceTab('structure')}
              onOpenLibrary={() => setIsLibraryOpen(true)}
              onOpenNgsModal={() => setIsNgsModalOpen(true)}
            />
          </div>
        )}
      </main>

      {/* Clean Scientific Scope Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-[1440px] mx-auto px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            Research &amp; decision-support only (non-diagnostic). Static AF3 snapshots measure geometry, not binding ΔG.
          </span>
          <span className="font-mono font-semibold text-slate-400">OncoGuard</span>
        </div>
      </footer>

      {/* Slide-Over Drawers & Modals */}
      <StructureLibraryDrawer
        isOpen={isLibraryOpen}
        onClose={() => setIsLibraryOpen(false)}
        onSelectEntry={handleSelectLibraryEntry}
        activeGene={activeGeneSymbol}
        activeMutation={activeMutationRaw}
      />

      <SessionHistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        items={sessionHistory}
        onReloadItem={handleReloadHistoryItem}
        onClearHistory={handleClearHistory}
      />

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
          className="no-print fixed bottom-5 right-5 z-50 max-w-md rounded-xl border border-slate-700 bg-[#091D40] text-white px-4 py-3.5 shadow-lg flex items-start gap-3"
        >
          <CheckCircle2 className="w-4.5 h-4.5 text-teal-400 shrink-0 mt-0.5" />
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
