import React, { useState } from 'react';
import { AircraftProfile, WBCalculationResult, WeightUnit } from '../types/wb';
import { formatWeight } from '../utils/wbEngine';

interface CGEnvelopeChartProps {
  aircraft: AircraftProfile;
  calc: WBCalculationResult;
  unit: WeightUnit;
  compareBefore?: { weight: number; cg: number; label: string } | null;
  compact?: boolean;
}

export const CGEnvelopeChart: React.FC<CGEnvelopeChartProps> = ({
  aircraft,
  calc,
  unit,
  compareBefore = null,
  compact = false,
}) => {
  const [hovered, setHovered] = useState<'current' | 'zfw' | 'landing' | 'before' | null>(null);

  const width = 560;
  const height = compact ? 290 : 350;
  const padLeft = 64;
  const padRight = 28;
  const padTop = 26;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const polyCgs = aircraft.envelopePolygon.map((p) => p.cg);
  const polyWeights = aircraft.envelopePolygon.map((p) => p.weight);

  const minEnvCg = polyCgs.length ? Math.min(...polyCgs) : aircraft.forwardCgLimit;
  const maxEnvCg = polyCgs.length ? Math.max(...polyCgs) : aircraft.aftCgLimit;
  const minEnvW = polyWeights.length ? Math.min(...polyWeights) : aircraft.basicEmptyWeight * 0.85;
  const maxEnvW = Math.max(
    aircraft.maxGrossWeight,
    polyWeights.length ? Math.max(...polyWeights) : aircraft.maxGrossWeight,
  );

  // Dynamically expand chart domain cleanly if user tests extreme CG or Overweight
  const xMin = Math.floor(
    Math.min(
      minEnvCg - 2.5,
      calc.cg - 1.5,
      calc.landingCg - 1.5,
      compareBefore ? compareBefore.cg - 1.5 : Infinity,
    ),
  );
  const xMax = Math.ceil(
    Math.max(
      maxEnvCg + 2.5,
      calc.cg + 1.5,
      calc.landingCg + 1.5,
      compareBefore ? compareBefore.cg + 1.5 : -Infinity,
    ),
  );
  const yMin = Math.floor((Math.min(minEnvW - 150, calc.totalLoadedWeight - 150, calc.landingWeight - 150) / 100)) * 100;
  const yMax = Math.ceil((Math.max(maxEnvW + 150, calc.totalLoadedWeight + 150, calc.rampWeight + 100) / 100)) * 100;

  const xScale = (cg: number) =>
    padLeft + ((cg - xMin) / Math.max(1e-6, xMax - xMin)) * plotW;
  const yScale = (w: number) =>
    padTop + plotH - ((w - yMin) / Math.max(1e-6, yMax - yMin)) * plotH;

  const polygonPointsAttr = aircraft.envelopePolygon
    .map((p) => `${xScale(p.cg).toFixed(1)},${yScale(p.weight).toFixed(1)}`)
    .join(' ');

  const cgX = xScale(calc.cg);
  const cgY = yScale(calc.totalLoadedWeight);
  const zfwX = xScale(calc.zeroFuelCg);
  const zfwY = yScale(calc.zeroFuelWeight);
  const ldgX = xScale(calc.landingCg);
  const ldgY = yScale(calc.landingWeight);

  const indicatorColor =
    calc.overallStatus === 'UNSAFE'
      ? '#D94A4A'
      : calc.overallStatus === 'WARNING'
        ? '#E8B84A'
        : '#176B45';

  // Grid ticks
  const xStep = xMax - xMin > 20 ? 3 : 2;
  const xTicks: number[] = [];
  for (let x = Math.ceil(xMin); x <= Math.floor(xMax); x += xStep) {
    xTicks.push(x);
  }

  const yRange = yMax - yMin;
  const yStep = yRange > 1400 ? 300 : 200;
  const yTicks: number[] = [];
  for (let y = yMin; y <= yMax; y += yStep) {
    yTicks.push(y);
  }

  const maxGrossY = yScale(aircraft.maxGrossWeight);

  return (
    <div className="relative bg-white border border-[#C7DBD0] rounded-lg p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h3 className="text-sm font-semibold text-[#123D2A]">
            Approved Center of Gravity (CG) Envelope
          </h3>
          <p className="text-xs text-[#252B27]/70">
            {aircraft.model} ({aircraft.category}) · Hover points for Takeoff, Landing &amp; ZFW coordinates
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#252B27]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#176B45]" />
            Within Limits
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#252B27]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#E8B84A]" />
            Near Limit
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#252B27]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D94A4A]" />
            Out of Limits
          </span>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Center of Gravity Envelope Graph"
        >
          {/* Outside Unsafe Background Shading */}
          <rect
            x={padLeft}
            y={padTop}
            width={plotW}
            height={plotH}
            fill="#FDF4F4"
            stroke="#C7DBD0"
            strokeWidth="1"
          />

          {/* Gridlines */}
          {xTicks.map((t) => (
            <g key={`x-${t}`}>
              <line
                x1={xScale(t)}
                y1={padTop}
                x2={xScale(t)}
                y2={padTop + plotH}
                stroke="#E5EBE7"
                strokeWidth="1"
              />
              <text
                x={xScale(t)}
                y={padTop + plotH + 16}
                textAnchor="middle"
                fontSize="10"
                fill="#4A554E"
                fontFamily="IBM Plex Mono, monospace"
              >
                {t}
              </text>
            </g>
          ))}

          {yTicks.map((t) => (
            <g key={`y-${t}`}>
              <line
                x1={padLeft}
                y1={yScale(t)}
                x2={padLeft + plotW}
                y2={yScale(t)}
                stroke="#E5EBE7"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={yScale(t) + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#4A554E"
                fontFamily="IBM Plex Mono, monospace"
              >
                {t}
              </text>
            </g>
          ))}

          {/* Approved Operating Envelope Polygon */}
          {aircraft.envelopePolygon.length >= 3 && (
            <polygon
              points={polygonPointsAttr}
              fill="#E5F0E8"
              fillOpacity="0.92"
              stroke="#176B45"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}

          {/* Envelope Label */}
          {aircraft.envelopePolygon.length >= 3 && (
            <text
              x={xScale((minEnvCg + maxEnvCg) / 2)}
              y={yScale((minEnvW + maxEnvW) / 2)}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="#123D2A"
              opacity="0.45"
            >
              APPROVED ENVELOPE
            </text>
          )}

          {/* Max Takeoff Weight Line */}
          <line
            x1={padLeft}
            y1={maxGrossY}
            x2={padLeft + plotW}
            y2={maxGrossY}
            stroke="#D94A4A"
            strokeWidth="1.4"
            strokeDasharray="5 3"
          />
          <text
            x={padLeft + 6}
            y={maxGrossY - 5}
            fontSize="9.5"
            fontWeight="600"
            fill="#D94A4A"
            fontFamily="IBM Plex Mono, monospace"
          >
            MTOW: {aircraft.maxGrossWeight.toFixed(0)} LBS
          </text>

          {/* Forward & Aft Reference Vertical Markers */}
          <line
            x1={xScale(calc.forwardCgLimitAtWeight)}
            y1={padTop}
            x2={xScale(calc.forwardCgLimitAtWeight)}
            y2={padTop + plotH}
            stroke="#176B45"
            strokeWidth="1"
            strokeDasharray="2 3"
            opacity="0.55"
          />
          <line
            x1={xScale(calc.aftCgLimitAtWeight)}
            y1={padTop}
            x2={xScale(calc.aftCgLimitAtWeight)}
            y2={padTop + plotH}
            stroke="#176B45"
            strokeWidth="1"
            strokeDasharray="2 3"
            opacity="0.55"
          />

          {/* Fuel Burn Shift Vector (ZFW -> Takeoff Gross Weight) */}
          {calc.fuelWeight > 0 && (
            <line
              x1={zfwX}
              y1={zfwY}
              x2={cgX}
              y2={cgY}
              stroke="#123D2A"
              strokeWidth="1.5"
              strokeDasharray="3 2"
              opacity="0.65"
            />
          )}

          {/* Optional Before Comparison Point */}
          {compareBefore && (
            <g
              onMouseEnter={() => setHovered('before')}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <line
                x1={xScale(compareBefore.cg)}
                y1={yScale(compareBefore.weight)}
                x2={cgX}
                y2={cgY}
                stroke="#4A554E"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <circle
                cx={xScale(compareBefore.cg)}
                cy={yScale(compareBefore.weight)}
                r="6"
                fill="#FFFFFF"
                stroke="#252B27"
                strokeWidth="2"
              />
              <text
                x={xScale(compareBefore.cg)}
                y={yScale(compareBefore.weight) - 10}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                fill="#252B27"
              >
                {compareBefore.label}
              </text>
            </g>
          )}

          {/* Zero Fuel Weight Point */}
          {calc.fuelWeight > 0 && (
            <g
              onMouseEnter={() => setHovered('zfw')}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <circle
                cx={zfwX}
                cy={zfwY}
                r="5"
                fill="#FFFFFF"
                stroke="#123D2A"
                strokeWidth="2"
              />
              <text
                x={zfwX + 8}
                y={zfwY + 3}
                fontSize="9.5"
                fontWeight="600"
                fill="#123D2A"
                fontFamily="IBM Plex Mono, monospace"
              >
                ZFW
              </text>
            </g>
          )}

          {/* Landing Weight Point (when enroute fuel burn > 0) */}
          {calc.plannedFuelBurnLbs > 0 && (
            <g
              onMouseEnter={() => setHovered('landing')}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <circle
                cx={ldgX}
                cy={ldgY}
                r="5"
                fill={calc.landingInsideEnvelope ? '#E8B84A' : '#D94A4A'}
                stroke="#123D2A"
                strokeWidth="1.8"
              />
              <text
                x={ldgX - 8}
                y={ldgY + 3}
                textAnchor="end"
                fontSize="9.5"
                fontWeight="600"
                fill="#123D2A"
                fontFamily="IBM Plex Mono, monospace"
              >
                LDG
              </text>
            </g>
          )}

          {/* Current Takeoff CG Crosshair */}
          <line
            x1={cgX}
            y1={padTop}
            x2={cgX}
            y2={padTop + plotH}
            stroke={indicatorColor}
            strokeWidth="1.2"
            strokeDasharray="3 3"
            opacity="0.7"
          />
          <line
            x1={padLeft}
            y1={cgY}
            x2={padLeft + plotW}
            y2={cgY}
            stroke={indicatorColor}
            strokeWidth="1.2"
            strokeDasharray="3 3"
            opacity="0.7"
          />

          {/* Current Takeoff CG Point */}
          <g
            onMouseEnter={() => setHovered('current')}
            onMouseLeave={() => setHovered(null)}
            className="cursor-pointer"
          >
            <circle cx={cgX} cy={cgY} r="12" fill={indicatorColor} fillOpacity="0.18" />
            <circle cx={cgX} cy={cgY} r="6.5" fill={indicatorColor} stroke="#FFFFFF" strokeWidth="2" />
          </g>

          {/* Axis Labels */}
          <text
            x={padLeft + plotW / 2}
            y={height - 8}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#123D2A"
          >
            Center of Gravity Location (Inches Aft of Datum)
          </text>
          <text
            x={16}
            y={padTop + plotH / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#123D2A"
            transform={`rotate(-90, 16, ${padTop + plotH / 2})`}
          >
            Aircraft Weight (lbs)
          </text>
        </svg>

        {/* Interactive Hover Tooltip */}
        {hovered && (
          <div className="absolute top-2 right-2 bg-[#123D2A] text-white text-xs rounded-md px-3 py-2 shadow-md pointer-events-none z-10 min-w-[205px]">
            {hovered === 'current' && (
              <>
                <div className="font-semibold mb-1 text-[#E5F0E8]">Takeoff Condition</div>
                <div className="font-mono tabular-nums space-y-0.5">
                  <div>Takeoff Wt: {formatWeight(calc.takeoffWeight, unit)}</div>
                  <div>Ramp Wt: {formatWeight(calc.rampWeight, unit)}</div>
                  <div>Takeoff CG: {calc.cg.toFixed(2)} in</div>
                  <div>Fwd Limit: {calc.forwardCgLimitAtWeight.toFixed(2)} in</div>
                  <div>Aft Limit: {calc.aftCgLimitAtWeight.toFixed(2)} in</div>
                  <div>Status: {calc.overallStatus}</div>
                </div>
              </>
            )}
            {hovered === 'landing' && (
              <>
                <div className="font-semibold mb-1 text-[#E5F0E8]">Estimated Landing Condition</div>
                <div className="font-mono tabular-nums space-y-0.5">
                  <div>Landing Wt: {formatWeight(calc.landingWeight, unit)}</div>
                  <div>Landing CG: {calc.landingCg.toFixed(2)} in</div>
                  <div>Burned: {calc.plannedFuelBurnGal.toFixed(1)} gal</div>
                  <div>Envelope: {calc.landingInsideEnvelope ? 'WITHIN' : 'OUTSIDE'}</div>
                </div>
              </>
            )}
            {hovered === 'zfw' && (
              <>
                <div className="font-semibold mb-1 text-[#E5F0E8]">Zero Fuel Weight (ZFW)</div>
                <div className="font-mono tabular-nums space-y-0.5">
                  <div>Weight: {formatWeight(calc.zeroFuelWeight, unit)}</div>
                  <div>ZFW CG: {calc.zeroFuelCg.toFixed(2)} in</div>
                </div>
              </>
            )}
            {hovered === 'before' && compareBefore && (
              <>
                <div className="font-semibold mb-1 text-[#E5F0E8]">{compareBefore.label}</div>
                <div className="font-mono tabular-nums space-y-0.5">
                  <div>Weight: {formatWeight(compareBefore.weight, unit)}</div>
                  <div>CG: {compareBefore.cg.toFixed(2)} in</div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Numeric Limit Strip below Graph */}
      <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-[#E5F0E8] text-xs font-mono tabular-nums">
        <div>
          <span className="text-[#252B27]/65 block">Fwd Limit @ Wt</span>
          <span className="font-semibold text-[#123D2A]">{calc.forwardCgLimitAtWeight.toFixed(2)} in</span>
        </div>
        <div className="text-center">
          <span className="text-[#252B27]/65 block">Takeoff CG</span>
          <span className="font-semibold" style={{ color: indicatorColor }}>
            {calc.cg.toFixed(2)} in
          </span>
        </div>
        <div className="text-right">
          <span className="text-[#252B27]/65 block">Aft Limit @ Wt</span>
          <span className="font-semibold text-[#123D2A]">{calc.aftCgLimitAtWeight.toFixed(2)} in</span>
        </div>
      </div>
    </div>
  );
};
