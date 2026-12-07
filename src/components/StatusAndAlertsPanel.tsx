import React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { AircraftProfile, WBCalculationResult, WeightUnit } from '../types/wb';
import { formatWeight } from '../utils/wbEngine';

interface StatusAndAlertsPanelProps {
  aircraft: AircraftProfile;
  calc: WBCalculationResult;
  unit: WeightUnit;
}

export const StatusAndAlertsPanel: React.FC<StatusAndAlertsPanelProps> = ({
  aircraft,
  calc,
  unit,
}) => {
  const statusStyles = {
    NORMAL: {
      bg: 'bg-[#E5F0E8]',
      border: 'border-[#176B45]',
      text: 'text-[#123D2A]',
      badge: 'bg-[#176B45] text-white',
      Icon: CheckCircle2,
    },
    WARNING: {
      bg: 'bg-[#FDF7E7]',
      border: 'border-[#E8B84A]',
      text: 'text-[#7A590C]',
      badge: 'bg-[#E8B84A] text-[#252B27]',
      Icon: AlertTriangle,
    },
    UNSAFE: {
      bg: 'bg-[#FCEAEA]',
      border: 'border-[#D94A4A]',
      text: 'text-[#8F1E1E]',
      badge: 'bg-[#D94A4A] text-white',
      Icon: XCircle,
    },
  }[calc.overallStatus];

  const StatusIcon = statusStyles.Icon;

  return (
    <div className="bg-white border border-[#C7DBD0] rounded-lg p-3.5 space-y-3">
      {/* Primary Overall Status Header */}
      <div className={`flex items-center justify-between gap-3 p-3 rounded-md border ${statusStyles.bg} ${statusStyles.border}`}>
        <div className="flex items-center gap-2.5">
          <StatusIcon className={`w-5 h-5 shrink-0 ${statusStyles.text}`} />
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-[#252B27]/75">
              AIRCRAFT LOADING STATUS ({aircraft.model})
            </div>
            <div className={`text-base font-bold ${statusStyles.text}`}>
              {calc.overallStatus}
            </div>
          </div>
        </div>
        <span className={`px-2.5 py-1 text-xs font-bold rounded ${statusStyles.badge} whitespace-nowrap`}>
          {calc.overallStatus}
        </span>
      </div>

      {/* 4 Live Engineering Health Sub-Indicators */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[11px] text-[#252B27]/65 font-medium">TAKEOFF CG</div>
          <div
            className={`font-bold mt-0.5 ${
              calc.cgStatus === 'WITHIN LIMITS' ? 'text-[#176B45]' : 'text-[#D94A4A]'
            }`}
          >
            {calc.cgStatus}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-[#252B27]/75 mt-0.5">
            {calc.cg.toFixed(2)} in (Ref: {calc.forwardCgLimitAtWeight.toFixed(1)}–{calc.aftCgLimitAtWeight.toFixed(1)} in)
          </div>
        </div>

        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[11px] text-[#252B27]/65 font-medium">TAKEOFF WEIGHT</div>
          <div
            className={`font-bold mt-0.5 ${
              calc.grossWeightStatus === 'WITHIN LIMITS' ? 'text-[#176B45]' : 'text-[#D94A4A]'
            }`}
          >
            {calc.grossWeightStatus}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-[#252B27]/75 mt-0.5">
            {formatWeight(calc.takeoffWeight, unit, 0)} / {formatWeight(calc.maxAllowableGrossWeight, unit, 0)}
          </div>
        </div>

        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[11px] text-[#252B27]/65 font-medium">AIRCRAFT PITCH TENDENCY</div>
          <div
            className={`font-bold mt-0.5 ${
              calc.pitchTendency === 'LEVEL'
                ? 'text-[#176B45]'
                : calc.cgStatus !== 'WITHIN LIMITS'
                  ? 'text-[#D94A4A]'
                  : 'text-[#8F650E]'
            }`}
          >
            {calc.pitchTendency}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-[#252B27]/75 mt-0.5">
            {calc.pitchAngleDeg >= 0 ? '+' : ''}
            {calc.pitchAngleDeg.toFixed(1)}° ({calc.cgDisplacementFromRef >= 0 ? '+' : ''}
            {calc.cgDisplacementFromRef.toFixed(2)} in ΔCG)
          </div>
        </div>

        <div className="p-2.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
          <div className="text-[11px] text-[#252B27]/65 font-medium">USEFUL LOAD</div>
          <div
            className={`font-bold mt-0.5 ${
              calc.usefulLoadStatus === 'REMAINING CAPACITY' ? 'text-[#176B45]' : 'text-[#D94A4A]'
            }`}
          >
            {calc.usefulLoadStatus}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-[#252B27]/75 mt-0.5">
            {calc.remainingUsefulLoad >= 0 ? 'Remaining: ' : 'Over by: '}
            {formatWeight(Math.abs(calc.remainingUsefulLoad), unit, 1)}
          </div>
        </div>
      </div>

      {/* Secondary Condition Checks: Ramp, Landing, Combined Baggage, Fuel */}
      <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono tabular-nums">
        <div
          className={`px-2 py-1.5 rounded border ${
            calc.rampWeightStatus === 'OVERWEIGHT'
              ? 'bg-[#FCEAEA] border-[#F0B9B9] text-[#8F1E1E]'
              : 'bg-[#F7F9F7] border-[#DCE9E1] text-[#123D2A]'
          }`}
        >
          <span className="font-sans text-[10px] opacity-75 block">Ramp Wt</span>
          <strong>{formatWeight(calc.rampWeight, unit, 0)}</strong>
          <span className="block text-[10px] opacity-75">/{aircraft.maxRampWeight}</span>
        </div>
        <div
          className={`px-2 py-1.5 rounded border ${
            !calc.landingInsideEnvelope
              ? 'bg-[#FCEAEA] border-[#F0B9B9] text-[#8F1E1E]'
              : 'bg-[#F7F9F7] border-[#DCE9E1] text-[#123D2A]'
          }`}
        >
          <span className="font-sans text-[10px] opacity-75 block">Landing CG</span>
          <strong>{calc.landingCg.toFixed(2)} in</strong>
          <span className="block text-[10px] opacity-75">{formatWeight(calc.landingWeight, unit, 0)}</span>
        </div>
        <div
          className={`px-2 py-1.5 rounded border ${
            calc.combinedBaggageExceeded
              ? 'bg-[#FCEAEA] border-[#F0B9B9] text-[#8F1E1E]'
              : 'bg-[#F7F9F7] border-[#DCE9E1] text-[#123D2A]'
          }`}
        >
          <span className="font-sans text-[10px] opacity-75 block">Bag 1+2</span>
          <strong>{calc.combinedFactoryBaggageWeight.toFixed(0)} lbs</strong>
          <span className="block text-[10px] opacity-75">/{aircraft.maxCombinedBaggage} max</span>
        </div>
      </div>

      {/* Explanatory Engineering Alerts */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#123D2A]">
          Engineering Advisories &amp; Limit Checks
        </div>

        {calc.alerts.length === 0 ? (
          <div className="flex items-start gap-2 p-2.5 rounded bg-[#E5F0E8]/60 border border-[#C7DBD0] text-xs text-[#123D2A]">
            <CheckCircle2 className="w-4 h-4 text-[#176B45] shrink-0 mt-0.5" />
            <span>
              All stations, combined baggage ({calc.combinedFactoryBaggageWeight.toFixed(0)}/{aircraft.maxCombinedBaggage} lbs), Ramp/Takeoff/Landing weights, and Takeoff CG ({calc.cg.toFixed(2)} in) are within approved POH limits.
            </span>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
            {calc.alerts.map((alert) => {
              const cls =
                alert.severity === 'danger'
                  ? 'bg-[#FCEAEA] border-[#F0B9B9] text-[#7D1A1A]'
                  : alert.severity === 'warning'
                    ? 'bg-[#FDF7E7] border-[#EED286] text-[#6B4D07]'
                    : 'bg-[#E5F0E8]/70 border-[#C7DBD0] text-[#123D2A]';
              const Icon =
                alert.severity === 'danger'
                  ? XCircle
                  : alert.severity === 'warning'
                    ? AlertTriangle
                    : Info;

              return (
                <div key={alert.id} className={`flex items-start gap-2 p-2.5 rounded border text-xs ${cls}`}>
                  <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">{alert.title}</div>
                    <div className="mt-0.5 leading-relaxed opacity-90">{alert.message}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
