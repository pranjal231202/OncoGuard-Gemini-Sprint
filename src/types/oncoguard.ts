export type SidebarTab = 'poc' | 'lookup';

export type Af3StateKey =
  | 'EGFR_WT_apo'
  | 'EGFR_WT_AQ4'
  | 'EGFR_T790M_apo'
  | 'EGFR_T790M_AQ4';

export interface Af3NeighborContact {
  residue: string;
  uniprot_pos: number;
  min_dist_A: number;
  isNewMutantContact?: boolean;
}

export interface Af3StateMetrics {
  key: Af3StateKey;
  shortLabel: string;
  variant: string;
  ligand: string;
  ptm: number;
  iptm: number | null;
  ranking_score: number;
  interface_pae_min_A: number | null;
  mean_plddt: number;
  res790_plddt: number;
  total_protein_sasa_A2: number;
  pocket_sasa_unbound_A2: number;
  pocket_sasa_complex_A2: number;
  buried_pocket_sasa_A2: number;
  res790_sasa_unbound_A2: number;
  res790_sasa_complex_A2: number;
  min_res790_to_drug_dist_A: number | null;
  pocket_volume_A3: number;
  estimated_water_molecules: number;
  neighbors_5A_of_res790: Af3NeighborContact[];
}

export interface FourStateCardData {
  id: 'WT' | 'WT+Drug' | 'Mutant' | 'Mutant+Drug';
  stateKey?: Af3StateKey;
  label: string;
  subtitle: string;
  complexLabel: string;
  statusNote: string;
}

export interface PocPreset {
  id: string;
  title: string;
  gene: string;
  uniprotId: string;
  mutation: string;
  failingDrug: string;
  ligandCode: string;
  hasPrecomputedAf3: boolean;
  resistanceMechanism: string;
  states: FourStateCardData[];
}

export interface ParsedMutation {
  raw: string;
  wt: string;
  pos: number;
  mut: string;
}

export interface PdbAtom {
  serial: number;
  name: string;
  resName: string;
  chainId: string;
  resSeq: number;
  x: number;
  y: number;
  z: number;
  bFactor: number;
  element: string;
}

export interface NeighborResidue {
  resName: string;
  resCode1: string;
  resSeq: number;
  chainId: string;
  minDistance: number;
  closestAtomTarget: string;
  closestAtomNeighbor: string;
  plddtMean: number;
  propertyClass: string;
}

export interface BiophysicsMetrics {
  wtCode1: string;
  wtCode3: string;
  mutCode1: string;
  mutCode3: string;
  position: number;
  blosum62: number;
  blosumInterpretation: string;
  wtCharge: number;
  mutCharge: number;
  chargeDelta: number;
  chargeSummary: string;
  wtHydrophobicity: number;
  mutHydrophobicity: number;
  hydrophobicityDelta: number;
  hydrophobicitySummary: string;
  wtVolume: number;
  mutVolume: number;
  volumeDelta: number;
  volumeSummary: string;
  pdbResidueFound: boolean;
  pdbResidueName: string | null;
  pdbResidueMismatch: boolean;
  mutationPlddt: number | null;
  mutationPlddtCa: number | null;
  neighbors5A: NeighborResidue[];
}

export interface AlphaFoldMetadata {
  uniprotId: string;
  gene: string;
  proteinName: string;
  organism: string;
  pdbUrl: string;
  cifUrl?: string;
  plddtDocUrl?: string;
  amAnnotationsUrl?: string;
  latestVersion?: number;
  sequenceStart?: number;
  sequenceEnd?: number;
}

export type AlphaMissenseClass =
  | 'likely_pathogenic'
  | 'ambiguous'
  | 'likely_benign';

export interface AlphaMissenseSubstitution {
  wt: string;
  pos: number;
  mut: string;
  variant: string;
  score: number;
  classification: AlphaMissenseClass;
  rawClass: string;
}

export interface AlphaMissenseProteinData {
  uniprotId: string;
  sourceUrl: string;
  rowCount: number;
  variantsByKey: Map<string, AlphaMissenseSubstitution>;
  substitutionsByPos: Map<number, AlphaMissenseSubstitution[]>;
  meanScoreByPos: Map<number, number>;
}

export interface AlphaMissenseVariantSummary {
  uniprotId: string;
  variant: string;
  wt: string;
  pos: number;
  mut: string;
  score: number | null;
  classification: AlphaMissenseClass | null;
  classificationLabel: string | null;
  rawClass: string | null;
  positionMeanScore: number | null;
  positionMeanClass: AlphaMissenseClass | null;
  positionMeanClassLabel: string | null;
  likelyPathogenicCount: number;
  ambiguousCount: number;
  likelyBenignCount: number;
  positionSubstitutions: AlphaMissenseSubstitution[];
  sourceUrl: string;
}

export interface ClinicalTrialStudy {
  nctId: string;
  briefTitle: string;
  phases: string[];
  overallStatus: string;
  conditions: string[];
}

export type ClinicalBriefAudience = 'oncologist' | 'structural_biologist';

export interface GroundingCitation {
  title: string;
  url: string;
  domain: string;
}

export interface SearchSuggestion {
  label: string;
  url: string;
}

export interface ClinicalBriefSection {
  id: '01' | '02' | '03';
  title: string;
  content: string;
}

export interface ClinicalBriefResult {
  audience: ClinicalBriefAudience;
  model: string;
  generatedAt: string;
  caseKey: string;
  sections: ClinicalBriefSection[];
  citations: GroundingCitation[];
  searchSuggestions: SearchSuggestion[];
  webSearchQueries: string[];
  disclaimer: string;
}

export interface NgsParseResult {
  gene: string;
  uniprotId: string;
  mutation: string;
  failingDrug: string;
  cancerType: string;
  confidenceNote: string;
}

export interface ClinicalBriefRequestPayload {
  audience: ClinicalBriefAudience;
  geneSymbol: string;
  uniprotId: string;
  mutationRaw: string;
  failingDrug: string;
  mode: 'af3_poc' | 'live_lookup';
  qcStatus: {
    label: string;
    plddt: number | null;
    iptm: number | null;
    stericClashDetected: boolean;
    stericClashDistanceA: number | null;
    sequenceMismatchNote?: string | null;
  };
  af3Context?: {
    activeStateLabel: string;
    activeStateKey: Af3StateKey;
    activePtm: number;
    activeIptm: number | null;
    activeInterfacePaeMinA: number | null;
    activeRes790Plddt: number;
    activeMeanPlddt: number;
    activeBuriedSasaA2: number;
    activePocketVolumeA3: number;
    activeWaters: number;
    activeDrugDistA: number | null;
    wtDrugDistA: number;
    mutDrugDistA: number;
    wtBuriedSasaA2: number;
    mutBuriedSasaA2: number;
    wtPocketVolumeA3: number;
    mutPocketVolumeA3: number;
    wtRes790Plddt: number;
    mutRes790Plddt: number;
    mutGlobalIptm: number;
    newlyCrowdedNeighbors: Array<{
      residue: string;
      uniprot_pos: number;
      min_dist_A: number;
      state: string;
    }>;
    activeNeighbors5A: Array<{
      residue: string;
      uniprot_pos: number;
      min_dist_A: number;
      isNewMutantContact?: boolean;
    }>;
  };
  biophysicsContext?: {
    blosum62: number;
    blosumInterpretation: string;
    wtCharge: number;
    mutCharge: number;
    chargeDelta: number;
    chargeSummary: string;
    wtHydrophobicity: number;
    mutHydrophobicity: number;
    hydrophobicityDelta: number;
    hydrophobicitySummary: string;
    wtVolume: number;
    mutVolume: number;
    volumeDelta: number;
    volumeSummary: string;
    mutationPlddt: number | null;
    neighbors5A: Array<{
      resName: string;
      resSeq: number;
      chainId: string;
      minDistance: number;
      closestAtomTarget: string;
      closestAtomNeighbor: string;
      propertyClass: string;
    }>;
  };
  alphaMissenseContext?: {
    variant: string;
    variantScore: number | null;
    variantClass: string | null;
    positionMeanScore: number | null;
    positionMeanClass: string | null;
    likelyPathogenicCount: number;
    totalSubstitutionsAtPos: number;
  };
  trials: Array<{
    nctId: string;
    briefTitle: string;
    phases: string[];
    overallStatus: string;
  }>;
}

export interface ThreeDmolAtom {
  x: number;
  y: number;
  z: number;
  elem?: string;
  atom?: string;
  chain?: string;
  resi?: number;
  resn?: string;
  hetflag?: boolean;
  b?: number;
}

export interface ThreeDmolModel {
  selectedAtoms: (selector: Record<string, unknown>) => ThreeDmolAtom[];
}

export interface ThreeDmolViewer {
  clear: () => void;
  addModel: (data: string, format: string) => ThreeDmolModel;
  setStyle: (selector: Record<string, unknown>, style: Record<string, unknown>) => void;
  addStyle: (selector: Record<string, unknown>, style: Record<string, unknown>) => void;
  addSurface: (
    type: string | number,
    style: Record<string, unknown>,
    atomSelector?: Record<string, unknown>,
    allSelector?: Record<string, unknown>
  ) => unknown;
  removeAllSurfaces: () => void;
  addCylinder: (spec: Record<string, unknown>) => unknown;
  removeAllShapes: () => void;
  addLabel: (
    text: string,
    options: Record<string, unknown>,
    selector?: Record<string, unknown>
  ) => void;
  removeAllLabels: () => void;
  zoomTo: (selector?: Record<string, unknown>, animationDuration?: number) => void;
  getView?: () => number[];
  setView?: (view: number[]) => void;
  render: () => void;
  resize: () => void;
  spin: (enable: boolean | string) => void;
  pngURI: () => string;
}

declare global {
  interface Window {
    $3Dmol?: {
      SurfaceType?: {
        VDW: number | string;
        MS: number | string;
        SAS: number | string;
        SES: number | string;
      };
      createViewer: (
        element: HTMLElement,
        config?: Record<string, unknown>
      ) => ThreeDmolViewer;
    };
  }
}
