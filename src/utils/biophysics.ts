import {
  BiophysicsMetrics,
  NeighborResidue,
  ParsedMutation,
  PdbAtom,
} from '../types/oncoguard';

interface AminoAcidInfo {
  code1: string;
  code3: string;
  name: string;
  chargePh74: number;
  kyteDoolittle: number;
  volumeA3: number;
  propertyClass: string;
}

export const AMINO_ACIDS: Record<string, AminoAcidInfo> = {
  A: { code1: 'A', code3: 'ALA', name: 'Alanine', chargePh74: 0, kyteDoolittle: 1.8, volumeA3: 88.6, propertyClass: 'Hydrophobic' },
  R: { code1: 'R', code3: 'ARG', name: 'Arginine', chargePh74: 1, kyteDoolittle: -4.5, volumeA3: 173.4, propertyClass: 'Positively Charged' },
  N: { code1: 'N', code3: 'ASN', name: 'Asparagine', chargePh74: 0, kyteDoolittle: -3.5, volumeA3: 114.1, propertyClass: 'Polar Uncharged' },
  D: { code1: 'D', code3: 'ASP', name: 'Aspartate', chargePh74: -1, kyteDoolittle: -3.5, volumeA3: 111.1, propertyClass: 'Negatively Charged' },
  C: { code1: 'C', code3: 'CYS', name: 'Cysteine', chargePh74: 0, kyteDoolittle: 2.5, volumeA3: 108.5, propertyClass: 'Polar / Thiol' },
  Q: { code1: 'Q', code3: 'GLN', name: 'Glutamine', chargePh74: 0, kyteDoolittle: -3.5, volumeA3: 143.8, propertyClass: 'Polar Uncharged' },
  E: { code1: 'E', code3: 'GLU', name: 'Glutamate', chargePh74: -1, kyteDoolittle: -3.5, volumeA3: 138.4, propertyClass: 'Negatively Charged' },
  G: { code1: 'G', code3: 'GLY', name: 'Glycine', chargePh74: 0, kyteDoolittle: -0.4, volumeA3: 60.1, propertyClass: 'Special / Flexible' },
  H: { code1: 'H', code3: 'HIS', name: 'Histidine', chargePh74: 0.1, kyteDoolittle: -3.2, volumeA3: 153.2, propertyClass: 'Polar / Aromatic' },
  I: { code1: 'I', code3: 'ILE', name: 'Isoleucine', chargePh74: 0, kyteDoolittle: 4.5, volumeA3: 166.7, propertyClass: 'Hydrophobic' },
  L: { code1: 'L', code3: 'LEU', name: 'Leucine', chargePh74: 0, kyteDoolittle: 3.8, volumeA3: 166.7, propertyClass: 'Hydrophobic' },
  K: { code1: 'K', code3: 'LYS', name: 'Lysine', chargePh74: 1, kyteDoolittle: -3.9, volumeA3: 168.6, propertyClass: 'Positively Charged' },
  M: { code1: 'M', code3: 'MET', name: 'Methionine', chargePh74: 0, kyteDoolittle: 1.9, volumeA3: 162.9, propertyClass: 'Hydrophobic' },
  F: { code1: 'F', code3: 'PHE', name: 'Phenylalanine', chargePh74: 0, kyteDoolittle: 2.8, volumeA3: 189.9, propertyClass: 'Aromatic Hydrophobic' },
  P: { code1: 'P', code3: 'PRO', name: 'Proline', chargePh74: 0, kyteDoolittle: -1.6, volumeA3: 112.7, propertyClass: 'Special / Rigid' },
  S: { code1: 'S', code3: 'SER', name: 'Serine', chargePh74: 0, kyteDoolittle: -0.8, volumeA3: 89.0, propertyClass: 'Polar Uncharged' },
  T: { code1: 'T', code3: 'THR', name: 'Threonine', chargePh74: 0, kyteDoolittle: -0.7, volumeA3: 116.1, propertyClass: 'Polar Uncharged' },
  W: { code1: 'W', code3: 'TRP', name: 'Tryptophan', chargePh74: 0, kyteDoolittle: -0.9, volumeA3: 227.8, propertyClass: 'Aromatic Hydrophobic' },
  Y: { code1: 'Y', code3: 'TYR', name: 'Tyrosine', chargePh74: 0, kyteDoolittle: -1.3, volumeA3: 193.6, propertyClass: 'Aromatic Polar' },
  V: { code1: 'V', code3: 'VAL', name: 'Valine', chargePh74: 0, kyteDoolittle: 4.2, volumeA3: 140.0, propertyClass: 'Hydrophobic' },
};

const CODE3_TO_CODE1: Record<string, string> = Object.values(AMINO_ACIDS).reduce(
  (acc, aa) => {
    acc[aa.code3] = aa.code1;
    return acc;
  },
  {} as Record<string, string>
);

// Standard NCBI BLOSUM62 substitution matrix
const BLOSUM62_ORDER = [
  'A', 'R', 'N', 'D', 'C', 'Q', 'E', 'G', 'H', 'I',
  'L', 'K', 'M', 'F', 'P', 'S', 'T', 'W', 'Y', 'V',
] as const;

const BLOSUM62_ROWS: Record<string, number[]> = {
  A: [ 4,-1,-2,-2, 0,-1,-1, 0,-2,-1,-1,-1,-1,-2,-1, 1, 0,-3,-2, 0],
  R: [-1, 5, 0,-2,-3, 1, 0,-2, 0,-3,-2, 2,-1,-3,-2,-1,-1,-3,-2,-3],
  N: [-2, 0, 6, 1,-3, 0, 0, 0, 1,-3,-3, 0,-2,-3,-2, 1, 0,-4,-2,-3],
  D: [-2,-2, 1, 6,-3, 0, 2,-1,-1,-3,-4,-1,-3,-3,-1, 0,-1,-4,-3,-3],
  C: [ 0,-3,-3,-3, 9,-3,-4,-3,-3,-1,-1,-3,-1,-2,-3,-1,-1,-2,-2,-1],
  Q: [-1, 1, 0, 0,-3, 5, 2,-2, 0,-3,-2, 1, 0,-3,-1, 0,-1,-2,-1,-2],
  E: [-1, 0, 0, 2,-4, 2, 5,-2, 0,-3,-3, 1,-2,-3,-1, 0,-1,-3,-2,-2],
  G: [ 0,-2, 0,-1,-3,-2,-2, 6,-2,-4,-4,-2,-3,-3,-2, 0,-2,-2,-3,-3],
  H: [-2, 0, 1,-1,-3, 0, 0,-2, 8,-3,-3,-1,-2,-1,-2,-1,-2,-2, 2,-3],
  I: [-1,-3,-3,-3,-1,-3,-3,-4,-3, 4, 2,-3, 1, 0,-3,-2,-1,-3,-1, 3],
  L: [-1,-2,-3,-4,-1,-2,-3,-4,-3, 2, 4,-2, 2, 0,-3,-2,-1,-2,-1, 1],
  K: [-1, 2, 0,-1,-3, 1, 1,-2,-1,-3,-2, 5,-1,-3,-1, 0,-1,-3,-2,-2],
  M: [-1,-1,-2,-3,-1, 0,-2,-3,-2, 1, 2,-1, 5, 0,-2,-1,-1,-1,-1, 1],
  F: [-2,-3,-3,-3,-2,-3,-3,-3,-1, 0, 0,-3, 0, 6,-4,-2,-2, 1, 3,-1],
  P: [-1,-2,-2,-1,-3,-1,-1,-2,-2,-3,-3,-1,-2,-4, 7,-1,-1,-4,-3,-2],
  S: [ 1,-1, 1, 0,-1, 0, 0, 0,-1,-2,-2, 0,-1,-2,-1, 4, 1,-3,-2,-2],
  T: [ 0,-1, 0,-1,-1,-1,-1,-2,-2,-1,-1,-1,-1,-2,-1, 1, 5,-2,-2, 0],
  W: [-3,-3,-4,-4,-2,-2,-3,-2,-2,-3,-2,-3,-1, 1,-4,-3,-2,11, 2,-3],
  Y: [-2,-2,-2,-3,-2,-1,-2,-3, 2,-1,-1,-2,-1, 3,-3,-2,-2, 2, 7,-1],
  V: [ 0,-3,-3,-3,-1,-2,-2,-3,-3, 3, 1,-2, 1,-1,-2,-2, 0,-3,-1, 4],
};

export function getBlosum62Score(wt: string, mut: string): number {
  const row = BLOSUM62_ROWS[wt];
  const colIdx = BLOSUM62_ORDER.indexOf(mut as (typeof BLOSUM62_ORDER)[number]);
  if (!row || colIdx === -1) return 0;
  return row[colIdx];
}

export function parseMutation(input: string): ParsedMutation | null {
  const cleaned = input.trim().toUpperCase().replace(/^P\./, '');
  const match = cleaned.match(/^([ACDEFGHIKLMNPQRSTVWY])(\d+)([ACDEFGHIKLMNPQRSTVWY])$/);
  if (!match) return null;
  return {
    raw: cleaned,
    wt: match[1],
    pos: parseInt(match[2], 10),
    mut: match[3],
  };
}

export function parsePdbAtoms(pdbText: string): PdbAtom[] {
  const lines = pdbText.split(/\r?\n/);
  const atoms: PdbAtom[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('ATOM  ')) continue;

    const serial = parseInt(line.slice(6, 11).trim(), 10);
    const name = line.slice(12, 16).trim();
    const resName = line.slice(17, 20).trim();
    const chainId = line.slice(21, 22).trim() || 'A';
    const resSeq = parseInt(line.slice(22, 26).trim(), 10);
    const x = parseFloat(line.slice(30, 38).trim());
    const y = parseFloat(line.slice(38, 46).trim());
    const z = parseFloat(line.slice(46, 54).trim());
    const bFactor = parseFloat(line.slice(60, 66).trim());
    const element = (line.slice(76, 78).trim() || name.charAt(0)).toUpperCase();

    if (
      Number.isNaN(resSeq) ||
      Number.isNaN(x) ||
      Number.isNaN(y) ||
      Number.isNaN(z)
    ) {
      continue;
    }

    atoms.push({
      serial: Number.isNaN(serial) ? atoms.length + 1 : serial,
      name,
      resName,
      chainId,
      resSeq,
      x,
      y,
      z,
      bFactor: Number.isNaN(bFactor) ? 0 : bFactor,
      element,
    });
  }

  return atoms;
}

export function computeBiophysicsFromPdb(
  pdbText: string,
  parsedMutation: ParsedMutation,
  radiusAngstrom = 5.0
): BiophysicsMetrics {
  const wtInfo = AMINO_ACIDS[parsedMutation.wt];
  const mutInfo = AMINO_ACIDS[parsedMutation.mut];

  const blosum62 = getBlosum62Score(parsedMutation.wt, parsedMutation.mut);
  const blosumInterpretation =
    blosum62 >= 2
      ? 'Conservative substitution'
      : blosum62 >= 0
        ? 'Neutral / Mildly conservative'
        : blosum62 >= -2
          ? 'Non-conservative substitution'
          : 'Radical physicochemical shift';

  const chargeDelta = Number((mutInfo.chargePh74 - wtInfo.chargePh74).toFixed(2));
  const chargeSummary =
    chargeDelta === 0
      ? 'No net formal charge shift'
      : chargeDelta > 0
        ? `+${chargeDelta} formal charge gain`
        : `${chargeDelta} formal charge loss`;

  const hydrophobicityDelta = Number(
    (mutInfo.kyteDoolittle - wtInfo.kyteDoolittle).toFixed(2)
  );
  const hydrophobicitySummary =
    Math.abs(hydrophobicityDelta) < 0.3
      ? 'Minimal hydropathy shift'
      : hydrophobicityDelta > 0
        ? 'Increased hydrophobicity'
        : 'Increased polarity / hydrophilicity';

  const volumeDelta = Number((mutInfo.volumeA3 - wtInfo.volumeA3).toFixed(1));
  const volumeSummary =
    Math.abs(volumeDelta) < 8
      ? 'Comparable steric footprint'
      : volumeDelta > 0
        ? `Bulkier side chain (+${volumeDelta} Å³)`
        : `Smaller side chain (${volumeDelta} Å³)`;

  const atoms = parsePdbAtoms(pdbText);
  const targetAtoms = atoms.filter(
    (a) => a.resSeq === parsedMutation.pos && a.element !== 'H'
  );

  if (targetAtoms.length === 0) {
    return {
      wtCode1: wtInfo.code1,
      wtCode3: wtInfo.code3,
      mutCode1: mutInfo.code1,
      mutCode3: mutInfo.code3,
      position: parsedMutation.pos,
      blosum62,
      blosumInterpretation,
      wtCharge: wtInfo.chargePh74,
      mutCharge: mutInfo.chargePh74,
      chargeDelta,
      chargeSummary,
      wtHydrophobicity: wtInfo.kyteDoolittle,
      mutHydrophobicity: mutInfo.kyteDoolittle,
      hydrophobicityDelta,
      hydrophobicitySummary,
      wtVolume: wtInfo.volumeA3,
      mutVolume: mutInfo.volumeA3,
      volumeDelta,
      volumeSummary,
      pdbResidueFound: false,
      pdbResidueName: null,
      pdbResidueMismatch: false,
      mutationPlddt: null,
      mutationPlddtCa: null,
      neighbors5A: [],
    };
  }

  const pdbResName = targetAtoms[0].resName;
  const pdbCode1 = CODE3_TO_CODE1[pdbResName] || '?';
  const pdbResidueMismatch = pdbCode1 !== '?' && pdbCode1 !== parsedMutation.wt;

  const caAtom = targetAtoms.find((a) => a.name === 'CA');
  const meanPlddt =
    targetAtoms.reduce((sum, a) => sum + a.bFactor, 0) / targetAtoms.length;
  const mutationPlddt = Number((caAtom ? caAtom.bFactor : meanPlddt).toFixed(2));
  const mutationPlddtCa = caAtom ? Number(caAtom.bFactor.toFixed(2)) : null;

  // Group all other heavy atoms by residue key (chain + resSeq)
  const residueGroups = new Map<string, PdbAtom[]>();
  const radiusSq = radiusAngstrom * radiusAngstrom;

  // Pre-compute bounding box of target residue for fast O(N) pruning before pairwise atom checks
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const ta of targetAtoms) {
    if (ta.x < minX) minX = ta.x;
    if (ta.x > maxX) maxX = ta.x;
    if (ta.y < minY) minY = ta.y;
    if (ta.y > maxY) maxY = ta.y;
    if (ta.z < minZ) minZ = ta.z;
    if (ta.z > maxZ) maxZ = ta.z;
  }

  for (const atom of atoms) {
    if (atom.resSeq === parsedMutation.pos || atom.element === 'H') continue;
    if (
      atom.x < minX - radiusAngstrom ||
      atom.x > maxX + radiusAngstrom ||
      atom.y < minY - radiusAngstrom ||
      atom.y > maxY + radiusAngstrom ||
      atom.z < minZ - radiusAngstrom ||
      atom.z > maxZ + radiusAngstrom
    ) {
      continue;
    }
    const key = `${atom.chainId}:${atom.resSeq}:${atom.resName}`;
    const list = residueGroups.get(key);
    if (list) {
      list.push(atom);
    } else {
      residueGroups.set(key, [atom]);
    }
  }

  const neighbors: NeighborResidue[] = [];

  for (const [, groupAtoms] of residueGroups) {
    let bestDistSq = Infinity;
    let bestTargetAtom = '';
    let bestNeighborAtom = '';

    for (const ta of targetAtoms) {
      for (const na of groupAtoms) {
        const dx = ta.x - na.x;
        const dy = ta.y - na.y;
        const dz = ta.z - na.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestTargetAtom = ta.name;
          bestNeighborAtom = na.name;
        }
      }
    }

    if (bestDistSq <= radiusSq) {
      const sample = groupAtoms[0];
      const code1 = CODE3_TO_CODE1[sample.resName] || '?';
      const aaMeta = AMINO_ACIDS[code1];
      const avgB =
        groupAtoms.reduce((s, a) => s + a.bFactor, 0) / groupAtoms.length;

      neighbors.push({
        resName: sample.resName,
        resCode1: code1,
        resSeq: sample.resSeq,
        chainId: sample.chainId,
        minDistance: Number(Math.sqrt(bestDistSq).toFixed(2)),
        closestAtomTarget: bestTargetAtom,
        closestAtomNeighbor: bestNeighborAtom,
        plddtMean: Number(avgB.toFixed(1)),
        propertyClass: aaMeta ? aaMeta.propertyClass : 'Residue',
      });
    }
  }

  neighbors.sort((a, b) => a.minDistance - b.minDistance);

  return {
    wtCode1: wtInfo.code1,
    wtCode3: wtInfo.code3,
    mutCode1: mutInfo.code1,
    mutCode3: mutInfo.code3,
    position: parsedMutation.pos,
    blosum62,
    blosumInterpretation,
    wtCharge: wtInfo.chargePh74,
    mutCharge: mutInfo.chargePh74,
    chargeDelta,
    chargeSummary,
    wtHydrophobicity: wtInfo.kyteDoolittle,
    mutHydrophobicity: mutInfo.kyteDoolittle,
    hydrophobicityDelta,
    hydrophobicitySummary,
    wtVolume: wtInfo.volumeA3,
    mutVolume: mutInfo.volumeA3,
    volumeDelta,
    volumeSummary,
    pdbResidueFound: true,
    pdbResidueName: pdbResName,
    pdbResidueMismatch,
    mutationPlddt,
    mutationPlddtCa,
    neighbors5A: neighbors,
  };
}
