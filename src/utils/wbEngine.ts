import {
  AircraftPitchState,
  AircraftProfile,
  CgStatus,
  EnvelopePoint,
  GrossWeightStatus,
  HeaviestStationInfo,
  LoadingAlert,
  LoadingState,
  OverallLoadingStatus,
  PitchTendency,
  StationCalculation,
  StationId,
  StationStatus,
  UsefulLoadStatus,
  WBCalculationResult,
  WeightConditionPoint,
  WeightUnit,
} from '../types/wb';

export const LBS_TO_KG = 0.45359237;
export const IN_TO_CM = 2.54;
export const GALLONS_TO_LITERS = 3.785411784;

export function lbsToKg(lbs: number): number {
  return lbs * LBS_TO_KG;
}

export function kgToLbs(kg: number): number {
  return kg / LBS_TO_KG;
}

export function galToLiters(gal: number): number {
  return gal * GALLONS_TO_LITERS;
}

export function displayWeightValue(lbs: number, unit: WeightUnit): number {
  return unit === 'kg' ? lbsToKg(lbs) : lbs;
}

export function inputWeightToLbs(val: number, unit: WeightUnit): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return unit === 'kg' ? kgToLbs(val) : val;
}

export function formatWeight(lbs: number, unit: WeightUnit, decimals = 1): string {
  const value = displayWeightValue(lbs, unit);
  return `${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${unit}`;
}

export function formatMoment(lbIn: number, unit: WeightUnit): string {
  if (unit === 'kg') {
    const kgCm = lbIn * LBS_TO_KG * IN_TO_CM;
    return `${Math.round(kgCm).toLocaleString('en-US')} kg-cm`;
  }
  return `${Math.round(lbIn).toLocaleString('en-US')} lb-in`;
}

export function formatMomentIndex(lbIn: number, decimals = 2): string {
  return (lbIn / 1000).toFixed(decimals);
}

export function formatFuelVolume(gal: number): string {
  return `${gal.toFixed(1)} gal (${galToLiters(gal).toFixed(1)} L)`;
}

export function formatArm(inches: number, decimals = 2): string {
  return `${inches.toFixed(decimals)} in`;
}

/**
 * Ray-casting point-in-polygon check on (cg, weight).
 * Also treats points exactly on edges (within epsilon) as inside.
 */
export function isPointInPolygon(
  cg: number,
  weight: number,
  polygon: EnvelopePoint[],
): boolean {
  if (polygon.length < 3) return false;

  if (minDistanceToPolygonEdge(cg, weight, polygon) < 0.005) {
    return true;
  }

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].cg;
    const yi = polygon[i].weight;
    const xj = polygon[j].cg;
    const yj = polygon[j].weight;

    const intersect =
      yi > weight !== yj > weight &&
      cg < ((xj - xi) * (weight - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Computes normalized distance from (cg, weight) to the nearest edge of the envelope polygon.
 */
export function minDistanceToPolygonEdge(
  cg: number,
  weight: number,
  polygon: EnvelopePoint[],
): number {
  if (polygon.length < 2) return Infinity;
  let minDist = Infinity;

  const scaleW = 1 / 120;
  const px = cg;
  const py = weight * scaleW;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const ax = polygon[j].cg;
    const ay = polygon[j].weight * scaleW;
    const bx = polygon[i].cg;
    const by = polygon[i].weight * scaleW;

    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    let t = 0;
    if (lenSq > 1e-12) {
      t = ((px - ax) * abx + (py - ay) * aby) / lenSq;
      t = Math.max(0, Math.min(1, t));
    }
    const cx = ax + t * abx;
    const cy = ay + t * aby;
    const d = Math.hypot(px - cx, py - cy);
    if (d < minDist) minDist = d;
  }

  return minDist;
}

/**
 * Finds horizontal forward & aft CG intersections of the envelope polygon at a given weight.
 */
export function getEnvelopeLimitsAtWeight(
  polygon: EnvelopePoint[],
  weight: number,
  fallbackFwd: number,
  fallbackAft: number,
): { fwd: number; aft: number } {
  if (polygon.length < 3) {
    return { fwd: fallbackFwd, aft: fallbackAft };
  }

  const weights = polygon.map((p) => p.weight);
  const minW = Math.min(...weights);
  const maxW = Math.max(...weights);
  const clampedW = Math.max(minW, Math.min(maxW, weight));

  const intersections: number[] = [];
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const p1 = polygon[j];
    const p2 = polygon[i];
    if (
      (p1.weight <= clampedW && p2.weight >= clampedW) ||
      (p2.weight <= clampedW && p1.weight >= clampedW)
    ) {
      if (Math.abs(p2.weight - p1.weight) < 1e-6) {
        intersections.push(p1.cg, p2.cg);
      } else {
        const t = (clampedW - p1.weight) / (p2.weight - p1.weight);
        intersections.push(p1.cg + t * (p2.cg - p1.cg));
      }
    }
  }

  if (intersections.length === 0) {
    return { fwd: fallbackFwd, aft: fallbackAft };
  }

  return {
    fwd: Math.min(...intersections),
    aft: Math.max(...intersections),
  };
}

export function validateAircraftProfile(aircraft: AircraftProfile): string[] {
  const issues: string[] = [];
  if (!aircraft.model?.trim()) issues.push('Aircraft Model is missing.');
  if (!aircraft.registration?.trim()) issues.push('Registration Number is missing.');
  if (!aircraft.serialNumber?.trim()) issues.push('Serial Number is missing.');
  if (!aircraft.datumDescription?.trim()) issues.push('Reference Datum definition is missing.');
  if (!Number.isFinite(aircraft.basicEmptyWeight) || aircraft.basicEmptyWeight <= 0) {
    issues.push('Basic Empty Weight must be greater than 0 lbs.');
  }
  if (!Number.isFinite(aircraft.emptyWeightMoment) || aircraft.emptyWeightMoment <= 0) {
    issues.push('Empty Weight Moment must be greater than 0 lb-in.');
  }
  if (aircraft.basicEmptyWeight > 0 && aircraft.emptyWeightMoment > 0) {
    const derivedArm = aircraft.emptyWeightMoment / aircraft.basicEmptyWeight;
    if (derivedArm < 20 || derivedArm > 60) {
      issues.push(
        `Derived Basic Empty Weight CG arm (${derivedArm.toFixed(2)} in) is outside plausible Cessna 172 range (20–60 in).`,
      );
    }
  }
  if (
    !Number.isFinite(aircraft.maxGrossWeight) ||
    aircraft.maxGrossWeight <= aircraft.basicEmptyWeight
  ) {
    issues.push('Maximum Takeoff Weight must exceed Basic Empty Weight.');
  }
  const maxRamp = Number.isFinite(aircraft.maxRampWeight)
    ? aircraft.maxRampWeight
    : aircraft.maxGrossWeight;
  if (maxRamp < aircraft.maxGrossWeight) {
    issues.push('Maximum Ramp Weight cannot be less than Maximum Takeoff Weight.');
  }
  if (!Number.isFinite(aircraft.fuelCapacityGal) || aircraft.fuelCapacityGal <= 0) {
    issues.push('Usable Fuel Capacity must be greater than 0 gallons.');
  }
  if (
    Number.isFinite(aircraft.totalFuelCapacityGal) &&
    aircraft.totalFuelCapacityGal > 0 &&
    aircraft.totalFuelCapacityGal < aircraft.fuelCapacityGal
  ) {
    issues.push('Total Fuel Capacity cannot be less than Usable Fuel Capacity.');
  }
  if (!Number.isFinite(aircraft.fuelWeightPerGal) || aircraft.fuelWeightPerGal <= 0) {
    issues.push('Fuel weight per gallon must be positive (6.0 lbs/gal for 100LL).');
  }
  const st = aircraft.stations;
  if (st) {
    for (const key of Object.keys(st) as StationId[]) {
      if (!Number.isFinite(st[key].arm) || st[key].arm < -60 || st[key].arm > 250) {
        issues.push(`Station "${st[key].name}" has an invalid arm (${st[key].arm} in).`);
      }
      if (!Number.isFinite(st[key].maxWeight) || st[key].maxWeight < 0) {
        issues.push(`Station "${st[key].name}" has a negative structural limit.`);
      }
    }
    if (st.pilot.arm >= st.rearLeft.arm) {
      issues.push('Front seat arm must be forward of rear seat arm.');
    }
    if (st.baggage1.arm >= st.baggage2.arm) {
      issues.push('Baggage Area 1 arm must be forward of Baggage Area 2 arm.');
    }
  }
  if (!aircraft.envelopePolygon || aircraft.envelopePolygon.length < 3) {
    issues.push('Approved CG Envelope requires at least 3 polygon vertices.');
  }
  if (aircraft.forwardCgLimit >= aircraft.aftCgLimit) {
    issues.push('Forward CG Limit must be less than Aft CG Limit.');
  }
  return issues;
}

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

export function calculateWeightAndBalance(
  aircraft: AircraftProfile,
  loading: LoadingState,
  pitchSensitivity = 1.25,
  plannedFuelBurnGal = 0,
): WBCalculationResult {
  const safeSensitivity =
    Number.isFinite(pitchSensitivity) && pitchSensitivity > 0
      ? Math.max(0.4, Math.min(2.5, pitchSensitivity))
      : 1.25;
  const validationIssues = validateAircraftProfile(aircraft);

  const bew = Math.max(0, Number(aircraft.basicEmptyWeight) || 0);
  const bewMoment = Math.max(0, Number(aircraft.emptyWeightMoment) || 0);
  const bewArm = bew > 0 ? bewMoment / bew : 0;
  const maxTakeoff = Math.max(0, Number(aircraft.maxGrossWeight) || 0);
  const maxRamp = Math.max(maxTakeoff, Number(aircraft.maxRampWeight) || maxTakeoff);
  const maxLanding = Math.max(0, Number(aircraft.maxLandingWeight) || maxTakeoff);
  const maxCombinedBag =
    Number.isFinite(aircraft.maxCombinedBaggage) && aircraft.maxCombinedBaggage > 0
      ? aircraft.maxCombinedBaggage
      : 120;
  const taxiAllowanceCfg = Math.max(0, Number(aircraft.taxiFuelAllowanceLbs) || 0);
  const fuelWtPerGal =
    Number.isFinite(aircraft.fuelWeightPerGal) && aircraft.fuelWeightPerGal > 0
      ? aircraft.fuelWeightPerGal
      : 6.0;

  const stationResults: StationCalculation[] = STATION_ORDER.map((id) => {
    const cfg = aircraft.stations[id];
    const rawWeight = Number(loading[id]);
    const weight = Number.isFinite(rawWeight) && rawWeight >= 0 ? rawWeight : 0;
    const arm = id === 'fuel' ? aircraft.fuelArm : cfg.arm;
    const maxWeight =
      id === 'fuel' ? aircraft.fuelCapacityGal * fuelWtPerGal : cfg.maxWeight;
    const moment = weight * arm;
    const momentIndex1000 = moment / 1000;
    const utilizationPct = maxWeight > 0 ? (weight / maxWeight) * 100 : weight > 0 ? 100 : 0;

    let status: StationStatus = 'OK';
    if (maxWeight === 0 && weight > 0.01) {
      status = 'EXCEEDED';
    } else if (maxWeight > 0 && weight > maxWeight + 0.01) {
      status = 'EXCEEDED';
    } else if (maxWeight > 0 && weight >= maxWeight * 0.9 && weight > 0) {
      status = 'NEAR LIMIT';
    }

    return {
      id,
      name: cfg.name,
      shortName: cfg.shortName,
      section: cfg.section,
      weight,
      arm,
      moment,
      momentIndex1000,
      maxWeight,
      utilizationPct,
      status,
    };
  });

  const byId = Object.fromEntries(stationResults.map((s) => [s.id, s])) as Record<
    StationId,
    StationCalculation
  >;

  const pilotWeight = byId.pilot.weight;
  const frontPassengerWeight = byId.frontPassenger.weight;
  const rearLeftWeight = byId.rearLeft.weight;
  const rearRightWeight = byId.rearRight.weight;
  const rearPassengerWeight = rearLeftWeight + rearRightWeight;
  const totalPassengerWeight = pilotWeight + frontPassengerWeight + rearPassengerWeight;

  const fuelWeight = byId.fuel.weight; // Ramp usable fuel
  const fuelGallons = fuelWtPerGal > 0 ? fuelWeight / fuelWtPerGal : 0;
  const fuelLiters = galToLiters(fuelGallons);
  const fuelCapacityExceeded = fuelGallons > aircraft.fuelCapacityGal + 0.05;

  const baggage1Weight = byId.baggage1.weight;
  const baggage2Weight = byId.baggage2.weight;
  const combinedFactoryBaggageWeight = baggage1Weight + baggage2Weight;
  const combinedBaggageExceeded = combinedFactoryBaggageWeight > maxCombinedBag + 0.01;
  const additionalCargoWeight = byId.additionalCargo.weight;
  const totalBaggageWeight = combinedFactoryBaggageWeight + additionalCargoWeight;

  const payloadWeight = totalPassengerWeight + totalBaggageWeight;
  const payloadMoment =
    byId.pilot.moment +
    byId.frontPassenger.moment +
    byId.rearLeft.moment +
    byId.rearRight.moment +
    byId.baggage1.moment +
    byId.baggage2.moment +
    byId.additionalCargo.moment;

  const zeroFuelWeight = bew + payloadWeight;
  const zeroFuelMoment = bewMoment + payloadMoment;
  const zeroFuelCg = zeroFuelWeight > 0 ? zeroFuelMoment / zeroFuelWeight : 0;

  // RAMP CONDITION (Zero Fuel + Loaded Usable Fuel)
  const rampWeight = zeroFuelWeight + fuelWeight;
  const rampMoment = zeroFuelMoment + byId.fuel.moment;
  const rampCg = rampWeight > 0 ? rampMoment / rampWeight : 0;
  const rampWeightStatus: GrossWeightStatus =
    rampWeight > maxRamp + 0.01 ? 'OVERWEIGHT' : 'WITHIN LIMITS';

  // TAKEOFF CONDITION (Ramp Weight - Standard Start/Taxi/Run-up Fuel Allowance)
  const actualTaxiAllowance = Math.min(fuelWeight, taxiAllowanceCfg);
  const takeoffWeight = rampWeight - actualTaxiAllowance;
  const takeoffMoment = rampMoment - actualTaxiAllowance * aircraft.fuelArm;
  const takeoffCg = takeoffWeight > 0 ? takeoffMoment / takeoffWeight : 0;

  // LANDING CONDITION (Takeoff Weight - Planned Enroute Fuel Burn)
  const takeoffFuelWeight = Math.max(0, fuelWeight - actualTaxiAllowance);
  const requestedBurnGal = Math.max(0, Number(plannedFuelBurnGal) || 0);
  const requestedBurnLbs = requestedBurnGal * fuelWtPerGal;
  const actualEnrouteBurnLbs = Math.min(takeoffFuelWeight, requestedBurnLbs);
  const actualEnrouteBurnGal = fuelWtPerGal > 0 ? actualEnrouteBurnLbs / fuelWtPerGal : 0;
  const landingFuelWeight = Math.max(0, takeoffFuelWeight - actualEnrouteBurnLbs);
  const landingFuelGallons = fuelWtPerGal > 0 ? landingFuelWeight / fuelWtPerGal : 0;

  const landingWeight = takeoffWeight - actualEnrouteBurnLbs;
  const landingMoment = takeoffMoment - actualEnrouteBurnLbs * aircraft.fuelArm;
  const landingCg = landingWeight > 0 ? landingMoment / landingWeight : 0;

  // Primary Envelope Evaluation uses TAKEOFF WEIGHT & TAKEOFF CG
  const totalLoadedWeight = takeoffWeight;
  const totalMoment = takeoffMoment;
  const cg = takeoffCg;

  const totalUsefulLoad = Math.max(0, maxTakeoff - bew);
  const remainingUsefulLoad = maxTakeoff - totalLoadedWeight;

  const { fwd: forwardCgLimitAtWeight, aft: aftCgLimitAtWeight } =
    getEnvelopeLimitsAtWeight(
      aircraft.envelopePolygon,
      totalLoadedWeight,
      aircraft.forwardCgLimit,
      aircraft.aftCgLimit,
    );

  const cgMarginForward = cg - forwardCgLimitAtWeight;
  const cgMarginAft = aftCgLimitAtWeight - cg;

  const insidePolygon = isPointInPolygon(cg, totalLoadedWeight, aircraft.envelopePolygon);
  const grossWeightStatus: GrossWeightStatus =
    totalLoadedWeight > maxTakeoff + 0.01 ? 'OVERWEIGHT' : 'WITHIN LIMITS';

  const landingWeightStatus: GrossWeightStatus =
    landingWeight > maxLanding + 0.01 ? 'OVERWEIGHT' : 'WITHIN LIMITS';
  const landingInsideEnvelope =
    isPointInPolygon(landingCg, landingWeight, aircraft.envelopePolygon) &&
    landingWeightStatus === 'WITHIN LIMITS';

  let cgStatus: CgStatus = 'WITHIN LIMITS';
  if (cg < forwardCgLimitAtWeight - 0.01) {
    cgStatus = 'FORWARD OF LIMITS';
  } else if (cg > aftCgLimitAtWeight + 0.01) {
    cgStatus = 'AFT OF LIMITS';
  }

  const insideEnvelope = insidePolygon && grossWeightStatus === 'WITHIN LIMITS';
  const distToEdge = minDistanceToPolygonEdge(cg, totalLoadedWeight, aircraft.envelopePolygon);
  const nearEnvelopeBoundary = insideEnvelope && distToEdge < 0.5;

  const usefulLoadStatus: UsefulLoadStatus =
    remainingUsefulLoad < -0.01 ? 'CAPACITY EXCEEDED' : 'REMAINING CAPACITY';

  const makeConditionPoint = (
    label: string,
    weight: number,
    moment: number,
    condCg: number,
    maxLimit: number | null,
  ): WeightConditionPoint => ({
    label,
    weight,
    moment,
    momentIndex1000: moment / 1000,
    cg: condCg,
    maxLimit,
    withinWeightLimit: maxLimit === null ? true : weight <= maxLimit + 0.01,
    insideEnvelope:
      (maxLimit === null || weight <= maxLimit + 0.01) &&
      isPointInPolygon(condCg, weight, aircraft.envelopePolygon),
  });

  const weightConditions = {
    bew: makeConditionPoint('Basic Empty Weight (BEW)', bew, bewMoment, bewArm, null),
    zfw: makeConditionPoint('Zero Fuel Weight (ZFW)', zeroFuelWeight, zeroFuelMoment, zeroFuelCg, null),
    ramp: makeConditionPoint('Ramp Weight', rampWeight, rampMoment, rampCg, maxRamp),
    takeoff: makeConditionPoint('Takeoff Weight', takeoffWeight, takeoffMoment, takeoffCg, maxTakeoff),
    landing: makeConditionPoint('Landing Weight', landingWeight, landingMoment, landingCg, maxLanding),
  };

  // Centralized Pitch Calculation driven purely by Takeoff CG displacement relative to reference CG
  const refCg = Number.isFinite(aircraft.referenceDatumCg)
    ? aircraft.referenceDatumCg
    : (forwardCgLimitAtWeight + aftCgLimitAtWeight) / 2;
  const cgDisplacementFromRef = cg - refCg;

  const deadband = 0.25;
  let pitchTendency: PitchTendency = 'LEVEL';
  if (cgStatus === 'FORWARD OF LIMITS' || cgDisplacementFromRef < -deadband) {
    pitchTendency = 'NOSE-DOWN';
  } else if (cgStatus === 'AFT OF LIMITS' || cgDisplacementFromRef > deadband) {
    pitchTendency = 'TAIL-DOWN';
  }

  const forwardBaseGain = 8.0 * safeSensitivity;
  const aftBaseGain = 3.2 * safeSensitivity;
  const maxEducationalTiltDeg = 15.0;

  let pitchAngleDeg = 0;
  if (pitchTendency === 'TAIL-DOWN') {
    const rawExcess = Math.max(0, cgDisplacementFromRef - deadband);
    const excess = cgStatus === 'AFT OF LIMITS' ? Math.max(0.6, rawExcess) : rawExcess;
    pitchAngleDeg = Math.min(maxEducationalTiltDeg, excess * aftBaseGain);
  } else if (pitchTendency === 'NOSE-DOWN') {
    const rawExcess = Math.max(0, Math.abs(cgDisplacementFromRef) - deadband);
    const excess = cgStatus === 'FORWARD OF LIMITS' ? Math.max(0.6, rawExcess) : rawExcess;
    pitchAngleDeg = -Math.min(maxEducationalTiltDeg, excess * forwardBaseGain);
  }

  const attitudeStatus =
    pitchTendency === 'TAIL-DOWN'
      ? 'TAIL-DOWN (Nose Up / Rear-Heavy)'
      : pitchTendency === 'NOSE-DOWN'
        ? 'NOSE-DOWN (Tail Up / Front-Heavy)'
        : 'LEVEL (Balanced)';

  const pitchState: AircraftPitchState = {
    direction: pitchTendency,
    pitchDirection: pitchTendency,
    angleDeg: pitchAngleDeg,
    pitchAngle: pitchAngleDeg,
    cgDisplacementIn: cgDisplacementFromRef,
    cgDisplacement: cgDisplacementFromRef,
    attitudeStatus,
    sensitivity: safeSensitivity,
  };

  let heaviestStation: HeaviestStationInfo | null = null;
  for (const st of stationResults) {
    if (st.weight > 0 && (!heaviestStation || st.weight > heaviestStation.weight)) {
      heaviestStation = {
        id: st.id,
        name: st.name,
        weight: st.weight,
        arm: st.arm,
        moment: st.moment,
      };
    }
  }

  // Detailed Engineering & POH Compliance Alerts
  const alerts: LoadingAlert[] = [];

  if (validationIssues.length > 0) {
    alerts.push({
      id: 'profile-incomplete',
      severity: 'danger',
      title: 'Aircraft Configuration Incomplete',
      message: validationIssues.join(' '),
    });
  }

  if (rampWeightStatus === 'OVERWEIGHT') {
    const excess = rampWeight - maxRamp;
    alerts.push({
      id: 'ramp-overweight',
      severity: 'danger',
      title: 'Maximum Ramp Weight Exceeded',
      message: `Ramp weight (${rampWeight.toFixed(1)} lbs) exceeds the approved Maximum Ramp Weight (${maxRamp.toFixed(0)} lbs) by ${excess.toFixed(1)} lbs.`,
    });
  }

  if (grossWeightStatus === 'OVERWEIGHT') {
    const excess = totalLoadedWeight - maxTakeoff;
    alerts.push({
      id: 'gross-overweight',
      severity: 'danger',
      title: 'Maximum Takeoff Weight Exceeded',
      message: `Takeoff weight (${totalLoadedWeight.toFixed(1)} lbs) exceeds Maximum Takeoff Weight (${maxTakeoff.toFixed(0)} lbs) by ${excess.toFixed(1)} lbs. Offload fuel, occupants, or baggage before flight.`,
    });
  }

  if (cgStatus === 'FORWARD OF LIMITS') {
    const delta = forwardCgLimitAtWeight - cg;
    alerts.push({
      id: 'cg-forward',
      severity: 'danger',
      title: 'Center of Gravity Forward of Approved Limit',
      message: `Takeoff CG (${cg.toFixed(2)} in) is ${delta.toFixed(2)} in forward of the ${forwardCgLimitAtWeight.toFixed(2)} in limit at ${totalLoadedWeight.toFixed(0)} lbs. Excessive nose-heavy loading increases stall speed and nosewheel loads.`,
    });
  } else if (cgStatus === 'AFT OF LIMITS') {
    const delta = cg - aftCgLimitAtWeight;
    alerts.push({
      id: 'cg-aft',
      severity: 'danger',
      title: 'Center of Gravity Aft of Approved Limit',
      message: `Takeoff CG (${cg.toFixed(2)} in) is ${delta.toFixed(2)} in aft of the ${aftCgLimitAtWeight.toFixed(2)} in limit. Excessive tail-heavy loading degrades longitudinal stability and stall/spin recovery.`,
    });
  } else if (!insidePolygon && grossWeightStatus === 'WITHIN LIMITS') {
    alerts.push({
      id: 'envelope-outside',
      severity: 'danger',
      title: 'Operating Point Outside Approved CG Envelope',
      message: `Takeoff weight (${totalLoadedWeight.toFixed(0)} lbs) and CG (${cg.toFixed(2)} in) fall outside the sloped forward/aft envelope boundary for this model.`,
    });
  }

  if (actualEnrouteBurnLbs > 0 && !landingInsideEnvelope) {
    alerts.push({
      id: 'landing-cg-outside',
      severity: 'danger',
      title: 'Landing Condition Outside Approved Limits',
      message: `After burning ${actualEnrouteBurnGal.toFixed(1)} gal enroute, Landing Weight (${landingWeight.toFixed(0)} lbs) / CG (${landingCg.toFixed(2)} in) moves outside the approved envelope.`,
    });
  }

  if (combinedBaggageExceeded) {
    const over = combinedFactoryBaggageWeight - maxCombinedBag;
    alerts.push({
      id: 'combined-baggage-exceeded',
      severity: 'danger',
      title: 'Combined Baggage Area 1 + Area 2 Limit Exceeded',
      message: `Combined baggage (${baggage1Weight.toFixed(0)} + ${baggage2Weight.toFixed(0)} = ${combinedFactoryBaggageWeight.toFixed(1)} lbs) exceeds the Cessna 172 POH combined maximum of ${maxCombinedBag.toFixed(0)} lbs by ${over.toFixed(1)} lbs.`,
      stationId: 'baggage1',
    });
  }

  if (fuelCapacityExceeded) {
    alerts.push({
      id: 'fuel-capacity-exceeded',
      severity: 'danger',
      title: 'Usable Fuel Capacity Exceeded',
      message: `Fuel load (${fuelGallons.toFixed(1)} gal / ${fuelLiters.toFixed(1)} L) exceeds the ${aircraft.fuelCapacityGal} gal (${galToLiters(aircraft.fuelCapacityGal).toFixed(1)} L) usable tank capacity.`,
      stationId: 'fuel',
    });
  }

  // Utility Category operational restrictions (Cessna 172 POH Section 2 & 6)
  const utilityViolation =
    aircraft.category === 'Utility' && (rearPassengerWeight > 0.01 || totalBaggageWeight > 0.01);
  if (utilityViolation) {
    alerts.push({
      id: 'utility-category-restriction',
      severity: 'danger',
      title: 'Utility Category Rear Seat / Baggage Prohibition',
      message:
        'Cessna 172 POH prohibits rear seat occupancy and baggage in the Utility Category. Offload rear passengers and baggage or switch to Normal Category.',
    });
  }

  // Individual station limits
  stationResults.forEach((st) => {
    if (st.status === 'EXCEEDED') {
      if (st.id === 'fuel' && fuelCapacityExceeded) return; // already alerted explicitly
      if (st.id === 'additionalCargo' && st.maxWeight === 0) {
        alerts.push({
          id: 'station-over-additionalCargo',
          severity: 'danger',
          title: 'Unapproved Additional Cargo Station Loaded',
          message: `Additional Cargo (${st.weight.toFixed(1)} lbs) is not a factory Cessna 172 station (0 lb limit unless an STC-approved structural limit is entered in Aircraft Config).`,
          stationId: 'additionalCargo',
        });
        return;
      }
      const over = st.weight - st.maxWeight;
      alerts.push({
        id: `station-over-${st.id}`,
        severity: 'danger',
        title: `${st.name} Limit Exceeded`,
        message: `${st.name} is loaded to ${st.weight.toFixed(1)} lbs, exceeding its ${st.maxWeight.toFixed(0)} lb structural/capacity limit by ${over.toFixed(1)} lbs.`,
        stationId: st.id,
      });
    } else if (st.status === 'NEAR LIMIT') {
      alerts.push({
        id: `station-near-${st.id}`,
        severity: 'warning',
        title: `${st.name} Approaching Limit`,
        message: `${st.name} is at ${st.utilizationPct.toFixed(0)}% of its ${st.maxWeight.toFixed(0)} lb limit.`,
        stationId: st.id,
      });
    }
  });

  if (nearEnvelopeBoundary && cgStatus === 'WITHIN LIMITS') {
    alerts.push({
      id: 'cg-near-boundary',
      severity: 'warning',
      title: 'Approaching CG Envelope Boundary',
      message: `Takeoff CG (${cg.toFixed(2)} in) is close to the approved envelope boundary (Fwd margin: ${cgMarginForward.toFixed(2)} in, Aft margin: ${cgMarginAft.toFixed(2)} in). Verify landing CG after fuel burn.`,
    });
  } else if (
    grossWeightStatus === 'WITHIN LIMITS' &&
    remainingUsefulLoad >= 0 &&
    remainingUsefulLoad <= 50
  ) {
    alerts.push({
      id: 'weight-near-max',
      severity: 'warning',
      title: 'Approaching Maximum Takeoff Weight',
      message: `Remaining useful load is only ${remainingUsefulLoad.toFixed(1)} lbs below the ${maxTakeoff.toFixed(0)} lb Maximum Takeoff Weight.`,
    });
  }

  if (fuelWeight === 0) {
    alerts.push({
      id: 'zero-fuel-notice',
      severity: 'info',
      title: 'Zero Usable Fuel Condition',
      message:
        `Usable fuel is set to 0 lbs (0.0 gal). Note that ${aircraft.unusableFuelGal ?? 3} gal of unusable fuel is already included in Basic Empty Weight.`,
      stationId: 'fuel',
    });
  }

  const anyStationExceeded = stationResults.some((s) => s.status === 'EXCEEDED');
  const anyStationNear = stationResults.some((s) => s.status === 'NEAR LIMIT');

  let overallStatus: OverallLoadingStatus = 'NORMAL';
  if (
    validationIssues.length > 0 ||
    rampWeightStatus === 'OVERWEIGHT' ||
    grossWeightStatus === 'OVERWEIGHT' ||
    cgStatus !== 'WITHIN LIMITS' ||
    !insideEnvelope ||
    (actualEnrouteBurnLbs > 0 && !landingInsideEnvelope) ||
    combinedBaggageExceeded ||
    fuelCapacityExceeded ||
    utilityViolation ||
    anyStationExceeded
  ) {
    overallStatus = 'UNSAFE';
  } else if (nearEnvelopeBoundary || anyStationNear || remainingUsefulLoad <= 50) {
    overallStatus = 'WARNING';
  }

  return {
    basicEmptyWeight: bew,
    emptyWeightArm: bewArm,
    emptyWeightMoment: bewMoment,

    pilotWeight,
    frontPassengerWeight,
    rearLeftWeight,
    rearRightWeight,
    rearPassengerWeight,
    totalPassengerWeight,

    fuelWeight,
    fuelGallons,
    fuelLiters,
    taxiAllowanceLbs: actualTaxiAllowance,
    plannedFuelBurnGal: actualEnrouteBurnGal,
    plannedFuelBurnLbs: actualEnrouteBurnLbs,
    landingFuelGallons,
    landingFuelWeight,

    baggage1Weight,
    baggage2Weight,
    combinedFactoryBaggageWeight,
    combinedBaggageExceeded,
    additionalCargoWeight,
    totalBaggageWeight,

    totalUsefulLoad,
    remainingUsefulLoad,
    zeroFuelWeight,
    zeroFuelMoment,
    zeroFuelCg,

    rampWeight,
    rampMoment,
    rampCg,
    rampWeightStatus,

    takeoffWeight,
    takeoffMoment,
    takeoffCg,

    landingWeight,
    landingMoment,
    landingCg,
    landingWeightStatus,
    landingInsideEnvelope,

    weightConditions,

    totalLoadedWeight,
    maxAllowableGrossWeight: maxTakeoff,
    totalMoment,
    cg,
    referenceCg: refCg,

    forwardCgLimitAtWeight,
    aftCgLimitAtWeight,
    cgMarginForward,
    cgMarginAft,

    insideEnvelope,
    nearEnvelopeBoundary,
    fuelCapacityExceeded,

    overallStatus,
    cgStatus,
    grossWeightStatus,
    pitchTendency,
    usefulLoadStatus,

    pitchAngleDeg,
    cgDisplacementFromRef,
    pitchSensitivity: safeSensitivity,
    pitchState,
    heaviestStation,

    stationResults,
    alerts,
    validationIssues,
  };
}
