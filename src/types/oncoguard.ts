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
  latestVersion?: number;
  sequenceStart?: number;
  sequenceEnd?: number;
}

export interface ClinicalTrialStudy {
  nctId: string;
  briefTitle: string;
  phases: string[];
  overallStatus: string;
  conditions: string[];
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
