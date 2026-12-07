import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronRight, GraduationCap, PlayCircle } from 'lucide-react';
import { INITIAL_LOADING } from '../data/defaultAircraft';
import { AircraftProfile, LoadingState, WeightUnit } from '../types/wb';
import { calculateWeightAndBalance, formatMoment, formatWeight } from '../utils/wbEngine';

interface LearningModeViewProps {
  aircraft: AircraftProfile;
  unit: WeightUnit;
  onApplyDemoToSimulator: (loading: LoadingState, title: string) => void;
}

const CONCEPTS = [
  {
    title: 'Aircraft Weight and Balance',
    summary:
      'Weight and balance ensures an aircraft operates within structural load limits and maintains predictable longitudinal stability and control authority across all phases of flight.',
    formula: 'Total Weight <= Max Gross Weight  |  Fwd Limit <= CG <= Aft Limit',
  },
  {
    title: 'Basic Empty Weight (BEW)',
    summary:
      'The weight of the standard airframe, engine, unusable fuel, undrainable oil, and permanently installed equipment as weighed or computed in the aircraft Weight & Balance Record.',
    formula: 'BEW Arm = Empty Weight Moment ÷ Basic Empty Weight',
  },
  {
    title: 'Useful Load',
    summary:
      'The total weight available for pilot, passengers, usable fuel, and baggage/cargo. Increasing empty weight through modifications reduces available useful load.',
    formula: 'Useful Load = Maximum Gross Weight − Basic Empty Weight',
  },
  {
    title: 'Maximum Gross Weight',
    summary:
      'The maximum certified structural takeoff weight. Exceeding it increases stall speed, lengthens takeoff roll, lowers climb performance, and stresses landing gear and wing spars.',
    formula: 'Remaining Capacity = Max Gross Weight − Total Loaded Weight',
  },
  {
    title: 'Moment',
    summary:
      'The rotational force tendency produced by a weight acting at a specific distance (arm) from the reference datum. Expressed in pound-inches (lb-in).',
    formula: 'Moment (lb-in) = Weight (lbs) × Arm (in)',
  },
  {
    title: 'Center of Gravity (CG)',
    summary:
      'The theoretical longitudinal point where the entire aircraft weight can be considered concentrated for balance calculations, measured in inches aft of the datum.',
    formula: 'CG (in) = Total Moment (lb-in) ÷ Total Weight (lbs)',
  },
  {
    title: 'Forward CG Limit',
    summary:
      'The farthest forward permissible CG location. Loading forward of this limit produces excessive nose-down pitching tendency, higher elevator forces, higher stall speed, and heavy nosewheel loads.',
    formula: 'Unsafe if CG < Forward CG Limit',
  },
  {
    title: 'Aft CG Limit',
    summary:
      'The farthest aft permissible CG location. Loading aft of this limit reduces longitudinal stability, increases tail-down pitching tendency, and can make stall/spin recovery difficult or impossible.',
    formula: 'Unsafe if CG > Aft CG Limit',
  },
  {
    title: 'Fuel Weight',
    summary:
      '100LL Aviation Gasoline (Avgas) weighs approximately 6.0 lbs per US gallon. Because fuel burns during flight, technicians and pilots must verify both takeoff and zero-fuel CG.',
    formula: 'Fuel Weight (lbs) = Gallons × 6.0 lbs/gal',
  },
  {
    title: 'Loading Distribution',
    summary:
      'Where weight is placed matters as much as how much weight is loaded. One pound placed in Baggage 2 (arm 123 in) produces over 3.3× the moment of one pound in the front seat (arm 37 in).',
    formula: 'ΔCG = (Added Weight × (Station Arm − Current CG)) ÷ New Total Weight',
  },
  {
    title: 'Aircraft Pitching Tendency',
    summary:
      'An educational visualization of longitudinal moment imbalance: aft CG shifts create a nose-up / tail-down pitching tendency, while forward CG shifts create a nose-down / tail-up tendency. Note that a parked aircraft on tricycle gear remains level until static tail-tipping occurs.',
    formula: 'Aft Shift → Nose-Up / Tail-Down  |  Fwd Shift → Nose-Down / Tail-Up',
  },
];

export const LearningModeView: React.FC<LearningModeViewProps> = ({
  aircraft,
  unit,
  onApplyDemoToSimulator,
}) => {
  // Interactive mini-tutorial sandbox state
  const [tutorialArm, setTutorialArm] = useState<'front' | 'rear' | 'baggage'>('baggage');
  const [addedWeight, setAddedWeight] = useState<number>(50);

  const baselineLoading: LoadingState = useMemo(
    () => ({
      ...INITIAL_LOADING,
      pilot: 170,
      frontPassenger: 150,
      rearLeft: 0,
      rearRight: 0,
      fuel: Math.min(210, aircraft.stations.fuel.maxWeight),
      baggage1: 20,
      baggage2: 0,
      additionalCargo: 0,
    }),
    [aircraft],
  );

  const modifiedLoading: LoadingState = useMemo(() => {
    const next = { ...baselineLoading };
    if (tutorialArm === 'front') next.frontPassenger += addedWeight;
    else if (tutorialArm === 'rear') next.rearLeft += addedWeight;
    else next.baggage1 += addedWeight;
    return next;
  }, [baselineLoading, tutorialArm, addedWeight]);

  const baseCalc = useMemo(
    () => calculateWeightAndBalance(aircraft, baselineLoading),
    [aircraft, baselineLoading],
  );
  const modCalc = useMemo(
    () => calculateWeightAndBalance(aircraft, modifiedLoading),
    [aircraft, modifiedLoading],
  );

  const cgShift = modCalc.cg - baseCalc.cg;

  const guidedDemos = [
    {
      id: 'demo-rear-bag',
      question: 'What happens when you add 50 lbs to the rear baggage compartment?',
      explanation:
        'Adding 50 lbs at the aft baggage arm (~95–123 in) multiplies weight by a large arm, producing a substantial positive moment. The CG shifts aft, increasing tail-down / nose-up pitching tendency and reducing longitudinal stability margin.',
      loading: {
        pilot: 170,
        frontPassenger: 0,
        rearLeft: 175,
        rearRight: 175,
        fuel: 120,
        baggage1: 110,
        baggage2: 50,
        additionalCargo: 35,
      } as LoadingState,
    },
    {
      id: 'demo-front-seats',
      question: 'What happens when you add 100 lbs to the pilot and front passenger seats?',
      explanation:
        'Adding weight forward of the reference CG (front seat arm ~37 in) lowers the average arm of the loaded aircraft. The CG moves forward, creating a nose-down pitching tendency and increasing elevator back-pressure required for flare.',
      loading: {
        pilot: 280,
        frontPassenger: 270,
        rearLeft: 0,
        rearRight: 0,
        fuel: 72,
        baggage1: 0,
        baggage2: 0,
        additionalCargo: 0,
      } as LoadingState,
    },
    {
      id: 'demo-overweight',
      question: 'What happens when the aircraft exceeds its maximum gross weight?',
      explanation:
        'Even if the CG falls horizontally between the forward and aft limits, exceeding Maximum Gross Weight places the operating point above the approved CG envelope ceiling. The aircraft is UNSAFE due to overstressed structure and degraded climb/takeoff performance.',
      loading: {
        pilot: 210,
        frontPassenger: 210,
        rearLeft: 200,
        rearRight: 195,
        fuel: aircraft.stations.fuel.maxWeight,
        baggage1: 90,
        baggage2: 30,
        additionalCargo: 20,
      } as LoadingState,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-[#123D2A] text-white rounded-lg p-5">
        <div className="flex items-center gap-2 text-[#E5F0E8] text-xs font-semibold mb-1">
          <GraduationCap className="w-4 h-4" />
          <span>AMT Learning &amp; Weight-and-Balance Lab</span>
        </div>
        <h2 className="text-xl font-bold">
          Principles of Aircraft Weight, Balance &amp; Longitudinal Stability
        </h2>
        <p className="text-sm text-[#E5F0E8]/85 mt-1 max-w-3xl leading-relaxed">
          Designed for Aircraft Maintenance Technology (AMT) students. Explore core definitions, test how station arm distance magnifies CG shift, and launch guided imbalance demonstrations directly into the 3D simulator.
        </p>
      </div>

      {/* Interactive Mini-Tutorial: Station Arm Leverage Explorer */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5F0E8] pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-[#123D2A]">
              Interactive Tutorial: How Station Arm Distance Controls CG Shift
            </h3>
            <p className="text-xs text-[#252B27]/70">
              Add weight to different fuselage stations and compare the resulting moment and CG displacement
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onApplyDemoToSimulator(
                modifiedLoading,
                `Learning Lab (+${addedWeight} lbs @ ${tutorialArm})`,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#176B45] hover:bg-[#123D2A] text-white rounded cursor-pointer"
          >
            <PlayCircle className="w-3.5 h-3.5" />
            <span>Open in 3D Simulator</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
          <div className="space-y-3 text-xs">
            <div>
              <span className="font-semibold text-[#123D2A] block mb-1.5">
                1. Choose Target Station
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'front' as const, label: `Front Seat (${aircraft.stations.frontPassenger.arm} in)` },
                  { id: 'rear' as const, label: `Rear Cabin (${aircraft.stations.rearLeft.arm} in)` },
                  { id: 'baggage' as const, label: `Baggage 1 (${aircraft.stations.baggage1.arm} in)` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTutorialArm(opt.id)}
                    className={`py-2 px-2.5 rounded border text-center font-medium cursor-pointer transition-colors ${
                      tutorialArm === opt.id
                        ? 'bg-[#176B45] text-white border-[#176B45]'
                        : 'bg-[#F7F9F7] text-[#123D2A] border-[#C7DBD0] hover:bg-[#E5F0E8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between font-semibold text-[#123D2A] mb-1">
                <span>2. Added Weight at Selected Station</span>
                <span className="font-mono">{addedWeight} lbs</span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                step={5}
                value={addedWeight}
                onChange={(e) => setAddedWeight(Number(e.target.value))}
                className="av-slider w-full"
              />
            </div>
          </div>

          <div className="bg-[#F7F9F7] border border-[#DCE9E1] rounded-md p-3.5 space-y-2 text-xs font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="font-sans text-[#252B27]/75">Baseline Weight / CG:</span>
              <span className="font-semibold text-[#123D2A]">
                {formatWeight(baseCalc.totalLoadedWeight, unit, 0)} @ {baseCalc.cg.toFixed(2)} in
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans text-[#252B27]/75">Modified Weight / CG:</span>
              <span className="font-semibold text-[#123D2A]">
                {formatWeight(modCalc.totalLoadedWeight, unit, 0)} @ {modCalc.cg.toFixed(2)} in
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-[#DCE9E1]">
              <span className="font-sans font-semibold text-[#123D2A]">Added Moment:</span>
              <span className="font-bold text-[#176B45]">
                +{formatMoment(modCalc.totalMoment - baseCalc.totalMoment, unit)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="font-sans font-semibold text-[#123D2A]">Resulting CG Shift:</span>
              <span className="font-bold text-[#176B45]">
                {cgShift >= 0 ? '+' : ''}
                {cgShift.toFixed(2)} in ({cgShift > 0.05 ? 'Aft / Tail-Down' : cgShift < -0.05 ? 'Fwd / Nose-Down' : 'Neutral'})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Guided Demonstrations */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-bold text-[#123D2A] border-b border-[#E5F0E8] pb-2">
          Guided AMT Demonstrations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {guidedDemos.map((demo) => {
            const c = calculateWeightAndBalance(aircraft, demo.loading);
            return (
              <div
                key={demo.id}
                className="p-3.5 rounded-md bg-[#F7F9F7] border border-[#DCE9E1] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#123D2A] leading-snug">
                    &ldquo;{demo.question}&rdquo;
                  </h4>
                  <p className="text-xs text-[#252B27]/80 leading-relaxed">
                    {demo.explanation}
                  </p>
                </div>
                <div className="space-y-2 pt-2 border-t border-[#E5F0E8]">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#123D2A]">
                    <span>{formatWeight(c.totalLoadedWeight, unit, 0)}</span>
                    <span>CG {c.cg.toFixed(2)}&quot;</span>
                    <span className="font-bold">{c.pitchTendency}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyDemoToSimulator(demo.loading, demo.question)}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold bg-[#176B45] hover:bg-[#123D2A] text-white rounded cursor-pointer"
                  >
                    <span>Run Demonstration</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 11 Weight & Balance Principles Reference */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-[#E5F0E8] pb-2">
          <BookOpen className="w-4 h-4 text-[#176B45]" />
          <h3 className="text-sm font-bold text-[#123D2A]">
            Core Aviation Weight &amp; Balance Reference
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {CONCEPTS.map((item) => (
            <div
              key={item.title}
              className="p-3 rounded-md bg-[#F7F9F7] border border-[#DCE9E1] flex flex-col justify-between gap-2"
            >
              <div>
                <h4 className="text-xs font-bold text-[#123D2A]">{item.title}</h4>
                <p className="text-xs text-[#252B27]/80 mt-1 leading-relaxed">
                  {item.summary}
                </p>
              </div>
              <div className="text-[11px] font-mono text-[#176B45] bg-white border border-[#DCE9E1] rounded px-2 py-1">
                {item.formula}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
