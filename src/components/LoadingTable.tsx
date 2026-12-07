import React from 'react';
import { Printer } from 'lucide-react';
import {
  AircraftProfile,
  LoadingState,
  StationId,
  WBCalculationResult,
  WeightUnit,
} from '../types/wb';
import {
  displayWeightValue,
  formatMoment,
  formatMomentIndex,
  formatWeight,
  inputWeightToLbs,
} from '../utils/wbEngine';

interface LoadingTableProps {
  aircraft: AircraftProfile;
  loading: LoadingState;
  calc: WBCalculationResult;
  unit: WeightUnit;
  onUpdateStation: (id: StationId, weightLbs: number) => void;
  onUpdateAircraftField: (field: 'basicEmptyWeight' | 'emptyWeightMoment', value: number) => void;
  onOpenReportModal: () => void;
}

export const LoadingTable: React.FC<LoadingTableProps> = ({
  aircraft,
  calc,
  unit,
  onUpdateStation,
  onUpdateAircraftField,
  onOpenReportModal,
}) => {
  const byId = Object.fromEntries(calc.stationResults.map((s) => [s.id, s]));

  const renderEditableWeightCell = (id: StationId) => {
    const st = byId[id];
    const val = Math.round(displayWeightValue(st.weight, unit) * 10) / 10;
    return (
      <input
        type="number"
        min={0}
        step={1}
        value={val}
        onChange={(e) => onUpdateStation(id, inputWeightToLbs(Number(e.target.value), unit))}
        className={`w-20 px-1.5 py-1 text-right text-xs font-mono tabular-nums bg-white border rounded focus:outline-none focus:border-[#176B45] ${
          st.status === 'EXCEEDED' ? 'border-[#D94A4A] text-[#D94A4A] font-semibold' : 'border-[#C7DBD0]'
        }`}
        aria-label={`Table weight for ${st.name}`}
      />
    );
  };

  return (
    <div className="bg-white border border-[#C7DBD0] rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#123D2A] text-white">
        <div>
          <h3 className="text-sm font-semibold">
            Aircraft Weight &amp; Balance Worksheet Table
          </h3>
          <p className="text-xs text-[#E5F0E8]/80">
            {aircraft.model} ({aircraft.category}) · {aircraft.registration} · Ramp → Takeoff → Landing
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenReportModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#176B45] hover:bg-[#25865A] text-white rounded border border-white/20 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print / PDF Report</span>
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[#E5F0E8] text-[#123D2A] border-b border-[#C7DBD0]">
              <th className="text-left py-2 px-2.5 font-semibold">Loading Item</th>
              <th className="text-right py-2 px-2 font-semibold">Wt ({unit})</th>
              <th className="text-right py-2 px-2 font-semibold">Arm (in)</th>
              <th className="text-right py-2 px-2 font-semibold">
                Mom ({unit === 'kg' ? 'kg-cm' : 'lb-in'})
              </th>
              <th className="text-right py-2 px-2.5 font-semibold" title="Moment in pound-inches divided by 1,000 (POH Index)">
                Mom/1000
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5F0E8] font-mono tabular-nums">
            {/* Basic Empty Weight (Editable) */}
            <tr className="bg-[#F7F9F7]">
              <td className="py-2 px-2.5 font-sans font-semibold text-[#123D2A]">
                Basic Empty Weight (BEW)
              </td>
              <td className="py-2 px-2 text-right">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={Math.round(displayWeightValue(aircraft.basicEmptyWeight, unit) * 10) / 10}
                  onChange={(e) =>
                    onUpdateAircraftField(
                      'basicEmptyWeight',
                      inputWeightToLbs(Number(e.target.value), unit),
                    )
                  }
                  className="w-20 px-1.5 py-1 text-right text-xs font-mono tabular-nums bg-white border border-[#C7DBD0] rounded focus:outline-none focus:border-[#176B45]"
                  aria-label="Basic Empty Weight"
                />
              </td>
              <td className="py-2 px-2 text-right text-[#252B27]/80">
                {calc.emptyWeightArm.toFixed(2)}
              </td>
              <td className="py-2 px-2 text-right">
                {unit === 'lbs' ? (
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={Math.round(aircraft.emptyWeightMoment)}
                    onChange={(e) =>
                      onUpdateAircraftField(
                        'emptyWeightMoment',
                        Math.max(0, Number(e.target.value) || 0),
                      )
                    }
                    className="w-24 px-1.5 py-1 text-right text-xs font-mono tabular-nums bg-white border border-[#C7DBD0] rounded focus:outline-none focus:border-[#176B45]"
                    aria-label="Empty Weight Moment"
                  />
                ) : (
                  <span>{formatMoment(calc.emptyWeightMoment, unit)}</span>
                )}
              </td>
              <td className="py-2 px-2.5 text-right text-[#252B27]/75">
                {formatMomentIndex(calc.emptyWeightMoment)}
              </td>
            </tr>

            {(
              [
                { id: 'pilot' as StationId, label: 'Pilot' },
                { id: 'frontPassenger' as StationId, label: 'Front Passenger' },
                { id: 'rearLeft' as StationId, label: 'Rear Left Passenger' },
                { id: 'rearRight' as StationId, label: 'Rear Right Passenger' },
                { id: 'baggage1' as StationId, label: 'Baggage Area 1' },
                { id: 'baggage2' as StationId, label: 'Baggage Area 2' },
                { id: 'additionalCargo' as StationId, label: 'Additional Cargo' },
              ] as const
            ).map((row) => (
              <tr key={row.id} className="hover:bg-[#F7F9F7]/70">
                <td className="py-1.5 px-2.5 font-sans text-[#252B27]">{row.label}</td>
                <td className="py-1.5 px-2 text-right">{renderEditableWeightCell(row.id)}</td>
                <td className="py-1.5 px-2 text-right text-[#252B27]/80">
                  {byId[row.id].arm.toFixed(1)}
                </td>
                <td className="py-1.5 px-2 text-right font-medium text-[#123D2A]">
                  {formatMoment(byId[row.id].moment, unit)}
                </td>
                <td className="py-1.5 px-2.5 text-right text-[#252B27]/75">
                  {formatMomentIndex(byId[row.id].moment)}
                </td>
              </tr>
            ))}

            {/* Zero Fuel Weight Subtotal */}
            <tr className="bg-[#F7F9F7] border-t border-[#C7DBD0]">
              <td className="py-2 px-2.5 font-sans font-semibold text-[#252B27]">
                Zero Fuel Weight (ZFW)
              </td>
              <td className="py-2 px-2 text-right font-semibold">
                {formatWeight(calc.zeroFuelWeight, unit)}
              </td>
              <td className="py-2 px-2 text-right text-[#252B27]/80">
                {calc.zeroFuelCg.toFixed(2)}
              </td>
              <td className="py-2 px-2 text-right font-semibold">
                {formatMoment(calc.zeroFuelMoment, unit)}
              </td>
              <td className="py-2 px-2.5 text-right text-[#252B27]/80">
                {formatMomentIndex(calc.zeroFuelMoment)}
              </td>
            </tr>

            {/* Usable Fuel */}
            <tr className="hover:bg-[#F7F9F7]/70">
              <td className="py-1.5 px-2.5 font-sans text-[#252B27]">
                Fuel ({calc.fuelGallons.toFixed(1)} gal / {calc.fuelLiters.toFixed(0)} L)
              </td>
              <td className="py-1.5 px-2 text-right">{renderEditableWeightCell('fuel')}</td>
              <td className="py-1.5 px-2 text-right text-[#252B27]/80">{byId.fuel.arm.toFixed(1)}</td>
              <td className="py-1.5 px-2 text-right font-medium text-[#123D2A]">
                {formatMoment(byId.fuel.moment, unit)}
              </td>
              <td className="py-1.5 px-2.5 text-right text-[#252B27]/75">
                {formatMomentIndex(byId.fuel.moment)}
              </td>
            </tr>

            {/* RAMP CONDITION */}
            <tr className="bg-[#EDF4EF]">
              <td className="py-2 px-2.5 font-sans font-semibold text-[#123D2A]">
                Ramp Weight (Max {formatWeight(aircraft.maxRampWeight, unit, 0)})
              </td>
              <td
                className={`py-2 px-2 text-right font-semibold ${
                  calc.rampWeightStatus === 'OVERWEIGHT' ? 'text-[#D94A4A]' : 'text-[#123D2A]'
                }`}
              >
                {formatWeight(calc.rampWeight, unit)}
              </td>
              <td className="py-2 px-2 text-right text-[#252B27]/80">{calc.rampCg.toFixed(2)}</td>
              <td className="py-2 px-2 text-right font-semibold text-[#123D2A]">
                {formatMoment(calc.rampMoment, unit)}
              </td>
              <td className="py-2 px-2.5 text-right text-[#123D2A]">
                {formatMomentIndex(calc.rampMoment)}
              </td>
            </tr>

            {/* TAXI ALLOWANCE */}
            <tr className="text-[#252B27]/80">
              <td className="py-1.5 px-2.5 font-sans">
                Less Start / Taxi / Run-up Fuel Allowance
              </td>
              <td className="py-1.5 px-2 text-right">
                -{formatWeight(calc.taxiAllowanceLbs, unit)}
              </td>
              <td className="py-1.5 px-2 text-right">{aircraft.fuelArm.toFixed(1)}</td>
              <td className="py-1.5 px-2 text-right">
                -{formatMoment(calc.taxiAllowanceLbs * aircraft.fuelArm, unit)}
              </td>
              <td className="py-1.5 px-2.5 text-right">
                -{formatMomentIndex(calc.taxiAllowanceLbs * aircraft.fuelArm)}
              </td>
            </tr>

            {/* TAKEOFF CONDITION (Primary Certified Envelope Condition) */}
            <tr className="bg-[#123D2A] text-white font-bold">
              <td className="py-2.5 px-2.5 font-sans">TAKEOFF WEIGHT &amp; CG</td>
              <td className="py-2.5 px-2 text-right">
                {formatWeight(calc.takeoffWeight, unit)}
              </td>
              <td className="py-2.5 px-2 text-right">{calc.takeoffCg.toFixed(2)}</td>
              <td className="py-2.5 px-2 text-right">{formatMoment(calc.takeoffMoment, unit)}</td>
              <td className="py-2.5 px-2.5 text-right">
                {formatMomentIndex(calc.takeoffMoment)}
              </td>
            </tr>

            {/* ENROUTE FUEL BURN & LANDING WEIGHT */}
            {calc.plannedFuelBurnLbs > 0 && (
              <>
                <tr className="text-[#252B27]/80">
                  <td className="py-1.5 px-2.5 font-sans">
                    Less Planned Enroute Fuel Burn ({calc.plannedFuelBurnGal.toFixed(1)} gal)
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    -{formatWeight(calc.plannedFuelBurnLbs, unit)}
                  </td>
                  <td className="py-1.5 px-2 text-right">{aircraft.fuelArm.toFixed(1)}</td>
                  <td className="py-1.5 px-2 text-right">
                    -{formatMoment(calc.plannedFuelBurnLbs * aircraft.fuelArm, unit)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right">
                    -{formatMomentIndex(calc.plannedFuelBurnLbs * aircraft.fuelArm)}
                  </td>
                </tr>
                <tr className="bg-[#E5F0E8] font-semibold text-[#123D2A]">
                  <td className="py-2 px-2.5 font-sans">
                    Estimated Landing Weight ({calc.landingInsideEnvelope ? 'IN ENVELOPE' : 'OUTSIDE'})
                  </td>
                  <td className="py-2 px-2 text-right">
                    {formatWeight(calc.landingWeight, unit)}
                  </td>
                  <td className="py-2 px-2 text-right">{calc.landingCg.toFixed(2)}</td>
                  <td className="py-2 px-2 text-right">{formatMoment(calc.landingMoment, unit)}</td>
                  <td className="py-2 px-2.5 text-right">
                    {formatMomentIndex(calc.landingMoment)}
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>

      {/* Complete Engineering Summary Metrics Grid */}
      <div className="p-3 bg-[#F7F9F7] border-t border-[#C7DBD0] grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        <div>
          <span className="text-[#252B27]/65 block">Total Passengers</span>
          <span className="font-mono tabular-nums font-semibold text-[#123D2A]">
            {formatWeight(calc.totalPassengerWeight, unit)}
          </span>
        </div>
        <div>
          <span className="text-[#252B27]/65 block">Combined Baggage (1+2)</span>
          <span
            className={`font-mono tabular-nums font-semibold ${
              calc.combinedBaggageExceeded ? 'text-[#D94A4A]' : 'text-[#123D2A]'
            }`}
          >
            {formatWeight(calc.combinedFactoryBaggageWeight, unit)} / {aircraft.maxCombinedBaggage} lbs
          </span>
        </div>
        <div>
          <span className="text-[#252B27]/65 block">Total Useful Load</span>
          <span className="font-mono tabular-nums font-semibold text-[#123D2A]">
            {formatWeight(calc.totalUsefulLoad, unit)}
          </span>
        </div>
        <div>
          <span className="text-[#252B27]/65 block">Remaining Takeoff Load</span>
          <span
            className={`font-mono tabular-nums font-semibold ${
              calc.remainingUsefulLoad < 0 ? 'text-[#D94A4A]' : 'text-[#176B45]'
            }`}
          >
            {formatWeight(calc.remainingUsefulLoad, unit)}
          </span>
        </div>
        <div>
          <span className="text-[#252B27]/65 block">MTOW / Max Ramp</span>
          <span className="font-mono tabular-nums font-semibold text-[#123D2A]">
            {formatWeight(calc.maxAllowableGrossWeight, unit, 0)} / {formatWeight(aircraft.maxRampWeight, unit, 0)}
          </span>
        </div>
        <div>
          <span className="text-[#252B27]/65 block">Takeoff CG</span>
          <span className="font-mono tabular-nums font-semibold text-[#123D2A]">
            {calc.cg.toFixed(2)} in aft
          </span>
        </div>
      </div>
    </div>
  );
};
