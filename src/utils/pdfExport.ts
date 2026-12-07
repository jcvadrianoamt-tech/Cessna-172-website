import { jsPDF } from 'jspdf';
import { AircraftProfile, WBCalculationResult, WeightUnit } from '../types/wb';
import { formatMoment, formatMomentIndex, formatWeight } from './wbEngine';

export function generateWeightBalancePDF(
  aircraft: AircraftProfile,
  calc: WBCalculationResult,
  unit: WeightUnit,
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 14;
  const contentW = pageW - margin * 2;
  let y = 14;

  // Green Aviation Header
  doc.setFillColor(18, 61, 42); // #123D2A
  doc.rect(margin, y, contentW, 20, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('AIRCRAFT WEIGHT AND BALANCE ENGINEERING REPORT', margin + 5, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `${aircraft.model} (${aircraft.category})  |  Reg: ${aircraft.registration}  |  S/N: ${aircraft.serialNumber}`,
    margin + 5,
    y + 14.5,
  );
  doc.text(`Date: ${new Date().toLocaleString()}`, pageW - margin - 5, y + 14.5, {
    align: 'right',
  });

  y += 24;

  // Sample BEW / Validation Warning Banner if applicable
  if (aircraft.isDemoData || calc.validationIssues.length > 0) {
    doc.setFillColor(253, 247, 231);
    doc.setDrawColor(232, 184, 74);
    doc.rect(margin, y, contentW, 11, 'FD');
    doc.setTextColor(92, 65, 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    const notice =
      calc.validationIssues.length > 0
        ? `INCOMPLETE / INVALID AIRCRAFT DATA: ${calc.validationIssues.join(' ')}`
        : `SAMPLE BEW NOTICE: Limits verified per POH ${aircraft.pohDocumentNumber}. Empty weight is sample data—verify aircraft Weight & Balance Record.`;
    doc.text(doc.splitTextToSize(notice, contentW - 6), margin + 3, y + 4.5);
    y += 14;
  }

  // Aircraft Specifications & Key Limits Strip
  doc.setFillColor(229, 240, 232); // #E5F0E8
  doc.setDrawColor(199, 219, 208);
  doc.rect(margin, y, contentW, 18, 'FD');
  doc.setTextColor(18, 61, 42);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`AIRCRAFT REFERENCE DATA · POH ${aircraft.pohDocumentNumber}`, margin + 3, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(37, 43, 39);
  doc.text(
    `BEW: ${formatWeight(calc.basicEmptyWeight, unit)}   |   Max Ramp: ${formatWeight(aircraft.maxRampWeight, unit, 0)}   |   MTOW: ${formatWeight(calc.maxAllowableGrossWeight, unit, 0)}`,
    margin + 3,
    y + 10.5,
  );
  doc.text(
    `Fwd CG (@ Wt): ${calc.forwardCgLimitAtWeight.toFixed(2)} in   |   Aft CG (@ Wt): ${calc.aftCgLimitAtWeight.toFixed(2)} in   |   Combined Bag: ${calc.combinedFactoryBaggageWeight.toFixed(0)}/${aircraft.maxCombinedBaggage} lbs`,
    margin + 3,
    y + 15.5,
  );

  y += 23;

  // Loading Station Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(18, 61, 42);
  doc.text('LOADING STATION COMPUTATION TABLE', margin, y);
  y += 3;

  // Table header
  doc.setFillColor(23, 107, 69); // #176B45
  doc.rect(margin, y, contentW, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text('Loading Item', margin + 3, y + 4.8);
  doc.text(`Wt (${unit})`, margin + 84, y + 4.8, { align: 'right' });
  doc.text('Arm (in)', margin + 112, y + 4.8, { align: 'right' });
  doc.text(`Moment (${unit === 'kg' ? 'kg-cm' : 'lb-in'})`, margin + 152, y + 4.8, {
    align: 'right',
  });
  doc.text('Mom/1000', margin + 178, y + 4.8, { align: 'right' });
  y += 7;

  const rows: {
    label: string;
    weight: string;
    arm: string;
    moment: string;
    idx: string;
    highlight?: boolean;
  }[] = [
    {
      label: 'Basic Empty Weight (BEW)',
      weight: formatWeight(calc.basicEmptyWeight, unit),
      arm: calc.emptyWeightArm.toFixed(2),
      moment: formatMoment(calc.emptyWeightMoment, unit),
      idx: formatMomentIndex(calc.emptyWeightMoment),
    },
    ...calc.stationResults.map((st) => ({
      label: st.id === 'fuel' ? `${st.name} (${calc.fuelGallons.toFixed(1)} gal)` : st.name,
      weight: formatWeight(st.weight, unit),
      arm: st.arm.toFixed(2),
      moment: formatMoment(st.moment, unit),
      idx: formatMomentIndex(st.moment),
    })),
    {
      label: 'Zero Fuel Weight (ZFW)',
      weight: formatWeight(calc.zeroFuelWeight, unit),
      arm: calc.zeroFuelCg.toFixed(2),
      moment: formatMoment(calc.zeroFuelMoment, unit),
      idx: formatMomentIndex(calc.zeroFuelMoment),
      highlight: true,
    },
    {
      label: 'Ramp Weight',
      weight: formatWeight(calc.rampWeight, unit),
      arm: calc.rampCg.toFixed(2),
      moment: formatMoment(calc.rampMoment, unit),
      idx: formatMomentIndex(calc.rampMoment),
      highlight: true,
    },
    {
      label: 'Less Start / Taxi Allowance',
      weight: `-${formatWeight(calc.taxiAllowanceLbs, unit)}`,
      arm: aircraft.fuelArm.toFixed(2),
      moment: `-${formatMoment(calc.taxiAllowanceLbs * aircraft.fuelArm, unit)}`,
      idx: `-${formatMomentIndex(calc.taxiAllowanceLbs * aircraft.fuelArm)}`,
    },
  ];

  rows.forEach((row, idx) => {
    if (row.highlight) {
      doc.setFillColor(229, 240, 232);
    } else if (idx % 2 === 1) {
      doc.setFillColor(247, 249, 247);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.rect(margin, y, contentW, 5.8, 'F');
    doc.setDrawColor(225, 235, 228);
    doc.line(margin, y + 5.8, margin + contentW, y + 5.8);

    doc.setTextColor(37, 43, 39);
    doc.setFont('helvetica', row.highlight ? 'bold' : 'normal');
    doc.setFontSize(7.8);
    doc.text(row.label, margin + 3, y + 4.1);
    doc.text(row.weight, margin + 84, y + 4.1, { align: 'right' });
    doc.text(row.arm, margin + 112, y + 4.1, { align: 'right' });
    doc.text(row.moment, margin + 152, y + 4.1, { align: 'right' });
    doc.text(row.idx, margin + 178, y + 4.1, { align: 'right' });
    y += 5.8;
  });

  // Total Takeoff Row
  doc.setFillColor(18, 61, 42);
  doc.rect(margin, y, contentW, 7.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('TAKEOFF WEIGHT & CG', margin + 3, y + 4.9);
  doc.text(formatWeight(calc.takeoffWeight, unit), margin + 84, y + 4.9, { align: 'right' });
  doc.text(calc.takeoffCg.toFixed(2), margin + 112, y + 4.9, { align: 'right' });
  doc.text(formatMoment(calc.takeoffMoment, unit), margin + 152, y + 4.9, { align: 'right' });
  doc.text(formatMomentIndex(calc.takeoffMoment), margin + 178, y + 4.9, { align: 'right' });
  y += 12;

  // Two-column bottom section: CG Envelope Graph (left) + Status & Analysis (right)
  const chartX = margin;
  const chartY = y;
  const chartW = 90;
  const chartH = 64;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(18, 61, 42);
  doc.text('APPROVED CG ENVELOPE PLOT', chartX, chartY);

  const plotX = chartX + 12;
  const plotY = chartY + 4;
  const plotW = chartW - 15;
  const plotH = chartH - 12;

  doc.setFillColor(253, 244, 244);
  doc.setDrawColor(199, 219, 208);
  doc.rect(plotX, plotY, plotW, plotH, 'FD');

  const polyCgs = aircraft.envelopePolygon.map((p) => p.cg);
  const polyWts = aircraft.envelopePolygon.map((p) => p.weight);
  const minCg = Math.floor(Math.min(...polyCgs, calc.cg) - 2);
  const maxCg = Math.ceil(Math.max(...polyCgs, calc.cg) + 2);
  const minWt = Math.floor((Math.min(...polyWts, calc.totalLoadedWeight) - 150) / 100) * 100;
  const maxWt = Math.ceil((Math.max(...polyWts, aircraft.maxGrossWeight, calc.totalLoadedWeight) + 150) / 100) * 100;

  const sx = (cg: number) => plotX + ((cg - minCg) / Math.max(1, maxCg - minCg)) * plotW;
  const sy = (wt: number) => plotY + plotH - ((wt - minWt) / Math.max(1, maxWt - minWt)) * plotH;

  if (aircraft.envelopePolygon.length >= 3) {
    doc.setDrawColor(23, 107, 69);
    doc.setLineWidth(0.6);
    for (let i = 0; i < aircraft.envelopePolygon.length; i++) {
      const p1 = aircraft.envelopePolygon[i];
      const p2 = aircraft.envelopePolygon[(i + 1) % aircraft.envelopePolygon.length];
      doc.line(sx(p1.cg), sy(p1.weight), sx(p2.cg), sy(p2.weight));
    }
  }

  doc.setDrawColor(217, 74, 74);
  doc.setLineWidth(0.4);
  doc.line(plotX, sy(aircraft.maxGrossWeight), plotX + plotW, sy(aircraft.maxGrossWeight));

  if (calc.overallStatus === 'UNSAFE') doc.setFillColor(217, 74, 74);
  else if (calc.overallStatus === 'WARNING') doc.setFillColor(232, 184, 74);
  else doc.setFillColor(23, 107, 69);
  doc.circle(sx(calc.cg), sy(calc.totalLoadedWeight), 1.8, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(60, 70, 65);
  doc.text(`${minCg}"`, plotX, plotY + plotH + 4);
  doc.text(`${maxCg}"`, plotX + plotW, plotY + plotH + 4, { align: 'right' });
  doc.text('CG (in aft of datum)', plotX + plotW / 2, plotY + plotH + 4, { align: 'center' });
  doc.text(`${maxWt}`, plotX - 2, plotY + 2, { align: 'right' });
  doc.text(`${minWt}`, plotX - 2, plotY + plotH, { align: 'right' });

  // Right Column: Final Status & Engineering Analysis
  const rightX = margin + chartW + 6;
  const rightW = contentW - chartW - 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(18, 61, 42);
  doc.text('FINAL WEIGHT & BALANCE ANALYSIS', rightX, chartY);

  const statusColor: [number, number, number] =
    calc.overallStatus === 'UNSAFE'
      ? [217, 74, 74]
      : calc.overallStatus === 'WARNING'
        ? [232, 184, 74]
        : [23, 107, 69];

  doc.setFillColor(...statusColor);
  doc.rect(rightX, chartY + 4, rightW, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9.5);
  doc.text(`STATUS: ${calc.overallStatus}`, rightX + 3, chartY + 10);

  doc.setTextColor(37, 43, 39);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const summaryLines = [
    `Takeoff CG: ${calc.cg.toFixed(2)} in (${calc.cgStatus})`,
    `Ramp / Takeoff: ${calc.rampWeightStatus} / ${calc.grossWeightStatus}`,
    `Landing Est.: ${formatWeight(calc.landingWeight, unit)} @ ${calc.landingCg.toFixed(2)} in`,
    `Pitch Model: ${calc.pitchTendency} (${calc.pitchAngleDeg >= 0 ? '+' : ''}${calc.pitchAngleDeg.toFixed(1)} deg)`,
    `Fwd Margin: ${calc.cgMarginForward.toFixed(2)} in  |  Aft Margin: ${calc.cgMarginAft.toFixed(2)} in`,
  ];

  let ry = chartY + 19;
  summaryLines.forEach((line) => {
    doc.text(line, rightX, ry);
    ry += 5;
  });

  ry += 2;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(18, 61, 42);
  doc.text('ADVISORIES & LIMIT CHECKS:', rightX, ry);
  ry += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(37, 43, 39);
  doc.setFontSize(7.5);

  if (calc.alerts.length === 0) {
    const okText = doc.splitTextToSize(
      'All stations, combined baggage, Ramp/Takeoff/Landing weights, and CG coordinates fall within approved POH limits.',
      rightW,
    );
    doc.text(okText, rightX, ry);
  } else {
    calc.alerts.slice(0, 4).forEach((a) => {
      const lines = doc.splitTextToSize(`• ${a.title}: ${a.message}`, rightW);
      doc.text(lines, rightX, ry);
      ry += lines.length * 3.6 + 1.5;
    });
  }

  doc.save(`Cessna172-WB-Report-${aircraft.registration || 'Report'}.pdf`);
}
