import React, { useRef, useState } from 'react';
import {
  AircraftProfile,
  LoadingState,
  StationId,
  WBCalculationResult,
  WeightUnit,
} from '../types/wb';
import {
  displayWeightValue,
  formatArm,
  formatWeight,
  inputWeightToLbs,
} from '../utils/wbEngine';

interface Cessna172Diagram2DProps {
  aircraft: AircraftProfile;
  loading: LoadingState;
  calc: WBCalculationResult;
  unit: WeightUnit;
  isAnimationPaused: boolean;
  onUpdateStation: (id: StationId, weightLbs: number) => void;
}

interface TopCalloutNode {
  id: StationId;
  title: string;
  boxX: number; // left edge in 920-wide SVG
  boxY: number; // top edge in 330-tall SVG
  anchorX: number; // point on aircraft outline
  anchorY: number;
}

export const Cessna172Diagram2D: React.FC<Cessna172Diagram2DProps> = ({
  aircraft,
  loading,
  calc,
  unit,
  isAnimationPaused,
  onUpdateStation,
}) => {
  const [selectedStation, setSelectedStation] = useState<StationId>('pilot');
  const topSvgRef = useRef<SVGSVGElement | null>(null);
  const [draggingStation, setDraggingStation] = useState<StationId | null>(null);

  // Longitudinal arm (inches) -> SVG X coordinate (920px wide)
  // Datum 0 in at x = 185; scale = 3.15 px/in
  // Nose spinner (-44 in) -> x = 46; Main gear (+44 in) -> x = 324; Tail (+192 in) -> x = 790
  const armToX = (arm: number) => 185 + arm * 3.15;

  const pivotX = armToX(aircraft.referenceDatumCg);
  const pivotY = 160;

  // SYNCHRONIZED PITCH STATE:
  // In SVG (Y points down, Nose is Left, Tail is Right):
  //   angleDeg > 0 (TAIL-DOWN / Nose-Up) => clockwise rotation (+angleDeg) -> Nose UP, Tail DOWN
  //   angleDeg < 0 (NOSE-DOWN / Tail-Up) => counter-clockwise rotation (-angleDeg) -> Nose DOWN, Tail UP
  const effectivePitchDeg = calc.pitchState.angleDeg;
  const pitchRad = (effectivePitchDeg * Math.PI) / 180;
  const sinP = Math.sin(pitchRad);
  const cosP = Math.cos(pitchRad);
  const rotatedY = (x: number, y: number) =>
    pivotY + (x - pivotX) * sinP + (y - pivotY) * cosP;
  const noseWheelBottomY = rotatedY(armToX(-16), 211);
  const mainWheelBottomY = rotatedY(armToX(46), 211);
  const tailBottomY = rotatedY(armToX(191), 122);
  const groundLiftY = -Math.max(
    0,
    noseWheelBottomY - 211,
    mainWheelBottomY - 211,
    tailBottomY - 211,
  );

  const datumX = armToX(0);
  const fwdX = Math.max(70, Math.min(840, armToX(calc.forwardCgLimitAtWeight)));
  const aftX = Math.max(fwdX + 6, Math.min(850, armToX(calc.aftCgLimitAtWeight)));
  const cgX = Math.max(60, Math.min(860, armToX(calc.cg)));

  const handleDragPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingStation || !topSvgRef.current) return;
    const rect = topSvgRef.current.getBoundingClientRect();
    const relY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    const maxW = aircraft.stations[draggingStation].maxWeight;
    const nextLbs = Math.round(relY * maxW * 1.2);
    onUpdateStation(draggingStation, Math.max(0, nextLbs));
  };

  // Top-view aircraft centered around Y = 165, X = 135 (nose) .. 785 (tail)
  // 4 callout cards neatly spaced above (y=12) and 4 below (y=266) — zero overlap with aircraft!
  const calloutNodes: TopCalloutNode[] = [
    { id: 'pilot', title: 'PILOT', boxX: 90, boxY: 12, anchorX: 355, anchorY: 146 },
    { id: 'fuel', title: 'MAIN FUEL', boxX: 270, boxY: 12, anchorX: 412, anchorY: 88 },
    { id: 'rearLeft', title: 'REAR LEFT', boxX: 465, boxY: 12, anchorX: 446, anchorY: 146 },
    { id: 'baggage1', title: 'BAGGAGE 1', boxX: 655, boxY: 12, anchorX: 525, anchorY: 158 },

    { id: 'frontPassenger', title: 'FRONT PASSENGER', boxX: 90, boxY: 266, anchorX: 355, anchorY: 184 },
    { id: 'rearRight', title: 'REAR RIGHT', boxX: 295, boxY: 266, anchorX: 446, anchorY: 184 },
    { id: 'additionalCargo', title: 'ADDL CARGO', boxX: 495, boxY: 266, anchorX: 572, anchorY: 168 },
    { id: 'baggage2', title: 'BAGGAGE 2', boxX: 685, boxY: 266, anchorX: 626, anchorY: 165 },
  ];

  const boxW = 158;
  const boxH = 50;

  const activeCfg = aircraft.stations[selectedStation];
  const activeWeight = loading[selectedStation];

  return (
    <div className="w-full h-full flex flex-col gap-3 bg-[#F7F9F7] p-3 sm:p-4 overflow-y-auto">
      {/* SECTION A: 2D SIDE-VIEW LONGITUDINAL ENGINEERING DIAGRAM */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-bold text-[#123D2A]">
            2D Side-View Engineering Drawing — Longitudinal CG &amp; Pitch Attitude
          </h3>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#176B45]">
            {calc.pitchState.attitudeStatus} · {effectivePitchDeg >= 0 ? '+' : ''}
            {effectivePitchDeg.toFixed(1)}°
          </span>
        </div>

        {/* Dedicated Non-Overlapping Numeric Measurement Readout Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
          <div className="px-2.5 py-1.5 rounded bg-[#FCEAEA] border border-[#F0B9B9]">
            <span className="text-[10px] font-sans font-semibold text-[#8F1E1E] block">
              CURRENT CG
            </span>
            <strong className="text-xs text-[#B42323]">{calc.cg.toFixed(2)} IN</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded bg-[#E5F0E8] border border-[#C7DBD0]">
            <span className="text-[10px] font-sans font-semibold text-[#123D2A] block">
              FORWARD LIMIT
            </span>
            <strong className="text-xs text-[#176B45]">
              {calc.forwardCgLimitAtWeight.toFixed(1)} IN
            </strong>
          </div>
          <div className="px-2.5 py-1.5 rounded bg-[#E5F0E8] border border-[#C7DBD0]">
            <span className="text-[10px] font-sans font-semibold text-[#123D2A] block">
              AFT LIMIT
            </span>
            <strong className="text-xs text-[#176B45]">
              {calc.aftCgLimitAtWeight.toFixed(1)} IN
            </strong>
          </div>
          <div className="px-2.5 py-1.5 rounded bg-[#F7F9F7] border border-[#DCE9E1]">
            <span className="text-[10px] font-sans font-semibold text-[#252B27]/75 block">
              CG DISPLACEMENT
            </span>
            <strong className="text-xs text-[#123D2A]">
              {calc.pitchState.cgDisplacementIn >= 0 ? '+' : ''}
              {calc.pitchState.cgDisplacementIn.toFixed(2)} IN
            </strong>
          </div>
        </div>

        {/* Side-View Engineering Drawing SVG */}
        <svg
          viewBox="0 0 920 300"
          className="w-full h-auto"
          role="img"
          aria-label="Cessna 172 2D side-view longitudinal engineering drawing"
        >
          <defs>
            <pattern id="bpGridSide" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#EDF4EF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="920" height="300" fill="url(#bpGridSide)" rx="4" />

          {/* Reference Datum Vertical Line (0.0 in) */}
          <line
            x1={datumX}
            y1="28"
            x2={datumX}
            y2="225"
            stroke="#123D2A"
            strokeDasharray="5 4"
            strokeWidth="1.4"
            opacity="0.7"
          />
          <rect x={datumX - 48} y="8" width="96" height="20" rx="3" fill="#123D2A" />
          <text
            x={datumX}
            y="21.5"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="600"
            fill="#FFFFFF"
            fontFamily="IBM Plex Mono, monospace"
          >
            DATUM 0.0&quot;
          </text>

          {/* Horizontal Level Reference Axis */}
          <line
            x1="40"
            y1={pivotY}
            x2="880"
            y2={pivotY}
            stroke="#B4CEC0"
            strokeDasharray="6 4"
            strokeWidth="1.2"
          />

          {/* Ground / Ramp Line */}
          <line x1="35" y1="212" x2="885" y2="212" stroke="#123D2A" strokeWidth="2" />

          {/* Rotating Cessna 172 Side-View Engineering Outline (Non-text geometry only!) */}
          <g
            transform={`translate(0, ${groundLiftY.toFixed(2)}) rotate(${effectivePitchDeg}, ${pivotX}, ${pivotY})`}
            style={{
              transition: isAnimationPaused
                ? 'none'
                : 'transform 320ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {/* Main Gear Strut & Fairing */}
            <line
              x1={armToX(44)}
              y1="146"
              x2={armToX(46)}
              y2="198"
              stroke="#123D2A"
              strokeWidth="4"
            />
            <ellipse
              cx={armToX(46)}
              cy="198"
              rx="17"
              ry="9"
              fill="#FFFFFF"
              stroke="#123D2A"
              strokeWidth="2"
            />
            <circle cx={armToX(46)} cy="204" r="7" fill="#252B27" />

            {/* Nose Gear Strut & Fairing */}
            <line
              x1={armToX(-12)}
              y1="146"
              x2={armToX(-16)}
              y2="199"
              stroke="#123D2A"
              strokeWidth="3.5"
            />
            <ellipse
              cx={armToX(-16)}
              cy="200"
              rx="14"
              ry="7.5"
              fill="#FFFFFF"
              stroke="#123D2A"
              strokeWidth="1.8"
            />
            <circle cx={armToX(-16)} cy="205" r="6" fill="#252B27" />

            {/* Fuselage Hull */}
            <path
              d={`M ${armToX(-36)} 118
                  L ${armToX(-28)} 98
                  L ${armToX(-2)} 95
                  L ${armToX(18)} 68
                  L ${armToX(64)} 68
                  L ${armToX(88)} 93
                  L ${armToX(160)} 104
                  L ${armToX(176)} 44
                  L ${armToX(194)} 47
                  L ${armToX(191)} 120
                  L ${armToX(168)} 131
                  L ${armToX(84)} 146
                  L ${armToX(-24)} 146
                  L ${armToX(-36)} 131 Z`}
              fill="#FFFFFF"
              stroke="#123D2A"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* Forest Green & Emerald Aviation Cheatlines */}
            <path
              d={`M ${armToX(-33)} 121 L ${armToX(174)} 112 L ${armToX(176)} 118 L ${armToX(-33)} 127 Z`}
              fill="#123D2A"
            />
            <path
              d={`M ${armToX(-30)} 129 L ${armToX(171)} 120 L ${armToX(171)} 123 L ${armToX(-30)} 132 Z`}
              fill="#176B45"
            />

            {/* Tail Fin Cap & Rudder Seam */}
            <path
              d={`M ${armToX(176)} 44 L ${armToX(194)} 47 L ${armToX(193)} 55 L ${armToX(174)} 52 Z`}
              fill="#176B45"
            />
            <line
              x1={armToX(182)}
              y1="46"
              x2={armToX(182)}
              y2="122"
              stroke="#123D2A"
              strokeWidth="1.4"
            />

            {/* Cockpit Windshield, Cabin Side Window, Rear Omni-Vision */}
            <polygon
              points={`${armToX(2)},95 ${armToX(19)},72 ${armToX(37)},72 ${armToX(37)},97`}
              fill="#D4E6DB"
              stroke="#123D2A"
              strokeWidth="1.6"
            />
            <rect
              x={armToX(41)}
              y="72"
              width={armToX(64) - armToX(41)}
              height="25"
              rx="2"
              fill="#D4E6DB"
              stroke="#123D2A"
              strokeWidth="1.6"
            />
            <polygon
              points={`${armToX(68)},72 ${armToX(84)},91 ${armToX(68)},96`}
              fill="#D4E6DB"
              stroke="#123D2A"
              strokeWidth="1.6"
            />

            {/* High Wing Section & Strut */}
            <path
              d={`M ${armToX(18)} 66 Q ${armToX(44)} 57 ${armToX(74)} 68 L ${armToX(74)} 73 L ${armToX(18)} 72 Z`}
              fill="#E5F0E8"
              stroke="#123D2A"
              strokeWidth="2"
            />
            <line
              x1={armToX(26)}
              y1="141"
              x2={armToX(43)}
              y2="72"
              stroke="#176B45"
              strokeWidth="2.8"
            />

            {/* Horizontal Stabilizer */}
            <ellipse
              cx={armToX(175)}
              cy="112"
              rx="23"
              ry="4.5"
              fill="#E5F0E8"
              stroke="#123D2A"
              strokeWidth="1.6"
            />

            {/* Propeller Spinner & Blades */}
            <polygon
              points={`${armToX(-36)},110 ${armToX(-47)},119 ${armToX(-36)},128`}
              fill="#D9E5DE"
              stroke="#123D2A"
              strokeWidth="1.8"
            />
            <line
              x1={armToX(-39)}
              y1="76"
              x2={armToX(-39)}
              y2="162"
              stroke="#252B27"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
          </g>

          {/* DEDICATED BOTTOM MEASUREMENT & CG RULER ZONE (y = 224..294) */}
          {/* Approved CG Envelope Band (Green) */}
          <line
            x1={fwdX}
            y1="212"
            x2={fwdX}
            y2="246"
            stroke="#176B45"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <line
            x1={aftX}
            y1="212"
            x2={aftX}
            y2="246"
            stroke="#176B45"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <rect
            x={fwdX}
            y="228"
            width={Math.max(6, aftX - fwdX)}
            height="14"
            rx="2"
            fill="#E5F0E8"
            stroke="#176B45"
            strokeWidth="1.8"
          />

          {/* Non-overlapping Left/Right Limit Labels */}
          <text
            x={fwdX - 8}
            y="239"
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill="#123D2A"
            fontFamily="IBM Plex Mono, monospace"
          >
            FWD {calc.forwardCgLimitAtWeight.toFixed(1)}&quot;
          </text>
          <text
            x={aftX + 8}
            y="239"
            textAnchor="start"
            fontSize="11"
            fontWeight="700"
            fill="#123D2A"
            fontFamily="IBM Plex Mono, monospace"
          >
            AFT {calc.aftCgLimitAtWeight.toFixed(1)}&quot;
          </text>

          {/* Current CG Measurement Line & Red Pointer (placed cleanly in lower lane) */}
          <line
            x1={cgX}
            y1="146"
            x2={cgX}
            y2="262"
            stroke="#D94A4A"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <polygon
            points={`${cgX},244 ${cgX - 7},256 ${cgX + 7},256`}
            fill="#D94A4A"
          />
          <rect
            x={cgX - 66}
            y="260"
            width="132"
            height="24"
            rx="4"
            fill="#D94A4A"
          />
          <text
            x={cgX}
            y="276"
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill="#FFFFFF"
            fontFamily="IBM Plex Mono, monospace"
          >
            CG: {calc.cg.toFixed(2)} IN
          </text>
        </svg>
      </div>

      {/* SECTION B: TOP-VIEW LOADING DISTRIBUTION DIAGRAM */}
      <div className="bg-white border border-[#C7DBD0] rounded-lg p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-bold text-[#123D2A]">
            Top-View Loading Distribution Diagram (Click or Drag Station Box Vertically)
          </h3>
          <span className="text-xs text-[#252B27]/75">
            Active: <strong className="text-[#123D2A]">{activeCfg.name}</strong> ({formatWeight(activeWeight, unit, 0)} @ {formatArm(activeCfg.arm, 1)})
          </span>
        </div>

        <svg
          ref={topSvgRef}
          viewBox="0 0 920 330"
          className="w-full h-auto select-none touch-none"
          onPointerMove={handleDragPointerMove}
          onPointerUp={() => setDraggingStation(null)}
          onPointerLeave={() => setDraggingStation(null)}
          role="img"
          aria-label="Cessna 172 top-view loading distribution diagram"
        >
          <defs>
            <pattern id="bpGridTop" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#EDF4EF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="920" height="330" fill="url(#bpGridTop)" rx="4" />

          {/* Clean Top-View Cessna 172 Engineering Plan (centered at y = 165) */}
          {/* High Wings */}
          <polygon
            points="330,72 480,72 465,258 345,258"
            fill="#E5F0E8"
            stroke="#123D2A"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Wing center spar line */}
          <line x1="395" y1="72" x2="395" y2="258" stroke="#176B45" strokeWidth="1.4" strokeDasharray="4 3" />

          {/* Horizontal Tailplane */}
          <polygon
            points="688,153 746,112 764,112 752,155"
            fill="#E5F0E8"
            stroke="#123D2A"
            strokeWidth="1.8"
          />
          <polygon
            points="688,177 746,218 764,218 752,175"
            fill="#E5F0E8"
            stroke="#123D2A"
            strokeWidth="1.8"
          />

          {/* Fuselage Top Plan */}
          <path
            d="M 160 165
               Q 180 136 285 130
               L 510 132
               L 756 156
               L 756 174
               L 510 198
               L 285 200
               Q 180 194 160 165 Z"
            fill="#FFFFFF"
            stroke="#123D2A"
            strokeWidth="2.2"
          />

          {/* Cockpit Windshield Plan */}
          <path
            d="M 290 136 Q 318 165 290 194 L 325 191 L 325 139 Z"
            fill="#D4E6DB"
            stroke="#123D2A"
            strokeWidth="1.5"
          />

          {/* Propeller & Spinner Plan */}
          <polygon points="160,158 140,165 160,172" fill="#D9E5DE" stroke="#123D2A" strokeWidth="1.6" />
          <line x1="147" y1="128" x2="147" y2="202" stroke="#252B27" strokeWidth="3.5" strokeLinecap="round" />

          {/* Leader Lines + Anchor Dots + Non-Overlapping Station Callout Boxes */}
          {calloutNodes.map((node) => {
            const st = calc.stationResults.find((s) => s.id === node.id)!;
            const isSelected = selectedStation === node.id;
            const isTopRow = node.boxY < 150;
            const boxCenterX = node.boxX + boxW / 2;
            const boxEdgeY = isTopRow ? node.boxY + boxH : node.boxY;

            const strokeColor =
              st.status === 'EXCEEDED'
                ? '#D94A4A'
                : st.status === 'NEAR LIMIT'
                  ? '#E8B84A'
                  : isSelected
                    ? '#123D2A'
                    : '#176B45';

            const bgFill =
              st.status === 'EXCEEDED'
                ? '#FCEAEA'
                : st.status === 'NEAR LIMIT'
                  ? '#FDF7E7'
                  : isSelected
                    ? '#E5F0E8'
                    : '#FFFFFF';

            return (
              <g key={node.id}>
                {/* Orthogonal leader line from callout box to station anchor */}
                <polyline
                  points={`${boxCenterX},${boxEdgeY} ${boxCenterX},${(boxEdgeY + node.anchorY) / 2} ${node.anchorX},${(boxEdgeY + node.anchorY) / 2} ${node.anchorX},${node.anchorY}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2 : 1.4}
                  strokeDasharray={isSelected ? undefined : '3 2'}
                />
                <circle
                  cx={node.anchorX}
                  cy={node.anchorY}
                  r="4.5"
                  fill={strokeColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />

                {/* Interactive Callout Card */}
                <g
                  className="cursor-ns-resize"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    setSelectedStation(node.id);
                    setDraggingStation(node.id);
                  }}
                >
                  <rect
                    x={node.boxX}
                    y={node.boxY}
                    width={boxW}
                    height={boxH}
                    rx="5"
                    fill={bgFill}
                    stroke={strokeColor}
                    strokeWidth={isSelected ? 2.4 : 1.6}
                  />
                  <text
                    x={boxCenterX}
                    y={node.boxY + 19}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#123D2A"
                    fontFamily="Public Sans, sans-serif"
                  >
                    {node.title}
                  </text>
                  <text
                    x={boxCenterX}
                    y={node.boxY + 38}
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight="700"
                    fill={strokeColor}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {Math.round(displayWeightValue(st.weight, unit))} {unit}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {/* Direct Selected Station Slider & Numeric Input Deck */}
        <div className="bg-[#F7F9F7] border border-[#DCE9E1] rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-[#123D2A]">{activeCfg.name}</span>
            <span className="text-[#252B27]/70 font-mono">
              Arm {activeCfg.arm.toFixed(1)} in · Max {formatWeight(activeCfg.maxWeight, unit, 0)}
            </span>
          </div>

          <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-md">
            <input
              type="range"
              min={0}
              max={Math.round(
                displayWeightValue(
                  activeCfg.maxWeight > 0 ? activeCfg.maxWeight * 1.25 : 100,
                  unit,
                ),
              )}
              step={1}
              value={Math.round(displayWeightValue(activeWeight, unit))}
              onChange={(e) =>
                onUpdateStation(selectedStation, inputWeightToLbs(Number(e.target.value), unit))
              }
              className="av-slider flex-1"
              aria-label={`Adjust ${activeCfg.name} weight`}
            />
            <div className="flex items-center gap-1 shrink-0">
              <input
                type="number"
                min={0}
                step={1}
                value={Math.round(displayWeightValue(activeWeight, unit) * 10) / 10}
                onChange={(e) =>
                  onUpdateStation(selectedStation, inputWeightToLbs(Number(e.target.value), unit))
                }
                className="w-20 px-2 py-1 text-xs font-mono tabular-nums text-right bg-white border border-[#C7DBD0] rounded text-[#252B27] focus:outline-none focus:border-[#176B45]"
              />
              <span className="text-xs font-mono text-[#252B27]/75">{unit}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
