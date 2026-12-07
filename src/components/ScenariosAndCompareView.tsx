import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Copy,
  History,
  Play,
  Trash2,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../data/defaultAircraft';
import {
  AircraftProfile,
  CalculationHistoryEntry,
  LoadingState,
  SavedConfiguration,
  WeightUnit,
} from '../types/wb';
import {
  calculateWeightAndBalance,
  formatMoment,
  formatWeight,
} from '../utils/wbEngine';
import { CGEnvelopeChart } from './CGEnvelopeChart';

interface ScenariosAndCompareViewProps {
  aircraft: AircraftProfile;
  currentLoading: LoadingState;
  savedConfigs: SavedConfiguration[];
  history: CalculationHistoryEntry[];
  unit: WeightUnit;
  onApplyLoading: (loading: LoadingState, label?: string) => void;
  onSaveConfig: (name: string, description: string) => void;
  onDuplicateConfig: (id: string) => void;
  onDeleteConfig: (id: string) => void;
  onClearHistory: () => void;
}

export const ScenariosAndCompareView: React.FC<ScenariosAndCompareViewProps> = ({
  aircraft,
  currentLoading,
  savedConfigs,
  history,
  unit,
  onApplyLoading,
  onSaveConfig,
  onDuplicateConfig,
  onDeleteConfig,
  onClearHistory,
}) => {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Comparison state: pick any saved/preset configuration for Before and After
  const comparisonOptions = useMemo(() => {
    const items: { id: string; label: string; loading: LoadingState }[] = [
      { id: '__current__', label: 'Current Active Simulator Loading', loading: currentLoading },
      ...savedConfigs.map((c) => ({
        id: c.id,
        label: `Saved: ${c.name}`,
        loading: c.loading,
      })),
      ...PRESET_SCENARIOS.map((p) => ({
        id: p.id,
        label: `Preset: ${p.name}`,
        loading: p.buildLoading(aircraft),
      })),
    ];
    return items;
  }, [aircraft, currentLoading, savedConfigs]);

  const [beforeId, setBeforeId] = useState<string>(
    savedConfigs[0]?.id || 'preset-pilot-front-pax',
  );
  const [afterId, setAfterId] = useState<string>('__current__');

  const beforeOption =
    comparisonOptions.find((o) => o.id === beforeId) || comparisonOptions[0];
  const afterOption =
    comparisonOptions.find((o) => o.id === afterId) || comparisonOptions[0];

  const beforeCalc = useMemo(
    () => calculateWeightAndBalance(aircraft, beforeOption.loading),
    [aircraft, beforeOption],
  );
  const afterCalc = useMemo(
    () => calculateWeightAndBalance(aircraft, afterOption.loading),
    [aircraft, afterOption],
  );

  const deltaWeight = afterCalc.totalLoadedWeight - beforeCalc.totalLoadedWeight;
  const deltaMoment = afterCalc.totalMoment - beforeCalc.totalMoment;
  const deltaCg = afterCalc.cg - beforeCalc.cg;

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onSaveConfig(newName.trim(), newDesc.trim() || 'Custom saved loading configuration');
    setNewName('');
    setNewDesc('');
  };

  return (
    <div className="space-y-5">
      {/* Preset Loading Scenarios */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5F0E8] pb-2.5">
          <div>
            <h2 className="text-base font-bold text-[#123D2A]">
              Preset Loading Scenarios
            </h2>
            <p className="text-xs text-[#252B27]/70">
              Load standardized Cessna 172 training scenarios to observe weight, CG shift, and pitch tendency
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {PRESET_SCENARIOS.map((preset) => {
            const previewLoading = preset.buildLoading(aircraft);
            const previewCalc = calculateWeightAndBalance(aircraft, previewLoading);
            const badgeCls =
              previewCalc.overallStatus === 'UNSAFE'
                ? 'bg-[#FCEAEA] text-[#8F1E1E] border-[#F0B9B9]'
                : previewCalc.overallStatus === 'WARNING'
                  ? 'bg-[#FDF7E7] text-[#7A590C] border-[#EED286]'
                  : 'bg-[#E5F0E8] text-[#123D2A] border-[#C7DBD0]';

            return (
              <div
                key={preset.id}
                className="p-3 rounded-md bg-[#F7F9F7] border border-[#DCE9E1] flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#123D2A]">{preset.name}</h3>
                    <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${badgeCls} whitespace-nowrap`}>
                      {previewCalc.overallStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#252B27]/75 mt-1 leading-relaxed">
                    {preset.description}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E5F0E8]">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#252B27]">
                    <span>{formatWeight(previewCalc.totalLoadedWeight, unit, 0)}</span>
                    <span>CG {previewCalc.cg.toFixed(2)}&quot;</span>
                    <span>{previewCalc.pitchTendency}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyLoading(previewLoading, preset.name)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#176B45] hover:bg-[#123D2A] text-white rounded transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Load Scenario</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Save Current & Manage Custom Configurations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleSaveSubmit}
          className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center gap-2 border-b border-[#E5F0E8] pb-2">
            <BookmarkPlus className="w-4 h-4 text-[#176B45]" />
            <h3 className="text-sm font-semibold text-[#123D2A]">
              Save Current Configuration
            </h3>
          </div>
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Configuration Name
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Post-Avionics Mod Check"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Engineering Notes
              </label>
              <input
                type="text"
                placeholder="Brief loading description"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 px-3 text-xs font-semibold bg-[#176B45] hover:bg-[#123D2A] text-white rounded cursor-pointer transition-colors"
            >
              Save Current Loading
            </button>
          </div>
        </form>

        <div className="lg:col-span-2 bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-semibold text-[#123D2A] border-b border-[#E5F0E8] pb-2">
            Saved Loading Configurations ({savedConfigs.length})
          </h3>
          {savedConfigs.length === 0 ? (
            <p className="text-xs text-[#252B27]/65 py-4">
              No saved configurations yet. Save your active loading configuration on the left to compare or reload it later.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[230px] overflow-y-auto pr-1">
              {savedConfigs.map((cfg) => {
                const c = calculateWeightAndBalance(aircraft, cfg.loading);
                return (
                  <div
                    key={cfg.id}
                    className="p-3 rounded bg-[#F7F9F7] border border-[#DCE9E1] flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#123D2A] truncate">
                          {cfg.name}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[#176B45]">
                          {c.overallStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#252B27]/70 mt-0.5">{cfg.description}</p>
                      <div className="text-[11px] font-mono tabular-nums text-[#123D2A] mt-1">
                        {formatWeight(c.totalLoadedWeight, unit, 0)} · CG {c.cg.toFixed(2)}&quot;
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onApplyLoading(cfg.loading, cfg.name)}
                        className="flex-1 py-1 px-2 text-[11px] font-medium bg-[#176B45] text-white rounded hover:bg-[#123D2A] cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateConfig(cfg.id)}
                        className="p-1.5 text-[#123D2A] bg-white border border-[#C7DBD0] rounded hover:bg-[#E5F0E8] cursor-pointer"
                        title="Duplicate configuration"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cfg.id)}
                        className="p-1.5 text-[#D94A4A] bg-white border border-[#C7DBD0] rounded hover:bg-[#FCEAEA] cursor-pointer"
                        title="Delete configuration"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Before-and-After Comparison Tool */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-4">
        <div className="border-b border-[#E5F0E8] pb-2.5">
          <h2 className="text-base font-bold text-[#123D2A]">
            Before-and-After Loading Comparison
          </h2>
          <p className="text-xs text-[#252B27]/70">
            Compare two loading configurations side by side for AMT weight-and-balance alteration exercises
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#123D2A] mb-1">
              Before Configuration (Baseline)
            </label>
            <select
              value={beforeId}
              onChange={(e) => setBeforeId(e.target.value)}
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#C7DBD0] rounded text-[#252B27] focus:outline-none focus:border-[#176B45]"
            >
              {comparisonOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#123D2A] mb-1">
              After Configuration (Modified)
            </label>
            <select
              value={afterId}
              onChange={(e) => setAfterId(e.target.value)}
              className="w-full px-3 py-2 bg-[#F7F9F7] border border-[#C7DBD0] rounded text-[#252B27] focus:outline-none focus:border-[#176B45]"
            >
              {comparisonOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Quantitative Comparison Table */}
          <div className="overflow-x-auto border border-[#DCE9E1] rounded-md">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#E5F0E8] text-[#123D2A] border-b border-[#C7DBD0]">
                  <th className="text-left py-2 px-3 font-semibold">Metric</th>
                  <th className="text-right py-2 px-3 font-semibold">Before</th>
                  <th className="text-right py-2 px-3 font-semibold">After</th>
                  <th className="text-right py-2 px-3 font-semibold">Difference (Δ)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5F0E8] font-mono tabular-nums">
                <tr>
                  <td className="py-2 px-3 font-sans font-medium">Total Weight</td>
                  <td className="py-2 px-3 text-right">{formatWeight(beforeCalc.totalLoadedWeight, unit)}</td>
                  <td className="py-2 px-3 text-right">{formatWeight(afterCalc.totalLoadedWeight, unit)}</td>
                  <td className="py-2 px-3 text-right font-semibold text-[#123D2A]">
                    {deltaWeight >= 0 ? '+' : ''}
                    {formatWeight(deltaWeight, unit)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium">Total Moment</td>
                  <td className="py-2 px-3 text-right">{formatMoment(beforeCalc.totalMoment, unit)}</td>
                  <td className="py-2 px-3 text-right">{formatMoment(afterCalc.totalMoment, unit)}</td>
                  <td className="py-2 px-3 text-right font-semibold text-[#123D2A]">
                    {deltaMoment >= 0 ? '+' : ''}
                    {formatMoment(deltaMoment, unit)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium">Center of Gravity (CG)</td>
                  <td className="py-2 px-3 text-right">{beforeCalc.cg.toFixed(2)} in</td>
                  <td className="py-2 px-3 text-right">{afterCalc.cg.toFixed(2)} in</td>
                  <td className="py-2 px-3 text-right font-semibold text-[#176B45]">
                    {deltaCg >= 0 ? '+' : ''}
                    {deltaCg.toFixed(2)} in {deltaCg > 0.05 ? '(Aft)' : deltaCg < -0.05 ? '(Fwd)' : ''}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-3 font-sans font-medium">Pitch Tendency</td>
                  <td className="py-2 px-3 text-right">{beforeCalc.pitchTendency}</td>
                  <td className="py-2 px-3 text-right">{afterCalc.pitchTendency}</td>
                  <td className="py-2 px-3 text-right">
                    {(afterCalc.pitchAngleDeg - beforeCalc.pitchAngleDeg) >= 0 ? '+' : ''}
                    {(afterCalc.pitchAngleDeg - beforeCalc.pitchAngleDeg).toFixed(1)}°
                  </td>
                </tr>
                <tr className="bg-[#F7F9F7]">
                  <td className="py-2 px-3 font-sans font-semibold">Loading Status</td>
                  <td className="py-2 px-3 text-right font-bold">{beforeCalc.overallStatus}</td>
                  <td className="py-2 px-3 text-right font-bold">{afterCalc.overallStatus}</td>
                  <td className="py-2 px-3 text-right font-sans">
                    <span className="inline-flex items-center gap-1 text-[#123D2A]">
                      {beforeCalc.overallStatus} <ArrowRight className="w-3 h-3" /> {afterCalc.overallStatus}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Dual-Marker CG Envelope Comparison */}
          <CGEnvelopeChart
            aircraft={aircraft}
            calc={afterCalc}
            unit={unit}
            compact
            compareBefore={{
              weight: beforeCalc.totalLoadedWeight,
              cg: beforeCalc.cg,
              label: 'BEFORE',
            }}
          />
        </div>
      </div>

      {/* Calculation History */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E5F0E8] pb-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#176B45]" />
            <h3 className="text-sm font-semibold text-[#123D2A]">
              Saved Calculation History ({history.length})
            </h3>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="text-xs text-[#D94A4A] hover:underline cursor-pointer"
            >
              Clear History
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-[#252B27]/65">
            No calculation snapshots logged yet. Use &ldquo;Log Snapshot&rdquo; in the simulator toolbar to record a calculation entry.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F7F9F7] text-[#123D2A] border-b border-[#E5F0E8]">
                  <th className="text-left py-2 px-3">Timestamp</th>
                  <th className="text-left py-2 px-3">Aircraft</th>
                  <th className="text-right py-2 px-3">Weight</th>
                  <th className="text-right py-2 px-3">CG</th>
                  <th className="text-right py-2 px-3">Pitch</th>
                  <th className="text-right py-2 px-3">Status</th>
                  <th className="text-right py-2 px-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5F0E8] font-mono tabular-nums">
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-1.5 px-3 font-sans text-[#252B27]/75">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className="py-1.5 px-3 font-sans font-medium text-[#123D2A]">
                      {entry.aircraftRegistration}
                    </td>
                    <td className="py-1.5 px-3 text-right">{formatWeight(entry.totalWeight, unit)}</td>
                    <td className="py-1.5 px-3 text-right">{entry.cg.toFixed(2)} in</td>
                    <td className="py-1.5 px-3 text-right">{entry.pitchTendency}</td>
                    <td className="py-1.5 px-3 text-right font-semibold">{entry.overallStatus}</td>
                    <td className="py-1.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onApplyLoading(entry.loading, 'History Snapshot')}
                        className="text-xs font-sans font-medium text-[#176B45] hover:underline cursor-pointer"
                      >
                        Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white border border-[#C7DBD0] rounded-lg max-w-sm w-full p-5 shadow-lg space-y-3">
            <h4 className="text-sm font-bold text-[#123D2A]">Confirm Configuration Deletion</h4>
            <p className="text-xs text-[#252B27]/80">
              Delete saved configuration{' '}
              <strong>{savedConfigs.find((c) => c.id === confirmDeleteId)?.name}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3 py-1.5 text-xs font-medium border border-[#C7DBD0] rounded hover:bg-[#F7F9F7] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteConfig(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-[#D94A4A] text-white rounded hover:bg-[#B83737] cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
