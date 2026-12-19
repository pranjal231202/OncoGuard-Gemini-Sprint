import {
  AlphaMissenseClass,
  AlphaMissenseProteinData,
  AlphaMissenseSubstitution,
  AlphaMissenseVariantSummary,
  ParsedMutation,
} from '../types/oncoguard';

export const ALPHAMISSENSE_PATHOGENIC_CUTOFF = 0.564;
export const ALPHAMISSENSE_BENIGN_CUTOFF = 0.34;

export const ALPHAMISSENSE_TAKEAWAY =
  "AlphaMissense scores evolutionary pathogenicity (CC-BY-4.0 AlphaFold DB); OncoGuard's pocket audit adds drug-specific steric clash physics.";

// Canonical 20 amino acids in standard alphabetical order for compact 19-AA strips
const CANONICAL_AA_ORDER = [
  'A', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K', 'L',
  'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'Y',
];
const AA_RANK = new Map(CANONICAL_AA_ORDER.map((aa, idx) => [aa, idx]));

// In-memory cache keyed by canonical uppercase UniProt ID (e.g., "P00533")
const proteinCache = new Map<string, AlphaMissenseProteinData>();
const inFlightCache = new Map<string, Promise<AlphaMissenseProteinData>>();

export function classifyAlphaMissenseScore(score: number): AlphaMissenseClass {
  if (score > ALPHAMISSENSE_PATHOGENIC_CUTOFF) return 'likely_pathogenic';
  if (score >= ALPHAMISSENSE_BENIGN_CUTOFF) return 'ambiguous';
  return 'likely_benign';
}

export function formatAlphaMissenseClassLabel(
  cls: AlphaMissenseClass | null
): string | null {
  if (cls === 'likely_pathogenic') return 'Likely Pathogenic';
  if (cls === 'ambiguous') return 'Ambiguous';
  if (cls === 'likely_benign') return 'Likely Benign';
  return null;
}

export function getAlphaMissenseHexColor(score: number | undefined | null): string {
  if (score === undefined || score === null || !Number.isFinite(score)) {
    return '#94A3B8'; // Unscored neutral slate
  }
  if (score > ALPHAMISSENSE_PATHOGENIC_CUTOFF) {
    return score >= 0.85 ? '#BE123C' : '#E11D48'; // Crimson / Rose
  }
  if (score >= ALPHAMISSENSE_BENIGN_CUTOFF) {
    return '#D97706'; // Amber
  }
  return score <= 0.15 ? '#0369A1' : '#0284C7'; // Deep / Bright Teal-Blue
}

export function getAlphaMissense3DColor(score: number | undefined | null): string {
  if (score === undefined || score === null || !Number.isFinite(score)) {
    return '#94A3B8'; // Unscored neutral slate
  }
  if (score > ALPHAMISSENSE_PATHOGENIC_CUTOFF) {
    return '#DC2626'; // Crimson (> 0.564)
  }
  if (score >= ALPHAMISSENSE_BENIGN_CUTOFF) {
    return '#F59E0B'; // Amber (0.340 - 0.564)
  }
  return '#2563EB'; // Blue (< 0.340)
}

function isAllowedAlphaFoldUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'alphafold.ebi.ac.uk' ||
        parsed.hostname.endsWith('.ebi.ac.uk'))
    );
  } catch {
    return false;
  }
}

export function parseAlphaMissenseCsv(
  uniprotId: string,
  sourceUrl: string,
  csvText: string
): AlphaMissenseProteinData {
  const variantsByKey = new Map<string, AlphaMissenseSubstitution>();
  const substitutionsByPos = new Map<number, AlphaMissenseSubstitution[]>();
  const posSum = new Map<number, number>();
  const posCount = new Map<number, number>();

  const lines = csvText.split(/\r?\n/);
  let rowCount = 0;

  // Detect header column indices dynamically (default: protein_variant, am_pathogenicity, am_class)
  let variantCol = 0;
  let scoreCol = 1;
  let classCol = 2;
  let startIdx = 0;

  for (let i = 0; i < Math.min(lines.length, 5); i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.toLowerCase().includes('protein_variant')) {
      const headers = line.split(',').map((h) => h.trim().toLowerCase());
      const vIdx = headers.indexOf('protein_variant');
      const sIdx = headers.indexOf('am_pathogenicity');
      const cIdx = headers.indexOf('am_class');
      if (vIdx >= 0) variantCol = vIdx;
      if (sIdx >= 0) scoreCol = sIdx;
      if (cIdx >= 0) classCol = cIdx;
      startIdx = i + 1;
      break;
    }
  }

  for (let i = startIdx; i < lines.length; i++) {
    const rawLine = lines[i];
    if (!rawLine || rawLine.length < 5) continue;

    const parts = rawLine.split(',');
    if (parts.length < 2) continue;

    const variant = parts[variantCol]?.trim().toUpperCase();
    const score = Number.parseFloat(parts[scoreCol]?.trim() || '');
    const rawClass = (parts[classCol] || '').trim();

    if (!variant || variant.length < 3 || !Number.isFinite(score)) continue;

    const wt = variant.charAt(0);
    const mut = variant.charAt(variant.length - 1);
    const pos = Number.parseInt(variant.slice(1, -1), 10);
    if (!Number.isFinite(pos) || pos <= 0) continue;

    const classification = classifyAlphaMissenseScore(score);
    const entry: AlphaMissenseSubstitution = {
      wt,
      pos,
      mut,
      variant,
      score,
      classification,
      rawClass,
    };

    variantsByKey.set(variant, entry);

    let list = substitutionsByPos.get(pos);
    if (!list) {
      list = [];
      substitutionsByPos.set(pos, list);
    }
    list.push(entry);

    posSum.set(pos, (posSum.get(pos) || 0) + score);
    posCount.set(pos, (posCount.get(pos) || 0) + 1);
    rowCount += 1;
  }

  const meanScoreByPos = new Map<number, number>();
  for (const [pos, sum] of posSum.entries()) {
    const count = posCount.get(pos) || 1;
    meanScoreByPos.set(pos, sum / count);
  }

  // Sort each residue's 19 substitutions in canonical AA alphabetical order
  for (const list of substitutionsByPos.values()) {
    list.sort((a, b) => (AA_RANK.get(a.mut) ?? 99) - (AA_RANK.get(b.mut) ?? 99));
  }

  return {
    uniprotId: uniprotId.toUpperCase(),
    sourceUrl,
    rowCount,
    variantsByKey,
    substitutionsByPos,
    meanScoreByPos,
  };
}

export async function fetchAlphaMissenseData(
  uniprotId: string,
  amAnnotationsUrl?: string,
  signal?: AbortSignal
): Promise<AlphaMissenseProteinData> {
  const canonicalId = uniprotId.trim().toUpperCase();
  if (!canonicalId) {
    throw new Error('Missing UniProt ID for AlphaMissense lookup.');
  }

  const cached = proteinCache.get(canonicalId);
  if (cached) {
    return cached;
  }

  const existingInFlight = inFlightCache.get(canonicalId);
  if (existingInFlight) {
    return existingInFlight;
  }

  const task = (async () => {
    let csvUrl = amAnnotationsUrl?.trim();

    // If URL wasn't already supplied from metadata, query AlphaFold DB prediction API
    if (!csvUrl) {
      const apiUrl = `https://alphafold.ebi.ac.uk/api/prediction/${encodeURIComponent(
        canonicalId
      )}`;
      const metaRes = await fetch(apiUrl, { signal });
      if (!metaRes.ok) {
        throw new Error(`AlphaFold DB metadata returned HTTP ${metaRes.status}.`);
      }
      const payload = await metaRes.json();
      const entry = Array.isArray(payload) ? payload[0] : payload;
      csvUrl =
        typeof entry?.amAnnotationsUrl === 'string'
          ? entry.amAnnotationsUrl.trim()
          : '';
    }

    if (!csvUrl || !isAllowedAlphaFoldUrl(csvUrl)) {
      throw new Error(
        `AlphaMissense annotations are not published on AlphaFold DB for ${canonicalId}.`
      );
    }

    const csvRes = await fetch(csvUrl, { signal });
    if (!csvRes.ok) {
      throw new Error(
        `AlphaMissense CSV download failed with HTTP ${csvRes.status}.`
      );
    }

    const csvText = await csvRes.text();
    if (!csvText.includes('protein_variant') && !csvText.includes(',')) {
      throw new Error('AlphaMissense response did not contain valid CSV rows.');
    }

    const parsed = parseAlphaMissenseCsv(canonicalId, csvUrl, csvText);
    if (parsed.rowCount === 0) {
      throw new Error('AlphaMissense CSV contained zero parsed variant rows.');
    }

    proteinCache.set(canonicalId, parsed);
    return parsed;
  })();

  inFlightCache.set(canonicalId, task);
  try {
    return await task;
  } finally {
    inFlightCache.delete(canonicalId);
  }
}

export function extractAlphaMissenseSummary(
  proteinData: AlphaMissenseProteinData | null,
  parsedMutation: ParsedMutation | null
): AlphaMissenseVariantSummary | null {
  if (!proteinData || !parsedMutation) return null;

  const { wt, pos, mut, raw } = parsedMutation;
  const positionSubs = proteinData.substitutionsByPos.get(pos) ?? [];
  const exactMatch =
    proteinData.variantsByKey.get(raw.toUpperCase()) ??
    positionSubs.find((s) => s.mut === mut) ??
    null;

  const positionMeanScore = proteinData.meanScoreByPos.get(pos) ?? null;
  const positionMeanClass =
    positionMeanScore !== null
      ? classifyAlphaMissenseScore(positionMeanScore)
      : null;

  let likelyPathogenicCount = 0;
  let ambiguousCount = 0;
  let likelyBenignCount = 0;
  for (const sub of positionSubs) {
    if (sub.classification === 'likely_pathogenic') likelyPathogenicCount += 1;
    else if (sub.classification === 'ambiguous') ambiguousCount += 1;
    else likelyBenignCount += 1;
  }

  return {
    uniprotId: proteinData.uniprotId,
    variant: exactMatch?.variant || raw,
    wt: exactMatch?.wt || wt,
    pos,
    mut,
    score: exactMatch ? exactMatch.score : null,
    classification: exactMatch ? exactMatch.classification : null,
    classificationLabel: exactMatch
      ? formatAlphaMissenseClassLabel(exactMatch.classification)
      : null,
    rawClass: exactMatch ? exactMatch.rawClass : null,
    positionMeanScore,
    positionMeanClass,
    positionMeanClassLabel: formatAlphaMissenseClassLabel(positionMeanClass),
    likelyPathogenicCount,
    ambiguousCount,
    likelyBenignCount,
    positionSubstitutions: positionSubs,
    sourceUrl: proteinData.sourceUrl,
  };
}
