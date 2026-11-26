import React, { useState, useMemo } from 'react';
import {
  FileText,
  CloudLightning,
  ClipboardList,
  BookOpen,
  Layers,
  Download,
  FileDown,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';
import { InconveniencesBreakdownPanel } from './InconveniencesBreakdownPanel';
import { IndependentOperatorReport } from './IndependentOperatorReport';
import { ElectricalLogsheetPanel } from './ElectricalLogsheetPanel';
import { DispatchLogbook } from './DispatchLogbook';
import {
  exportCombinedAllReportsCSV,
  exportCombinedAllReportsPDF,
} from '../utils/reportExporter';

type ReportSection = 'ALL' | 'FAULT' | 'OPERATOR' | 'SNAPSHEET' | 'LOGBOOK';

interface ReportsHubPanelProps {
  onNavigateToTransformers?: () => void;
}

export const ReportsHubPanel: React.FC<ReportsHubPanelProps> = ({
  onNavigateToTransformers,
}) => {
  const {
    liveInconveniences,
    inconvenienceEvents,
    hourlyLogs,
    logs,
    metrics,
    activeOperator,
    feeders,
    transformers,
  } = useDispatch();
  const [section, setSection] = useState<ReportSection>('ALL');

  const combinedRecords = useMemo(() => {
    const liveKeys = new Set(
      liveInconveniences.map((l) => `${l.equipmentId}::${l.category}`)
    );
    const filteredEvents = inconvenienceEvents.filter((ev) => {
      if (ev.status === 'ACTIVE' && liveKeys.has(`${ev.equipmentId}::${ev.category}`)) {
        return false;
      }
      return true;
    });
    return [...liveInconveniences, ...filteredEvents];
  }, [liveInconveniences, inconvenienceEvents]);

  const handleDownloadAllCSV = () => {
    exportCombinedAllReportsCSV({
      metrics,
      operator: activeOperator,
      records: combinedRecords,
      hourlyLogs,
      dispatchLogs: logs,
      feeders,
      transformers,
    });
  };

  const handleDownloadAllPDF = () => {
    exportCombinedAllReportsPDF({
      metrics,
      operator: activeOperator,
      records: combinedRecords,
      hourlyLogs,
      dispatchLogs: logs,
      feeders,
      transformers,
    });
  };

  return (
    <div className="space-y-4 font-mono">
      {/* Unified Report Center Header & Section Switcher */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-950/70 border border-amber-700/70 text-amber-400">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-100">
                FutureX Substation Comprehensive Report Center
              </h2>
              <p className="text-[11px] text-slate-400">
                All substation reports combined: Line &amp; Transformer Fault Report, Independent Operator Audit, Electrical Snapsheet &amp; Shift Logbook
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
              Active Faults:{' '}
              <strong className={liveInconveniences.length > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {liveInconveniences.length}
              </strong>
            </span>
            <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
              Snapsheets: <strong className="text-sky-400">{hourlyLogs.length}</strong>
            </span>
            <span className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300">
              Events: <strong className="text-amber-400">{logs.length}</strong>
            </span>

            <button
              onClick={handleDownloadAllCSV}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700 text-emerald-300 text-[11px] font-bold uppercase transition flex items-center gap-1.5 cursor-pointer"
              title="Download all substation reports combined as CSV"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Download All CSV</span>
            </button>

            <button
              onClick={handleDownloadAllPDF}
              className="px-2.5 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-700 text-rose-200 text-[11px] font-bold uppercase transition flex items-center gap-1.5 cursor-pointer"
              title="Download all substation reports combined as PDF"
            >
              <FileDown className="w-3.5 h-3.5 text-rose-400" />
              <span>Download All PDF</span>
            </button>
          </div>
        </div>

        {/* Report Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            onClick={() => setSection('ALL')}
            className={`px-3 py-1.5 rounded-lg font-bold border transition flex items-center gap-1.5 ${
              section === 'ALL'
                ? 'bg-sky-600 border-sky-500 text-white shadow'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Reports Combined</span>
          </button>

          <button
            onClick={() => setSection('FAULT')}
            className={`px-3 py-1.5 rounded-lg font-bold border transition flex items-center gap-1.5 ${
              section === 'FAULT'
                ? 'bg-sky-600 border-sky-500 text-white shadow'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <CloudLightning className="w-3.5 h-3.5 text-purple-400" />
            <span>Line &amp; Tx Fault Report</span>
            {liveInconveniences.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[9px] font-bold">
                {liveInconveniences.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setSection('OPERATOR')}
            className={`px-3 py-1.5 rounded-lg font-bold border transition flex items-center gap-1.5 ${
              section === 'OPERATOR'
                ? 'bg-sky-600 border-sky-500 text-white shadow'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>Independent Operator Report</span>
          </button>

          <button
            onClick={() => setSection('SNAPSHEET')}
            className={`px-3 py-1.5 rounded-lg font-bold border transition flex items-center gap-1.5 ${
              section === 'SNAPSHEET'
                ? 'bg-sky-600 border-sky-500 text-white shadow'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5 text-emerald-400" />
            <span>Electrical Snapsheet</span>
          </button>

          <button
            onClick={() => setSection('LOGBOOK')}
            className={`px-3 py-1.5 rounded-lg font-bold border transition flex items-center gap-1.5 ${
              section === 'LOGBOOK'
                ? 'bg-sky-600 border-sky-500 text-white shadow'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400" />
            <span>Shift Logbook</span>
          </button>
        </div>
      </div>

      {/* Included Reports */}
      {(section === 'ALL' || section === 'FAULT') && (
        <InconveniencesBreakdownPanel onNavigateToTransformers={onNavigateToTransformers} />
      )}

      {(section === 'ALL' || section === 'OPERATOR') && (
        <IndependentOperatorReport />
      )}

      {(section === 'ALL' || section === 'SNAPSHEET') && (
        <ElectricalLogsheetPanel />
      )}

      {(section === 'ALL' || section === 'LOGBOOK') && (
        <DispatchLogbook />
      )}
    </div>
  );
};
