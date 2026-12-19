import React from 'react';
import { AMINO_ACIDS } from '../utils/biophysics';
import { Af3StateMetrics, BiophysicsMetrics } from '../types/oncoguard';

interface BiophysicsTableProps {
  biophysics: BiophysicsMetrics | null;
  mutationRaw: string;
  isLoading: boolean;
  activeAf3State: Af3StateMetrics | null;
}

const CODE3_TO_INFO = Object.values(AMINO_ACIDS).reduce(
  (acc, item) => {
    acc[item.code3] = item;
    return acc;
  },
  {} as Record<string, (typeof AMINO_ACIDS)[string]>
);

function formatSigned(val: number, decimals = 1): string {
  const fixed = val.toFixed(decimals);
  return val > 0 ? `+${fixed}` : fixed;
}

export const BiophysicsTable: React.FC<BiophysicsTableProps> = ({
  biophysics,
  mutationRaw,
  isLoading,
  activeAf3State,
}) => {
  const isShowingAf3Shell = Boolean(activeAf3State);

  return (
    <section
      id="biophysics-section"
      className="scroll-mt-24 bg-white border border-slate-200 rounded-lg overflow-hidden print-break-inside-avoid"
    >
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#091D40]">
            Deterministic Biophysics &amp; Pocket Geometry
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isShowingAf3Shell && activeAf3State
              ? `Exact physicochemical deltas and AlphaFold 3 5.0 Å atomic neighborhood for ${activeAf3State.shortLabel}.`
              : 'Exact physicochemical deltas and 5.0 Å atomic neighborhood computed directly in-browser from PDB coordinates.'}
          </p>
        </div>
        {biophysics && (
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            {biophysics.wtCode3} ({biophysics.wtCode1}) → {biophysics.mutCode3} ({biophysics.mutCode1}) at pos {biophysics.position}
          </span>
        )}
      </div>

      {isLoading && !isShowingAf3Shell ? (
        <div className="p-6 text-xs text-slate-500">
          Parsing PDB atomic coordinates and calculating 5 Å neighbor distances...
        </div>
      ) : !biophysics && !isShowingAf3Shell ? (
        <div className="p-6 text-xs text-slate-500">
          No biophysics computation available for the current target.
        </div>
      ) : (
        <div className="p-5 flex flex-col gap-6">
          {/* 4-Metric Substitution Delta Grid */}
          {biophysics && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-medium text-slate-500">
                  BLOSUM62 Substitution
                </div>
                <div className="mt-1.5 text-2xl font-mono font-semibold text-[#091D40] tabular-nums">
                  {formatSigned(biophysics.blosum62, 0)}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  {biophysics.blosumInterpretation}
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-medium text-slate-500">
                  Net Charge Change (pH 7.4)
                </div>
                <div className="mt-1.5 text-2xl font-mono font-semibold text-[#091D40] tabular-nums">
                  {formatSigned(biophysics.chargeDelta, 1)}
                </div>
                <div className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  {biophysics.wtCharge} → {biophysics.mutCharge} ({biophysics.chargeSummary})
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-medium text-slate-500">
                  Hydrophobicity Shift (Kyte-Doolittle)
                </div>
                <div className="mt-1.5 text-2xl font-mono font-semibold text-[#091D40] tabular-nums">
                  {formatSigned(biophysics.hydrophobicityDelta, 2)}
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  <span className="font-mono tabular-nums">
                    {biophysics.wtHydrophobicity} → {biophysics.mutHydrophobicity}
                  </span>{' '}
                  · {biophysics.hydrophobicitySummary}
                </div>
              </div>

              <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                <div className="text-[11px] font-medium text-slate-500">
                  Side-Chain Volume Delta
                </div>
                <div className="mt-1.5 text-2xl font-mono font-semibold text-[#091D40] tabular-nums">
                  {formatSigned(biophysics.volumeDelta, 1)}
                  <span className="text-xs font-normal text-slate-500 ml-1">Å³</span>
                </div>
                <div className="mt-1 text-xs text-slate-600">
                  <span className="font-mono tabular-nums">
                    {biophysics.wtVolume} → {biophysics.mutVolume} Å³
                  </span>{' '}
                  · {biophysics.volumeSummary}
                </div>
              </div>
            </div>
          )}

          {/* 5 Å Neighboring Residue Shell Table */}
          {isShowingAf3Shell && activeAf3State ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h3 className="text-xs font-semibold text-[#091D40]">
                  5 Å Neighboring Residue Shell — AF3 State: {activeAf3State.shortLabel}
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {activeAf3State.neighbors_5A_of_res790.length} contacting residues (&le; 5.00 Å)
                </span>
              </div>

              <div className="border border-slate-200 rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2.5 px-3.5 font-semibold">Residue</th>
                      <th className="py-2.5 px-3.5 font-semibold">UniProt Position</th>
                      <th className="py-2.5 px-3.5 font-semibold">Chemical Class</th>
                      <th className="py-2.5 px-3.5 font-semibold">Contact Status</th>
                      <th className="py-2.5 px-3.5 font-semibold text-right">
                        Min Distance (Å)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeAf3State.neighbors_5A_of_res790.map((neighbor) => {
                      const info = CODE3_TO_INFO[neighbor.residue];
                      return (
                        <tr
                          key={`${activeAf3State.key}-${neighbor.uniprot_pos}`}
                          className={`transition-colors ${
                            neighbor.isNewMutantContact
                              ? 'bg-orange-50/40 hover:bg-orange-50/70'
                              : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <td className="py-2 px-3.5 font-mono font-medium text-[#091D40]">
                            {neighbor.residue} ({info?.code1 || '?'})
                          </td>
                          <td className="py-2 px-3.5 font-mono tabular-nums text-slate-700">
                            {neighbor.uniprot_pos}
                          </td>
                          <td className="py-2 px-3.5 text-slate-600">
                            {info?.propertyClass || 'Residue'}
                          </td>
                          <td className="py-2 px-3.5">
                            {neighbor.isNewMutantContact ? (
                              <span className="inline-flex items-center rounded-full bg-[#FF5F07] px-2.5 py-0.5 text-[11px] font-semibold text-white whitespace-nowrap">
                                New Mutant Contact
                              </span>
                            ) : (
                              <span className="text-slate-400">Canonical shell</span>
                            )}
                          </td>
                          <td className="py-2 px-3.5 font-mono font-semibold tabular-nums text-right text-[#091D40]">
                            {neighbor.min_dist_A.toFixed(2)} Å
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : biophysics ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h3 className="text-xs font-semibold text-[#091D40]">
                  5 Å Neighboring Residue Shell around {mutationRaw}
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {biophysics.neighbors5A.length} contacting{' '}
                  {biophysics.neighbors5A.length === 1 ? 'residue' : 'residues'} (&le; 5.00 Å)
                </span>
              </div>

              {!biophysics.pdbResidueFound ? (
                <div className="border border-slate-200 rounded-md p-4 text-xs text-slate-500">
                  Unable to extract 5 Å shell because position {biophysics.position} is absent from the loaded PDB coordinates.
                </div>
              ) : biophysics.neighbors5A.length === 0 ? (
                <div className="border border-slate-200 rounded-md p-4 text-xs text-slate-500">
                  No neighboring residues detected within 5.0 Å of residue {biophysics.position}.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-md overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="py-2.5 px-3.5 font-semibold">Residue</th>
                        <th className="py-2.5 px-3.5 font-semibold">Position</th>
                        <th className="py-2.5 px-3.5 font-semibold">Chain</th>
                        <th className="py-2.5 px-3.5 font-semibold">Closest Atom Contact</th>
                        <th className="py-2.5 px-3.5 font-semibold">Chemical Class</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">
                          Min Distance (Å)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {biophysics.neighbors5A.map((neighbor) => (
                        <tr
                          key={`${neighbor.chainId}-${neighbor.resSeq}`}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-2 px-3.5 font-mono font-medium text-[#091D40]">
                            {neighbor.resName} ({neighbor.resCode1})
                          </td>
                          <td className="py-2 px-3.5 font-mono tabular-nums text-slate-700">
                            {neighbor.resSeq}
                          </td>
                          <td className="py-2 px-3.5 font-mono text-slate-600">
                            {neighbor.chainId}
                          </td>
                          <td className="py-2 px-3.5 font-mono text-slate-600">
                            {neighbor.closestAtomTarget} ↔ {neighbor.closestAtomNeighbor}
                          </td>
                          <td className="py-2 px-3.5 text-slate-600">
                            {neighbor.propertyClass}
                          </td>
                          <td className="py-2 px-3.5 font-mono font-semibold tabular-nums text-right text-[#091D40]">
                            {neighbor.minDistance.toFixed(2)} Å
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
};
