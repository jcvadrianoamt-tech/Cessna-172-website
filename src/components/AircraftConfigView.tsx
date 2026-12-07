import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Download,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEMO_AIRCRAFT_PROFILES } from '../data/defaultAircraft';
import { AircraftProfile, EnvelopePoint, StationId } from '../types/wb';
import { validateAircraftProfile } from '../utils/wbEngine';

interface AircraftConfigViewProps {
  profiles: AircraftProfile[];
  activeAircraftId: string;
  onSelectAircraft: (id: string) => void;
  onUpdateAircraft: (updated: AircraftProfile) => void;
  onCreateAircraft: () => void;
  onDuplicateAircraft: (id: string) => void;
  onDeleteAircraft: (id: string) => void;
  onImportProfiles: (imported: AircraftProfile[]) => void;
  onResetDemoProfiles: () => void;
}

const STATION_KEYS: StationId[] = [
  'pilot',
  'frontPassenger',
  'rearLeft',
  'rearRight',
  'baggage1',
  'baggage2',
  'additionalCargo',
];

function normalizeImportedProfile(item: Partial<AircraftProfile>): AircraftProfile {
  const base = DEMO_AIRCRAFT_PROFILES[0];
  return {
    ...base,
    ...item,
    stations: {
      ...base.stations,
      ...(item.stations || {}),
    },
    envelopePolygon:
      Array.isArray(item.envelopePolygon) && item.envelopePolygon.length >= 3
        ? item.envelopePolygon
        : base.envelopePolygon,
  };
}

export const AircraftConfigView: React.FC<AircraftConfigViewProps> = ({
  profiles,
  activeAircraftId,
  onSelectAircraft,
  onUpdateAircraft,
  onCreateAircraft,
  onDuplicateAircraft,
  onDeleteAircraft,
  onImportProfiles,
  onResetDemoProfiles,
}) => {
  const active = profiles.find((p) => p.id === activeAircraftId) || profiles[0];
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const validationIssues = validateAircraftProfile(active);

  const updateField = <K extends keyof AircraftProfile>(
    key: K,
    value: AircraftProfile[K],
  ) => {
    onUpdateAircraft({ ...active, [key]: value });
  };

  const applyFactoryVariantSpecs = (variantId: string) => {
    const template = DEMO_AIRCRAFT_PROFILES.find((d) => d.id === variantId);
    if (!template) return;
    onUpdateAircraft({
      ...template,
      id: active.id,
      name: active.isDemoData ? template.name : active.name,
      registration: active.isDemoData ? template.registration : active.registration,
      serialNumber: active.isDemoData ? template.serialNumber : active.serialNumber,
      basicEmptyWeight: active.isDemoData ? template.basicEmptyWeight : active.basicEmptyWeight,
      emptyWeightMoment: active.isDemoData ? template.emptyWeightMoment : active.emptyWeightMoment,
      isDemoData: active.isDemoData,
      equipmentChangesNote: active.equipmentChangesNote,
      installedModifications: active.installedModifications,
    });
    setImportFeedback(`Applied verified ${template.model} TCDS/POH specifications.`);
  };

  const updateStation = (
    id: StationId,
    field: 'arm' | 'maxWeight',
    value: number,
  ) => {
    const num = Number.isFinite(value) && value >= 0 ? value : 0;
    onUpdateAircraft({
      ...active,
      stations: {
        ...active.stations,
        [id]: {
          ...active.stations[id],
          [field]: num,
        },
      },
    });
  };

  const updateEnvelopePoint = (idx: number, field: keyof EnvelopePoint, val: number) => {
    const next = active.envelopePolygon.map((pt, i) =>
      i === idx ? { ...pt, [field]: Number.isFinite(val) ? val : 0 } : pt,
    );
    updateField('envelopePolygon', next);
  };

  const addEnvelopePoint = () => {
    const last = active.envelopePolygon[active.envelopePolygon.length - 1] || {
      weight: active.maxGrossWeight,
      cg: active.aftCgLimit,
    };
    updateField('envelopePolygon', [...active.envelopePolygon, { ...last }]);
  };

  const removeEnvelopePoint = (idx: number) => {
    if (active.envelopePolygon.length <= 3) return;
    updateField(
      'envelopePolygon',
      active.envelopePolygon.filter((_, i) => i !== idx),
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(profiles, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `c172-aircraft-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const valid = arr
          .filter(
            (item) =>
              item &&
              typeof item.model === 'string' &&
              typeof item.basicEmptyWeight === 'number' &&
              item.stations,
          )
          .map((item) => normalizeImportedProfile(item));
        if (valid.length === 0) {
          setImportFeedback('Invalid aircraft JSON format. No valid profiles found.');
          return;
        }
        onImportProfiles(valid);
        setImportFeedback(`Imported ${valid.length} aircraft profile(s) successfully.`);
      } catch {
        setImportFeedback('Failed to parse JSON file. Ensure valid JSON encoding.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const emptyArm =
    active.basicEmptyWeight > 0 ? active.emptyWeightMoment / active.basicEmptyWeight : 0;

  return (
    <div className="space-y-4">
      {/* Data Verification Advisory Banner */}
      <div className="flex flex-wrap items-start justify-between gap-3 p-3.5 rounded-lg bg-[#FDF7E7] border border-[#E8B84A] text-[#5C4106]">
        <div className="flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B58214]" />
          <div>
            <div className="font-bold text-[#4A3404]">
              POH Limits vs. Aircraft-Specific Weight &amp; Balance Record
            </div>
            <p className="mt-0.5 leading-relaxed">
              Model weight limits, fuel capacities, station arms, and CG envelopes match verified FAA TCDS 3A12 / POH data for each Cessna 172 variant. Basic Empty Weight and Empty Moment pre-loaded here are <strong>SAMPLE DATA</strong>—always enter the specific aircraft&apos;s current Weight &amp; Balance Record and Equipment List changes before operational dispatch.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onResetDemoProfiles}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#E8B84A] rounded hover:bg-[#FAF1D6] text-[#4A3404] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restore All 5 Variants</span>
        </button>
      </div>

      {/* Profile Selector & Toolbar */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5F0E8]">
          <div>
            <h2 className="text-base font-bold text-[#123D2A]">
              Aircraft Profile &amp; Variant Management
            </h2>
            <p className="text-xs text-[#252B27]/70">
              Select Cessna 172M / 172N / 172P / 172R / 172S or configure a custom aircraft record
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCreateAircraft}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#176B45] hover:bg-[#123D2A] text-white rounded cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Profile</span>
            </button>
            <button
              type="button"
              onClick={() => onDuplicateAircraft(active.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F7F9F7] hover:bg-[#E5F0E8] border border-[#C7DBD0] text-[#123D2A] rounded cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F7F9F7] hover:bg-[#E5F0E8] border border-[#C7DBD0] text-[#123D2A] rounded cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F7F9F7] hover:bg-[#E5F0E8] border border-[#C7DBD0] text-[#123D2A] rounded cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>

        {importFeedback && (
          <div className="mt-3 p-2.5 text-xs rounded bg-[#E5F0E8] border border-[#C7DBD0] text-[#123D2A] flex items-center justify-between">
            <span>{importFeedback}</span>
            <button
              type="button"
              onClick={() => setImportFeedback(null)}
              className="text-[#176B45] font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Saved Profiles List */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-2.5 mt-3">
          {profiles.map((p) => {
            const isSelected = p.id === active.id;
            return (
              <div
                key={p.id}
                className={`p-3 rounded-md border transition-colors ${
                  isSelected
                    ? 'bg-[#E5F0E8] border-[#176B45]'
                    : 'bg-[#F7F9F7] border-[#DCE9E1] hover:border-[#95B8A4]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAircraft(p.id)}
                    className="text-left flex-1 cursor-pointer min-w-0"
                  >
                    <div className="text-xs font-bold text-[#123D2A] truncate">
                      {p.model} ({p.variantCode})
                    </div>
                    <div className="text-[11px] font-mono text-[#252B27]/75 mt-0.5 truncate">
                      {p.registration} · {p.isDemoData ? 'SAMPLE' : 'USER'}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#252B27]/70 mt-1">
                      BEW {p.basicEmptyWeight} · MTOW {p.maxGrossWeight}
                    </div>
                  </button>
                  {profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="p-1 text-[#252B27]/50 hover:text-[#D94A4A] cursor-pointer shrink-0"
                      title="Delete aircraft profile"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Validation Warnings */}
      {validationIssues.length > 0 && (
        <div className="p-3 rounded-lg bg-[#FCEAEA] border border-[#D94A4A] text-xs text-[#7D1A1A]">
          <div className="font-bold mb-1">Active Profile Validation Errors</div>
          <ul className="list-disc pl-4 space-y-0.5">
            {validationIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Detailed Active Aircraft Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Identification, Powerplant & Weight Limits */}
        <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5F0E8] pb-2">
            <h3 className="text-sm font-semibold text-[#123D2A]">
              Airframe, Powerplant &amp; Certified Limits
            </h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Apply verified factory variant specs"
                value=""
                onChange={(e) => {
                  if (e.target.value) applyFactoryVariantSpecs(e.target.value);
                }}
                className="px-2 py-1 text-[11px] bg-[#E5F0E8] border border-[#C7DBD0] rounded text-[#123D2A] font-medium"
              >
                <option value="">Apply Variant Template...</option>
                {DEMO_AIRCRAFT_PROFILES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.model} ({d.engineHorsepower} HP)
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs text-[#252B27] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active.isDemoData}
                  onChange={(e) => updateField('isDemoData', e.target.checked)}
                  className="accent-[#176B45]"
                />
                <span>Sample BEW</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Profile Name</label>
              <input
                type="text"
                value={active.name}
                onChange={(e) => updateField('name', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Aircraft Model &amp; Years</label>
              <input
                type="text"
                value={active.model}
                onChange={(e) => updateField('model', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Variant / Engine Rating</label>
              <input
                type="text"
                value={active.variant}
                onChange={(e) => updateField('variant', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Certification Category</label>
              <select
                value={active.category}
                onChange={(e) => updateField('category', e.target.value as 'Normal' | 'Utility')}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              >
                <option value="Normal">Normal Category (Full 4-Seat &amp; Baggage)</option>
                <option value="Utility">Utility Category (No Rear Pax / No Baggage)</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Registration Number</label>
              <input
                type="text"
                value={active.registration}
                onChange={(e) => updateField('registration', e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Serial Number</label>
              <input
                type="text"
                value={active.serialNumber}
                onChange={(e) => updateField('serialNumber', e.target.value)}
                className="w-full px-2.5 py-1.5 font-mono border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Engine Model</label>
              <input
                type="text"
                value={active.engineModel}
                onChange={(e) => updateField('engineModel', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">Propeller Model</label>
              <input
                type="text"
                value={active.propellerModel}
                onChange={(e) => updateField('propellerModel', e.target.value)}
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Basic Empty Weight (lbs)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={active.basicEmptyWeight}
                onChange={(e) => updateField('basicEmptyWeight', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Empty Weight Moment (lb-in)
              </label>
              <input
                type="number"
                min={0}
                step={10}
                value={active.emptyWeightMoment}
                onChange={(e) => updateField('emptyWeightMoment', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
              <span className="text-[11px] font-mono text-[#252B27]/65">
                Derived BEW Arm: {emptyArm.toFixed(2)} in
              </span>
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Max Ramp Weight (lbs)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={active.maxRampWeight}
                onChange={(e) => updateField('maxRampWeight', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Max Takeoff Weight / MTOW (lbs)
              </label>
              <input
                type="number"
                min={1}
                step={10}
                value={active.maxGrossWeight}
                onChange={(e) => updateField('maxGrossWeight', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Max Landing Weight (lbs)
              </label>
              <input
                type="number"
                min={1}
                step={10}
                value={active.maxLandingWeight}
                onChange={(e) => updateField('maxLandingWeight', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Taxi Fuel Allowance (lbs)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={active.taxiFuelAllowanceLbs}
                onChange={(e) => updateField('taxiFuelAllowanceLbs', Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Total / Usable / Unusable Fuel (gal)
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="number"
                  min={1}
                  step={1}
                  title="Total Capacity (gal)"
                  value={active.totalFuelCapacityGal}
                  onChange={(e) => updateField('totalFuelCapacityGal', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
                <input
                  type="number"
                  min={1}
                  step={1}
                  title="Usable Fuel Capacity (gal)"
                  value={active.fuelCapacityGal}
                  onChange={(e) => {
                    const gal = Math.max(0, Number(e.target.value) || 0);
                    onUpdateAircraft({
                      ...active,
                      fuelCapacityGal: gal,
                      stations: {
                        ...active.stations,
                        fuel: {
                          ...active.stations.fuel,
                          maxWeight: gal * active.fuelWeightPerGal,
                        },
                      },
                    });
                  }}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  title="Unusable Fuel (gal)"
                  value={active.unusableFuelGal}
                  onChange={(e) => updateField('unusableFuelGal', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Combined Baggage 1+2 Limit (lbs) &amp; Fuel Arm (in)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={active.maxCombinedBaggage}
                  onChange={(e) => updateField('maxCombinedBaggage', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
                <input
                  type="number"
                  step={0.1}
                  value={active.fuelArm}
                  onChange={(e) => {
                    const arm = Number(e.target.value) || 0;
                    onUpdateAircraft({
                      ...active,
                      fuelArm: arm,
                      stations: {
                        ...active.stations,
                        fuel: { ...active.stations.fuel, arm },
                      },
                    });
                  }}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Forward / Aft CG Reference Limits (in)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  step={0.1}
                  value={active.forwardCgLimit}
                  onChange={(e) => updateField('forwardCgLimit', Number(e.target.value) || 0)}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
                <input
                  type="number"
                  step={0.1}
                  value={active.aftCgLimit}
                  onChange={(e) => updateField('aftCgLimit', Number(e.target.value) || 0)}
                  className="w-full px-2 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#123D2A] mb-1">
                Reference Neutral CG (Pitch Demo, in)
              </label>
              <input
                type="number"
                step={0.1}
                value={active.referenceDatumCg}
                onChange={(e) => updateField('referenceDatumCg', Number(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-[#123D2A] mb-1">
                Equipment List Changes / Installed STCs &amp; Modifications
              </label>
              <input
                type="text"
                value={active.installedModifications || ''}
                onChange={(e) => updateField('installedModifications', e.target.value)}
                placeholder="e.g., Avionics upgrade, wheel fairings removed, STC cargo mod"
                className="w-full px-2.5 py-1.5 border border-[#C7DBD0] rounded bg-[#F7F9F7] focus:bg-white focus:outline-none focus:border-[#176B45]"
              />
            </div>
          </div>
        </div>

        {/* Station Arms & Max Weights + Approved Envelope Polygon Editor */}
        <div className="space-y-4">
          <div className="bg-white border border-[#C7DBD0] rounded-lg p-4">
            <h3 className="text-sm font-semibold text-[#123D2A] border-b border-[#E5F0E8] pb-2 mb-3">
              Loading Station Arms &amp; Structural Limits
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[#123D2A] border-b border-[#E5F0E8]">
                    <th className="text-left py-1.5 font-semibold">Station</th>
                    <th className="text-right py-1.5 font-semibold">Arm (in)</th>
                    <th className="text-right py-1.5 font-semibold">Max Wt (lbs)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5F0E8]">
                  {STATION_KEYS.map((id) => {
                    const st = active.stations[id];
                    return (
                      <tr key={id}>
                        <td className="py-1.5 font-medium text-[#252B27]">{st.name}</td>
                        <td className="py-1.5 text-right">
                          <input
                            type="number"
                            step={0.1}
                            value={st.arm}
                            onChange={(e) =>
                              updateStation(id, 'arm', Number(e.target.value))
                            }
                            className="w-20 px-2 py-1 text-right font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                          />
                        </td>
                        <td className="py-1.5 text-right">
                          <input
                            type="number"
                            min={0}
                            step={5}
                            value={st.maxWeight}
                            onChange={(e) =>
                              updateStation(id, 'maxWeight', Number(e.target.value))
                            }
                            className="w-20 px-2 py-1 text-right font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Approved CG Envelope Polygon Editor */}
          <div className="bg-white border border-[#C7DBD0] rounded-lg p-4">
            <div className="flex items-center justify-between border-b border-[#E5F0E8] pb-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#123D2A]">
                  Approved CG Envelope Vertices
                </h3>
                <p className="text-[11px] text-[#252B27]/70">
                  Define aircraft-specific Weight (lbs) &amp; CG (in) boundary points in order
                </p>
              </div>
              <button
                type="button"
                onClick={addEnvelopePoint}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#176B45] text-white rounded hover:bg-[#123D2A] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Vertex</span>
              </button>
            </div>

            <div className="space-y-1.5 max-h-[210px] overflow-y-auto">
              {active.envelopePolygon.map((pt, idx) => (
                <div key={idx} className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-[#252B27]/60 w-6">#{idx + 1}</span>
                  <label className="text-[#252B27]/75">Wt:</label>
                  <input
                    type="number"
                    step={10}
                    value={pt.weight}
                    onChange={(e) =>
                      updateEnvelopePoint(idx, 'weight', Number(e.target.value))
                    }
                    className="w-24 px-2 py-1 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                  />
                  <label className="text-[#252B27]/75">CG:</label>
                  <input
                    type="number"
                    step={0.1}
                    value={pt.cg}
                    onChange={(e) =>
                      updateEnvelopePoint(idx, 'cg', Number(e.target.value))
                    }
                    className="w-20 px-2 py-1 font-mono tabular-nums border border-[#C7DBD0] rounded bg-[#F7F9F7]"
                  />
                  <button
                    type="button"
                    disabled={active.envelopePolygon.length <= 3}
                    onClick={() => removeEnvelopePoint(idx)}
                    className="p-1 text-[#252B27]/50 hover:text-[#D94A4A] disabled:opacity-30 cursor-pointer"
                    title="Remove vertex"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Deleting Aircraft Profile */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white border border-[#C7DBD0] rounded-lg max-w-sm w-full p-5 shadow-lg space-y-3">
            <h4 className="text-sm font-bold text-[#123D2A]">Confirm Profile Deletion</h4>
            <p className="text-xs text-[#252B27]/80 leading-relaxed">
              Delete aircraft profile{' '}
              <strong>{profiles.find((p) => p.id === confirmDeleteId)?.name}</strong>? This action cannot be undone.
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
                  onDeleteAircraft(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-[#D94A4A] text-white rounded hover:bg-[#B83737] cursor-pointer"
              >
                Delete Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
