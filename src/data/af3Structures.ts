import { Af3StateKey } from '../types/oncoguard';

const AF3_CIF_LOADERS: Record<Af3StateKey, () => Promise<{ default: string }>> = {
  EGFR_WT_apo: () => import('../structures/EGFR_WT_apo.cif?raw'),
  EGFR_WT_AQ4: () => import('../structures/EGFR_WT_AQ4.cif?raw'),
  EGFR_T790M_apo: () => import('../structures/EGFR_T790M_apo.cif?raw'),
  EGFR_T790M_AQ4: () => import('../structures/EGFR_T790M_AQ4.cif?raw'),
};

export async function loadAf3CifAsset(stateKey: Af3StateKey): Promise<string> {
  const loader = AF3_CIF_LOADERS[stateKey];
  if (loader) {
    const mod = await loader();
    if (mod?.default && mod.default.includes('_atom_site.')) {
      return mod.default;
    }
  }

  // Fallback to static public/structures/{stateKey}.cif fetch if needed
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const url = `${normalizedBase}structures/${stateKey}.cif`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} (${res.statusText || 'Fetch failed'}) for ${url}`);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  const text = await res.text();
  if (
    ct.includes('text/html') ||
    text.trimStart().toLowerCase().startsWith('<!doctype') ||
    text.trimStart().toLowerCase().startsWith('<html')
  ) {
    throw new Error(`Server returned HTML instead of mmCIF at ${url}`);
  }
  if (!text.includes('_atom_site.')) {
    throw new Error(`Missing _atom_site coordinates in ${url}`);
  }
  return text;
}
