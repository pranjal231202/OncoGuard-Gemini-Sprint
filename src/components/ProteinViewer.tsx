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
import { EGFR_AF3_STATES } from '../data/pocPresets';
import {
  Af3StateKey,
  AlphaFoldMetadata,
  AlphaMissenseProteinData,
  NeighborResidue,
  ThreeDmolAtom,
  ThreeDmolViewer,
} from '../types/oncoguard';
import { getAlphaMissense3DColor } from '../utils/alphaMissense';

export interface ProteinViewerHandle {
  captureSnapshot: () => string | null;
  resizeAndRender: () => void;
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
  onSnapshotCaptured?: (dataUri: string) => void;
  alphaMissenseData?: AlphaMissenseProteinData | null;
  isLoadingAlphaMissense?: boolean;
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
      onSnapshotCaptured,
      alphaMissenseData = null,
      isLoadingAlphaMissense = false,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewerRef = useRef<ThreeDmolViewer | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const pocketSelectorRef = useRef<Record<string, unknown> | null>(null);
    const focusSelectorRef = useRef<Record<string, unknown> | null>(null);
    const lastRenderKindRef = useRef<string | null>(null);
    const onSnapshotCapturedRef = useRef(onSnapshotCaptured);
    onSnapshotCapturedRef.current = onSnapshotCaptured;

    const [scriptReady, setScriptReady] = useState<boolean>(
      () => typeof window !== 'undefined' && Boolean(window.$3Dmol)
    );
    const [scriptError, setScriptError] = useState<string | null>(null);
    const [renderError, setRenderError] = useState<string | null>(null);
    const [showPocketSurface, setShowPocketSurface] = useState<boolean>(true);
    const [colorMode, setColorMode] = useState<'plddt' | 'alphamissense'>('plddt');
    const [uploadNotice, setUploadNotice] = useState<string | null>(null);
    const [hasBoundLigand, setHasBoundLigand] = useState<boolean>(false);
    const [measuredLigandDist, setMeasuredLigandDist] = useState<number | null>(null);

    const activeCif = isEgfrPocMode ? af3CifByState[activeAf3StateKey] : undefined;
    const isUsingLocalAf3Cif = Boolean(activeCif?.text);
    const canColorByAlphaMissense =
      !isUsingLocalAf3Cif && Boolean(pdbText) && Boolean(alphaMissenseData);
    const effectiveColorMode: 'plddt' | 'alphamissense' =
      canColorByAlphaMissense && colorMode === 'alphamissense'
        ? 'alphamissense'
        : 'plddt';

    const captureCurrentCanvas = (): string | null => {
      try {
        const container = containerRef.current;
        if (!container || container.offsetWidth === 0 || container.offsetHeight === 0) {
          return null;
        }
        if (viewerRef.current) {
          viewerRef.current.render();
          const uri = viewerRef.current.pngURI();
          if (uri && uri.startsWith('data:image/')) {
            return uri;
          }
        }
        const canvas = container.querySelector('canvas');
        return canvas ? canvas.toDataURL('image/png') : null;
      } catch {
        return null;
      }
    };

    const scheduleSnapshotCache = (delayMs = 550) => {
      return window.setTimeout(() => {
        const uri = captureCurrentCanvas();
        if (uri) {
          onSnapshotCapturedRef.current?.(uri);
        }
      }, delayMs);
    };

    // Reset back to pLDDT if switching to a target without AlphaMissense data
    useEffect(() => {
      if (!isLoadingAlphaMissense && !alphaMissenseData && colorMode === 'alphamissense') {
        setColorMode('plddt');
      }
    }, [alphaMissenseData, isLoadingAlphaMissense, colorMode]);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => captureCurrentCanvas(),
      resizeAndRender: () => {
        if (!viewerRef.current) return;
        window.requestAnimationFrame(() => {
          try {
            viewerRef.current?.resize();
            viewerRef.current?.render();
            const uri = captureCurrentCanvas();
            if (uri) onSnapshotCapturedRef.current?.(uri);
          } catch {
            // Ignore transient resize errors
          }
        });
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

      let snapTimer: number | null = null;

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

        // Preserve exact camera orientation & zoom when toggling between AF3 states (e.g. WT+AQ4 vs T790M+AQ4)
        const currentRenderKind = isUsingLocalAf3Cif
          ? 'af3_egfr'
          : `af2_${metadata?.uniprotId || mutationPos || 'pdb'}`;
        let preservedView: number[] | null = null;
        if (
          isUsingLocalAf3Cif &&
          lastRenderKindRef.current === 'af3_egfr' &&
          typeof viewer.getView === 'function'
        ) {
          try {
            const view = viewer.getView();
            if (Array.isArray(view) && view.length > 0) {
              preservedView = view;
            }
          } catch {
            preservedView = null;
          }
        }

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
              font: 'JetBrains Mono, monospace',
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

          if (preservedView && typeof viewer.setView === 'function') {
            viewer.setView(preservedView);
          } else {
            viewer.zoomTo(focusSel, 450);
          }
          lastRenderKindRef.current = currentRenderKind;
        } else if (pdbText) {
          setHasBoundLigand(false);
          setMeasuredLigandDist(null);

          viewer.addModel(pdbText, 'pdb');

          const activeColorFunc =
            effectiveColorMode === 'alphamissense' && alphaMissenseData
              ? (atom: { resi?: number }) => {
                  const meanScore =
                    typeof atom.resi === 'number'
                      ? alphaMissenseData.meanScoreByPos.get(atom.resi)
                      : undefined;
                  return getAlphaMissense3DColor(meanScore);
                }
              : getAlphaFoldPlddtColor;

          viewer.setStyle(
            {},
            {
              cartoon: {
                colorfunc: activeColorFunc,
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
                font: 'JetBrains Mono, monospace',
                fontSize: 12,
                fontColor: '#FFFFFF',
                backgroundColor: '#091D40',
                backgroundOpacity: 0.92,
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
          lastRenderKindRef.current = currentRenderKind;
        }

        viewer.render();
        snapTimer = scheduleSnapshotCache(600);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : '3Dmol.js encountered an error rendering this structure.';
        console.error('[OncoGuard 3Dmol] Render error:', err);
        setRenderError(msg);
      }

      return () => {
        if (snapTimer !== null) window.clearTimeout(snapTimer);
      };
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

    // Update cartoon color smoothly when toggling pLDDT | AlphaMissense without resetting camera zoom
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || isUsingLocalAf3Cif || !pdbText) return;

      let snapTimer: number | null = null;
      try {
        const activeColorFunc =
          effectiveColorMode === 'alphamissense' && alphaMissenseData
            ? (atom: { resi?: number }) => {
                const meanScore =
                  typeof atom.resi === 'number'
                    ? alphaMissenseData.meanScoreByPos.get(atom.resi)
                    : undefined;
                return getAlphaMissense3DColor(meanScore);
              }
            : getAlphaFoldPlddtColor;

        viewer.setStyle(
          {},
          {
            cartoon: {
              colorfunc: activeColorFunc,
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
        } else if (neighbors5A.length > 0) {
          viewer.addStyle(
            { resi: neighbors5A.map((n) => n.resSeq) },
            {
              stick: {
                radius: 0.14,
                color: '#3B82F6',
                opacity: 0.85,
              },
            }
          );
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
        }

        viewer.render();
        snapTimer = scheduleSnapshotCache(180);
      } catch (err) {
        console.warn('[OncoGuard 3Dmol] Color mode toggle skipped:', err);
      }

      return () => {
        if (snapTimer !== null) window.clearTimeout(snapTimer);
      };
    }, [
      effectiveColorMode,
      alphaMissenseData,
      isUsingLocalAf3Cif,
      pdbText,
      metadata,
      mutationPos,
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
      scheduleSnapshotCache(180);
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
      scheduleSnapshotCache(500);
    };

    const handleResetView = () => {
      if (!viewerRef.current) return;
      viewerRef.current.zoomTo({}, 400);
      viewerRef.current.render();
      scheduleSnapshotCache(500);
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

    const viewerStatusText = isUsingLocalAf3Cif
      ? hasBoundLigand
        ? 'AlphaFold 3 Complex · Erlotinib Bound'
        : 'AlphaFold 3 Apo · Unbound'
      : isLoadingCif
        ? `Loading ${activeAf3StateKey}.cif...`
        : 'AlphaFold DB · Unbound Structure';

    const activeAf3Metrics = isEgfrPocMode ? EGFR_AF3_STATES[activeAf3StateKey] : null;
    const effectiveClashDist =
      measuredLigandDist !== null
        ? measuredLigandDist
        : isUsingLocalAf3Cif
          ? activeAf3Metrics?.min_res790_to_drug_dist_A ?? null
          : null;
    const isShowingStericClash =
      effectiveClashDist !== null && effectiveClashDist < 2.2;

    return (
      <section
        id="viewer-section"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden print-break-inside-avoid"
      >
        {/* Clean Scientific Card Header */}
        <div className="print-ink-header bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
            <h2 className="text-[16px] font-semibold text-[#0F172A] whitespace-nowrap">
              3D Structural Viewer
            </h2>
            <span className="text-xs font-mono text-[#475569] truncate">
              {viewerStatusText}
            </span>
          </div>

          {/* Data-Only Compact Legend Badges */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isUsingLocalAf3Cif && hasBoundLigand && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A] whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#0D9488] shrink-0" aria-hidden="true" />
                <span>Erlotinib (AQ4)</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#0F172A] whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#FF5F07] shrink-0" aria-hidden="true" />
              <span className="font-mono">
                {isUsingLocalAf3Cif
                  ? activeAf3StateKey.includes('T790M')
                    ? 'Met790'
                    : 'Thr790'
                  : mutationRaw}
              </span>
            </span>
            {isShowingStericClash && effectiveClashDist !== null && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626] font-mono tabular-nums whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" aria-hidden="true" />
                <span>{effectiveClashDist.toFixed(2)} Å Clash</span>
              </span>
            )}
          </div>
        </div>

        {/* PoC WT vs. Mutant Segmented Comparison Toggle + Viewer Controls */}
        <div className="no-print px-5 py-2.5 border-b border-slate-200 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
          {isEgfrPocMode ? (
            <div className="flex flex-wrap items-center gap-2">
              {/* Primary Drug-Bound Comparison Segmented Toggle (Camera-Locked) */}
              <div
                role="group"
                aria-label="Compare wild-type versus mutant drug-bound complex"
                className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-white"
              >
                {(['EGFR_WT_AQ4', 'EGFR_T790M_AQ4'] as Af3StateKey[]).map((key) => {
                  const st = EGFR_AF3_STATES[key];
                  const isSelected = activeAf3StateKey === key;
                  const stateHasClash =
                    st.min_res790_to_drug_dist_A !== null &&
                    st.min_res790_to_drug_dist_A < 2.2;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectAf3State(key)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#091D40] text-white'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      <span>{st.shortLabel}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isSelected
                            ? stateHasClash
                              ? 'text-rose-300'
                              : 'text-teal-300'
                            : stateHasClash
                              ? 'text-[#DC2626]'
                              : 'text-[#0D9488]'
                        }`}
                      >
                        {st.min_res790_to_drug_dist_A?.toFixed(2)} Å
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="h-4 w-px bg-slate-200 hidden sm:inline-block" aria-hidden="true" />

              {/* Apo Reference States */}
              <div
                role="group"
                aria-label="Unbound Apo reference states"
                className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 bg-white"
              >
                {(['EGFR_WT_apo', 'EGFR_T790M_apo'] as Af3StateKey[]).map((key) => {
                  const st = EGFR_AF3_STATES[key];
                  const isSelected = activeAf3StateKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectAf3State(key)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-[#091D40] text-white'
                          : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-50'
                      }`}
                    >
                      {st.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {!isUsingLocalAf3Cif && pdbText && (
                <div
                  role="group"
                  aria-label="3D structure coloring mode"
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs"
                >
                  <span className="px-2.5 font-medium text-[#475569]">Color by</span>
                  <button
                    type="button"
                    onClick={() => setColorMode('plddt')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      effectiveColorMode === 'plddt'
                        ? 'bg-[#091D40] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    pLDDT
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorMode('alphamissense')}
                    disabled={!canColorByAlphaMissense}
                    title={
                      canColorByAlphaMissense
                        ? 'Color backbone by mean per-residue AlphaMissense score'
                        : isLoadingAlphaMissense
                          ? 'Loading AlphaMissense annotations...'
                          : 'AlphaMissense unavailable for this target'
                    }
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
                      effectiveColorMode === 'alphamissense'
                        ? 'bg-[#091D40] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    AlphaMissense
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleFocusPocket}
              disabled={(!pdbText && !isUsingLocalAf3Cif) || (isLoading && !isUsingLocalAf3Cif)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-[#0F172A] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#FF5F07]" />
              <span>Focus Pocket</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePocketSurface}
              disabled={(!pdbText && !isUsingLocalAf3Cif) || (isLoading && !isUsingLocalAf3Cif)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 ${
                showPocketSurface
                  ? 'border-[#091D40] bg-[#091D40] text-white'
                  : 'border-slate-200 bg-white text-[#0F172A] hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Surface</span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              disabled={(!pdbText && !isUsingLocalAf3Cif) || (isLoading && !isUsingLocalAf3Cif)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-[#0F172A] hover:border-slate-300 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#475569]" />
              <span>Reset</span>
            </button>
            {isEgfrPocMode && (
              <>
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
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5 text-[#475569]" />
                  <span>Upload .cif</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Diagnostics Banner */}
        {(cifError || uploadNotice || renderError) && (
          <div className="no-print px-5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm text-[#DC2626]">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span>
                {cifError
                  ? `AF3 .cif load issue (${activeAf3StateKey}): ${cifError}`
                  : uploadNotice || renderError}
              </span>
            </div>
            {cifError && onRetryLoadCif && (
              <button
                type="button"
                onClick={onRetryLoadCif}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Interactive WebGL Viewport (hidden during print) */}
        <div className="no-print relative w-full h-[440px] sm:h-[510px] bg-[#F8FAFC]">
          <div
            ref={containerRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            aria-label="3Dmol interactive protein structure viewport"
          />

          {((isLoading && !isUsingLocalAf3Cif) || (isLoadingCif && !isUsingLocalAf3Cif)) && (
            <div className="absolute inset-0 bg-white/85 backdrop-blur-[1px] flex flex-col items-center justify-center gap-2.5 z-10">
              <Loader2 className="w-5 h-5 text-[#091D40] animate-spin" />
              <div className="text-sm font-medium text-[#0F172A]">
                {isLoadingCif
                  ? `Loading ${activeAf3StateKey}.cif...`
                  : 'Loading AlphaFold coordinates...'}
              </div>
            </div>
          )}

          {!isLoading && !isLoadingCif && !isUsingLocalAf3Cif && (error || scriptError) && (
            <div className="absolute inset-0 bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center z-10">
              <div className="max-w-md border border-slate-200 bg-white rounded-xl p-5">
                <div className="text-sm font-semibold text-[#DC2626]">
                  Structure Load Unavailable
                </div>
                <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                  {error || scriptError}
                </p>
              </div>
            </div>
          )}

          {!isLoading && !isLoadingCif && !error && !pdbText && !isUsingLocalAf3Cif && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-400">
              <Eye className="w-6 h-6 mb-2 text-slate-300" />
              <p className="text-sm">
                Select a benchmark case or run Live Target to render the 3D structure.
              </p>
            </div>
          )}
        </div>

        {/* Print-Only PNG Snapshot */}
        <div className="hidden print-only w-full bg-[#F8FAFC] p-3">
          {printSnapshot ? (
            <img
              src={printSnapshot}
              alt="3D Protein Structure Snapshot"
              className="w-full max-h-[340px] object-contain mx-auto"
            />
          ) : (
            <div className="py-8 text-center text-xs text-slate-500">
              3D viewer snapshot unavailable.
            </div>
          )}
        </div>

        {/* Crisp Scientific Legend Footer */}
        <div className="px-5 py-2.5 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569]">
          {effectiveColorMode === 'alphamissense' ? (
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-[#0F172A]">AlphaMissense</span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2563EB] inline-block" />
                &lt;0.340 Benign
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#F59E0B] inline-block" />
                0.340–0.564
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#DC2626] inline-block" />
                &gt;0.564 Pathogenic
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-[#0F172A]">pLDDT</span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0053D6] inline-block" />
                &gt;90
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#65CBF3] inline-block" />
                70–90
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#FFDB13] inline-block" />
                50–70
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#FF7D45] inline-block" />
                &lt;50
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 font-medium text-[#0F172A]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#3B82F6] inline-block" />
              <span>ATP Pocket</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#FF5F07] inline-block" />
              <span>{isUsingLocalAf3Cif ? 'Res 790' : mutationRaw}</span>
            </span>
            {isUsingLocalAf3Cif && hasBoundLigand && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0D9488] inline-block" />
                <span>{failingDrug || 'AQ4'}</span>
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }
);

ProteinViewer.displayName = 'ProteinViewer';
