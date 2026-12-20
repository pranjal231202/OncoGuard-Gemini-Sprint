export type HistoryDataTier = 'AF3 Complex' | 'Live AF2';

export interface SessionHistoryItem {
  id: string;
  gene: string;
  uniprotId: string;
  mutation: string;
  drug: string;
  dataTier: HistoryDataTier;
  topMetricSummary: string;
  timestamp: string;
}

export const SESSION_HISTORY_STORAGE_KEY = 'oncoguard_history_v1';
const MAX_HISTORY_ITEMS = 20;

function buildDedupeKey(item: Pick<SessionHistoryItem, 'gene' | 'uniprotId' | 'mutation' | 'drug'>): string {
  const target = (item.uniprotId || item.gene).trim().toUpperCase();
  const mut = item.mutation.trim().toUpperCase();
  const drug = item.drug.trim().toUpperCase();
  return `${target}::${mut}::${drug}`;
}

export function loadSessionHistory(): SessionHistoryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SESSION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is SessionHistoryItem =>
          Boolean(entry) &&
          typeof entry === 'object' &&
          typeof entry.gene === 'string' &&
          typeof entry.mutation === 'string' &&
          typeof entry.timestamp === 'string'
      )
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function saveSessionHistoryItem(
  incoming: Omit<SessionHistoryItem, 'id' | 'timestamp'>
): SessionHistoryItem[] {
  const now = new Date().toISOString();
  const id = buildDedupeKey(incoming);
  const nextEntry: SessionHistoryItem = {
    id,
    gene: incoming.gene.trim().toUpperCase(),
    uniprotId: incoming.uniprotId.trim().toUpperCase(),
    mutation: incoming.mutation.trim().toUpperCase(),
    drug: incoming.drug.trim() || 'Targeted Inhibitor',
    dataTier: incoming.dataTier,
    topMetricSummary: incoming.topMetricSummary,
    timestamp: now,
  };

  const existing = loadSessionHistory();
  const deduped = existing.filter((item) => buildDedupeKey(item) !== id);
  const updated = [nextEntry, ...deduped].slice(0, MAX_HISTORY_ITEMS);

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SESSION_HISTORY_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota / sandboxed privacy restrictions
    }
  }

  return updated;
}

export function clearSessionHistory(): SessionHistoryItem[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(SESSION_HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return [];
}

export function formatRelativeTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
