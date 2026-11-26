import { jsPDF } from 'jspdf';
import {
  DispatchLogEntry,
  ElectricalHourlyLog,
  FeederLine,
  InconvenienceRecord,
  OperatorProfile,
  SubstationMetrics,
  TransformerUnit,
} from '../types/dispatch';

// Sanitize text for standard Helvetica PDF font (strip emojis / non-Latin1 glyphs)
function pdfSafe(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
    .trim();
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export function downloadCSV(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
) {
  const headerLine = headers.map((h) => csvEscape(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => csvEscape(cell)).join(','));
  const csvContent = '\uFEFF' + [headerLine, ...bodyLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, filename);
}

interface TableColumn {
  header: string;
  width: number;
  align?: 'left' | 'right' | 'center';
}

function createLandscapeDoc(): jsPDF {
  return new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });
}

function drawSubstationHeader(
  doc: jsPDF,
  reportTitle: string,
  subtitle: string,
  operatorLabel: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Dark slate header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');

  // Sky blue accent rule
  doc.setFillColor(14, 165, 233);
  doc.rect(0, 26, pageWidth, 1.2, 'F');

  doc.setTextColor(56, 189, 248);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    'TRANSMISSION COMPANY OF NIGERIA (TCN)  |  FUTUREX 132/33/11KV TRANSMISSION SUBSTATION',
    12,
    8
  );

  doc.setTextColor(248, 250, 252);
  doc.setFontSize(14);
  doc.text(pdfSafe(reportTitle).toUpperCase(), 12, 16);

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(pdfSafe(subtitle), 12, 22);

  // Right metadata block
  doc.setTextColor(226, 232, 240);
  doc.setFontSize(8);
  doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth - 12, 10, { align: 'right' });
  doc.text(`Duty Operator: ${pdfSafe(operatorLabel)}`, pageWidth - 12, 16, { align: 'right' });
  doc.text('Hadejia Work Centre - 8 x 11kV Feeders', pageWidth - 12, 22, { align: 'right' });

  return 33;
}

function drawKpiBoxes(
  doc: jsPDF,
  y: number,
  items: { label: string; value: string; accent?: [number, number, number] }[]
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const gap = 4;
  const boxWidth = (pageWidth - margin * 2 - gap * (items.length - 1)) / items.length;
  const boxHeight = 16;

  items.forEach((item, idx) => {
    const x = margin + idx * (boxWidth + gap);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, y, boxWidth, boxHeight, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafe(item.label).toUpperCase(), x + 3, y + 5.5);

    doc.setFontSize(11);
    const [r, g, b] = item.accent || [15, 23, 42];
    doc.setTextColor(r, g, b);
    doc.text(pdfSafe(item.value), x + 3, y + 12.5);
  });

  return y + boxHeight + 5;
}

function drawSectionBanner(doc: jsPDF, y: number, title: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 28) {
    doc.addPage();
    y = 14;
  }

  doc.setFillColor(30, 41, 59);
  doc.rect(12, y, pageWidth - 24, 7.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(248, 250, 252);
  doc.text(pdfSafe(title).toUpperCase(), 15, y + 5.2);

  return y + 10;
}

function drawTable(
  doc: jsPDF,
  startY: number,
  columns: TableColumn[],
  rows: (string | number)[][],
  emptyMessage = 'No records available for this report.'
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const startX = 12;
  const bottomLimit = pageHeight - 16;
  let y = startY;

  const drawTableHeader = (headerY: number) => {
    doc.setFillColor(226, 232, 240);
    doc.setDrawColor(148, 163, 184);
    const totalW = columns.reduce((s, c) => s + c.width, 0);
    doc.rect(startX, headerY, totalW, 7, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);

    let cx = startX;
    columns.forEach((col) => {
      const tx = col.align === 'right' ? cx + col.width - 2 : cx + 2;
      doc.text(pdfSafe(col.header), tx, headerY + 4.8, {
        align: col.align || 'left',
        maxWidth: col.width - 4,
      });
      cx += col.width;
    });
    return headerY + 7;
  };

  if (y + 14 > bottomLimit) {
    doc.addPage();
    y = 14;
  }

  y = drawTableHeader(y);

  if (rows.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(pdfSafe(emptyMessage), pageWidth / 2, y + 8, { align: 'center' });
    return y + 14;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);

  rows.forEach((row, rowIndex) => {
    const wrappedCells = columns.map((col, idx) => {
      const text = pdfSafe(row[idx] ?? '');
      return doc.splitTextToSize(text || '-', col.width - 4) as string[];
    });

    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
    const rowHeight = Math.max(6.5, maxLines * 3.8 + 2.6);

    if (y + rowHeight > bottomLimit) {
      doc.addPage();
      y = 14;
      y = drawTableHeader(y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
    }

    const totalW = columns.reduce((s, c) => s + c.width, 0);
    if (rowIndex % 2 === 1) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(255, 255, 255);
    }
    doc.setDrawColor(226, 232, 240);
    doc.rect(startX, y, totalW, rowHeight, 'FD');

    let cx = startX;
    doc.setTextColor(30, 41, 59);
    columns.forEach((col, idx) => {
      const lines = wrappedCells[idx];
      const tx = col.align === 'right' ? cx + col.width - 2 : cx + 2;
      doc.text(lines, tx, y + 4.2, {
        align: col.align || 'left',
      });
      cx += col.width;
    });

    y += rowHeight;
  });

  return y + 5;
}

function finalizeFooters(doc: jsPDF, reportName: string) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(203, 213, 225);
    doc.line(12, pageHeight - 11, pageWidth - 12, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `FutureX 132/33/11kV Substation SCADA Dispatch System  |  ${pdfSafe(reportName)}`,
      12,
      pageHeight - 6.5
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 12, pageHeight - 6.5, { align: 'right' });
  }
}

/* ============================================================================
 * 1. LINE & TRANSFORMER FAULT REPORT PDF
 * ========================================================================== */
export function exportFaultReportPDF(params: {
  records: InconvenienceRecord[];
  activeCount: number;
  resolvedCount: number;
  totalLostMW: number;
  totalCustomers: number;
  operatorName: string;
}) {
  const doc = createLandscapeDoc();
  let y = drawSubstationHeader(
    doc,
    'Line & Transformer Fault Report & Result Breakdown',
    'Tripping, Over/Low Voltage, Over/Low Current, Thunder & Lightning, Earth Faults & Transformer Diagnostics',
    params.operatorName
  );

  y = drawKpiBoxes(doc, y, [
    { label: 'Active Report Items', value: `${params.activeCount} Active`, accent: params.activeCount > 0 ? [225, 29, 72] : [5, 150, 105] },
    { label: 'Resolved Items', value: `${params.resolvedCount} Cleared`, accent: [5, 150, 105] },
    { label: 'Unserved / Lost Load', value: `${params.totalLostMW} MW`, accent: [217, 119, 6] },
    { label: 'Customers Impacted', value: params.totalCustomers.toLocaleString(), accent: [2, 132, 199] },
  ]);

  y = drawSectionBanner(doc, y, 'Detailed Fault, Disturbance & Result Breakdown');

  const columns: TableColumn[] = [
    { header: 'Date / Time', width: 28 },
    { header: 'Status', width: 22 },
    { header: 'Category / Scope', width: 32 },
    { header: 'Equipment', width: 38 },
    { header: 'Measured vs Limit', width: 42 },
    { header: 'Impact & Lost Load', width: 48 },
    { header: 'Root Cause & Action', width: 63 },
  ];

  const rows = params.records.map((r) => [
    `${r.date}\n${r.timestamp}`,
    `${r.status}\n(${r.severity})`,
    `${r.category.replace(/_/g, ' ')}\n[${r.scope}]`,
    r.equipmentName,
    `${r.measuredValue}\nLimit: ${r.nominalLimit}`,
    `${r.impactSummary}\nLost: ${r.lostMW} MW | ${r.affectedCustomers.toLocaleString()} cust.`,
    `Cause: ${r.rootCause}\nAction: ${r.recommendedAction}`,
  ]);

  drawTable(doc, y, columns, rows, 'No fault or disturbance incidents recorded.');
  finalizeFooters(doc, 'Line & Transformer Fault Report');
  doc.save(`FutureX_Fault_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/* ============================================================================
 * 2. INDEPENDENT OPERATOR SHIFT REPORT PDF
 * ========================================================================== */
export function exportOperatorReportPDF(params: {
  operator: OperatorProfile;
  shiftFilter: string;
  metrics: SubstationMetrics;
  feeders: FeederLine[];
  hourlyLogs: ElectricalHourlyLog[];
  dispatchLogs: DispatchLogEntry[];
  breakerOpsCount: number;
  alarmsCount: number;
  handoverNotes: string;
  smsRecipient: string;
}) {
  const doc = createLandscapeDoc();
  let y = drawSubstationHeader(
    doc,
    'Independent Operator Shift Handover & Audit Report',
    `Operator: ${params.operator.name} (${params.operator.id})  |  Role: ${params.operator.role}  |  Shift Filter: ${params.shiftFilter}`,
    `${params.operator.name} (${params.operator.id})`
  );

  y = drawKpiBoxes(doc, y, [
    { label: 'Duty Operator', value: `${params.operator.name} (${params.operator.id})` },
    { label: 'Assigned Shift', value: params.operator.shift.split('(')[0].trim() },
    { label: 'Snapsheets Filed', value: `${params.hourlyLogs.length} Readings`, accent: [5, 150, 105] },
    { label: 'Switching / Alarms', value: `${params.breakerOpsCount} Ops / ${params.alarmsCount} Ack`, accent: [217, 119, 6] },
  ]);

  y = drawSectionBanner(doc, y, 'Section 1: Live 132/33/11kV System & 8 Receiving Feeders Summary');

  const feederCols: TableColumn[] = [
    { header: '11kV Receiving Feeder', width: 55 },
    { header: 'Breaker State', width: 32 },
    { header: 'Voltage (kV)', width: 32, align: 'right' },
    { header: 'Current (A)', width: 32, align: 'right' },
    { header: 'Load (MW)', width: 32, align: 'right' },
    { header: 'Power Factor', width: 30, align: 'right' },
    { header: 'Customers', width: 30, align: 'right' },
    { header: 'Relay Target / Notes', width: 30 },
  ];

  const feederRows = params.feeders.map((f) => [
    f.name,
    f.breakerState,
    f.actualVoltageKV.toFixed(2),
    f.currentAmps,
    f.currentMW.toFixed(2),
    f.powerFactor.toFixed(2),
    f.customersCount.toLocaleString(),
    f.tripReason ? f.tripReason : 'Nominal',
  ]);
  y = drawTable(doc, y, feederCols, feederRows);

  y = drawSectionBanner(doc, y, `Section 2: Hourly Electrical Parameters Recorded by ${params.operator.name}`);
  const logCols: TableColumn[] = [
    { header: 'Date / Time', width: 32 },
    { header: '132kV (kV)', width: 22, align: 'right' },
    { header: '33kV (kV)', width: 20, align: 'right' },
    { header: '11kV A/B (kV)', width: 28, align: 'right' },
    { header: 'Freq (Hz)', width: 20, align: 'right' },
    { header: 'Load (MW)', width: 22, align: 'right' },
    { header: 'T1/T2 Wdg (C)', width: 28, align: 'right' },
    { header: 'DC / SF6', width: 26, align: 'right' },
    { header: 'Operator Remarks', width: 75 },
  ];

  const logRows = params.hourlyLogs.map((l) => [
    `${l.date}\n${l.timestamp}`,
    l.voltage132kV,
    l.voltage33kV,
    `${l.voltage11kVBusA} / ${l.voltage11kVBusB}`,
    l.frequencyHz,
    l.totalLoadMW,
    `${l.t1WindingTempC} / ${l.t2WindingTempC}`,
    `${l.stationBatteryVoltDC}V / ${l.sf6GasPressureBar}b`,
    l.remarks,
  ]);
  y = drawTable(doc, y, logCols, logRows, 'No snapsheet logs recorded under this operator filter.');

  y = drawSectionBanner(doc, y, 'Section 3: Operator Switching & Dispatch Audit Trail');
  const auditCols: TableColumn[] = [
    { header: 'Time', width: 28 },
    { header: 'Category', width: 32 },
    { header: 'Action', width: 55 },
    { header: 'Equipment', width: 55 },
    { header: 'Details', width: 103 },
  ];
  const auditRows = params.dispatchLogs.slice(0, 40).map((d) => [
    d.timestamp,
    d.category,
    d.action,
    d.equipment,
    d.details,
  ]);
  y = drawTable(doc, y, auditCols, auditRows, 'No switching actions recorded under this operator.');

  // Handover remarks & signature block
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y > pageHeight - 48) {
    doc.addPage();
    y = 14;
  }

  y = drawSectionBanner(doc, y, 'Section 4: Shift Handover Remarks & Endorsement Signatures');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const noteLines = doc.splitTextToSize(pdfSafe(params.handoverNotes || 'None.'), 268) as string[];
  doc.text(noteLines, 14, y + 3);
  y += noteLines.length * 4 + 8;

  const sigLabels = [
    `1. Outgoing Duty Operator: ${params.operator.name} (${params.operator.id})`,
    '2. Incoming Relieving Operator: ___________________________',
    `3. Station Control & Protection Eng. (SMS: ${params.smsRecipient})`,
  ];
  const colW = 88;
  sigLabels.forEach((lbl, idx) => {
    const sx = 12 + idx * (colW + 4);
    doc.setDrawColor(148, 163, 184);
    doc.rect(sx, y, colW, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(pdfSafe(lbl), sx + 3, y + 5, { maxWidth: colW - 6 });
    doc.setFont('helvetica', 'normal');
    doc.text('Signature: _________________   Date: ________', sx + 3, y + 14.5);
  });

  finalizeFooters(doc, `Independent Operator Report - ${params.operator.name}`);
  doc.save(`FutureX_Operator_Report_${params.operator.id}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/* ============================================================================
 * 3. ELECTRICAL SNAPSHEET & HOURLY LOGSHEET PDF
 * ========================================================================== */
export function exportSnapsheetLogPDF(params: {
  logs: ElectricalHourlyLog[];
  metrics: SubstationMetrics;
  operatorName: string;
}) {
  const doc = createLandscapeDoc();
  let y = drawSubstationHeader(
    doc,
    'Electrical Snapsheet & Hourly Logsheet Report',
    '132kV / 33kV / 11kV Bus Voltages, Frequency, Transformer Temperatures, Auxiliaries & 8 Receiving Feeders',
    params.operatorName
  );

  y = drawKpiBoxes(doc, y, [
    { label: 'Live 132kV Bus', value: `${params.metrics.incomingVoltage132kV} kV`, accent: [2, 132, 199] },
    { label: 'Live 33kV / 11kV Bus', value: `${params.metrics.busVoltage33kV} kV / ${params.metrics.busVoltage11kVA} kV`, accent: [217, 119, 6] },
    { label: 'System Frequency', value: `${params.metrics.frequencyHz.toFixed(2)} Hz`, accent: [5, 150, 105] },
    { label: 'Logged Snapsheets', value: `${params.logs.length} Entries` },
  ]);

  y = drawSectionBanner(doc, y, 'Substation Hourly Electrical Parameter Snapshots');

  const cols: TableColumn[] = [
    { header: 'Date / Time', width: 26 },
    { header: 'Operator', width: 30 },
    { header: '132/33kV', width: 24, align: 'right' },
    { header: '11kV A/B', width: 24, align: 'right' },
    { header: 'Freq (Hz)', width: 18, align: 'right' },
    { header: 'Temps (C)', width: 28 },
    { header: 'DC / SF6', width: 22 },
    { header: 'Total Load', width: 22, align: 'right' },
    { header: '8 x 11kV Feeders Summary', width: 52 },
    { header: 'Remarks', width: 27 },
  ];

  const rows = params.logs.map((l) => {
    const feederSummary = Object.entries(l.feederReadings)
      .map(([name, val]) => {
        const short = name.replace(' 11kV Feeder', '');
        return val.status === 'CLOSED'
          ? `${short}: ${val.currentAmps}A/${val.mw}MW`
          : `${short}: ${val.status}`;
      })
      .join(' | ');

    return [
      `${l.date}\n${l.timestamp}`,
      `${l.operatorName}\n(${l.operatorId})`,
      `${l.voltage132kV} / ${l.voltage33kV}`,
      `${l.voltage11kVBusA} / ${l.voltage11kVBusB}`,
      l.frequencyHz.toFixed(2),
      `Amb:${l.ambientTempC} T1:${l.t1OilTempC}/${l.t1WindingTempC}\nT2:${l.t2OilTempC}/${l.t2WindingTempC}`,
      `${l.stationBatteryVoltDC}V DC\n${l.sf6GasPressureBar} bar`,
      `${l.totalLoadMW} MW\n${l.totalCurrentAmps} A`,
      feederSummary,
      l.remarks,
    ];
  });

  drawTable(doc, y, cols, rows, 'No snapsheet logs recorded.');
  finalizeFooters(doc, 'Electrical Snapsheet & Hourly Logsheet');
  doc.save(`FutureX_Electrical_Snapsheet_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/* ============================================================================
 * 4. SYSTEM DISPATCH OFFICIAL SHIFT LOGBOOK PDF
 * ========================================================================== */
export function exportDispatchLogbookPDF(params: {
  logs: DispatchLogEntry[];
  operatorName: string;
  filterLabel?: string;
}) {
  const doc = createLandscapeDoc();
  let y = drawSubstationHeader(
    doc,
    'System Dispatch Official Shift Logbook',
    `Chronological Operations, Protection Trips, RCC Directives & Outage Log  |  Filter: ${params.filterLabel || 'ALL'}`,
    params.operatorName
  );

  const countBy = (cat: DispatchLogEntry['category']) =>
    params.logs.filter((l) => l.category === cat).length;

  y = drawKpiBoxes(doc, y, [
    { label: 'Total Log Entries', value: `${params.logs.length}` },
    { label: 'Dispatch / Params', value: `${countBy('DISPATCH') + countBy('PARAM_CHANGE')}`, accent: [2, 132, 199] },
    { label: 'Protection / Outages', value: `${countBy('PROTECTION') + countBy('OUTAGE')}`, accent: [225, 29, 72] },
    { label: 'Comms / Alarm Ack', value: `${countBy('COMMUNICATION') + countBy('ALARM_ACK')}`, accent: [5, 150, 105] },
  ]);

  y = drawSectionBanner(doc, y, 'Official Dispatch Event Entries');

  const cols: TableColumn[] = [
    { header: 'Timestamp', width: 28 },
    { header: 'Operator', width: 42 },
    { header: 'Category', width: 32 },
    { header: 'Action / Order', width: 52 },
    { header: 'Equipment / Circuit', width: 48 },
    { header: 'Details & Remarks', width: 71 },
  ];

  const rows = params.logs.map((l) => [
    l.timestamp,
    l.operatorName ? `${l.operatorName} (${l.operatorId})` : l.operatorId,
    l.category,
    l.action,
    l.equipment,
    l.details,
  ]);

  drawTable(doc, y, cols, rows, 'No dispatch log entries match the selected filter.');
  finalizeFooters(doc, 'System Dispatch Official Shift Logbook');
  doc.save(`FutureX_Dispatch_Logbook_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/* ============================================================================
 * 5. COMBINED ALL-REPORTS BUNDLE (PDF + CSV)
 * ========================================================================== */
export function exportCombinedAllReportsPDF(params: {
  metrics: SubstationMetrics;
  operator: OperatorProfile;
  records: InconvenienceRecord[];
  hourlyLogs: ElectricalHourlyLog[];
  dispatchLogs: DispatchLogEntry[];
  feeders: FeederLine[];
  transformers: TransformerUnit[];
}) {
  const doc = createLandscapeDoc();
  const activeFaults = params.records.filter((r) => r.status === 'ACTIVE');
  const totalLostMW = Number(
    activeFaults.reduce((s, r) => s + (r.lostMW || 0), 0).toFixed(2)
  );

  let y = drawSubstationHeader(
    doc,
    'Comprehensive Substation Operational Report Bundle',
    'Unified Export: Fault Breakdown, Power Transformers, Operator Audit, Electrical Snapsheet & Dispatch Logbook',
    `${params.operator.name} (${params.operator.id})`
  );

  y = drawKpiBoxes(doc, y, [
    { label: 'Grid Tie / Freq', value: `${params.metrics.incomingVoltage132kV} kV | ${params.metrics.frequencyHz.toFixed(2)} Hz`, accent: [2, 132, 199] },
    { label: 'Total Feeder Load', value: `${params.metrics.totalFeederLoadMW} / ${params.metrics.totalCapacityMW} MW`, accent: [5, 150, 105] },
    { label: 'Active Faults / Lost', value: `${activeFaults.length} Faults (${totalLostMW} MW)`, accent: activeFaults.length > 0 ? [225, 29, 72] : [5, 150, 105] },
    { label: 'Snapsheets / Events', value: `${params.hourlyLogs.length} Logs / ${params.dispatchLogs.length} Events` },
  ]);

  // 1. Transformers
  y = drawSectionBanner(doc, y, '1. 132/33kV Power Transformers Status');
  y = drawTable(
    doc,
    y,
    [
      { header: 'Transformer', width: 48 },
      { header: 'Rating / Ratio', width: 40 },
      { header: 'Load (%)', width: 26, align: 'right' },
      { header: 'Active MW / MVAR', width: 38, align: 'right' },
      { header: 'Oil / Winding Temp', width: 42 },
      { header: 'Tap / SF6', width: 36 },
      { header: 'Status', width: 43 },
    ],
    params.transformers.map((t) => [
      `${t.name} (${t.designation})`,
      `${t.ratingMVA} MVA (${t.highKV}/${t.lowKV}kV)`,
      `${t.loadPct}%`,
      `${t.activeMW} MW / ${t.reactiveMVAR} MVAR`,
      `Oil ${t.oilTempC}C | Wdg ${t.windingTempC}C`,
      `Tap ${t.tapPosition} | ${t.sf6GasPressureBar} bar`,
      `${t.status} (Fans: ${t.coolingFansRunning ? 'RUN' : 'STBY'})`,
    ])
  );

  // 2. Fault Report
  y = drawSectionBanner(doc, y, '2. Line & Transformer Fault Report & Result Breakdown');
  y = drawTable(
    doc,
    y,
    [
      { header: 'Date / Time', width: 28 },
      { header: 'Status', width: 24 },
      { header: 'Category', width: 34 },
      { header: 'Equipment', width: 40 },
      { header: 'Measured / Limit', width: 46 },
      { header: 'Impact & Action', width: 101 },
    ],
    params.records.map((r) => [
      `${r.date} ${r.timestamp}`,
      `${r.status} (${r.severity})`,
      `${r.category.replace(/_/g, ' ')} [${r.scope}]`,
      r.equipmentName,
      `${r.measuredValue} vs ${r.nominalLimit}`,
      `${r.impactSummary} | Action: ${r.recommendedAction}`,
    ]),
    'No faults or disturbances recorded.'
  );

  // 3. Snapsheets
  y = drawSectionBanner(doc, y, '3. Electrical Snapsheet & Hourly Logsheet');
  y = drawTable(
    doc,
    y,
    [
      { header: 'Date / Time', width: 28 },
      { header: 'Operator', width: 34 },
      { header: '132/33/11kV', width: 36, align: 'right' },
      { header: 'Freq (Hz)', width: 20, align: 'right' },
      { header: 'Total MW / A', width: 30, align: 'right' },
      { header: 'T1/T2 Oil (C)', width: 30, align: 'right' },
      { header: 'Remarks', width: 95 },
    ],
    params.hourlyLogs.map((l) => [
      `${l.date} ${l.timestamp}`,
      l.operatorName,
      `${l.voltage132kV} / ${l.voltage33kV} / ${l.voltage11kVBusA}`,
      l.frequencyHz.toFixed(2),
      `${l.totalLoadMW} MW / ${l.totalCurrentAmps} A`,
      `${l.t1OilTempC} / ${l.t2OilTempC}`,
      l.remarks,
    ]),
    'No snapsheets recorded.'
  );

  // 4. Dispatch Logbook
  y = drawSectionBanner(doc, y, '4. System Dispatch Official Shift Logbook (Latest 50 Entries)');
  drawTable(
    doc,
    y,
    [
      { header: 'Timestamp', width: 28 },
      { header: 'Operator', width: 42 },
      { header: 'Category', width: 32 },
      { header: 'Action', width: 52 },
      { header: 'Equipment', width: 48 },
      { header: 'Details', width: 71 },
    ],
    params.dispatchLogs.slice(0, 50).map((d) => [
      d.timestamp,
      d.operatorName ? `${d.operatorName} (${d.operatorId})` : d.operatorId,
      d.category,
      d.action,
      d.equipment,
      d.details,
    ]),
    'No dispatch log entries recorded.'
  );

  finalizeFooters(doc, 'Comprehensive Substation Operational Report');
  doc.save(`FutureX_Comprehensive_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportCombinedAllReportsCSV(params: {
  metrics: SubstationMetrics;
  operator: OperatorProfile;
  records: InconvenienceRecord[];
  hourlyLogs: ElectricalHourlyLog[];
  dispatchLogs: DispatchLogEntry[];
  feeders: FeederLine[];
  transformers: TransformerUnit[];
}) {
  const lines: string[] = [];
  const row = (cells: (string | number | boolean | null | undefined)[]) =>
    lines.push(cells.map((c) => csvEscape(c)).join(','));

  row(['FUTUREX 132/33/11KV TRANSMISSION SUBSTATION - COMPREHENSIVE REPORT BUNDLE']);
  row(['Generated', new Date().toLocaleString(), 'Duty Operator', `${params.operator.name} (${params.operator.id})`]);
  row(['132kV Incoming (kV)', params.metrics.incomingVoltage132kV, '33kV Bus (kV)', params.metrics.busVoltage33kV, '11kV Bus A (kV)', params.metrics.busVoltage11kVA, 'Frequency (Hz)', params.metrics.frequencyHz]);
  lines.push('');

  row(['SECTION 1: LINE & TRANSFORMER FAULT REPORT & BREAKDOWN']);
  row(['ID', 'Date', 'Time', 'Status', 'Category', 'Scope', 'Severity', 'Equipment', 'Measured', 'Nominal Limit', 'Lost MW', 'Customers', 'Impact', 'Root Cause', 'Recommended Action']);
  params.records.forEach((r) =>
    row([r.id, r.date, r.timestamp, r.status, r.category, r.scope, r.severity, r.equipmentName, r.measuredValue, r.nominalLimit, r.lostMW, r.affectedCustomers, r.impactSummary, r.rootCause, r.recommendedAction])
  );
  lines.push('');

  row(['SECTION 2: POWER TRANSFORMERS STATUS']);
  row(['ID', 'Name', 'Rating (MVA)', 'Load (%)', 'MW', 'MVAR', 'Oil Temp (C)', 'Winding Temp (C)', 'Tap', 'SF6 (bar)', 'Status']);
  params.transformers.forEach((t) =>
    row([t.id, t.name, t.ratingMVA, t.loadPct, t.activeMW, t.reactiveMVAR, t.oilTempC, t.windingTempC, t.tapPosition, t.sf6GasPressureBar, t.status])
  );
  lines.push('');

  row(['SECTION 3: 8 x 11KV RECEIVING FEEDERS STATUS']);
  row(['ID', 'Feeder', 'State', 'Voltage (kV)', 'Current (A)', 'Load (MW)', 'Power Factor', 'Customers']);
  params.feeders.forEach((f) =>
    row([f.id, f.name, f.breakerState, f.actualVoltageKV, f.currentAmps, f.currentMW, f.powerFactor, f.customersCount])
  );
  lines.push('');

  row(['SECTION 4: ELECTRICAL SNAPSHEET & HOURLY LOGSHEET']);
  row(['ID', 'Date', 'Time', 'Operator', '132kV', '33kV', '11kV A', '11kV B', 'Freq (Hz)', 'Amb Temp', 'DC Batt (V)', 'SF6 (bar)', 'Total MW', 'Total Amps', 'Remarks']);
  params.hourlyLogs.forEach((l) =>
    row([l.id, l.date, l.timestamp, l.operatorName, l.voltage132kV, l.voltage33kV, l.voltage11kVBusA, l.voltage11kVBusB, l.frequencyHz, l.ambientTempC, l.stationBatteryVoltDC, l.sf6GasPressureBar, l.totalLoadMW, l.totalCurrentAmps, l.remarks])
  );
  lines.push('');

  row(['SECTION 5: SYSTEM DISPATCH OFFICIAL SHIFT LOGBOOK']);
  row(['Timestamp', 'Operator ID', 'Operator Name', 'Category', 'Action', 'Equipment', 'Details']);
  params.dispatchLogs.forEach((d) =>
    row([d.timestamp, d.operatorId, d.operatorName, d.category, d.action, d.equipment, d.details])
  );

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `FutureX_All_Reports_${new Date().toISOString().slice(0, 10)}.csv`);
}
