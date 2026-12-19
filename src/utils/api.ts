import {
  AlphaFoldMetadata,
  ClinicalBriefRequestPayload,
  ClinicalBriefResult,
  ClinicalTrialStudy,
  NgsParseResult,
} from '../types/oncoguard';

const UNIPROT_ACCESSION_REGEX =
  /^([OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2})$/i;

export function looksLikeUniProtId(value: string): boolean {
  return UNIPROT_ACCESSION_REGEX.test(value.trim());
}

export async function resolveGeneOrUniProt(
  rawInput: string,
  signal?: AbortSignal
): Promise<{ uniprotId: string; resolvedGene?: string; resolvedProteinName?: string }> {
  const trimmed = rawInput.trim().toUpperCase();
  if (!trimmed) {
    throw new Error('Please enter a Gene symbol (e.g., EGFR) or UniProt ID (e.g., P00533).');
  }

  if (looksLikeUniProtId(trimmed)) {
    return { uniprotId: trimmed };
  }

  const query = encodeURIComponent(`gene_exact:${trimmed} AND organism_id:9606 AND reviewed:true`);
  const url = `https://rest.uniprot.org/uniprotkb/search?query=${query}&format=json&size=1`;

  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new Error(
      `Unable to reach UniProt to resolve gene "${trimmed}". Try entering a canonical UniProt ID directly (e.g., P00533).`
    );
  }

  if (!res.ok) {
    throw new Error(
      `UniProt gene lookup failed (${res.status}) for "${trimmed}". Try entering the UniProt ID directly.`
    );
  }

  const data = await res.json();
  const first = data?.results?.[0];
  if (!first?.primaryAccession) {
    throw new Error(
      `No reviewed human UniProt entry found for gene "${trimmed}". Check spelling or provide a UniProt accession (e.g., P00533).`
    );
  }

  const proteinName =
    first?.proteinDescription?.recommendedName?.fullName?.value ||
    first?.proteinDescription?.submissionNames?.[0]?.fullName?.value ||
    trimmed;

  const geneName = first?.genes?.[0]?.geneName?.value || trimmed;

  return {
    uniprotId: first.primaryAccession,
    resolvedGene: geneName,
    resolvedProteinName: proteinName,
  };
}

export async function fetchAlphaFoldStructure(
  uniprotId: string,
  signal?: AbortSignal
): Promise<{ metadata: AlphaFoldMetadata; pdbText: string }> {
  const cleanId = encodeURIComponent(uniprotId.trim().toUpperCase());
  const apiUrl = `https://alphafold.ebi.ac.uk/api/prediction/${cleanId}`;

  let metaRes: Response;
  try {
    metaRes = await fetch(apiUrl, { signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new Error(
      `Network error contacting AlphaFold Protein Structure Database for ${uniprotId}.`
    );
  }

  if (metaRes.status === 404) {
    throw new Error(
      `No AlphaFold prediction found for UniProt ID "${uniprotId}". Verify the accession is a canonical UniProt entry.`
    );
  }

  if (!metaRes.ok) {
    throw new Error(
      `AlphaFold API returned status ${metaRes.status} for ${uniprotId}.`
    );
  }

  const payload = await metaRes.json();
  const entry = Array.isArray(payload) ? payload[0] : payload;

  if (!entry || !entry.pdbUrl) {
    throw new Error(
      `AlphaFold API response for ${uniprotId} did not include a PDB structure URL.`
    );
  }

  const metadata: AlphaFoldMetadata = {
    uniprotId: entry.uniprotAccession || uniprotId.toUpperCase(),
    gene: entry.gene || uniprotId.toUpperCase(),
    proteinName: entry.uniprotDescription || 'Predicted Protein Structure',
    organism: entry.organismScientificName || 'Homo sapiens',
    pdbUrl: entry.pdbUrl,
    cifUrl: entry.cifUrl,
    plddtDocUrl: entry.plddtDocUrl,
    amAnnotationsUrl:
      typeof entry.amAnnotationsUrl === 'string' && entry.amAnnotationsUrl.trim().length > 0
        ? entry.amAnnotationsUrl.trim()
        : undefined,
    latestVersion: entry.latestVersion,
    sequenceStart: entry.sequenceStart,
    sequenceEnd: entry.sequenceEnd,
  };

  let pdbRes: Response;
  try {
    pdbRes = await fetch(entry.pdbUrl, { signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new Error(
      `Failed to download PDB coordinates from AlphaFold DB (${entry.pdbUrl}).`
    );
  }

  if (!pdbRes.ok) {
    throw new Error(
      `AlphaFold PDB coordinate download failed with status ${pdbRes.status}.`
    );
  }

  const pdbText = await pdbRes.text();
  if (!pdbText.includes('ATOM  ')) {
    throw new Error('Downloaded AlphaFold PDB file appears empty or malformed.');
  }

  return { metadata, pdbText };
}

export async function fetchRecruitingTrials(
  gene: string,
  mutation: string,
  signal?: AbortSignal
): Promise<ClinicalTrialStudy[]> {
  const cleanGene = gene.trim();
  const cleanMut = mutation.trim();
  const term = `${cleanGene} ${cleanMut}`.trim();
  const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(
    term
  )}&filter.overallStatus=RECRUITING&pageSize=5`;

  let res: Response;
  try {
    res = await fetch(url, { signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new Error('Unable to connect to ClinicalTrials.gov API v2.');
  }

  if (!res.ok) {
    throw new Error(`ClinicalTrials.gov API returned HTTP ${res.status}.`);
  }

  const data = await res.json();
  const studies = Array.isArray(data?.studies) ? data.studies : [];

  return studies.map((study: Record<string, any>) => {
    const protocol = study?.protocolSection || {};
    const idMod = protocol?.identificationModule || {};
    const statusMod = protocol?.statusModule || {};
    const designMod = protocol?.designModule || {};
    const condMod = protocol?.conditionsModule || {};

    return {
      nctId: idMod.nctId || 'Unknown',
      briefTitle: idMod.briefTitle || idMod.officialTitle || 'Untitled Clinical Trial',
      phases: Array.isArray(designMod.phases) ? designMod.phases : [],
      overallStatus: statusMod.overallStatus || 'RECRUITING',
      conditions: Array.isArray(condMod.conditions) ? condMod.conditions : [],
    };
  });
}

export class ClinicalBriefApiError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status: number, code: string, retryable: boolean) {
    super(message);
    this.name = 'ClinicalBriefApiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export async function requestClinicalBrief(
  payload: ClinicalBriefRequestPayload,
  signal?: AbortSignal
): Promise<ClinicalBriefResult> {
  let res: Response;
  try {
    res = await fetch('/api/clinical-brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ClinicalBriefApiError(
      'Unable to reach the OncoGuard Clinical Brief service. Check your connection and retry.',
      0,
      'NETWORK_ERROR',
      true
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : `Clinical Brief request failed with HTTP ${res.status}.`;
    const code = typeof data.code === 'string' ? data.code : `HTTP_${res.status}`;
    const retryable =
      typeof data.retryable === 'boolean'
        ? data.retryable
        : res.status === 429 || res.status === 503 || res.status >= 500;
    throw new ClinicalBriefApiError(message, res.status, code, retryable);
  }

  return data as unknown as ClinicalBriefResult;
}

export async function parseNgsReport(
  reportText: string,
  signal?: AbortSignal
): Promise<NgsParseResult> {
  let res: Response;
  try {
    res = await fetch('/api/parse-ngs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportText }),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ClinicalBriefApiError(
      'Unable to reach the OncoGuard NGS Auto-Triage service. Check your connection and retry.',
      0,
      'NETWORK_ERROR',
      true
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error.trim().length > 0
        ? data.error
        : `NGS report extraction failed with HTTP ${res.status}.`;
    const code = typeof data.code === 'string' ? data.code : `HTTP_${res.status}`;
    const retryable =
      typeof data.retryable === 'boolean'
        ? data.retryable
        : res.status === 429 || res.status === 503 || res.status >= 500;
    throw new ClinicalBriefApiError(message, res.status, code, retryable);
  }

  return data as unknown as NgsParseResult;
}


