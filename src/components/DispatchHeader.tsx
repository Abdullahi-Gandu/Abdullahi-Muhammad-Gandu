import React from 'react';
import { Zap, Menu, LayoutDashboard, FileText } from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';

interface DispatchHeaderProps {
  onOpenCommandMenu: () => void;
  onOpenDashboard: () => void;
  onOpenReport: () => void;
  isDashboardActive?: boolean;
  isReportActive?: boolean;
}

export const DispatchHeader: React.FC<DispatchHeaderProps> = ({
  onOpenCommandMenu,
  onOpenDashboard,
  onOpenReport,
  isDashboardActive = false,
  isReportActive = false,
}) => {
  const {
    metrics,
    liveInconveniences,
    acknowledgeAllAlerts,
    openStatusModal,
  } = useDispatch();

  return (
    <header className="bg-slate-950/95 border-b border-slate-800 text-slate-100 select-none sticky top-0 z-40 backdrop-blur-md">
      {/* Critical Emergency Alert Bar (only shown during active EMERGENCY) */}
      {metrics.gridStatus === 'EMERGENCY' && (
        <div className="bg-rose-950 border-b border-rose-800 px-3 py-1 flex items-center justify-between text-xs text-rose-200 animate-pulse">
          <div className="flex items-center gap-2 font-mono font-bold tracking-wider">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            <span>CRITICAL OUTAGE DETECTED — 11kV RECEIVING FEEDER TRIP</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openStatusModal}
              className="px-2.5 py-0.5 rounded bg-rose-900 hover:bg-rose-850 border border-rose-700 text-white font-mono text-[11px] font-semibold uppercase tracking-wider transition"
            >
              View Problem Details
            </button>
            <button
              onClick={acknowledgeAllAlerts}
              className="px-2.5 py-0.5 rounded bg-rose-800 hover:bg-rose-700 text-white font-mono text-[11px] font-semibold uppercase tracking-wider transition"
            >
              Silence Siren
            </button>
          </div>
        </div>
      )}

      {/* Pinned Top Bar: Menu, Dashboard, Report, and 132/33/11KV SUBSTATION */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        {/* Left: Menu, Dashboard & Report */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={onOpenCommandMenu}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-mono text-[11px] sm:text-xs font-extrabold uppercase tracking-wider shadow-sm transition cursor-pointer"
            title="Open Master Menu for all station controls & every 11kV feeder"
          >
            <Menu className="w-4 h-4" />
            <span>Menu</span>
          </button>

          <button
            onClick={onOpenDashboard}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border font-mono text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition cursor-pointer ${
              isDashboardActive
                ? 'bg-slate-800 border-sky-500 text-sky-300 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200 hover:text-white'
            }`}
            title="Return to Main Substation Dashboard"
          >
            <LayoutDashboard className="w-4 h-4 text-sky-400" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={onOpenReport}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border font-mono text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition cursor-pointer relative ${
              isReportActive
                ? 'bg-amber-600/25 border-amber-400 text-amber-300 shadow-sm'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200 hover:text-white'
            }`}
            title="Open Consolidated Substation Reports (Faults, Operator Report, Snapsheet & Shift Logbook)"
          >
            <FileText className="w-4 h-4 text-amber-400" />
            <span>Report</span>
            {liveInconveniences.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold animate-pulse">
                {liveInconveniences.length}
              </span>
            )}
          </button>
        </div>

        {/* Right / Prominent: Substation Name */}
        <div className="flex items-center gap-2">
          <div className="hidden xs:flex items-center justify-center w-8 h-8 rounded-lg bg-sky-950/80 border border-sky-800/80 text-sky-400 shadow-inner">
            <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
          </div>
          <h1 className="font-mono text-xs sm:text-lg font-extrabold tracking-wider text-amber-400 uppercase whitespace-nowrap">
            132/33/11KV SUBSTATION
          </h1>
        </div>
      </div>
    </header>
  );
};
