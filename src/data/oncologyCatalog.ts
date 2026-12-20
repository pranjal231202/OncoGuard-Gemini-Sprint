export interface OncologyTargetItem {
  gene: string;
  uniprotId: string;
  proteinName: string;
  commonMutations: string[];
  commonDrugs: string[];
  hasPrecomputedAf3?: boolean;
  af3Mutations?: string[];
  isCuratedBenchmark?: boolean;
}

export interface AutocompleteTargetOption {
  gene: string;
  uniprotId: string;
  proteinName: string;
  hasPrecomputedAf3: boolean;
  source: 'curated' | 'uniprot';
  commonMutations: string[];
  commonDrugs: string[];
}

export interface StructureLibraryEntry {
  id: string;
  category: 'af3' | 'curated';
  title: string;
  gene: string;
  uniprotId: string;
  mutation: string;
  drug: string;
  badge: string;
  summary: string;
  hasPrecomputedAf3: boolean;
}

export const CURATED_ONCOLOGY_TARGETS: OncologyTargetItem[] = [
  {
    gene: 'EGFR',
    uniprotId: 'P00533',
    proteinName: 'Epidermal growth factor receptor',
    commonMutations: ['T790M', 'L858R', 'C797S', 'G719S', 'L861Q'],
    commonDrugs: ['Erlotinib', 'Gefitinib', 'Osimertinib', 'Afatinib'],
    hasPrecomputedAf3: true,
    af3Mutations: ['T790M'],
    isCuratedBenchmark: true,
  },
  {
    gene: 'ABL1',
    uniprotId: 'P00519',
    proteinName: 'Tyrosine-protein kinase ABL1',
    commonMutations: ['T315I', 'Y253H', 'E255K', 'F317L'],
    commonDrugs: ['Imatinib', 'Dasatinib', 'Nilotinib', 'Ponatinib', 'Asciminib'],
    isCuratedBenchmark: true,
  },
  {
    gene: 'BRAF',
    uniprotId: 'P15056',
    proteinName: 'Serine/threonine-protein kinase B-raf',
    commonMutations: ['V600E', 'V600K', 'K601E', 'G469A'],
    commonDrugs: ['Vemurafenib', 'Dabrafenib', 'Encorafenib'],
  },
  {
    gene: 'ALK',
    uniprotId: 'Q9UM73',
    proteinName: 'ALK tyrosine kinase receptor',
    commonMutations: ['G1202R', 'L1196M', 'C1156Y', 'I1171N', 'F1174L'],
    commonDrugs: ['Crizotinib', 'Alectinib', 'Brigatinib', 'Lorlatinib'],
  },
  {
    gene: 'KRAS',
    uniprotId: 'P01116',
    proteinName: 'GTPase KRas',
    commonMutations: ['G12C', 'G12D', 'G12V', 'G13D', 'Q61H'],
    commonDrugs: ['Sotorasib', 'Adagrasib'],
  },
  {
    gene: 'TP53',
    uniprotId: 'P04637',
    proteinName: 'Cellular tumor antigen p53',
    commonMutations: ['R175H', 'R248Q', 'R273H', 'Y220C', 'G245S'],
    commonDrugs: ['Standard Therapy', 'Eprenetapopt', 'Rezatapopt'],
  },
  {
    gene: 'PIK3CA',
    uniprotId: 'P42336',
    proteinName: 'Phosphatidylinositol 4,5-bisphosphate 3-kinase catalytic subunit alpha',
    commonMutations: ['H1047R', 'E545K', 'E542K', 'N345K'],
    commonDrugs: ['Alpelisib', 'Inavolisib', 'Capivasertib'],
  },
  {
    gene: 'ERBB2',
    uniprotId: 'P04626',
    proteinName: 'Receptor tyrosine-protein kinase erbB-2 (HER2)',
    commonMutations: ['S310F', 'L755S', 'V777L', 'T798I'],
    commonDrugs: ['Trastuzumab', 'Tucatinib', 'Lapatinib', 'Neratinib'],
  },
  {
    gene: 'MET',
    uniprotId: 'P08581',
    proteinName: 'Hepatocyte growth factor receptor',
    commonMutations: ['D1228N', 'Y1230C', 'M1250T', 'D1228H'],
    commonDrugs: ['Capmatinib', 'Tepotinib', 'Crizotinib', 'Cabozantinib'],
  },
  {
    gene: 'RET',
    uniprotId: 'P07949',
    proteinName: 'Proto-oncogene tyrosine-protein kinase receptor Ret',
    commonMutations: ['M918T', 'V804M', 'G810R', 'G810S'],
    commonDrugs: ['Selpercatinib', 'Pralsetinib', 'Cabozantinib'],
  },
  {
    gene: 'ROS1',
    uniprotId: 'P08922',
    proteinName: 'Proto-oncogene tyrosine-protein kinase ROS',
    commonMutations: ['G2032R', 'D2033N', 'L2026M', 'S1986F'],
    commonDrugs: ['Crizotinib', 'Entrectinib', 'Repotrectinib'],
  },
  {
    gene: 'BTK',
    uniprotId: 'Q06187',
    proteinName: 'Tyrosine-protein kinase BTK',
    commonMutations: ['C481S', 'L528W', 'T474I', 'C481R'],
    commonDrugs: ['Ibrutinib', 'Acalabrutinib', 'Zanubrutinib', 'Pirtobrutinib'],
  },
  {
    gene: 'KIT',
    uniprotId: 'P10721',
    proteinName: 'Mast/stem cell growth factor receptor Kit',
    commonMutations: ['D816V', 'T670I', 'V654A', 'D816H'],
    commonDrugs: ['Imatinib', 'Sunitinib', 'Regorafenib', 'Avapritinib'],
  },
  {
    gene: 'FLT3',
    uniprotId: 'P36888',
    proteinName: 'Receptor-type tyrosine-protein kinase FLT3',
    commonMutations: ['D835Y', 'D835V', 'F691L'],
    commonDrugs: ['Midostaurin', 'Gilteritinib', 'Quizartinib'],
  },
  {
    gene: 'JAK2',
    uniprotId: 'O60674',
    proteinName: 'Tyrosine-protein kinase JAK2',
    commonMutations: ['V617F', 'R683G', 'Y931C'],
    commonDrugs: ['Ruxolitinib', 'Fedratinib', 'Pacritinib'],
  },
  {
    gene: 'IDH1',
    uniprotId: 'O75874',
    proteinName: 'Isocitrate dehydrogenase [NADP] cytoplasmic',
    commonMutations: ['R132H', 'R132C', 'R132G', 'S280F'],
    commonDrugs: ['Ivosidenib', 'Vorasidenib', 'Olutasidenib'],
  },
  {
    gene: 'ESR1',
    uniprotId: 'P03372',
    proteinName: 'Estrogen receptor',
    commonMutations: ['Y537S', 'D538G', 'E380Q', 'Y537N'],
    commonDrugs: ['Fulvestrant', 'Elacestrant', 'Letrozole', 'Tamoxifen'],
  },
  {
    gene: 'BRCA1',
    uniprotId: 'P38398',
    proteinName: 'Breast cancer type 1 susceptibility protein',
    commonMutations: ['C61G', 'R1699W', 'M1775R', 'A1708E'],
    commonDrugs: ['Olaparib', 'Talazoparib', 'Niraparib'],
  },
  {
    gene: 'BRCA2',
    uniprotId: 'P51587',
    proteinName: 'Breast cancer type 2 susceptibility protein',
    commonMutations: ['D2723H', 'R3052W', 'G2748D'],
    commonDrugs: ['Olaparib', 'Talazoparib', 'Rucaparib'],
  },
  {
    gene: 'FGFR2',
    uniprotId: 'P21802',
    proteinName: 'Fibroblast growth factor receptor 2',
    commonMutations: ['N549H', 'V564F', 'S252W', 'K659E'],
    commonDrugs: ['Pemigatinib', 'Futibatinib', 'Infigratinib'],
  },
  {
    gene: 'NTRK1',
    uniprotId: 'P04629',
    proteinName: 'High affinity nerve growth factor receptor (TRKA)',
    commonMutations: ['G595R', 'G667C', 'F589L'],
    commonDrugs: ['Larotrectinib', 'Entrectinib', 'Repotrectinib'],
  },
];

export const STRUCTURE_LIBRARY_ITEMS: StructureLibraryEntry[] = [
  // Built-in AF3 Drug-Bound Complexes / Gatekeeper Benchmarks
  {
    id: 'lib-egfr-t790m',
    category: 'af3',
    title: 'EGFR T790M + Erlotinib',
    gene: 'EGFR',
    uniprotId: 'P00533',
    mutation: 'T790M',
    drug: 'Erlotinib',
    badge: 'AF3 4-State Complex',
    summary: 'Pre-computed 4-state AF3 drug-clash audit (1.60 Å clash, -19.0% buried SASA).',
    hasPrecomputedAf3: true,
  },
  {
    id: 'lib-abl1-t315i',
    category: 'af3',
    title: 'ABL1 T315I + Imatinib',
    gene: 'ABL1',
    uniprotId: 'P00519',
    mutation: 'T315I',
    drug: 'Imatinib',
    badge: 'Gatekeeper Benchmark',
    summary: 'Gatekeeper H-bond loss and hydrophobic clash benchmark (AlphaFold DB + AlphaMissense).',
    hasPrecomputedAf3: false,
  },
  // Curated Oncology Targets (Live AF2 + AlphaMissense)
  {
    id: 'lib-braf-v600e',
    category: 'curated',
    title: 'BRAF V600E + Vemurafenib',
    gene: 'BRAF',
    uniprotId: 'P15056',
    mutation: 'V600E',
    drug: 'Vemurafenib',
    badge: 'Live AF2 + AM',
    summary: 'Canonical kinase activation-loop driver in melanoma and NSCLC.',
    hasPrecomputedAf3: false,
  },
  {
    id: 'lib-alk-g1202r',
    category: 'curated',
    title: 'ALK G1202R + Crizotinib',
    gene: 'ALK',
    uniprotId: 'Q9UM73',
    mutation: 'G1202R',
    drug: 'Crizotinib',
    badge: 'Live AF2 + AM',
    summary: 'Solvent-front arginine substitution causing broad first/second-gen TKI steric resistance.',
    hasPrecomputedAf3: false,
  },
  {
    id: 'lib-kras-g12c',
    category: 'curated',
    title: 'KRAS G12C + Sotorasib',
    gene: 'KRAS',
    uniprotId: 'P01116',
    mutation: 'G12C',
    drug: 'Sotorasib',
    badge: 'Live AF2 + AM',
    summary: 'Switch-II covalent pocket target in solid tumors.',
    hasPrecomputedAf3: false,
  },
  {
    id: 'lib-tp53-r175h',
    category: 'curated',
    title: 'TP53 R175H',
    gene: 'TP53',
    uniprotId: 'P04637',
    mutation: 'R175H',
    drug: 'Standard Therapy',
    badge: 'Live AF2 + AM',
    summary: 'Zinc-coordinating structural destabilization hotspot in the DNA-binding domain.',
    hasPrecomputedAf3: false,
  },
  {
    id: 'lib-pik3ca-h1047r',
    category: 'curated',
    title: 'PIK3CA H1047R + Alpelisib',
    gene: 'PIK3CA',
    uniprotId: 'P42336',
    mutation: 'H1047R',
    drug: 'Alpelisib',
    badge: 'Live AF2 + AM',
    summary: 'Kinase-domain gain-of-function hotspot in HR+/HER2- breast cancer.',
    hasPrecomputedAf3: false,
  },
];

export function findCuratedTarget(geneOrUniProt: string): OncologyTargetItem | null {
  const q = geneOrUniProt.trim().toUpperCase();
  if (!q) return null;
  return (
    CURATED_ONCOLOGY_TARGETS.find(
      (item) => item.gene.toUpperCase() === q || item.uniprotId.toUpperCase() === q
    ) || null
  );
}

export function searchLocalOncologyCatalog(rawQuery: string): AutocompleteTargetOption[] {
  const q = rawQuery.trim().toUpperCase();

  const matches = q
    ? CURATED_ONCOLOGY_TARGETS.filter(
        (item) =>
          item.gene.toUpperCase().includes(q) ||
          item.uniprotId.toUpperCase().includes(q) ||
          item.proteinName.toUpperCase().includes(q)
      )
    : CURATED_ONCOLOGY_TARGETS.slice(0, 8);

  // Sort exact/prefix gene matches first
  matches.sort((a, b) => {
    if (!q) return 0;
    const aExact = a.gene.toUpperCase() === q || a.uniprotId.toUpperCase() === q ? 0 : 1;
    const bExact = b.gene.toUpperCase() === q || b.uniprotId.toUpperCase() === q ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    const aPrefix = a.gene.toUpperCase().startsWith(q) ? 0 : 1;
    const bPrefix = b.gene.toUpperCase().startsWith(q) ? 0 : 1;
    if (aPrefix !== bPrefix) return aPrefix - bPrefix;
    return a.gene.localeCompare(b.gene);
  });

  return matches.slice(0, 8).map((item) => ({
    gene: item.gene,
    uniprotId: item.uniprotId,
    proteinName: item.proteinName,
    hasPrecomputedAf3: Boolean(item.hasPrecomputedAf3),
    source: 'curated',
    commonMutations: item.commonMutations,
    commonDrugs: item.commonDrugs,
  }));
}

export async function fetchUniProtAutocomplete(
  rawQuery: string,
  signal?: AbortSignal
): Promise<AutocompleteTargetOption[]> {
  // Sanitize query to safe alphanumeric / hyphen characters for UniProt query syntax
  const clean = rawQuery.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (clean.length < 2) return [];

  const qEncoded = encodeURIComponent(clean);
  const url = `https://rest.uniprot.org/uniprotkb/search?query=(gene:${qEncoded}*+OR+protein_name:${qEncoded}*)+AND+organism_id:9606+AND+reviewed:true&fields=accession,gene_primary,protein_name&format=json&size=6`;

  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];

    const options: AutocompleteTargetOption[] = [];
    for (const row of results) {
      const accession =
        typeof row?.primaryAccession === 'string' ? row.primaryAccession.trim() : '';
      const gene =
        typeof row?.genes?.[0]?.geneName?.value === 'string'
          ? row.genes[0].geneName.value.trim()
          : accession;
      const proteinName =
        row?.proteinDescription?.recommendedName?.fullName?.value ||
        row?.proteinDescription?.submissionNames?.[0]?.fullName?.value ||
        'Reviewed human protein';

      if (!accession) continue;
      const curated = findCuratedTarget(accession) || findCuratedTarget(gene);

      options.push({
        gene: gene || accession,
        uniprotId: accession,
        proteinName: String(proteinName),
        hasPrecomputedAf3: Boolean(curated?.hasPrecomputedAf3),
        source: curated ? 'curated' : 'uniprot',
        commonMutations: curated?.commonMutations || [],
        commonDrugs: curated?.commonDrugs || [],
      });
    }

    return options;
  } catch {
    // Fail silently to local curated catalog if offline or rate-limited
    return [];
  }
}
