import React from 'react';
import { AlertTriangle, Download, Printer, X } from 'lucide-react';
import { AircraftProfile, WBCalculationResult, WeightUnit } from '../types/wb';
import { formatMoment, formatMomentIndex, formatWeight } from '../utils/wbEngine';
import { generateWeightBalancePDF } from '../utils/pdfExport';
import { CGEnvelopeChart } from './CGEnvelopeChart';

interface ReportGeneratorModalProps {
  isOpen: boolean;
  aircraft: AircraftProfile;
  calc: WBCalculationResult;
  unit: WeightUnit;
  onClose: () => void;
}

export const ReportGeneratorModal: React.FC<ReportGeneratorModalProps> = ({
  isOpen,
  aircraft,
  calc,
  unit,
  onClose,
}) => {
  if (!isOpen) return null;

  const hasMissingData = calc.validationIssues.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex items-start justify-center overflow-y-auto p-3 sm:p-6">
      <div className="bg-white border border-[#C7DBD0] rounded-lg w-full max-w-4xl shadow-xl overflow-hidden print-sheet">
        {/* Modal Action Bar (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#123D2A] text-white">
          <div>
            <h2 className="text-sm font-bold">
              Aircraft Weight &amp; Balance Report Preview
            </h2>
            <p className="text-xs text-[#E5F0E8]/80">
              Review engineering worksheet data prior to PDF download or printing
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={hasMissingData}
              onClick={() => generateWeightBalancePDF(aircraft, calc, unit)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#176B45] hover:bg-[#25865A] disabled:opacity-45 disabled:cursor-not-allowed text-white rounded border border-white/20 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              disabled={hasMissingData}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white text-[#123D2A] hover:bg-[#E5F0E8] disabled:opacity-45 disabled:cursor-not-allowed rounded cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Report</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded hover:bg-white/10 text-white cursor-pointer"
              aria-label="Close report modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-6 space-y-5 text-[#252B27]">
          {/* Validation Blocker */}
          {hasMissingData && (
            <div className="p-4 rounded-md bg-[#FCEAEA] border border-[#D94A4A] text-xs text-[#7D1A1A] space-y-1">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4" />
                <span>Report Generation Blocked — Missing or Invalid Aircraft Data</span>
              </div>
              <p>
                Complete the following required aircraft configuration fields in the Aircraft Config tab before exporting or printing a report:
              </p>
              <ul className="list-disc pl-5">
                {calc.validationIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Green Engineering Report Header */}
          <div className="bg-[#123D2A] text-white p-4 rounded-md flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] tracking-wider font-semibold text-[#E5F0E8]">
                AVIATION MAINTENANCE WEIGHT &amp; BALANCE RECORD · {aircraft.category.toUpperCase()} CATEGORY
              </div>
              <h1 className="text-lg font-bold mt-0.5">
                {aircraft.model || 'Unspecified Model'} — {aircraft.variant || 'Standard'}
              </h1>
              <div className="text-[11px] text-[#E5F0E8]/80 mt-0.5">
                POH Ref: {aircraft.pohDocumentNumber} ({aircraft.pohRevision}) · {aircraft.engineModel}
              </div>
            </div>
            <div className="text-right text-xs font-mono space-y-0.5">
              <div>REG: {aircraft.registration || 'MISSING'}</div>
              <div>S/N: {aircraft.serialNumber || 'MISSING'}</div>
              <div>DATE: {new Date().toLocaleDateString()}</div>
            </div>
          </div>

          {aircraft.isDemoData && (
            <div className="px-3 py-2 text-xs bg-[#FDF7E7] border border-[#E8B84A] rounded text-[#5C4106]">
              <strong>SAMPLE BEW RECORD NOTICE:</strong> POH/TCDS model limits are verified for {aircraft.model}, while Basic Empty Weight and Empty Moment represent sample training data. Confirm against the specific aircraft&apos;s FAA Weight &amp; Balance Record before flight.
            </div>
          )}

          {/* Reference Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F7F9F7] border border-[#C7DBD0] rounded p-3 font-mono tabular-nums">
            <div>
              <span className="font-sans text-[#252B27]/65 block">Basic Empty Weight</span>
              <strong className="text-[#123D2A]">{formatWeight(calc.basicEmptyWeight, unit)}</strong>
            </div>
            <div>
              <span className="font-sans text-[#252B27]/65 block">Max Ramp / MTOW</span>
              <strong className="text-[#123D2A]">
                {formatWeight(aircraft.maxRampWeight, unit, 0)} / {formatWeight(calc.maxAllowableGrossWeight, unit, 0)}
              </strong>
            </div>
            <div>
              <span className="font-sans text-[#252B27]/65 block">Combined Baggage Limit</span>
              <strong className="text-[#123D2A]">
                {calc.combinedFactoryBaggageWeight.toFixed(0)} / {aircraft.maxCombinedBaggage} lbs
              </strong>
            </div>
            <div>
              <span className="font-sans text-[#252B27]/65 block">CG Limits (@ Takeoff Wt)</span>
              <strong className="text-[#123D2A]">
                {calc.forwardCgLimitAtWeight.toFixed(2)} – {calc.aftCgLimitAtWeight.toFixed(2)} in
              </strong>
            </div>
          </div>

          {/* Complete Loading Table */}
          <table className="w-full text-xs border border-[#C7DBD0] border-collapse">
            <thead>
              <tr className="bg-[#E5F0E8] text-[#123D2A] border-b border-[#C7DBD0]">
                <th className="text-left py-2 px-3">Loading Station / Condition</th>
                <th className="text-right py-2 px-3">Weight ({unit})</th>
                <th className="text-right py-2 px-3">Arm (in)</th>
                <th className="text-right py-2 px-3">
                  Moment ({unit === 'kg' ? 'kg-cm' : 'lb-in'})
                </th>
                <th className="text-right py-2 px-3">Mom/1000</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5F0E8] font-mono tabular-nums">
              <tr>
                <td className="py-1.5 px-3 font-sans font-semibold">Basic Empty Weight</td>
                <td className="py-1.5 px-3 text-right">{formatWeight(calc.basicEmptyWeight, unit)}</td>
                <td className="py-1.5 px-3 text-right">{calc.emptyWeightArm.toFixed(2)}</td>
                <td className="py-1.5 px-3 text-right">{formatMoment(calc.emptyWeightMoment, unit)}</td>
                <td className="py-1.5 px-3 text-right">{formatMomentIndex(calc.emptyWeightMoment)}</td>
              </tr>
              {calc.stationResults.map((st) => (
                <tr key={st.id}>
                  <td className="py-1.5 px-3 font-sans">
                    {st.name}
                    {st.id === 'fuel' ? ` (${calc.fuelGallons.toFixed(1)} gal / ${calc.fuelLiters.toFixed(0)} L)` : ''}
                  </td>
                  <td className="py-1.5 px-3 text-right">{formatWeight(st.weight, unit)}</td>
                  <td className="py-1.5 px-3 text-right">{st.arm.toFixed(2)}</td>
                  <td className="py-1.5 px-3 text-right">{formatMoment(st.moment, unit)}</td>
                  <td className="py-1.5 px-3 text-right">{formatMomentIndex(st.moment)}</td>
                </tr>
              ))}
              <tr className="bg-[#F7F9F7] font-semibold">
                <td className="py-1.5 px-3 font-sans">Zero Fuel Weight (ZFW)</td>
                <td className="py-1.5 px-3 text-right">{formatWeight(calc.zeroFuelWeight, unit)}</td>
                <td className="py-1.5 px-3 text-right">{calc.zeroFuelCg.toFixed(2)}</td>
                <td className="py-1.5 px-3 text-right">{formatMoment(calc.zeroFuelMoment, unit)}</td>
                <td className="py-1.5 px-3 text-right">{formatMomentIndex(calc.zeroFuelMoment)}</td>
              </tr>
              <tr className="bg-[#EDF4EF] font-semibold">
                <td className="py-1.5 px-3 font-sans">Ramp Weight</td>
                <td className="py-1.5 px-3 text-right">{formatWeight(calc.rampWeight, unit)}</td>
                <td className="py-1.5 px-3 text-right">{calc.rampCg.toFixed(2)}</td>
                <td className="py-1.5 px-3 text-right">{formatMoment(calc.rampMoment, unit)}</td>
                <td className="py-1.5 px-3 text-right">{formatMomentIndex(calc.rampMoment)}</td>
              </tr>
              <tr>
                <td className="py-1.5 px-3 font-sans">Less Start/Taxi Allowance</td>
                <td className="py-1.5 px-3 text-right">-{formatWeight(calc.taxiAllowanceLbs, unit)}</td>
                <td className="py-1.5 px-3 text-right">{aircraft.fuelArm.toFixed(2)}</td>
                <td className="py-1.5 px-3 text-right">-{formatMoment(calc.taxiAllowanceLbs * aircraft.fuelArm, unit)}</td>
                <td className="py-1.5 px-3 text-right">-{formatMomentIndex(calc.taxiAllowanceLbs * aircraft.fuelArm)}</td>
              </tr>
              <tr className="bg-[#123D2A] text-white font-bold">
                <td className="py-2 px-3 font-sans">TAKEOFF WEIGHT &amp; CG</td>
                <td className="py-2 px-3 text-right">{formatWeight(calc.takeoffWeight, unit)}</td>
                <td className="py-2 px-3 text-right">{calc.takeoffCg.toFixed(2)}</td>
                <td className="py-2 px-3 text-right">{formatMoment(calc.takeoffMoment, unit)}</td>
                <td className="py-2 px-3 text-right">{formatMomentIndex(calc.takeoffMoment)}</td>
              </tr>
              {calc.plannedFuelBurnLbs > 0 && (
                <tr className="bg-[#E5F0E8] font-semibold">
                  <td className="py-1.5 px-3 font-sans">
                    Estimated Landing Weight (-{calc.plannedFuelBurnGal.toFixed(1)} gal burn)
                  </td>
                  <td className="py-1.5 px-3 text-right">{formatWeight(calc.landingWeight, unit)}</td>
                  <td className="py-1.5 px-3 text-right">{calc.landingCg.toFixed(2)}</td>
                  <td className="py-1.5 px-3 text-right">{formatMoment(calc.landingMoment, unit)}</td>
                  <td className="py-1.5 px-3 text-right">{formatMomentIndex(calc.landingMoment)}</td>
                </tr>
              )}
            </tbody>
          </table>

          {/* Envelope + Final Engineering Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <CGEnvelopeChart aircraft={aircraft} calc={calc} unit={unit} compact />

            <div className="border border-[#C7DBD0] rounded-lg p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#E5F0E8] pb-2">
                <span className="font-bold text-[#123D2A]">FINAL WEIGHT &amp; BALANCE ANALYSIS</span>
                <span
                  className={`px-2 py-0.5 font-bold rounded text-white ${
                    calc.overallStatus === 'UNSAFE'
                      ? 'bg-[#D94A4A]'
                      : calc.overallStatus === 'WARNING'
                        ? 'bg-[#E8B84A] text-[#252B27]'
                        : 'bg-[#176B45]'
                  }`}
                >
                  {calc.overallStatus}
                </span>
              </div>

              <div className="space-y-1.5 font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="font-sans text-[#252B27]/75">Takeoff CG:</span>
                  <strong>{calc.cg.toFixed(2)} in ({calc.cgStatus})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-[#252B27]/75">Ramp / Takeoff Status:</span>
                  <strong>{calc.rampWeightStatus} / {calc.grossWeightStatus}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-[#252B27]/75">Remaining Takeoff Load:</span>
                  <strong>{formatWeight(calc.remainingUsefulLoad, unit)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-[#252B27]/75">Pitch Tendency Model:</span>
                  <strong>{calc.pitchTendency} ({calc.pitchAngleDeg.toFixed(1)}°)</strong>
                </div>
              </div>

              <div className="pt-2 border-t border-[#E5F0E8] space-y-1">
                <div className="font-semibold text-[#123D2A]">Engineering Findings</div>
                {calc.alerts.length === 0 ? (
                  <p className="text-[#176B45]">
                    Aircraft loading is balanced, within Ramp/Takeoff/Landing limits, and inside the approved CG envelope.
                  </p>
                ) : (
                  <ul className="list-disc pl-4 space-y-1 text-[#252B27]/85">
                    {calc.alerts.map((a) => (
                      <li key={a.id}>
                        <strong>{a.title}:</strong> {a.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
