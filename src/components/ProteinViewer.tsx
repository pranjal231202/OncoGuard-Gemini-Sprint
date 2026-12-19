import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  AlertCircle,
  Crosshair,
  Eye,
  Layers,
  Loader2,
  Maximize2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { EGFR_AF3_STATE_ORDER, EGFR_AF3_STATES } from '../data/pocPresets';
import {
  Af3StateKey,
  AlphaFoldMetadata,
  NeighborResidue,
  ThreeDmolAtom,
  ThreeDmolViewer,
} from '../types/oncoguard';

export interface ProteinViewerHandle {
  captureSnapshot: () => string | null;
}

interface ProteinViewerProps {
  pdbText: string | null;
  metadata: AlphaFoldMetadata | null;
  mutationRaw: string;
  mutationPos: number | null;
  neighbors5A: NeighborResidue[];
  isLoading: boolean;
  error: string | null;
  failingDrug: string;
  // PoC 4-state AF3 .cif support
  isEgfrPocMode: boolean;
  activeAf3StateKey: Af3StateKey;
  onSelectAf3State: (key: Af3StateKey) => void;
  af3CifByState: Partial<Record<Af3StateKey, { name: string; text: string }>>;
  isLoadingCif?: boolean;
  cifError?: string | null;
  onRetryLoadCif?: () => void;
  onUploadAf3Cif: (stateKey: Af3StateKey, fileName: string, cifText: string) => void;
  printSnapshot?: string | null;
}

function getAlphaFoldPlddtColor(atom: { b?: number }): string {
  const b = typeof atom.b === 'number' ? atom.b : 0;
  if (b >= 90) return '#0053D6';
  if (b >= 70) return '#65CBF3';
  if (b >= 50) return '#FFDB13';
  return '#FF7D45';
}

const AF3_LOCAL_RES790 = 95; // Local residue 95 = UniProt residue 790 (+695 offset for 696-1022)

const EGFR_AF2_POCKET_RESIDUES = [
  718, 726, 743, 745, 766, 788, 790, 791, 792, 793, 796, 797, 844, 854, 855,
];

const EGFR_AF3_POCKET_RESIDUES = [
  23, 31, 48, 50, 71, 93, 95, 96, 97, 98, 101, 102, 149, 159, 160,
];

function isHeavyAtom(atom: ThreeDmolAtom): boolean {
  const el = (atom.elem || '').trim().toUpperCase();
  const name = (atom.atom || '').trim().toUpperCase();
  return el !== 'H' && !name.startsWith('H');
}

export const ProteinViewer = React.forwardRef<ProteinViewerHandle, ProteinViewerProps>(
  (
    {
      pdbText,
      metadata,
      mutationRaw,
      mutationPos,
      neighbors5A,
      isLoading,
      error,
      failingDrug,
      isEgfrPocMode,
      activeAf3StateKey,
      onSelectAf3State,
      af3CifByState,
      isLoadingCif = false,
      cifError = null,
      onRetryLoadCif,
      onUploadAf3Cif,
      printSnapshot = null,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewerRef = useRef<ThreeDmolViewer | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const pocketSelectorRef = useRef<Record<string, unknown> | null>(null);
    const focusSelectorRef = useRef<Record<string, unknown> | null>(null);

    const [scriptReady, setScriptReady] = useState<boolean>(
      () => typeof window !== 'undefined' && Boolean(window.$3Dmol)
    );
    const [scriptError, setScriptError] = useState<string | null>(null);
    const [renderError, setRenderError] = useState<string | null>(null);
    const [showPocketSurface, setShowPocketSurface] = useState<boolean>(true);
    const [uploadNotice, setUploadNotice] = useState<string | null>(null);
    const [hasBoundLigand, setHasBoundLigand] = useState<boolean>(false);
    const [measuredLigandDist, setMeasuredLigandDist] = useState<number | null>(null);

    const activeCif = isEgfrPocMode ? af3CifByState[activeAf3StateKey] : undefined;
    const isUsingLocalAf3Cif = Boolean(activeCif?.text);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        try {
          if (viewerRef.current) {
            viewerRef.current.render();
            const uri = viewerRef.current.pngURI();
            if (uri && uri.startsWith('data:image/')) {
              return uri;
            }
          }
          const canvas = containerRef.current?.querySelector('canvas');
          return canvas ? canvas.toDataURL('image/png') : null;
        } catch {
          return null;
        }
      },
    }));

    // Wait for CDN-loaded 3Dmol-min.js if still loading
    useEffect(() => {
      if (window.$3Dmol) {
        setScriptReady(true);
        return;
      }

      let attempts = 0;
      const timer = window.setInterval(() => {
        attempts += 1;
        if (window.$3Dmol) {
          setScriptReady(true);
          window.clearInterval(timer);
        } else if (attempts > 120) {
          const msg = '3Dmol.js WebGL library failed to load from CDN.';
          console.error('[OncoGuard 3Dmol]', msg);
          setScriptError(msg);
          window.clearInterval(timer);
        }
      }, 100);

      return () => window.clearInterval(timer);
    }, []);

    // Render / update structure (AF3 .cif if loaded for active state, else fallback AF2 DB .pdb)
    useEffect(() => {
      if (!scriptReady || !containerRef.current || !window.$3Dmol) {
        return;
      }
      if (!isUsingLocalAf3Cif && !pdbText) {
        return;
      }

      try {
        setRenderError(null);

        if (!viewerRef.current) {
          viewerRef.current = window.$3Dmol.createViewer(containerRef.current, {
            backgroundColor: '#F8FAFC',
            antialias: true,
            preserveDrawingBuffer: true,
          });
        }

        const viewer = viewerRef.current;
        viewer.clear();
        viewer.removeAllLabels();
        viewer.removeAllSurfaces();
        viewer.removeAllShapes();

        if (isUsingLocalAf3Cif && activeCif) {
          const model = viewer.addModel(activeCif.text, 'cif');

          // Base protein backbone cartoon colored by AlphaFold pLDDT
          viewer.setStyle(
            { hetflag: false },
            {
              cartoon: {
                colorfunc: getAlphaFoldPlddtColor,
                thickness: 0.32,
              },
            }
          );

          // Highlight EGFR ATP/Erlotinib binding pocket residues (excluding 95 so 95 stays orange)
          const af3PocketNonGatekeeper = EGFR_AF3_POCKET_RESIDUES.filter(
            (r) => r !== AF3_LOCAL_RES790
          );
          viewer.addStyle(
            { resi: af3PocketNonGatekeeper, hetflag: false },
            {
              stick: {
                radius: 0.14,
                color: '#3B82F6',
                opacity: 0.9,
              },
            }
          );

          // Highlight gatekeeper local residue 95 (= UniProt 790) in thick orange (#FF5F07)
          viewer.addStyle(
            { resi: AF3_LOCAL_RES790, hetflag: false },
            {
              stick: {
                radius: 0.3,
                color: '#FF5F07',
              },
              sphere: {
                radius: 0.6,
                color: '#FF5F07',
                opacity: 0.36,
              },
            }
          );

          viewer.addLabel(
            'T790/M790',
            {
              font: 'IBM Plex Mono, monospace',
              fontSize: 12,
              fontColor: '#FFFFFF',
              backgroundColor: '#091D40',
              backgroundOpacity: 0.92,
              borderThickness: 1,
              borderColor: '#FF5F07',
              inFront: true,
              showBackground: true,
            },
            { resi: AF3_LOCAL_RES790, hetflag: false, atom: 'CA' }
          );

          // Detect bound Erlotinib (AQ4) on chain "B" OR hetflag: true
          const hetAtoms = model.selectedAtoms({ hetflag: true });
          const chainBAtoms = model.selectedAtoms({ chain: 'B' });
          const combinedLigandMap = new Map<string, ThreeDmolAtom>();
          for (const a of [...hetAtoms, ...chainBAtoms]) {
            const key = `${a.chain || ''}:${a.resi ?? ''}:${a.atom || ''}:${a.x.toFixed(3)},${a.y.toFixed(3)},${a.z.toFixed(3)}`;
            combinedLigandMap.set(key, a);
          }
          const ligandAtoms = Array.from(combinedLigandMap.values());
          const ligandFound = ligandAtoms.length > 0;
          setHasBoundLigand(ligandFound);

          if (ligandFound) {
            const ligandStyle = {
              stick: {
                radius: 0.25,
                color: '#10B981',
              },
              sphere: {
                scale: 0.3,
                colorscheme: 'default',
              },
            };

            viewer.setStyle({ hetflag: true }, ligandStyle);
            viewer.setStyle({ chain: 'B' }, ligandStyle);

            const cx =
              ligandAtoms.reduce((s, a) => s + a.x, 0) / ligandAtoms.length;
            const cy =
              ligandAtoms.reduce((s, a) => s + a.y, 0) / ligandAtoms.length;
            const cz =
              ligandAtoms.reduce((s, a) => s + a.z, 0) / ligandAtoms.length;

            viewer.addLabel('Erlotinib (AQ4)', {
              position: { x: cx, y: cy + 1.4, z: cz },
              font: 'IBM Plex Mono, monospace',
              fontSize: 11,
              fontColor: '#FFFFFF',
              backgroundColor: '#059669',
              backgroundOpacity: 0.94,
              borderThickness: 1,
              borderColor: '#10B981',
              inFront: true,
              showBackground: true,
            });

            // Closest heavy-atom pair between local residue 95 and ligand
            const res95Atoms = model
              .selectedAtoms({ resi: AF3_LOCAL_RES790, hetflag: false })
              .filter((a) => a.chain !== 'B' && isHeavyAtom(a));
            const heavyLigandAtoms = ligandAtoms.filter(isHeavyAtom);

            let bestDistSq = Infinity;
            let bestProtAtom: ThreeDmolAtom | null = null;
            let bestLigAtom: ThreeDmolAtom | null = null;

            for (const pa of res95Atoms) {
              for (const la of heavyLigandAtoms) {
                const dx = pa.x - la.x;
                const dy = pa.y - la.y;
                const dz = pa.z - la.z;
                const dSq = dx * dx + dy * dy + dz * dz;
                if (dSq < bestDistSq) {
                  bestDistSq = dSq;
                  bestProtAtom = pa;
                  bestLigAtom = la;
                }
              }
            }

            if (bestProtAtom && bestLigAtom && Number.isFinite(bestDistSq)) {
              const minDist = Math.sqrt(bestDistSq);
              setMeasuredLigandDist(Number(minDist.toFixed(2)));
              const isClash = minDist < 2.2;

              viewer.addCylinder({
                start: { x: bestProtAtom.x, y: bestProtAtom.y, z: bestProtAtom.z },
                end: { x: bestLigAtom.x, y: bestLigAtom.y, z: bestLigAtom.z },
                radius: 0.08,
                dashed: true,
                dashLength: 0.2,
                gapLength: 0.14,
                fromCap: 1,
                toCap: 1,
                color: isClash ? '#EF4444' : '#10B981',
              });

              viewer.addLabel(
                isClash
                  ? `${minDist.toFixed(2)} Å CLASH`
                  : `${minDist.toFixed(2)} Å Contact`,
                {
                  position: {
                    x: (bestProtAtom.x + bestLigAtom.x) / 2,
                    y: (bestProtAtom.y + bestLigAtom.y) / 2,
                    z: (bestProtAtom.z + bestLigAtom.z) / 2,
                  },
                  font: 'IBM Plex Mono, monospace',
                  fontSize: 11,
                  fontColor: '#FFFFFF',
                  backgroundColor: isClash ? '#DC2626' : '#059669',
                  backgroundOpacity: 0.95,
                  borderThickness: 1,
                  borderColor: isClash ? '#FCA5A5' : '#6EE7B7',
                  inFront: true,
                  showBackground: true,
                }
              );
            } else {
              setMeasuredLigandDist(null);
            }
          } else {
            setMeasuredLigandDist(null);
          }

          const af3PocketSelector = {
            resi: EGFR_AF3_POCKET_RESIDUES,
            hetflag: false,
          };
          pocketSelectorRef.current = af3PocketSelector;

          const focusSel = ligandFound
            ? { or: [{ resi: AF3_LOCAL_RES790 }, { chain: 'B' }, { hetflag: true }] }
            : af3PocketSelector;
          focusSelectorRef.current = focusSel;

          if (showPocketSurface) {
            try {
              const surfType = window.$3Dmol?.SurfaceType?.VDW ?? 'VDW';
              viewer.addSurface(
                surfType,
                { opacity: 0.28, color: '#93C5FD' },
                af3PocketSelector
              );
            } catch (surfErr) {
              console.warn('[OncoGuard 3Dmol] Surface skipped:', surfErr);
            }
          }

          viewer.zoomTo(focusSel, 450);
        } else if (pdbText) {
          setHasBoundLigand(false);
          setMeasuredLigandDist(null);

          viewer.addModel(pdbText, 'pdb');

          viewer.setStyle(
            {},
            {
              cartoon: {
                colorfunc: getAlphaFoldPlddtColor,
                thickness: 0.35,
              },
            }
          );

          const isEgfrStructure =
            metadata?.uniprotId === 'P00533' ||
            metadata?.gene === 'EGFR' ||
            mutationPos === 790;

          if (isEgfrStructure) {
            const af2PocketNon790 = EGFR_AF2_POCKET_RESIDUES.filter((r) => r !== 790);
            viewer.addStyle(
              { resi: af2PocketNon790 },
              {
                stick: {
                  radius: 0.14,
                  color: '#3B82F6',
                  opacity: 0.9,
                },
              }
            );

            const af2PocketSelector = { resi: EGFR_AF2_POCKET_RESIDUES };
            pocketSelectorRef.current = af2PocketSelector;
            focusSelectorRef.current = af2PocketSelector;

            if (showPocketSurface) {
              try {
                const surfType = window.$3Dmol?.SurfaceType?.VDW ?? 'VDW';
                viewer.addSurface(
                  surfType,
                  { opacity: 0.28, color: '#93C5FD' },
                  af2PocketSelector
                );
              } catch (surfErr) {
                console.warn('[OncoGuard 3Dmol] Surface skipped:', surfErr);
              }
            }
          } else if (neighbors5A.length > 0) {
            const neighborResis = neighbors5A.map((n) => n.resSeq);
            viewer.addStyle(
              { resi: neighborResis },
              {
                stick: {
                  radius: 0.14,
                  color: '#3B82F6',
                  opacity: 0.85,
                },
              }
            );

            const dynamicPocket =
              mutationPos !== null
                ? { resi: [mutationPos, ...neighborResis] }
                : { resi: neighborResis };
            pocketSelectorRef.current = dynamicPocket;
            focusSelectorRef.current =
              mutationPos !== null ? { resi: mutationPos } : dynamicPocket;

            if (showPocketSurface) {
              try {
                const surfType = window.$3Dmol?.SurfaceType?.VDW ?? 'VDW';
                viewer.addSurface(
                  surfType,
                  { opacity: 0.28, color: '#93C5FD' },
                  dynamicPocket
                );
              } catch (surfErr) {
                console.warn('[OncoGuard 3Dmol] Surface skipped:', surfErr);
              }
            }
          } else {
            pocketSelectorRef.current =
              mutationPos !== null ? { resi: mutationPos } : null;
            focusSelectorRef.current =
              mutationPos !== null ? { resi: mutationPos } : {};
          }

          if (mutationPos !== null) {
            viewer.addStyle(
              { resi: mutationPos },
              {
                stick: {
                  radius: 0.3,
                  color: '#FF5F07',
                },
                sphere: {
                  radius: 0.6,
                  color: '#FF5F07',
                  opacity: 0.38,
                },
              }
            );

            viewer.addLabel(
              `${mutationRaw}`,
              {
                font: 'IBM Plex Mono, monospace',
                fontSize: 12,
                fontColor: '#FFFFFF',
                backgroundColor: '#091D40',
                backgroundOpacity: 0.9,
                borderThickness: 1,
                borderColor: '#FF5F07',
                inFront: true,
                showBackground: true,
              },
              { resi: mutationPos, atom: 'CA' }
            );

            viewer.zoomTo(focusSelectorRef.current || { resi: mutationPos }, 450);
          } else {
            viewer.zoomTo({}, 450);
          }
        }

        viewer.render();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : '3Dmol.js encountered an error rendering this structure.';
        console.error('[OncoGuard 3Dmol] Render error:', err);
        setRenderError(msg);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      scriptReady,
      isUsingLocalAf3Cif,
      activeCif,
      activeAf3StateKey,
      pdbText,
      metadata,
      mutationPos,
      mutationRaw,
      neighbors5A,
    ]);

    // Toggle VDW pocket surface smoothly without resetting camera zoom/rotation
    const handleTogglePocketSurface = () => {
      const next = !showPocketSurface;
      setShowPocketSurface(next);

      const viewer = viewerRef.current;
      if (!viewer) return;

      viewer.removeAllSurfaces();
      if (next && pocketSelectorRef.current) {
        try {
          const surfType = window.$3Dmol?.SurfaceType?.VDW ?? 'VDW';
          viewer.addSurface(
            surfType,
            { opacity: 0.28, color: '#93C5FD' },
            pocketSelectorRef.current
          );
        } catch (surfErr) {
          console.warn('[OncoGuard 3Dmol] Surface toggle skipped:', surfErr);
        }
      }
      viewer.render();
    };

    // Resize WebGL viewport cleanly on window resize
    useEffect(() => {
      const handleResize = () => {
        viewerRef.current?.resize();
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleFocusPocket = () => {
      if (!viewerRef.current) return;
      if (focusSelectorRef.current) {
        viewerRef.current.zoomTo(focusSelectorRef.current, 400);
      } else if (mutationPos !== null) {
        viewerRef.current.zoomTo({ resi: mutationPos }, 400);
      } else {
        viewerRef.current.zoomTo({}, 400);
      }
      viewerRef.current.render();
    };

    const handleResetView = () => {
      if (!viewerRef.current) return;
      viewerRef.current.zoomTo({}, 400);
      viewerRef.current.render();
    };

    const handleCifFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        if (!text.includes('_atom_site.') && !text.trim().startsWith('data_')) {
          setUploadNotice('Invalid mmCIF file: missing _atom_site or data_ header.');
          return;
        }
        setUploadNotice(null);
        onUploadAf3Cif(activeAf3StateKey, file.name, text);
      } catch {
        setUploadNotice('Unable to read the selected .cif file.');
      }
    };

    const isEgfrContext =
      isEgfrPocMode ||
      metadata?.uniprotId === 'P00533' ||
      metadata?.gene === 'EGFR';

    const viewerStatusText = isUsingLocalAf3Cif
      ? hasBoundLigand
        ? 'Viewing: AlphaFold 3 Complex (Erlotinib Bound)'
        : 'Viewing: AlphaFold 3 Apo (Unbound)'
      : isLoadingCif
        ? `Loading /structures/${activeAf3StateKey}.cif...`
        : isEgfrContext
          ? 'Viewing: Live AF2 DB (Unbound — Upload/Bundle AF3 .cif to view Erlotinib)'
          : 'Viewing: Live AF2 DB (Unbound Structure)';

    return (
      <section
        id="viewer-section"
        className="scroll-mt-24 bg-white border border-slate-200 rounded-lg overflow-hidden print-break-inside-avoid"
      >
        {/* PoC 4-State Switcher + Local AF3 .cif Upload Bar */}
        {isEgfrPocMode && (
          <div className="no-print px-5 py-2.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-md">
              {EGFR_AF3_STATE_ORDER.map((key) => {
                const st = EGFR_AF3_STATES[key];
                const isSelected = activeAf3StateKey === key;
                const hasCif = Boolean(af3CifByState[key]?.text);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectAf3State(key)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-white text-[#091D40] border border-slate-200'
                        : 'text-slate-600 hover:text-[#091D40]'
                    }`}
                  >
                    <span>{st.shortLabel}</span>
                    {hasCif && (
                      <span className="text-[10px] font-mono text-emerald-700">
                        CIF
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".cif,.mmcif"
                onChange={handleCifFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#091D40] bg-white px-3 py-1.5 text-xs font-semibold text-[#091D40] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5 text-[#FF5F07]" />
                <span>Upload AF3 .cif for Active State</span>
              </button>
            </div>
          </div>
        )}

        {/* Auto-load or Upload / Render Error Diagnostics */}
        {(cifError || uploadNotice || renderError) && (
          <div className="no-print px-5 py-2 bg-rose-50 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" />
              <span>
                {cifError
                  ? `AF3 .cif auto-load issue (${activeAf3StateKey}): ${cifError}`
                  : uploadNotice || renderError}
              </span>
            </div>
            {cifError && onRetryLoadCif && (
              <button
                type="button"
                onClick={onRetryLoadCif}
                className="inline-flex items-center gap-1 rounded border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Top Metadata & 3 Quick Viewer Toolbar Controls */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#091D40]">
                3D Structural Context
              </h2>
              <span
                className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium border whitespace-nowrap ${
                  isUsingLocalAf3Cif && hasBoundLigand
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : isUsingLocalAf3Cif
                      ? 'border-slate-300 bg-slate-100 text-[#091D40]'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {viewerStatusText}
              </span>
            </div>

            {isUsingLocalAf3Cif && activeCif ? (
              <p className="text-xs text-slate-500 truncate max-w-2xl mt-1 font-mono tabular-nums">
                /structures/{activeCif.name} · Local Res 95 = UniProt 790 (+695) ·{' '}
                {EGFR_AF3_STATES[activeAf3StateKey].shortLabel}
                {measuredLigandDist !== null
                  ? ` · Measured 790–AQ4: ${measuredLigandDist.toFixed(2)} Å`
                  : ''}
              </p>
            ) : (
              metadata && (
                <p className="text-xs text-slate-500 truncate max-w-2xl mt-1">
                  {metadata.gene} ({metadata.uniprotId}) · {mutationRaw} · Failing:{' '}
                  {failingDrug || '—'} · AlphaFold DB v{metadata.latestVersion || '—'}
                </p>
              )
            )}
          </div>

          <div className="no-print flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleFocusPocket}
              disabled={(!pdbText && !isUsingLocalAf3Cif) || (isLoading && !isUsingLocalAf3Cif)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 bg-white text-[#091D40] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#FF5F07]" />
              <span>Focus Pocket</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePocketSurface}
              disabled={(!pdbText && !isUsingLocalAf3Cif) || (isLoading && !isUsingLocalAf3Cif)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 ${
                showPocketSurface
                  ? 'border-[#091D40] bg-[#091D40] text-white'
                  : 'border-slate-200 bg-white text-[#091D40] hover:bg-slate-50'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Toggle Pocket Surface</span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              disabled={(!pdbText && !isUsingLocalAf3Cif) || (isLoading && !isUsingLocalAf3Cif)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 bg-white text-[#091D40] hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Reset View</span>
            </button>
          </div>
        </div>

        {/* Interactive WebGL Viewport (hidden during print) */}
        <div className="no-print relative w-full h-[420px] bg-[#F8FAFC]">
          <div
            ref={containerRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            aria-label="3Dmol interactive protein structure viewport"
          />

          {((isLoading && !isUsingLocalAf3Cif) || (isLoadingCif && !isUsingLocalAf3Cif)) && (
            <div className="absolute inset-0 bg-white/85 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2.5 z-10">
              <Loader2 className="w-6 h-6 text-[#FF5F07] animate-spin" />
              <div className="text-xs font-medium text-[#091D40]">
                {isLoadingCif
                  ? `Auto-loading /structures/${activeAf3StateKey}.cif...`
                  : 'Fetching AlphaFold coordinates & computing pocket geometry...'}
              </div>
            </div>
          )}

          {!isLoading && !isLoadingCif && !isUsingLocalAf3Cif && (error || scriptError) && (
            <div className="absolute inset-0 bg-slate-50 flex flex-col items-center justify-center p-6 text-center z-10">
              <div className="max-w-md border border-rose-200 bg-white rounded-md p-4">
                <div className="text-xs font-semibold text-rose-700">
                  Structure Load Unavailable
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {error || scriptError}
                </p>
              </div>
            </div>
          )}

          {!isLoading && !isLoadingCif && !error && !pdbText && !isUsingLocalAf3Cif && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-400">
              <Eye className="w-6 h-6 mb-2 text-slate-300" />
              <p className="text-xs">
                Select a target preset or run Live Target Lookup to render the 3D protein model.
              </p>
            </div>
          )}
        </div>

        {/* Print-Only PNG Snapshot injected inside the 3D Card */}
        <div className="hidden print-only w-full bg-[#F8FAFC] p-3">
          {printSnapshot ? (
            <img
              src={printSnapshot}
              alt="3D Protein Structure Snapshot"
              className="w-full max-h-[340px] object-contain mx-auto"
            />
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              3D viewer snapshot was not available at print time.
            </div>
          )}
        </div>

        {/* pLDDT & Pocket Legend */}
        <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-medium text-[#091D40]">pLDDT:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0053D6] inline-block" />
              <span className="tabular-nums">&gt;90</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#65CBF3] inline-block" />
              <span className="tabular-nums">70–90</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#FFDB13] inline-block" />
              <span className="tabular-nums">50–70</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#FF7D45] inline-block" />
              <span className="tabular-nums">&lt;50</span>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium text-[#091D40]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#3B82F6] inline-block" />
              <span>ATP/Drug Pocket</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#FF5F07] inline-block" />
              <span>{isUsingLocalAf3Cif ? 'T790/M790 (Local 95)' : `Gatekeeper (${mutationRaw})`}</span>
            </span>
            {isUsingLocalAf3Cif && hasBoundLigand && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#10B981] inline-block" />
                <span>Erlotinib (AQ4)</span>
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }
);

ProteinViewer.displayName = 'ProteinViewer';
