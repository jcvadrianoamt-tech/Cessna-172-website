export type WeightUnit = 'lbs' | 'kg';

export type StationId =
  | 'pilot'
  | 'frontPassenger'
  | 'rearLeft'
  | 'rearRight'
  | 'fuel'
  | 'baggage1'
  | 'baggage2'
  | 'additionalCargo';

export type StationSection = 'FRONT SECTION' | 'REAR CABIN' | 'FUEL' | 'BAGGAGE';

export type AircraftVariantCode = '172M' | '172N' | '172P' | '172R' | '172S' | 'CUSTOM';

export type VerificationTag = 'POH VERIFIED' | 'TCDS VERIFIED' | 'SAMPLE DATA' | 'USER RECORD' | 'UNVERIFIED';

export interface TechnicalReferenceDoc {
  id: string;
  title: string;
  aircraftModel: string;
  revision: string;
  sectionOrPage: string;
  sourceUrl: string;
  lastVerified: string;
  notes?: string;
}

export interface StationConfig {
  id: StationId;
  name: string;
  shortName: string;
  section: StationSection;
  arm: number; // inches aft of datum
  maxWeight: number; // lbs (for fuel, derived from fuelCapacityGal * fuelWeightPerGal)
  description: string;
  stationRange?: string; // e.g., "Sta. 82 to 108"
  isFactoryStation?: boolean; // false for optional/STC auxiliary stations
  diagramX: number; // longitudinal % on 2D side/top diagram (0-100)
  diagramY: number; // lateral % on 2D top diagram (0-100)
}

export interface EnvelopePoint {
  weight: number; // lbs
  cg: number; // inches aft of datum
}

export interface AircraftProfile {
  id: string;
  name: string;
  manufacturer: string;
  model: string;
  variantCode: AircraftVariantCode;
  variant: string;
  modelYears: string;
  category: 'Normal' | 'Utility';
  registration: string;
  serialNumber: string;
  isDemoData: boolean;

  // Powerplant & Systems (Section 1)
  engineModel: string;
  engineHorsepower: number;
  propellerModel: string;
  seats: number;
  oilCapacityQuarts: number;

  // Weight & Balance Record (Section 6 — aircraft-specific)
  basicEmptyWeight: number; // lbs
  emptyWeightMoment: number; // lb-in
  equipmentChangesNote?: string;
  installedModifications?: string;

  // Certified Weight Limits (Section 1 / Section 2 / TCDS 3A12)
  maxRampWeight: number; // lbs
  maxGrossWeight: number; // Max Takeoff Weight (lbs)
  maxLandingWeight: number; // lbs
  maxZeroFuelWeightNote: string; // N/A for C172 Normal Category (governed by MTOW & station limits)
  taxiFuelAllowanceLbs: number; // Standard start/taxi/runup allowance (lbs)
  maxCombinedBaggage: number; // Combined Baggage Area 1 + Area 2 limit (120 lbs)

  // Fuel System (Section 1 & 6)
  totalFuelCapacityGal: number; // Total capacity (US gal)
  fuelCapacityGal: number; // Usable fuel capacity (US gal)
  unusableFuelGal: number; // Unusable fuel (US gal) included in BEW
  fuelWeightPerGal: number; // 6.0 lbs/gal for 100LL Avgas
  fuelArm: number; // inches aft of datum

  // Datum & CG Limits
  datumDescription: string;
  forwardCgLimit: number; // reference overall forward limit (in)
  aftCgLimit: number; // reference overall aft limit (in)
  referenceDatumCg: number; // neutral CG for pitch tendency demo (in)

  // Documentation Metadata
  pohDocumentNumber: string;
  pohRevision: string;
  pohSectionRef: string;
  lastVerifiedDate: string;

  stations: Record<StationId, StationConfig>;
  envelopePolygon: EnvelopePoint[];
  notes?: string;
}

export interface LoadingState {
  pilot: number; // lbs
  frontPassenger: number; // lbs
  rearLeft: number; // lbs
  rearRight: number; // lbs
  fuel: number; // lbs (ramp usable fuel)
  baggage1: number; // lbs
  baggage2: number; // lbs
  additionalCargo: number; // lbs
}

export type OverallLoadingStatus = 'NORMAL' | 'WARNING' | 'UNSAFE';
export type CgStatus = 'WITHIN LIMITS' | 'FORWARD OF LIMITS' | 'AFT OF LIMITS';
export type GrossWeightStatus = 'WITHIN LIMITS' | 'OVERWEIGHT';
export type PitchTendency = 'LEVEL' | 'NOSE-DOWN' | 'TAIL-DOWN';
export type UsefulLoadStatus = 'REMAINING CAPACITY' | 'CAPACITY EXCEEDED';

export type StationStatus = 'OK' | 'NEAR LIMIT' | 'EXCEEDED';

export interface StationCalculation {
  id: StationId;
  name: string;
  shortName: string;
  section: StationSection;
  weight: number; // lbs
  arm: number; // inches
  moment: number; // lb-in
  momentIndex1000: number; // lb-in / 1000
  maxWeight: number; // lbs
  utilizationPct: number;
  status: StationStatus;
}

export interface LoadingAlert {
  id: string;
  severity: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
  stationId?: StationId;
}

export interface AircraftPitchState {
  direction: PitchTendency;
  pitchDirection: PitchTendency;
  /**
   * Signed pitch angle in degrees using aerospace longitudinal convention:
   *  > 0 : Nose UP / Tail DOWN (aft CG / rear-heavy)
   *  < 0 : Nose DOWN / Tail UP (forward CG / front-heavy)
   *  = 0 : LEVEL (balanced)
   */
  angleDeg: number;
  pitchAngle: number;
  cgDisplacementIn: number;
  cgDisplacement: number;
  attitudeStatus: string;
  sensitivity: number;
}

export interface HeaviestStationInfo {
  id: StationId;
  name: string;
  weight: number;
  arm: number;
  moment: number;
}

export interface WeightConditionPoint {
  label: string;
  weight: number; // lbs
  moment: number; // lb-in
  momentIndex1000: number; // lb-in / 1000
  cg: number; // inches
  maxLimit: number | null; // lbs
  withinWeightLimit: boolean;
  insideEnvelope: boolean;
}

export interface WBCalculationResult {
  basicEmptyWeight: number;
  emptyWeightArm: number;
  emptyWeightMoment: number;

  pilotWeight: number;
  frontPassengerWeight: number;
  rearLeftWeight: number;
  rearRightWeight: number;
  rearPassengerWeight: number;
  totalPassengerWeight: number;

  fuelWeight: number; // Ramp usable fuel (lbs)
  fuelGallons: number; // Ramp usable fuel (gal)
  fuelLiters: number; // Ramp usable fuel (L)
  taxiAllowanceLbs: number;
  plannedFuelBurnGal: number;
  plannedFuelBurnLbs: number;
  landingFuelGallons: number;
  landingFuelWeight: number;

  baggage1Weight: number;
  baggage2Weight: number;
  combinedFactoryBaggageWeight: number; // baggage1 + baggage2 (120 lb POH limit)
  combinedBaggageExceeded: boolean;
  additionalCargoWeight: number;
  totalBaggageWeight: number;

  totalUsefulLoad: number;
  remainingUsefulLoad: number;
  zeroFuelWeight: number;
  zeroFuelMoment: number;
  zeroFuelCg: number;

  // Weight conditions (Ramp -> Takeoff -> Landing)
  rampWeight: number;
  rampMoment: number;
  rampCg: number;
  rampWeightStatus: GrossWeightStatus;

  takeoffWeight: number;
  takeoffMoment: number;
  takeoffCg: number;

  landingWeight: number;
  landingMoment: number;
  landingCg: number;
  landingWeightStatus: GrossWeightStatus;
  landingInsideEnvelope: boolean;

  weightConditions: {
    bew: WeightConditionPoint;
    zfw: WeightConditionPoint;
    ramp: WeightConditionPoint;
    takeoff: WeightConditionPoint;
    landing: WeightConditionPoint;
  };

  // Primary active envelope evaluation (Takeoff condition)
  totalLoadedWeight: number;
  maxAllowableGrossWeight: number;
  totalMoment: number;
  cg: number; // inches aft of datum (Takeoff CG)
  referenceCg: number; // inches aft of datum

  forwardCgLimitAtWeight: number;
  aftCgLimitAtWeight: number;
  cgMarginForward: number;
  cgMarginAft: number;

  insideEnvelope: boolean;
  nearEnvelopeBoundary: boolean;
  fuelCapacityExceeded: boolean;

  overallStatus: OverallLoadingStatus;
  cgStatus: CgStatus;
  grossWeightStatus: GrossWeightStatus;
  pitchTendency: PitchTendency;
  usefulLoadStatus: UsefulLoadStatus;

  pitchAngleDeg: number; // positive = nose up / tail down, negative = nose down / tail up
  cgDisplacementFromRef: number; // inches
  pitchSensitivity: number;
  pitchState: AircraftPitchState;
  heaviestStation: HeaviestStationInfo | null;

  stationResults: StationCalculation[];
  alerts: LoadingAlert[];
  validationIssues: string[];
}

export interface SavedConfiguration {
  id: string;
  name: string;
  description: string;
  aircraftId: string;
  loading: LoadingState;
  createdAt: string;
  isPreset?: boolean;
}

export interface CalculationHistoryEntry {
  id: string;
  timestamp: string;
  aircraftId: string;
  aircraftRegistration: string;
  aircraftModel: string;
  totalWeight: number;
  totalMoment: number;
  cg: number;
  overallStatus: OverallLoadingStatus;
  pitchTendency: PitchTendency;
  loading: LoadingState;
}
