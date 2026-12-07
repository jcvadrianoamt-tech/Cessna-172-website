import React from 'react';
import { HelpCircle } from 'lucide-react';
import {
  AircraftProfile,
  LoadingState,
  StationId,
  StationSection,
  WBCalculationResult,
  WeightUnit,
} from '../types/wb';
import {
  displayWeightValue,
  formatMoment,
  formatWeight,
  galToLiters,
  inputWeightToLbs,
} from '../utils/wbEngine';

interface LoadingControlsPanelProps {
  aircraft: AircraftProfile;
  loading: LoadingState;
  calc: WBCalculationResult;
  unit: WeightUnit;
  plannedFuelBurnGal: number;
  onUpdateStation: (id: StationId, weightLbs: number) => void;
  onChangePlannedFuelBurn: (gal: number) => void;
}

const SECTION_GROUPS: { section: StationSection; ids: StationId[] }[] = [
  { section: 'FRONT SECTION', ids: ['pilot', 'frontPassenger'] },
  { section: 'REAR CABIN', ids: ['rearLeft', 'rearRight'] },
  { section: 'FUEL', ids: ['fuel'] },
  { section: 'BAGGAGE', ids: ['baggage1', 'baggage2', 'additionalCargo'] },
];

export const LoadingControlsPanel: React.FC<LoadingControlsPanelProps> = ({
  aircraft,
  loading,
  calc,
  unit,
  plannedFuelBurnGal,
  onUpdateStation,
  onChangePlannedFuelBurn,
}) => {
  const byId = Object.fromEntries(calc.stationResults.map((s) => [s.id, s]));

  const fuelGallons =
    aircraft.fuelWeightPerGal > 0 ? loading.fuel / aircraft.fuelWeightPerGal : 0;
  const maxCombinedBag = aircraft.maxCombinedBaggage || 120;
  const combinedBagPct = Math.min(
    100,
    (calc.combinedFactoryBaggageWeight / Math.max(1, maxCombinedBag)) * 100,
  );
  const maxEnrouteBurnGal = Math.max(0, calc.fuelGallons - calc.taxiAllowanceLbs / Math.max(1, aircraft.fuelWeightPerGal));

  return (
    <div className="bg-white border border-[#C7DBD0] rounded-lg p-3.5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5F0E8]">
        <div>
          <h3 className="text-sm font-semibold text-[#123D2A]">
            Interactive Aircraft Loading Stations
          </h3>
          <p className="text-xs text-[#252B27]/70">
            Adjust station weights ({unit}) using sliders or exact numerical inputs
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1 text-xs text-[#176B45] cursor-help"
          title="Moment = Weight × Arm. Moving weight aft increases moment and shifts CG rearward."
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Moment = Wt × Arm</span>
        </span>
      </div>

      {SECTION_GROUPS.map((group) => (
        <div key={group.section} className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h4 className="text-xs font-bold tracking-wider text-[#123D2A] bg-[#E5F0E8] px-2.5 py-1 rounded">
              {group.section}
            </h4>
            {group.section === 'FUEL' && (
              <div className="flex items-center gap-1.5">
                {[
                  { label: 'Empty', gal: 0 },
                  { label: 'Half', gal: Math.round(aircraft.fuelCapacityGal * 0.5) },
                  { label: 'Tabs', gal: Math.min(36, aircraft.fuelCapacityGal) },
                  { label: 'Full', gal: aircraft.fuelCapacityGal },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      onUpdateStation('fuel', preset.gal * aircraft.fuelWeightPerGal)
                    }
                    className="px-2 py-0.5 text-[11px] font-medium rounded border border-[#C7DBD0] bg-[#F7F9F7] hover:bg-[#E5F0E8] text-[#123D2A] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
            {group.section === 'BAGGAGE' && (
              <span
                className={`text-[11px] font-mono tabular-nums font-semibold px-2 py-0.5 rounded border ${
                  calc.combinedBaggageExceeded
                    ? 'bg-[#FCEAEA] text-[#8F1E1E] border-[#F0B9B9]'
                    : 'bg-[#F7F9F7] text-[#123D2A] border-[#DCE9E1]'
                }`}
              >
                Area 1+2: {formatWeight(calc.combinedFactoryBaggageWeight, unit, 0)} /{' '}
                {formatWeight(maxCombinedBag, unit, 0)} max
              </span>
            )}
          </div>

          {/* Combined Baggage 1 + 2 Progress Bar */}
          {group.section === 'BAGGAGE' && (
            <div className="px-2.5 py-1.5 rounded bg-[#F7F9F7] border border-[#DCE9E1] space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#252B27]/80 font-medium">
                  POH Combined Baggage Limit (Area 1 + Area 2)
                </span>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    calc.combinedBaggageExceeded ? 'text-[#D94A4A]' : 'text-[#176B45]'
                  }`}
                >
                  {calc.combinedFactoryBaggageWeight.toFixed(0)} / {maxCombinedBag} lbs
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#E1ECE5] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    calc.combinedBaggageExceeded ? 'bg-[#D94A4A]' : 'bg-[#176B45]'
                  }`}
                  style={{ width: `${combinedBagPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5">
            {group.ids.map((id) => {
              const cfg = aircraft.stations[id];
              const st = byId[id];
              const weightDisplay = displayWeightValue(st.weight, unit);
              const maxDisplay = displayWeightValue(st.maxWeight, unit);
              const sliderMax =
                st.maxWeight > 0
                  ? Math.ceil(maxDisplay * 1.25)
                  : Math.ceil(displayWeightValue(100, unit));

              const statusColor =
                st.status === 'EXCEEDED'
                  ? 'text-[#D94A4A] bg-[#FCEAEA] border-[#F0B9B9]'
                  : st.status === 'NEAR LIMIT'
                    ? 'text-[#7A590C] bg-[#FDF7E7] border-[#EED286]'
                    : 'text-[#176B45] bg-[#E5F0E8] border-[#C7DBD0]';

              const barColor =
                st.status === 'EXCEEDED'
                  ? 'bg-[#D94A4A]'
                  : st.status === 'NEAR LIMIT'
                    ? 'bg-[#E8B84A]'
                    : 'bg-[#176B45]';

              return (
                <div
                  key={id}
                  className="p-2.5 rounded-md bg-[#F7F9F7] border border-[#DCE9E1] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#123D2A]">
                        {cfg.name}
                        {cfg.isFactoryStation === false && (
                          <span className="ml-1.5 text-[10px] font-normal text-[#7A590C]">
                            (Optional / STC)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#252B27]/65 font-mono tabular-nums">
                        Arm: {st.arm.toFixed(1)} in · Max: {formatWeight(st.maxWeight, unit, 0)} · Moment:{' '}
                        <span className="text-[#123D2A] font-medium">
                          {formatMoment(st.moment, unit)}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold rounded border ${statusColor} whitespace-nowrap`}
                    >
                      {st.status}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={sliderMax}
                      step={1}
                      value={Math.round(weightDisplay)}
                      onChange={(e) =>
                        onUpdateStation(id, inputWeightToLbs(Number(e.target.value), unit))
                      }
                      className="av-slider flex-1"
                      aria-label={`${cfg.name} weight slider`}
                    />

                    <div className="flex items-center gap-1 shrink-0">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={Math.round(weightDisplay * 10) / 10}
                        onChange={(e) =>
                          onUpdateStation(id, inputWeightToLbs(Number(e.target.value), unit))
                        }
                        className="w-20 px-2 py-1 text-xs font-mono tabular-nums text-right bg-white border border-[#C7DBD0] rounded focus:outline-none focus:border-[#176B45]"
                        aria-label={`${cfg.name} weight in ${unit}`}
                      />
                      <span className="text-xs font-mono text-[#252B27]/70 w-6">{unit}</span>
                    </div>
                  </div>

                  {id === 'fuel' && (
                    <div className="space-y-2 pt-1.5 border-t border-[#DCE9E1] text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[#252B27]/75">
                          100LL ({aircraft.fuelWeightPerGal.toFixed(1)} lbs/gal) ·{' '}
                          <span className="font-mono text-[#123D2A]">
                            {galToLiters(fuelGallons).toFixed(1)} L
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={aircraft.fuelCapacityGal * 1.25}
                            step={0.5}
                            value={Math.round(fuelGallons * 10) / 10}
                            onChange={(e) => {
                              const gal = Math.max(0, Number(e.target.value) || 0);
                              onUpdateStation('fuel', gal * aircraft.fuelWeightPerGal);
                            }}
                            className="w-16 px-1.5 py-0.5 text-xs font-mono tabular-nums text-right bg-white border border-[#C7DBD0] rounded focus:outline-none focus:border-[#176B45]"
                            aria-label="Fuel in US gallons"
                          />
                          <span className="font-mono text-[#123D2A]">
                            / {aircraft.fuelCapacityGal} gal usable
                          </span>
                        </div>
                      </div>

                      <div className="text-[10px] font-mono text-[#252B27]/70 flex flex-wrap justify-between gap-1">
                        <span>
                          Total Cap: {aircraft.totalFuelCapacityGal} gal ({galToLiters(aircraft.totalFuelCapacityGal).toFixed(0)} L)
                        </span>
                        <span>
                          Unusable (in BEW): {aircraft.unusableFuelGal} gal · Taxi Allowance: {aircraft.taxiFuelAllowanceLbs} lbs
                        </span>
                      </div>

                      {/* Planned Enroute Fuel Burn for Landing Weight / CG */}
                      <div className="pt-1 border-t border-[#E5F0E8] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#123D2A]">
                            Planned Enroute Fuel Burn (for Landing CG)
                          </span>
                          <span className="font-mono tabular-nums text-[#176B45] font-semibold">
                            {calc.plannedFuelBurnGal.toFixed(1)} gal ({formatWeight(calc.plannedFuelBurnLbs, unit, 0)})
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={Math.max(0, Math.round(maxEnrouteBurnGal * 10) / 10)}
                          step={1}
                          value={Math.min(plannedFuelBurnGal, maxEnrouteBurnGal)}
                          onChange={(e) => onChangePlannedFuelBurn(Number(e.target.value))}
                          className="av-slider w-full"
                          aria-label="Planned enroute fuel burn in gallons"
                        />
                      </div>
                    </div>
                  )}

                  {/* Station Capacity Bar */}
                  <div className="h-1.5 w-full bg-[#E1ECE5] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ${barColor}`}
                      style={{ width: `${Math.min(100, st.utilizationPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
