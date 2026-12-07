import React from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Gauge } from 'lucide-react';
import { AircraftProfile, WBCalculationResult, WeightUnit } from '../types/wb';
import { formatMoment, formatMomentIndex, formatWeight } from '../utils/wbEngine';

interface LivePitchDiagnosticPanelProps {
  aircraft: AircraftProfile;
  calc: WBCalculationResult;
  unit: WeightUnit;
  pitchSensitivity: number;
  onChangeSensitivity: (val: number) => void;
}

export const LivePitchDiagnosticPanel: React.FC<LivePitchDiagnosticPanelProps> = ({
  aircraft,
  calc,
  unit,
  pitchSensitivity,
  onChangeSensitivity,
}) => {
  const { pitchState, heaviestStation } = calc;

  const pitchMeta =
    pitchState.pitchDirection === 'TAIL-DOWN'
      ? {
          color: 'text-[#8F650E]',
          bg: 'bg-[#FDF7E7]',
          border: 'border-[#E8B84A]',
          detail: 'Nose Up · Tail Down (CG Aft of Ref)',
          Icon: ArrowUpRight,
        }
      : pitchState.pitchDirection === 'NOSE-DOWN'
        ? {
            color: 'text-[#B42323]',
            bg: 'bg-[#FCEAEA]',
            border: 'border-[#F0B9B9]',
            detail: 'Nose Down · Tail Up (CG Forward of Ref)',
            Icon: ArrowDownRight,
          }
        : {
            color: 'text-[#176B45]',
            bg: 'bg-[#E5F0E8]',
            border: 'border-[#C7DBD0]',
            detail: 'Balanced Level Attitude',
            Icon: ArrowRight,
          };

  const PitchIcon = pitchMeta.Icon;

  const totalStationMoment = calc.stationResults.reduce((acc, s) => acc + s.moment, 0);
  const dispDirection =
    pitchState.cgDisplacement > 0.25
      ? 'Aft'
      : pitchState.cgDisplacement < -0.25
        ? 'Forward'
        : 'Neutral';

  return (
    <section
      className="bg-white border border-[#C7DBD0] rounded-lg p-3.5 space-y-3"
      aria-label="Live Pitch Diagnostic Panel"
    >
      {/* Header + Sensitivity Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#E5F0E8]">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-[#176B45] shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-[#123D2A]">
              Live Weight, CG &amp; Pitch Diagnostic Panel
            </h3>
            <p className="text-[11px] text-[#252B27]/70">
              Real-time verification of station moments, Takeoff CG shift, and synchronized 2D/3D pitch state
            </p>
          </div>
        </div>

        {/* Adjustable Pitch Visualization Sensitivity */}
        <div className="flex flex-wrap items-center gap-2 bg-[#F7F9F7] border border-[#DCE9E1] rounded-md px-2.5 py-1.5">
          <span className="text-[11px] font-semibold text-[#123D2A] whitespace-nowrap">
            Pitch Sensitivity:
          </span>
          <div className="flex items-center gap-1">
            {[
              { label: '0.75×', val: 0.75 },
              { label: '1.25×', val: 1.25 },
              { label: '1.75×', val: 1.75 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeSensitivity(preset.val)}
                className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded cursor-pointer transition-colors whitespace-nowrap ${
                  Math.abs(pitchSensitivity - preset.val) < 0.05
                    ? 'bg-[#176B45] text-white'
                    : 'bg-white border border-[#C7DBD0] text-[#123D2A] hover:bg-[#E5F0E8]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={0.5}
            max={2.2}
            step={0.05}
            value={pitchSensitivity}
            onChange={(e) => onChangeSensitivity(Number(e.target.value))}
            className="av-slider w-20"
            aria-label="Adjust educational pitch visualization sensitivity"
          />
          <span className="text-[11px] font-mono tabular-nums font-semibold text-[#123D2A] w-10 text-right">
            {pitchSensitivity.toFixed(2)}×
          </span>
        </div>
      </div>

      {/* Primary Telemetry Readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[10px] font-semibold text-[#252B27]/65 uppercase tracking-wide">
            Takeoff Weight (Ramp {formatWeight(calc.rampWeight, unit, 0)})
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[#123D2A] mt-0.5">
            {formatWeight(calc.takeoffWeight, unit, 1)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#252B27]/65">
            BEW: {formatWeight(calc.basicEmptyWeight, unit, 0)}
          </div>
        </div>

        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[10px] font-semibold text-[#252B27]/65 uppercase tracking-wide">
            Takeoff Moment (Index /1000)
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[#123D2A] mt-0.5">
            {formatMoment(calc.totalMoment, unit)}{' '}
            <span className="text-xs font-normal text-[#176B45]">
              ({formatMomentIndex(calc.totalMoment)})
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#252B27]/65">
            Payload: {formatMoment(totalStationMoment, unit)}
          </div>
        </div>

        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[10px] font-semibold text-[#252B27]/65 uppercase tracking-wide">
            Takeoff CG / Reference CG
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[#123D2A] mt-0.5">
            {calc.cg.toFixed(2)} in{' '}
            <span className="text-xs font-normal text-[#252B27]/70">
              / {aircraft.referenceDatumCg.toFixed(2)} in
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-[#252B27]/65">
            ΔCG: {pitchState.cgDisplacement >= 0 ? '+' : ''}
            {pitchState.cgDisplacement.toFixed(2)} in ({dispDirection})
          </div>
        </div>

        <div className={`p-2.5 rounded border ${pitchMeta.bg} ${pitchMeta.border}`}>
          <div className="text-[10px] font-semibold text-[#252B27]/70 uppercase tracking-wide">
            Pitch Direction &amp; Angle
          </div>
          <div className={`flex items-center gap-1 text-sm font-bold mt-0.5 ${pitchMeta.color}`}>
            <PitchIcon className="w-4 h-4 shrink-0" />
            <span className="font-mono tabular-nums">
              {pitchState.pitchDirection} ({pitchState.pitchAngle >= 0 ? '+' : ''}
              {pitchState.pitchAngle.toFixed(1)}°)
            </span>
          </div>
          <div className="text-[11px] text-[#252B27]/75 truncate">{pitchMeta.detail}</div>
        </div>
      </div>

      {/* Heaviest Loading Station Highlight */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-[#E5F0E8]/65 border border-[#C7DBD0] text-xs">
        <div>
          <span className="font-semibold text-[#123D2A]">Heaviest Loading Station: </span>
          {heaviestStation ? (
            <span className="text-[#252B27]">
              <strong>{heaviestStation.name}</strong> —{' '}
              <span className="font-mono tabular-nums">
                {formatWeight(heaviestStation.weight, unit, 1)} @ Arm{' '}
                {heaviestStation.arm.toFixed(1)} in ({formatMoment(heaviestStation.moment, unit)})
              </span>
            </span>
          ) : (
            <span className="text-[#252B27]/75">None (Basic Empty Aircraft Only)</span>
          )}
        </div>
        <span className="font-mono tabular-nums text-[11px] text-[#176B45] font-semibold">
          2D &amp; 3D Synced · Pivot Ref {calc.referenceCg.toFixed(1)} in
        </span>
      </div>

      {/* Station Moment Contributions Breakdown */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#123D2A]">
            Station Moment Contributions (Moment = Weight × Arm)
          </span>
          <span className="text-[11px] text-[#252B27]/65 font-mono tabular-nums">
            Empty Moment: {formatMoment(calc.emptyWeightMoment, unit)} (Arm{' '}
            {calc.emptyWeightArm.toFixed(2)} in)
          </span>
        </div>

        <div className="overflow-x-auto border border-[#DCE9E1] rounded-md">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#F7F9F7] text-[#123D2A] border-b border-[#DCE9E1]">
                <th className="text-left py-1.5 px-2.5 font-semibold">Station</th>
                <th className="text-right py-1.5 px-2 font-semibold">Weight</th>
                <th className="text-right py-1.5 px-2 font-semibold">Arm</th>
                <th className="text-right py-1.5 px-2 font-semibold">Moment</th>
                <th className="text-right py-1.5 px-2 font-semibold">Mom/1000</th>
                <th className="text-right py-1.5 px-2.5 font-semibold w-28">Payload Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4EF] font-mono tabular-nums">
              {calc.stationResults.map((st) => {
                const sharePct =
                  totalStationMoment > 0 ? (st.moment / totalStationMoment) * 100 : 0;
                const isHeaviest = heaviestStation?.id === st.id;
                return (
                  <tr
                    key={st.id}
                    className={isHeaviest ? 'bg-[#E5F0E8]/45' : 'bg-white'}
                  >
                    <td className="py-1 px-2.5 font-sans text-[#123D2A] font-medium">
                      {st.shortName}
                    </td>
                    <td className="py-1 px-2 text-right text-[#252B27]">
                      {formatWeight(st.weight, unit, 0)}
                    </td>
                    <td className="py-1 px-2 text-right text-[#252B27]/80">
                      {st.arm.toFixed(1)} in
                    </td>
                    <td className="py-1 px-2 text-right font-semibold text-[#123D2A]">
                      {formatMoment(st.moment, unit)}
                    </td>
                    <td className="py-1 px-2 text-right text-[#252B27]/75">
                      {formatMomentIndex(st.moment)}
                    </td>
                    <td className="py-1 px-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <div className="w-12 h-1.5 bg-[#E5F0E8] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#176B45]"
                            style={{ width: `${Math.min(100, sharePct)}%` }}
                          />
                        </div>
                        <span className="w-10 text-[11px] text-[#252B27]/75">
                          {sharePct.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
