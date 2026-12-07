import React from 'react';
import {
  AlertTriangle,
  BookMarked,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  DEMO_AIRCRAFT_PROFILES,
  PRESET_SCENARIOS,
  TECHNICAL_REFERENCES,
} from '../data/defaultAircraft';
import {
  AircraftProfile,
  LoadingState,
  StationId,
  VerificationTag,
  WeightUnit,
} from '../types/wb';
import { formatWeight, galToLiters } from '../utils/wbEngine';

interface TechnicalDataSourcesViewProps {
  aircraft: AircraftProfile;
  profiles: AircraftProfile[];
  unit: WeightUnit;
  onSelectAircraft: (id: string) => void;
  onApplyLoading: (loading: LoadingState, label?: string) => void;
}

const TAG_STYLES: Record<VerificationTag, string> = {
  'POH VERIFIED': 'bg-[#E5F0E8] text-[#123D2A] border-[#176B45]/40',
  'TCDS VERIFIED': 'bg-[#E5F0E8] text-[#176B45] border-[#176B45]/40',
  'SAMPLE DATA': 'bg-[#FDF7E7] text-[#7A590C] border-[#E8B84A]',
  'USER RECORD': 'bg-[#EEF2F6] text-[#1E3A5F] border-[#B4C6D8]',
  UNVERIFIED: 'bg-[#FCEAEA] text-[#8F1E1E] border-[#F0B9B9]',
};

const TagBadge: React.FC<{ tag: VerificationTag }> = ({ tag }) => (
  <span
    className={`inline-block px-1.5 py-0.5 text-[10px] font-bold rounded border whitespace-nowrap ${TAG_STYLES[tag]}`}
  >
    {tag}
  </span>
);

const STATION_ORDER: StationId[] = [
  'pilot',
  'frontPassenger',
  'rearLeft',
  'rearRight',
  'fuel',
  'baggage1',
  'baggage2',
  'additionalCargo',
];

export const TechnicalDataSourcesView: React.FC<TechnicalDataSourcesViewProps> = ({
  aircraft,
  profiles,
  unit,
  onSelectAircraft,
  onApplyLoading,
}) => {
  const pohSamplePreset = PRESET_SCENARIOS.find((p) => p.id === 'preset-poh-sample');
  const bewArm =
    aircraft.basicEmptyWeight > 0 ? aircraft.emptyWeightMoment / aircraft.basicEmptyWeight : 0;

  const isFactoryProfile = DEMO_AIRCRAFT_PROFILES.some((d) => d.id === aircraft.id);
  const bewTag: VerificationTag = aircraft.isDemoData ? 'SAMPLE DATA' : 'USER RECORD';
  const limitsTag: VerificationTag =
    aircraft.variantCode === 'CUSTOM' && !isFactoryProfile ? 'UNVERIFIED' : 'POH VERIFIED';

  const handleLoadPohSample = () => {
    const c172s = profiles.find((p) => p.variantCode === '172S') || profiles[0];
    onSelectAircraft(c172s.id);
    if (pohSamplePreset) {
      onApplyLoading(
        pohSamplePreset.buildLoading(c172s),
        'Cessna 172S POH Fig. 6-5 Sample Loading Problem',
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#123D2A] text-white rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#E5F0E8] text-xs font-semibold mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>AMT Technical Accuracy &amp; Certification Basis Reference</span>
          </div>
          <h2 className="text-xl font-bold">
            Technical Data, Limits &amp; Authoritative Sources
          </h2>
          <p className="text-xs sm:text-sm text-[#E5F0E8]/85 mt-1 max-w-3xl leading-relaxed">
            Every Cessna 172 variant specification in this simulator is traced to FAA Type Certificate Data Sheet 3A12 and the corresponding Model Pilot&apos;s Operating Handbook (POH). Aircraft-specific Basic Empty Weight records are explicitly separated and flagged as sample or user data.
          </p>
        </div>

        {pohSamplePreset && (
          <button
            type="button"
            onClick={handleLoadPohSample}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#176B45] hover:bg-[#25865A] text-white rounded border border-white/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Load 172S POH Fig. 6-5 Sample Problem</span>
          </button>
        )}
      </div>

      {/* Variant Comparison Matrix (172M / 172N / 172P / 172R / 172S) */}
      <section className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5F0E8] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#123D2A]">
              Cessna 172 Variant Comparison Matrix (TCDS 3A12 &amp; POH Section 1/2/6)
            </h3>
            <p className="text-xs text-[#252B27]/70">
              Model specifications are strictly separated per variant — never mixed across model years
            </p>
          </div>
          <TagBadge tag="TCDS VERIFIED" />
        </div>

        <div className="overflow-x-auto border border-[#DCE9E1] rounded-md">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#E5F0E8] text-[#123D2A] border-b border-[#C7DBD0]">
                <th className="text-left py-2 px-2.5 font-semibold">Model</th>
                <th className="text-left py-2 px-2.5 font-semibold">Years</th>
                <th className="text-left py-2 px-2.5 font-semibold">Engine / BHP</th>
                <th className="text-right py-2 px-2.5 font-semibold">Max Ramp</th>
                <th className="text-right py-2 px-2.5 font-semibold">MTOW / MLW</th>
                <th className="text-right py-2 px-2.5 font-semibold">Fuel (Tot / Usable)</th>
                <th className="text-right py-2 px-2.5 font-semibold">Fwd CG @ MTOW</th>
                <th className="text-right py-2 px-2.5 font-semibold">Aft CG</th>
                <th className="text-right py-2 px-2.5 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4EF] font-mono tabular-nums">
              {DEMO_AIRCRAFT_PROFILES.map((v) => {
                const isActive = v.id === aircraft.id;
                const fwdAtMax = Math.max(...v.envelopePolygon.map((p) => p.cg)) > 0
                  ? v.envelopePolygon.find((p) => p.weight === v.maxGrossWeight && p.cg < 45)?.cg ?? v.forwardCgLimit
                  : v.forwardCgLimit;
                const hasProfile = profiles.some((p) => p.id === v.id);

                return (
                  <tr
                    key={v.id}
                    className={isActive ? 'bg-[#E5F0E8]/60 font-semibold' : 'bg-white hover:bg-[#F7F9F7]'}
                  >
                    <td className="py-2 px-2.5 font-sans font-bold text-[#123D2A] whitespace-nowrap">
                      {v.model}
                    </td>
                    <td className="py-2 px-2.5 font-sans text-[#252B27]/80 whitespace-nowrap">
                      {v.modelYears}
                    </td>
                    <td className="py-2 px-2.5 font-sans text-[#252B27]">
                      {v.engineModel} ({v.engineHorsepower} HP)
                    </td>
                    <td className="py-2 px-2.5 text-right">{v.maxRampWeight.toLocaleString()} lbs</td>
                    <td className="py-2 px-2.5 text-right">{v.maxGrossWeight.toLocaleString()} lbs</td>
                    <td className="py-2 px-2.5 text-right whitespace-nowrap">
                      {v.totalFuelCapacityGal} / {v.fuelCapacityGal} gal
                    </td>
                    <td className="py-2 px-2.5 text-right">{fwdAtMax.toFixed(1)} in</td>
                    <td className="py-2 px-2.5 text-right">{v.aftCgLimit.toFixed(1)} in</td>
                    <td className="py-2 px-2.5 text-right font-sans">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-[#176B45] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : hasProfile ? (
                        <button
                          type="button"
                          onClick={() => onSelectAircraft(v.id)}
                          className="px-2 py-0.5 text-[11px] font-medium bg-[#176B45] hover:bg-[#123D2A] text-white rounded cursor-pointer"
                        >
                          Select
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#252B27]/50">Custom</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Aircraft General Specs & Weight Limits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* General Specifications & Powerplant */}
        <section className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5F0E8] pb-2">
            <h3 className="text-sm font-bold text-[#123D2A]">
              Active Airframe &amp; Powerplant Specifications
            </h3>
            <TagBadge tag={limitsTag} />
          </div>

          <div className="divide-y divide-[#EDF4EF] text-xs">
            {[
              { label: 'Manufacturer', value: aircraft.manufacturer, tag: limitsTag },
              { label: 'Model & Variant', value: `${aircraft.model} — ${aircraft.variant} (${aircraft.modelYears})`, tag: limitsTag },
              { label: 'Certification Category', value: `${aircraft.category} Category (TCDS 3A12)`, tag: limitsTag },
              { label: 'Engine Model & Rating', value: `${aircraft.engineModel} · ${aircraft.engineHorsepower} BHP`, tag: limitsTag },
              { label: 'Propeller Model', value: aircraft.propellerModel, tag: limitsTag },
              { label: 'Seating Capacity', value: `${aircraft.seats} seats (2 front, 2 rear)`, tag: limitsTag },
              { label: 'Oil Sump Capacity', value: `${aircraft.oilCapacityQuarts} quarts`, tag: limitsTag },
              { label: 'Reference Datum', value: aircraft.datumDescription, tag: 'TCDS VERIFIED' as VerificationTag },
              { label: 'POH / AFM Reference', value: `${aircraft.pohDocumentNumber} (${aircraft.pohRevision}) · ${aircraft.pohSectionRef}`, tag: limitsTag },
            ].map((row) => (
              <div key={row.label} className="py-1.5 flex items-center justify-between gap-2">
                <span className="text-[#252B27]/75 font-medium">{row.label}</span>
                <div className="flex items-center gap-2 text-right">
                  <span className="font-semibold text-[#123D2A]">{row.value}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Empty Weight Record Separation */}
          <div className="p-3 rounded-md bg-[#F7F9F7] border border-[#DCE9E1] space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#123D2A]">
                Aircraft-Specific Basic Empty Weight Record
              </span>
              <TagBadge tag={bewTag} />
            </div>
            <div className="grid grid-cols-3 gap-2 font-mono tabular-nums pt-1">
              <div>
                <span className="font-sans text-[11px] text-[#252B27]/65 block">BEW</span>
                <strong className="text-[#123D2A]">{formatWeight(aircraft.basicEmptyWeight, unit, 1)}</strong>
              </div>
              <div>
                <span className="font-sans text-[11px] text-[#252B27]/65 block">BEW Arm</span>
                <strong className="text-[#123D2A]">{bewArm.toFixed(2)} in</strong>
              </div>
              <div>
                <span className="font-sans text-[11px] text-[#252B27]/65 block">BEW Moment</span>
                <strong className="text-[#123D2A]">
                  {Math.round(aircraft.emptyWeightMoment).toLocaleString()} lb-in
                </strong>
              </div>
            </div>
            {aircraft.equipmentChangesNote && (
              <p className="text-[11px] text-[#252B27]/80 pt-1">
                <strong>Equipment Note:</strong> {aircraft.equipmentChangesNote}
              </p>
            )}
            {aircraft.installedModifications && (
              <p className="text-[11px] text-[#252B27]/80">
                <strong>Installed Modifications / STCs:</strong> {aircraft.installedModifications}
              </p>
            )}
          </div>
        </section>

        {/* Certified Weight, Fuel & Baggage Limits + Formulas */}
        <section className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5F0E8] pb-2">
            <h3 className="text-sm font-bold text-[#123D2A]">
              Weight, Fuel &amp; Baggage Limits
            </h3>
            <TagBadge tag={limitsTag} />
          </div>

          <div className="divide-y divide-[#EDF4EF] text-xs font-mono tabular-nums">
            {[
              { label: 'Max Ramp Weight', value: formatWeight(aircraft.maxRampWeight, unit, 0) },
              { label: 'Max Takeoff Weight (MTOW)', value: formatWeight(aircraft.maxGrossWeight, unit, 0) },
              { label: 'Max Landing Weight (MLW)', value: formatWeight(aircraft.maxLandingWeight, unit, 0) },
              { label: 'Standard Start/Taxi/Run-Up Allowance', value: formatWeight(aircraft.taxiFuelAllowanceLbs, unit, 0) },
              { label: 'Max Zero-Fuel Weight', value: aircraft.maxZeroFuelWeightNote },
              {
                label: 'Fuel Capacity (Total / Usable / Unusable)',
                value: `${aircraft.totalFuelCapacityGal} / ${aircraft.fuelCapacityGal} / ${aircraft.unusableFuelGal} gal (${galToLiters(aircraft.fuelCapacityGal).toFixed(1)} L usable)`,
              },
              { label: 'Fuel Density & Tank Arm', value: `${aircraft.fuelWeightPerGal.toFixed(1)} lbs/gal @ ${aircraft.fuelArm.toFixed(1)} in` },
              { label: 'Baggage Area 1 / Area 2 Limits', value: `${aircraft.stations.baggage1.maxWeight} lbs (95") / ${aircraft.stations.baggage2.maxWeight} lbs (123")` },
              { label: 'Combined Baggage (Area 1 + Area 2 Max)', value: `${aircraft.maxCombinedBaggage} lbs (POH Section 2 & 6)` },
              { label: 'Overall CG Range (at lower weights)', value: `${aircraft.forwardCgLimit.toFixed(1)} in to ${aircraft.aftCgLimit.toFixed(1)} in` },
            ].map((row) => (
              <div key={row.label} className="py-1.5 flex items-center justify-between gap-2">
                <span className="font-sans text-[#252B27]/75 font-medium">{row.label}</span>
                <span className="font-semibold text-[#123D2A] text-right">{row.value}</span>
              </div>
            ))}
          </div>

          {/* Mathematical Formulas Used */}
          <div className="p-3 rounded-md bg-[#E5F0E8]/60 border border-[#C7DBD0] space-y-1.5 text-xs">
            <div className="font-bold text-[#123D2A] flex items-center gap-1.5">
              <FileCheck2 className="w-3.5 h-3.5 text-[#176B45]" />
              <span>Engineering Calculation Formulas (FAA-H-8083-1B &amp; Cessna POH)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px] text-[#123D2A]">
              <div className="bg-white px-2 py-1 rounded border border-[#DCE9E1]">
                Moment (lb-in) = Weight × Arm
              </div>
              <div className="bg-white px-2 py-1 rounded border border-[#DCE9E1]">
                Moment Index = Moment ÷ 1,000
              </div>
              <div className="bg-white px-2 py-1 rounded border border-[#DCE9E1]">
                CG (in) = Total Moment ÷ Total Weight
              </div>
              <div className="bg-white px-2 py-1 rounded border border-[#DCE9E1]">
                Takeoff Wt = Ramp Wt − Taxi Burn
              </div>
              <div className="bg-white px-2 py-1 rounded border border-[#DCE9E1]">
                Landing Wt = Takeoff Wt − Enroute Burn
              </div>
              <div className="bg-white px-2 py-1 rounded border border-[#DCE9E1]">
                1 lb = 0.453592 kg | 1 gal = 3.7854 L
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Station Arms & Envelope Vertices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
          <h3 className="text-sm font-bold text-[#123D2A] border-b border-[#E5F0E8] pb-2">
            Station Arms &amp; Structural Limits ({aircraft.model})
          </h3>
          <div className="overflow-x-auto border border-[#DCE9E1] rounded">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F7F9F7] text-[#123D2A] border-b border-[#DCE9E1]">
                  <th className="text-left py-2 px-2.5 font-semibold">Station</th>
                  <th className="text-left py-2 px-2.5 font-semibold">POH Station Range</th>
                  <th className="text-right py-2 px-2.5 font-semibold">Arm</th>
                  <th className="text-right py-2 px-2.5 font-semibold">Limit</th>
                  <th className="text-right py-2 px-2.5 font-semibold">Basis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF] font-mono tabular-nums">
                {STATION_ORDER.map((id) => {
                  const st = aircraft.stations[id];
                  const stTag: VerificationTag =
                    st.isFactoryStation === false ? 'UNVERIFIED' : 'POH VERIFIED';
                  return (
                    <tr key={id}>
                      <td className="py-1.5 px-2.5 font-sans font-medium text-[#123D2A]">
                        {st.name}
                      </td>
                      <td className="py-1.5 px-2.5 font-sans text-[#252B27]/75">
                        {st.stationRange || '—'}
                      </td>
                      <td className="py-1.5 px-2.5 text-right">{st.arm.toFixed(1)} in</td>
                      <td className="py-1.5 px-2.5 text-right">{st.maxWeight.toFixed(0)} lbs</td>
                      <td className="py-1.5 px-2.5 text-right font-sans">
                        <TagBadge tag={stTag} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5F0E8] pb-2">
            <h3 className="text-sm font-bold text-[#123D2A]">
              Approved CG Envelope Vertices ({aircraft.model})
            </h3>
            <TagBadge tag={limitsTag} />
          </div>
          <div className="overflow-x-auto border border-[#DCE9E1] rounded">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#F7F9F7] text-[#123D2A] border-b border-[#DCE9E1]">
                  <th className="text-left py-2 px-3 font-semibold">Vertex #</th>
                  <th className="text-right py-2 px-3 font-semibold">Weight (lbs)</th>
                  <th className="text-right py-2 px-3 font-semibold">CG (in aft datum)</th>
                  <th className="text-right py-2 px-3 font-semibold">Moment (lb-in)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF4EF] font-mono tabular-nums">
                {aircraft.envelopePolygon.map((pt, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-3 text-[#252B27]/70">#{idx + 1}</td>
                    <td className="py-1.5 px-3 text-right font-semibold text-[#123D2A]">
                      {pt.weight.toLocaleString()} lbs
                    </td>
                    <td className="py-1.5 px-3 text-right">{pt.cg.toFixed(1)} in</td>
                    <td className="py-1.5 px-3 text-right text-[#252B27]/80">
                      {Math.round(pt.weight * pt.cg).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-2.5 rounded bg-[#FDF7E7] border border-[#E8B84A] text-[11px] text-[#5C4106] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B58214]" />
            <span>
              <strong>Educational Pitch Tendency vs. Static Ground Tipping:</strong> The simulator&apos;s 2D/3D nose-down and tail-down tilt illustrates longitudinal CG shift relative to reference CG. On a real parked tricycle-gear Cessna 172, the aircraft sits level on its nose gear unless CG moves aft of the main landing gear (~44–58 in depending on strut geometry), which causes static tail-tipping.
            </span>
          </div>
        </section>
      </div>

      {/* Authoritative References Table */}
      <section className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-[#E5F0E8] pb-2">
          <BookMarked className="w-4 h-4 text-[#176B45]" />
          <h3 className="text-sm font-bold text-[#123D2A]">
            Authoritative Technical References &amp; Documentation Registry
          </h3>
        </div>
        <div className="overflow-x-auto border border-[#DCE9E1] rounded">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#E5F0E8] text-[#123D2A] border-b border-[#C7DBD0]">
                <th className="text-left py-2 px-3 font-semibold">Document Title</th>
                <th className="text-left py-2 px-3 font-semibold">Applicable Model(s)</th>
                <th className="text-left py-2 px-3 font-semibold">Document / Revision</th>
                <th className="text-left py-2 px-3 font-semibold">Section / Page</th>
                <th className="text-left py-2 px-3 font-semibold">Verified</th>
                <th className="text-right py-2 px-3 font-semibold">Portal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4EF]">
              {TECHNICAL_REFERENCES.map((doc) => (
                <tr key={doc.id} className="hover:bg-[#F7F9F7]">
                  <td className="py-2 px-3 font-semibold text-[#123D2A]">
                    <div>{doc.title}</div>
                    {doc.notes && (
                      <div className="text-[11px] font-normal text-[#252B27]/70 mt-0.5">
                        {doc.notes}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 text-[#252B27]">{doc.aircraftModel}</td>
                  <td className="py-2 px-3 font-mono text-[11px] text-[#123D2A]">{doc.revision}</td>
                  <td className="py-2 px-3 text-[#252B27]/85">{doc.sectionOrPage}</td>
                  <td className="py-2 px-3 font-mono text-[11px] whitespace-nowrap">
                    {doc.lastVerified}
                  </td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <a
                      href={doc.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#176B45] hover:underline font-medium"
                    >
                      <span>Source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
