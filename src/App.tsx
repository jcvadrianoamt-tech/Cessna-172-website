import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Fan,
  FileText,
  History,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { AircraftConfigView } from './components/AircraftConfigView';
import { CGEnvelopeChart } from './components/CGEnvelopeChart';
import { Cessna172Diagram2D } from './components/Cessna172Diagram2D';
import { CameraPreset, Cessna172Viewport3D } from './components/Cessna172Viewport3D';
import { LearningModeView } from './components/LearningModeView';
import { LivePitchDiagnosticPanel } from './components/LivePitchDiagnosticPanel';
import { LoadingControlsPanel } from './components/LoadingControlsPanel';
import { LoadingTable } from './components/LoadingTable';
import { ReportGeneratorModal } from './components/ReportGeneratorModal';
import { ScenariosAndCompareView } from './components/ScenariosAndCompareView';
import { StatusAndAlertsPanel } from './components/StatusAndAlertsPanel';
import { TechnicalDataSourcesView } from './components/TechnicalDataSourcesView';
import {
  DEFAULT_SAVED_CONFIGS,
  DEMO_AIRCRAFT_PROFILES,
  INITIAL_LOADING,
  PRESET_SCENARIOS,
} from './data/defaultAircraft';
import {
  AircraftProfile,
  CalculationHistoryEntry,
  LoadingState,
  SavedConfiguration,
  StationId,
  WeightUnit,
} from './types/wb';
import {
  calculateWeightAndBalance,
  formatMoment,
  formatMomentIndex,
  formatWeight,
} from './utils/wbEngine';

type AppTab = 'simulator' | 'scenarios' | 'aircraft' | 'learning' | 'techdata';

const STORAGE_KEYS = {
  profiles: 'c172_wb_profiles_v2',
  activeAircraftId: 'c172_wb_active_id_v1',
  loading: 'c172_wb_loading_v2',
  savedConfigs: 'c172_wb_saved_configs_v1',
  history: 'c172_wb_history_v1',
  unit: 'c172_wb_unit_v1',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('simulator');
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('side');
  const [cameraResetTrigger, setCameraResetTrigger] = useState(0);
  const [isAnimationPaused, setIsAnimationPaused] = useState(false);
  const [isPropSpinning, setIsPropSpinning] = useState(false);
  const [pitchSensitivity, setPitchSensitivity] = useState(1.25);
  const [plannedFuelBurnGal, setPlannedFuelBurnGal] = useState(0);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<AircraftProfile[]>(() => {
    const loaded = loadFromStorage(STORAGE_KEYS.profiles, DEMO_AIRCRAFT_PROFILES);
    if (!Array.isArray(loaded) || loaded.length === 0) return DEMO_AIRCRAFT_PROFILES;
    return loaded.map((p) => ({
      ...DEMO_AIRCRAFT_PROFILES[0],
      ...p,
      stations: { ...DEMO_AIRCRAFT_PROFILES[0].stations, ...(p.stations || {}) },
    }));
  });
  const [activeAircraftId, setActiveAircraftId] = useState<string>(() =>
    loadFromStorage(STORAGE_KEYS.activeAircraftId, DEMO_AIRCRAFT_PROFILES[0].id),
  );
  const [loading, setLoading] = useState<LoadingState>(() =>
    loadFromStorage(STORAGE_KEYS.loading, INITIAL_LOADING),
  );
  const [savedConfigs, setSavedConfigs] = useState<SavedConfiguration[]>(() =>
    loadFromStorage(STORAGE_KEYS.savedConfigs, DEFAULT_SAVED_CONFIGS),
  );
  const [history, setHistory] = useState<CalculationHistoryEntry[]>(() =>
    loadFromStorage(STORAGE_KEYS.history, []),
  );
  const [unit, setUnit] = useState<WeightUnit>(() =>
    loadFromStorage(STORAGE_KEYS.unit, 'lbs'),
  );
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('custom');

  // Persist state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
    } catch {
      // ignore storage quota errors
    }
  }, [profiles]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activeAircraftId, JSON.stringify(activeAircraftId));
    } catch {}
  }, [activeAircraftId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.loading, JSON.stringify(loading));
    } catch {}
  }, [loading]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.savedConfigs, JSON.stringify(savedConfigs));
    } catch {}
  }, [savedConfigs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {}
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.unit, JSON.stringify(unit));
    } catch {}
  }, [unit]);

  useEffect(() => {
    if (!noticeText) return;
    const t = window.setTimeout(() => setNoticeText(null), 3200);
    return () => window.clearTimeout(t);
  }, [noticeText]);

  const activeAircraft = useMemo(
    () => profiles.find((p) => p.id === activeAircraftId) || profiles[0],
    [profiles, activeAircraftId],
  );

  // Single centralized calculation result consumed by ALL views
  const calc = useMemo(
    () =>
      calculateWeightAndBalance(
        activeAircraft,
        loading,
        pitchSensitivity,
        plannedFuelBurnGal,
      ),
    [activeAircraft, loading, pitchSensitivity, plannedFuelBurnGal],
  );

  const showNotice = (msg: string) => setNoticeText(msg);

  const handleUpdateStation = (id: StationId, weightLbs: number) => {
    const safeWeight = Number.isFinite(weightLbs) && weightLbs >= 0 ? weightLbs : 0;
    setSelectedScenarioId('custom');
    setLoading((prev) => ({ ...prev, [id]: safeWeight }));
  };

  const handleUpdateAircraftField = (
    field: 'basicEmptyWeight' | 'emptyWeightMoment',
    value: number,
  ) => {
    const safeVal = Number.isFinite(value) && value >= 0 ? value : 0;
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeAircraft.id ? { ...p, [field]: safeVal } : p)),
    );
  };

  const handleApplyLoading = (nextLoading: LoadingState, label?: string) => {
    setLoading({ ...nextLoading });
    setActiveTab('simulator');
    if (label) showNotice(`Loaded: ${label}`);
  };

  const handleResetSimulation = () => {
    setLoading({ ...INITIAL_LOADING });
    setSelectedScenarioId('custom');
    setIsAnimationPaused(false);
    setIsPropSpinning(false);
    setPitchSensitivity(1.25);
    setPlannedFuelBurnGal(0);
    setCameraPreset('side');
    setCameraResetTrigger((c) => c + 1);
    showNotice('Simulation reset to initial baseline loading and Side View.');
  };

  const handleResetCamera = () => {
    setCameraPreset('side');
    setCameraResetTrigger((c) => c + 1);
  };

  const handleLogSnapshot = () => {
    const entry: CalculationHistoryEntry = {
      id: `hist-${Date.now()}`,
      timestamp: new Date().toISOString(),
      aircraftId: activeAircraft.id,
      aircraftRegistration: activeAircraft.registration,
      aircraftModel: activeAircraft.model,
      totalWeight: calc.totalLoadedWeight,
      totalMoment: calc.totalMoment,
      cg: calc.cg,
      overallStatus: calc.overallStatus,
      pitchTendency: calc.pitchTendency,
      loading: { ...loading },
    };
    setHistory((prev) => [entry, ...prev].slice(0, 40));
    showNotice('Calculation snapshot saved to History.');
  };

  // Aircraft profile CRUD
  const handleUpdateAircraft = (updated: AircraftProfile) => {
    setProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleCreateAircraft = () => {
    const id = `custom-ac-${Date.now()}`;
    const newAc: AircraftProfile = {
      ...DEMO_AIRCRAFT_PROFILES[0],
      id,
      name: `Custom Cessna 172 (${profiles.length + 1})`,
      registration: `N172C${profiles.length + 1}`,
      serialNumber: `172-${Date.now().toString().slice(-6)}`,
      isDemoData: false,
      notes: 'Custom user-configured aircraft profile.',
    };
    setProfiles((prev) => [...prev, newAc]);
    setActiveAircraftId(id);
    showNotice(`Created ${newAc.name}`);
  };

  const handleDuplicateAircraft = (id: string) => {
    const src = profiles.find((p) => p.id === id);
    if (!src) return;
    const copyId = `ac-${Date.now()}`;
    const copy: AircraftProfile = {
      ...src,
      id: copyId,
      name: `${src.name} (Copy)`,
      registration: `${src.registration}-2`,
    };
    setProfiles((prev) => [...prev, copy]);
    setActiveAircraftId(copyId);
    showNotice(`Duplicated ${src.name}`);
  };

  const handleDeleteAircraft = (id: string) => {
    if (profiles.length <= 1) return;
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    if (activeAircraftId === id) {
      setActiveAircraftId(next[0].id);
    }
    showNotice('Aircraft profile deleted.');
  };

  const handleImportProfiles = (imported: AircraftProfile[]) => {
    const stamped = imported.map((p, idx) => ({
      ...p,
      id: `${p.id || 'imp'}-${Date.now()}-${idx}`,
    }));
    setProfiles((prev) => [...prev, ...stamped]);
    setActiveAircraftId(stamped[0].id);
  };

  const handleResetDemoProfiles = () => {
    setProfiles(DEMO_AIRCRAFT_PROFILES);
    setActiveAircraftId(DEMO_AIRCRAFT_PROFILES[0].id);
    showNotice('Demonstration aircraft profiles restored.');
  };

  // Saved loading configurations CRUD
  const handleSaveConfig = (name: string, description: string) => {
    const cfg: SavedConfiguration = {
      id: `cfg-${Date.now()}`,
      name,
      description,
      aircraftId: activeAircraft.id,
      loading: { ...loading },
      createdAt: new Date().toISOString(),
    };
    setSavedConfigs((prev) => [cfg, ...prev]);
    showNotice(`Saved configuration "${name}"`);
  };

  const handleDuplicateConfig = (id: string) => {
    const src = savedConfigs.find((c) => c.id === id);
    if (!src) return;
    setSavedConfigs((prev) => [
      {
        ...src,
        id: `cfg-${Date.now()}`,
        name: `${src.name} (Copy)`,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleDeleteConfig = (id: string) => {
    setSavedConfigs((prev) => prev.filter((c) => c.id !== id));
    showNotice('Saved configuration removed.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F7] text-[#252B27]">
      {/* Top Navigation Bar (Strict 3-Zone Contract, Dark Forest Green) */}
      <header className="no-print bg-[#123D2A] text-white border-b border-[#0D2D1F] sticky top-0 z-30">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cessna 172 Weight &amp; Balance
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {[
              { id: 'simulator' as AppTab, label: 'Simulator' },
              { id: 'scenarios' as AppTab, label: 'Scenarios & Compare' },
              { id: 'aircraft' as AppTab, label: 'Aircraft Config' },
              { id: 'learning' as AppTab, label: 'Learning Mode' },
              { id: 'techdata' as AppTab, label: 'Tech Data & Sources' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#E5F0E8] text-white'
                    : 'border-transparent text-[#E5F0E8]/75 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#176B45] hover:bg-[#25865A] text-white rounded border border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Generate Report</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Navigation Strip */}
        <div className="md:hidden border-t border-white/10 px-3 py-1.5 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'simulator' as AppTab, label: 'Simulator' },
            { id: 'scenarios' as AppTab, label: 'Scenarios' },
            { id: 'aircraft' as AppTab, label: 'Aircraft' },
            { id: 'learning' as AppTab, label: 'Learning' },
            { id: 'techdata' as AppTab, label: 'Tech Data' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-[#176B45] text-white'
                  : 'text-[#E5F0E8]/80 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Secondary Engineering Context & Simulation Toolbar */}
      <div className="no-print bg-[#E5F0E8] border-b border-[#C7DBD0]">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="active-ac-select" className="font-semibold text-[#123D2A]">
                Aircraft:
              </label>
              <select
                id="active-ac-select"
                value={activeAircraft.id}
                onChange={(e) => setActiveAircraftId(e.target.value)}
                className="px-2.5 py-1 bg-white border border-[#C7DBD0] rounded text-xs font-medium text-[#123D2A] focus:outline-none focus:border-[#176B45]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.model} · {p.registration}
                  </option>
                ))}
              </select>
            </div>

            <span className="text-[#123D2A]/75 hidden sm:inline">
              {activeAircraft.isDemoData
                ? 'Demonstration Profile (Verify with Aircraft POH)'
                : `S/N ${activeAircraft.serialNumber}`}
            </span>

            <div className="flex items-center gap-2">
              <label htmlFor="quick-scenario-select" className="font-semibold text-[#123D2A]">
                Scenario:
              </label>
              <select
                id="quick-scenario-select"
                value={selectedScenarioId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedScenarioId(id);
                  const found = PRESET_SCENARIOS.find((s) => s.id === id);
                  if (found) {
                    setLoading(found.buildLoading(activeAircraft));
                    showNotice(`Loaded scenario: ${found.name}`);
                  }
                }}
                className="px-2.5 py-1 bg-white border border-[#C7DBD0] rounded text-xs text-[#252B27] focus:outline-none focus:border-[#176B45]"
              >
                <option value="custom">8. Custom Loading</option>
                {PRESET_SCENARIOS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Weight Unit Toggle */}
            <div className="inline-flex rounded border border-[#C7DBD0] bg-white overflow-hidden">
              {(['lbs', 'kg'] as WeightUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold cursor-pointer ${
                    unit === u
                      ? 'bg-[#176B45] text-white'
                      : 'text-[#123D2A] hover:bg-[#F7F9F7]'
                  }`}
                >
                  {u.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleLogSnapshot}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#C7DBD0] hover:bg-[#F7F9F7] text-[#123D2A] rounded font-medium cursor-pointer whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              <span>Log Snapshot</span>
            </button>

            <button
              type="button"
              onClick={handleResetSimulation}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-[#C7DBD0] hover:bg-[#F7F9F7] text-[#123D2A] rounded font-medium cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Simulation</span>
            </button>
          </div>
        </div>
      </div>

      {/* Transient Feedback Banner */}
      {noticeText && (
        <div className="no-print max-w-[1480px] w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="px-3.5 py-2 rounded bg-[#123D2A] text-white text-xs font-medium flex items-center justify-between">
            <span>{noticeText}</span>
            <button
              type="button"
              onClick={() => setNoticeText(null)}
              className="text-[#E5F0E8] hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="no-print flex-1 max-w-[1480px] w-full mx-auto px-4 sm:px-6 py-4">
        {activeTab === 'simulator' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* Left Primary Column (8 cols on XL): 3D/2D Visualization + KPI Strip + Envelope + Table */}
            <div className="xl:col-span-8 space-y-4">
              {/* Primary Aircraft Visualization Container */}
              <section className="bg-white border border-[#C7DBD0] rounded-lg overflow-hidden shadow-xs">
                {/* Viewport Control Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#123D2A] text-white">
                  <div className="flex items-center gap-2">
                    {/* 2D / 3D Switch */}
                    <div className="inline-flex rounded bg-[#0C2B1D] p-0.5 border border-white/15">
                      <button
                        type="button"
                        onClick={() => setViewMode('3d')}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-sm cursor-pointer transition-colors ${
                          viewMode === '3d'
                            ? 'bg-[#176B45] text-white'
                            : 'text-[#E5F0E8]/80 hover:text-white'
                        }`}
                      >
                        3D View
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('2d')}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-sm cursor-pointer transition-colors ${
                          viewMode === '2d'
                            ? 'bg-[#176B45] text-white'
                            : 'text-[#E5F0E8]/80 hover:text-white'
                        }`}
                      >
                        2D Diagram
                      </button>
                    </div>

                    {/* Camera Angle Presets (3D Mode) */}
                    {viewMode === '3d' && (
                      <div className="flex flex-wrap items-center gap-1">
                        {(
                          [
                            { id: 'side', label: 'Side View' },
                            { id: 'front', label: 'Front View' },
                            { id: 'top', label: 'Top View' },
                            { id: 'threeQuarter', label: '3/4 View' },
                            { id: 'free', label: 'Free 3D' },
                          ] as { id: CameraPreset; label: string }[]
                        ).map((cam) => (
                          <button
                            key={cam.id}
                            type="button"
                            onClick={() => {
                              setCameraPreset(cam.id);
                              if (cam.id !== 'free') {
                                setCameraResetTrigger((c) => c + 1);
                              }
                            }}
                            className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap ${
                              cameraPreset === cam.id
                                ? 'bg-[#25865A] text-white'
                                : 'bg-white/10 text-[#E5F0E8] hover:bg-white/20'
                            }`}
                          >
                            {cam.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {viewMode === '3d' && (
                      <button
                        type="button"
                        onClick={() => setIsPropSpinning((s) => !s)}
                        aria-pressed={isPropSpinning}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded cursor-pointer transition-colors whitespace-nowrap ${
                          isPropSpinning
                            ? 'bg-[#25865A] text-white'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        <Fan className="w-3.5 h-3.5" />
                        <span>{isPropSpinning ? 'Stop Prop' : 'Spin Prop'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsAnimationPaused((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded cursor-pointer whitespace-nowrap"
                    >
                      {isAnimationPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Resume Animation</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause Animation</span>
                        </>
                      )}
                    </button>

                    {viewMode === '3d' && (
                      <button
                        type="button"
                        onClick={handleResetCamera}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded cursor-pointer whitespace-nowrap"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Reset Camera</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Large Unobstructed Aircraft Canvas */}
                <div
                  className={`w-full bg-[#EAF1EC] relative ${
                    viewMode === '3d'
                      ? 'h-[390px] sm:h-[470px] lg:h-[520px]'
                      : 'min-h-[520px]'
                  }`}
                >
                  {viewMode === '3d' ? (
                    <Cessna172Viewport3D
                      aircraft={activeAircraft}
                      calc={calc}
                      cameraPreset={cameraPreset}
                      cameraResetTrigger={cameraResetTrigger}
                      isAnimationPaused={isAnimationPaused}
                      isPropSpinning={isPropSpinning}
                      onCameraPresetChange={setCameraPreset}
                    />
                  ) : (
                    <Cessna172Diagram2D
                      aircraft={activeAircraft}
                      loading={loading}
                      calc={calc}
                      unit={unit}
                      isAnimationPaused={isAnimationPaused}
                      onUpdateStation={handleUpdateStation}
                    />
                  )}
                </div>

                {/* Educational Pitch Model Note + Shared Attitude Bar */}
                <div className="px-4 py-2.5 bg-[#F7F9F7] border-t border-[#C7DBD0] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <p className="text-[#252B27]/80">
                    <strong className="text-[#123D2A]">Educational Pitch Tendency Model:</strong>{' '}
                    Both 2D and 3D views share the same longitudinal CG pitch state relative to reference CG ({activeAircraft.referenceDatumCg.toFixed(1)} in). A parked tricycle-gear aircraft remains level unless static tail-tipping occurs.
                  </p>
                  <span className="font-mono tabular-nums font-semibold text-[#123D2A] whitespace-nowrap">
                    Attitude: {calc.pitchState.direction} ({calc.pitchState.angleDeg >= 0 ? '+' : ''}
                    {calc.pitchState.angleDeg.toFixed(1)}°)
                  </span>
                </div>
              </section>

              {/* Live Calculation Summary Strip */}
              <section className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  {
                    label: 'Takeoff Weight',
                    value: formatWeight(calc.takeoffWeight, unit),
                    sub: `MTOW ${formatWeight(calc.maxAllowableGrossWeight, unit, 0)} · Ramp ${formatWeight(calc.rampWeight, unit, 0)}`,
                    alert: calc.grossWeightStatus === 'OVERWEIGHT' || calc.rampWeightStatus === 'OVERWEIGHT',
                  },
                  {
                    label: 'Takeoff Moment',
                    value: formatMoment(calc.totalMoment, unit),
                    sub: `Index /1000: ${formatMomentIndex(calc.totalMoment)}`,
                    alert: false,
                  },
                  {
                    label: 'Takeoff CG',
                    value: `${calc.cg.toFixed(2)} in`,
                    sub: `Limits ${calc.forwardCgLimitAtWeight.toFixed(1)}–${calc.aftCgLimitAtWeight.toFixed(1)} in`,
                    alert: calc.cgStatus !== 'WITHIN LIMITS',
                  },
                  {
                    label: 'Zero Fuel Weight',
                    value: formatWeight(calc.zeroFuelWeight, unit),
                    sub: `ZFW CG ${calc.zeroFuelCg.toFixed(2)} in`,
                    alert: false,
                  },
                  {
                    label: 'Remaining Takeoff Load',
                    value: formatWeight(calc.remainingUsefulLoad, unit),
                    sub: `Useful ${formatWeight(calc.totalUsefulLoad, unit, 0)}`,
                    alert: calc.remainingUsefulLoad < 0,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`p-3 rounded-lg border bg-white ${
                      kpi.alert ? 'border-[#D94A4A]' : 'border-[#C7DBD0]'
                    }`}
                  >
                    <div className="text-[11px] font-medium text-[#252B27]/70 truncate">
                      {kpi.label}
                    </div>
                    <div
                      className={`text-sm sm:text-base font-bold font-mono tabular-nums mt-0.5 ${
                        kpi.alert ? 'text-[#D94A4A]' : 'text-[#123D2A]'
                      }`}
                    >
                      {kpi.value}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#252B27]/65 mt-0.5 truncate">
                      {kpi.sub}
                    </div>
                  </div>
                ))}
              </section>

              {/* Live Pitch Diagnostic Panel */}
              <LivePitchDiagnosticPanel
                aircraft={activeAircraft}
                calc={calc}
                unit={unit}
                pitchSensitivity={pitchSensitivity}
                onChangeSensitivity={setPitchSensitivity}
              />

              {/* CG Envelope + Engineering Worksheet Table */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <CGEnvelopeChart aircraft={activeAircraft} calc={calc} unit={unit} />
                <LoadingTable
                  aircraft={activeAircraft}
                  loading={loading}
                  calc={calc}
                  unit={unit}
                  onUpdateStation={handleUpdateStation}
                  onUpdateAircraftField={handleUpdateAircraftField}
                  onOpenReportModal={() => setReportModalOpen(true)}
                />
              </div>
            </div>

            {/* Right Control Column (4 cols on XL): Live Status + Interactive Loading Stations */}
            <div className="xl:col-span-4 space-y-4">
              <StatusAndAlertsPanel aircraft={activeAircraft} calc={calc} unit={unit} />
              <LoadingControlsPanel
                aircraft={activeAircraft}
                loading={loading}
                calc={calc}
                unit={unit}
                plannedFuelBurnGal={plannedFuelBurnGal}
                onUpdateStation={handleUpdateStation}
                onChangePlannedFuelBurn={setPlannedFuelBurnGal}
              />
            </div>
          </div>
        )}

        {activeTab === 'scenarios' && (
          <ScenariosAndCompareView
            aircraft={activeAircraft}
            currentLoading={loading}
            savedConfigs={savedConfigs}
            history={history}
            unit={unit}
            onApplyLoading={handleApplyLoading}
            onSaveConfig={handleSaveConfig}
            onDuplicateConfig={handleDuplicateConfig}
            onDeleteConfig={handleDeleteConfig}
            onClearHistory={() => {
              setHistory([]);
              showNotice('Calculation history cleared.');
            }}
          />
        )}

        {activeTab === 'aircraft' && (
          <AircraftConfigView
            profiles={profiles}
            activeAircraftId={activeAircraft.id}
            onSelectAircraft={setActiveAircraftId}
            onUpdateAircraft={handleUpdateAircraft}
            onCreateAircraft={handleCreateAircraft}
            onDuplicateAircraft={handleDuplicateAircraft}
            onDeleteAircraft={handleDeleteAircraft}
            onImportProfiles={handleImportProfiles}
            onResetDemoProfiles={handleResetDemoProfiles}
          />
        )}

        {activeTab === 'learning' && (
          <LearningModeView
            aircraft={activeAircraft}
            unit={unit}
            onApplyDemoToSimulator={(demoLoading, title) =>
              handleApplyLoading(demoLoading, title)
            }
          />
        )}

        {activeTab === 'techdata' && (
          <TechnicalDataSourcesView
            aircraft={activeAircraft}
            profiles={profiles}
            unit={unit}
            onSelectAircraft={setActiveAircraftId}
            onApplyLoading={handleApplyLoading}
          />
        )}
      </main>

      {/* Printable & Downloadable PDF Report Modal */}
      <ReportGeneratorModal
        isOpen={reportModalOpen}
        aircraft={activeAircraft}
        calc={calc}
        unit={unit}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
}
