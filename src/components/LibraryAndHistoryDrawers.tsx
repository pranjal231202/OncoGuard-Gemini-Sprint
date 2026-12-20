import React, { useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Lock,
  Trash2,
  X,
} from 'lucide-react';
import {
  STRUCTURE_LIBRARY_ITEMS,
  StructureLibraryEntry,
} from '../data/oncologyCatalog';
import {
  formatRelativeTimestamp,
  SessionHistoryItem,
} from '../utils/sessionHistory';

/* ============================================================================
 * 1. STRUCTURE LIBRARY SLIDE-OVER DRAWER
 * ========================================================================== */

interface StructureLibraryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEntry: (entry: StructureLibraryEntry) => void;
  activeGene: string;
  activeMutation: string;
}

export const StructureLibraryDrawer: React.FC<StructureLibraryDrawerProps> = ({
  isOpen,
  onClose,
  onSelectEntry,
  activeGene,
  activeMutation,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const af3Items = STRUCTURE_LIBRARY_ITEMS.filter((i) => i.category === 'af3');
  const curatedItems = STRUCTURE_LIBRARY_ITEMS.filter((i) => i.category === 'curated');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="structure-library-title"
      className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#F8FAFC] h-full border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Solid Deep Navy Header */}
        <div className="bg-[#091D40] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 border border-white/15 shrink-0 mt-0.5">
              <BookOpen className="w-4 h-4 text-white" />
            </span>
            <div>
              <h2
                id="structure-library-title"
                className="text-[16px] font-semibold text-white"
              >
                Structure Library
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                Select any validated oncology complex or curated driver to launch an audit.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Structure Library"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Section 1: Built-in AF3 Drug-Bound Complexes */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Built-in AF3 Drug-Bound Complexes
              </h3>
              <span className="font-mono text-[11px] text-[#64748B]">
                {af3Items.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {af3Items.map((entry) => {
                const isCurrent =
                  activeGene.toUpperCase() === entry.gene.toUpperCase() &&
                  activeMutation.toUpperCase() === entry.mutation.toUpperCase();
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onSelectEntry(entry);
                      onClose();
                    }}
                    className={`w-full text-left rounded-xl border bg-white p-4 transition-colors cursor-pointer group ${
                      isCurrent
                        ? 'border-[#091D40] ring-1 ring-[#091D40]/15'
                        : 'border-slate-200 hover:border-[#091D40]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A] group-hover:text-[#091D40]">
                          {entry.title}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[#475569] tabular-nums">
                          {entry.uniprotId} · {entry.mutation}
                        </div>
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap ${
                          entry.hasPrecomputedAf3
                            ? 'bg-[#091D40] text-white'
                            : 'bg-slate-100 border border-slate-200 text-[#091D40]'
                        }`}
                      >
                        {entry.badge}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#475569] leading-relaxed">
                      {entry.summary}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-[#091D40]">
                      <span>{isCurrent ? 'Currently loaded' : 'Load structure'}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: Curated Oncology Targets (Live AF2 + AlphaMissense) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Curated Oncology Targets (Live AF2 + AlphaMissense)
              </h3>
              <span className="font-mono text-[11px] text-[#64748B]">
                {curatedItems.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {curatedItems.map((entry) => {
                const isCurrent =
                  activeGene.toUpperCase() === entry.gene.toUpperCase() &&
                  activeMutation.toUpperCase() === entry.mutation.toUpperCase();
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      onSelectEntry(entry);
                      onClose();
                    }}
                    className={`w-full text-left rounded-xl border bg-white p-4 transition-colors cursor-pointer group ${
                      isCurrent
                        ? 'border-[#091D40] ring-1 ring-[#091D40]/15'
                        : 'border-slate-200 hover:border-[#091D40]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A] group-hover:text-[#091D40]">
                          {entry.title}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-[#475569] tabular-nums">
                          {entry.uniprotId} · {entry.mutation}
                        </div>
                      </div>
                      <span className="rounded-md bg-teal-50 border border-teal-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E] whitespace-nowrap">
                        {entry.badge}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#475569] leading-relaxed">
                      {entry.summary}
                    </p>
                    <div className="mt-2.5 flex items-center justify-between text-xs font-medium text-[#091D40]">
                      <span>{isCurrent ? 'Currently loaded' : 'Run live audit'}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LOCAL SESSION HISTORY SLIDE-OVER DRAWER (ZERO-PHI)
 * ========================================================================== */

interface SessionHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: SessionHistoryItem[];
  onReloadItem: (item: SessionHistoryItem) => void;
  onClearHistory: () => void;
}

export const SessionHistoryDrawer: React.FC<SessionHistoryDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onReloadItem,
  onClearHistory,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-history-title"
      className="no-print fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-[#F8FAFC] h-full border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Solid Deep Navy Header */}
        <div className="bg-[#091D40] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 border border-white/15 shrink-0 mt-0.5">
              <Clock className="w-4 h-4 text-white" />
            </span>
            <div>
              <h2
                id="session-history-title"
                className="text-[16px] font-semibold text-white"
              >
                Session History
              </h2>
              <p className="mt-0.5 text-xs text-slate-300">
                Recent structural audits ({items.length} / 20 saved locally)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Session History"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Zero-PHI Local Storage Notice + Clear Action */}
        <div className="px-5 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#475569]">
            <Lock className="w-3.5 h-3.5 text-[#0D9488] shrink-0" />
            <span>Stored locally in your browser · Zero PHI sent to server</span>
          </span>
        </div>

        {/* Chronological List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-1.5">
              <Clock className="w-5 h-5 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-[#0F172A]">
                No completed audits yet
              </div>
              <p className="text-xs text-[#475569]">
                Each completed target audit is saved automatically here for 1-click reload.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const isAlertMetric =
                item.topMetricSummary.toLowerCase().includes('clash') ||
                item.topMetricSummary.toLowerCase().includes('pathogenic');
              const isBenignMetric =
                item.topMetricSummary.toLowerCase().includes('benign');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onReloadItem(item);
                    onClose();
                  }}
                  className="w-full text-left rounded-xl border border-slate-200 bg-white hover:border-[#091D40] p-4 transition-colors cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0F172A] group-hover:text-[#091D40]">
                          {item.gene} {item.mutation}
                        </span>
                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                          {item.uniprotId}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#475569] truncate">
                        Therapy: {item.drug}
                      </div>
                    </div>

                    <span className="font-mono text-[11px] text-[#64748B] shrink-0 tabular-nums">
                      {formatRelativeTimestamp(item.timestamp)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        item.dataTier === 'AF3 Complex'
                          ? 'bg-[#091D40] text-white'
                          : 'bg-teal-50 border border-teal-200 text-[#0F766E]'
                      }`}
                    >
                      {item.dataTier}
                    </span>

                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isAlertMetric
                          ? 'text-[#DC2626]'
                          : isBenignMetric
                            ? 'text-[#0D9488]'
                            : 'text-[#0F172A]'
                      }`}
                    >
                      {item.topMetricSummary}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer with Clear History */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClearHistory}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-rose-50 rounded-lg border border-slate-200 hover:border-rose-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
