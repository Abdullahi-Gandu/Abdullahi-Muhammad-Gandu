import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  CloudLightning,
  Zap,
  TrendingUp,
  TrendingDown,
  Flame,
  Activity,
  ShieldAlert,
  CheckCircle2,
  PlusCircle,
  RotateCcw,
  Download,
  Sliders,
  Power,
  X,
  Wrench,
  FileDown,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { useDispatch } from '../context/DispatchContext';
import {
  AlertSeverity,
  InconvenienceCategory,
  InconvenienceRecord,
  InconvenienceScope,
} from '../types/dispatch';
import { downloadCSV, exportFaultReportPDF } from '../utils/reportExporter';

const CATEGORY_META: Record<
  InconvenienceCategory,
  { label: string; short: string; color: string; barHex: string }
> = {
  TRIPPING: { label: 'Line Tripping', short: 'Tripping', color: 'rose', barHex: '#f43f5e' },
  OVER_VOLTAGE: { label: 'Over Voltage', short: 'Over V', color: 'amber', barHex: '#f59e0b' },
  LOW_VOLTAGE: { label: 'Low Voltage', short: 'Low V', color: 'orange', barHex: '#fb923c' },
  OVER_CURRENT: { label: 'Over Current', short: 'Over A', color: 'rose', barHex: '#ef4444' },
  LOW_CURRENT: { label: 'Low Current', short: 'Low A', color: 'sky', barHex: '#38bdf8' },
  THUNDER_LIGHTNING: {
    label: 'Thunder & Lightning',
    short: 'Lightning',
    color: 'purple',
    barHex: '#a855f7',
  },
  TRANSFORMER_FAULT: {
    label: 'Transformer Fault',
    short: 'Tx Fault',
    color: 'amber',
    barHex: '#eab308',
  },
  EARTH_FAULT: { label: 'Earth Fault (51N)', short: 'Earth 51N', color: 'rose', barHex: '#e11d48' },
  FREQUENCY_DRIFT: {
    label: 'Frequency Drift',
    short: 'Freq',
    color: 'sky',
    barHex: '#0ea5e9',
  },
  SF6_LOW: { label: 'Low SF6 Gas', short: 'SF6 Low', color: 'amber', barHex: '#f97316' },
  BATTERY_LOW: { label: 'DC Battery Fault', short: 'DC Aux', color: 'amber', barHex: '#fbbf24' },
  OTHER: { label: 'Other Disturbance', short: 'Other', color: 'slate', barHex: '#94a3b8' },
};

export const InconveniencesBreakdownPanel: React.FC<{
  onNavigateToTransformers?: () => void;
}> = ({ onNavigateToTransformers }) => {
  const {
    liveInconveniences,
    inconvenienceEvents,
    feeders,
    transformers,
    activeOperator,
    injectInconvenience,
    logCustomInconvenience,
    resolveInconvenience,
    resolveAllInconveniences,
    restoreAllFeeders,
    toggleFeederBreaker,
    openParamsModal,
  } = useDispatch();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | InconvenienceCategory>('ALL');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | InconvenienceScope>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'RESOLVED'>('ALL');
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);

  // Custom inconvenience logger state
  const [customCategory, setCustomCategory] = useState<InconvenienceCategory>('THUNDER_LIGHTNING');
  const [customScope, setCustomScope] = useState<InconvenienceScope>('WEATHER');
  const [customEquipment, setCustomEquipment] = useState('Hadejia 11kV Feeder');
  const [customSeverity, setCustomSeverity] = useState<AlertSeverity>('WARNING');
  const [customMeasured, setCustomMeasured] = useState('');
  const [customNominal, setCustomNominal] = useState('');
  const [customImpact, setCustomImpact] = useState('');
  const [customLostMW, setCustomLostMW] = useState(0);
  const [customCustomers, setCustomCustomers] = useState(0);
  const [customCause, setCustomCause] = useState('');
  const [customAction, setCustomAction] = useState('');

  // Combine live telemetry anomalies + stored historical/active disturbance events
  // Avoid duplicate active card if a live telemetry card already covers the exact same equipment + category
  const combinedRecords: InconvenienceRecord[] = useMemo(() => {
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

  const activeRecords = useMemo(
    () => combinedRecords.filter((r) => r.status === 'ACTIVE'),
    [combinedRecords]
  );

  const resolvedRecords = useMemo(
    () => combinedRecords.filter((r) => r.status === 'RESOLVED'),
    [combinedRecords]
  );

  const totalLostMW = useMemo(
    () =>
      Number(
        activeRecords.reduce((sum, r) => sum + (r.lostMW || 0), 0).toFixed(2)
      ),
    [activeRecords]
  );

  const totalAffectedCustomers = useMemo(() => {
    const uniqueEq = new Map<string, number>();
    activeRecords.forEach((r) => {
      if (r.affectedCustomers > 0) {
        const prev = uniqueEq.get(r.equipmentId) || 0;
        if (r.affectedCustomers > prev) uniqueEq.set(r.equipmentId, r.affectedCustomers);
      }
    });
    return Array.from(uniqueEq.values()).reduce((s, v) => s + v, 0);
  }, [activeRecords]);

  // Category breakdown summary counts
  const categoryBreakdown = useMemo(() => {
    const keys: InconvenienceCategory[] = [
      'TRIPPING',
      'OVER_VOLTAGE',
      'LOW_VOLTAGE',
      'OVER_CURRENT',
      'LOW_CURRENT',
      'THUNDER_LIGHTNING',
      'TRANSFORMER_FAULT',
      'EARTH_FAULT',
    ];
    return keys.map((cat) => {
      const activeCount = activeRecords.filter((r) => r.category === cat).length;
      const totalCount = combinedRecords.filter((r) => r.category === cat).length;
      return {
        category: cat,
        name: CATEGORY_META[cat].short,
        fullLabel: CATEGORY_META[cat].label,
        activeCount,
        totalCount,
        fill: CATEGORY_META[cat].barHex,
      };
    });
  }, [activeRecords, combinedRecords]);

  const filteredRecords = useMemo(() => {
    return combinedRecords.filter((r) => {
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (scopeFilter !== 'ALL' && r.scope !== scopeFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      return true;
    });
  }, [combinedRecords, categoryFilter, scopeFilter, statusFilter]);

  const handleDownloadCSV = () => {
    const headers = [
      'ID',
      'Date',
      'Time',
      'Status',
      'Category',
      'Scope',
      'Severity',
      'Equipment',
      'Measured Value',
      'Nominal Limit',
      'Lost MW',
      'Affected Customers',
      'Impact Result',
      'Root Cause',
      'Recommended Action',
    ];
    const rows = filteredRecords.map((r) => [
      r.id,
      r.date,
      r.timestamp,
      r.status,
      r.category,
      r.scope,
      r.severity,
      r.equipmentName,
      r.measuredValue,
      r.nominalLimit,
      r.lostMW,
      r.affectedCustomers,
      r.impactSummary,
      r.rootCause,
      r.recommendedAction,
    ]);
    downloadCSV(
      `FutureX_Fault_Report_${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
  };

  const handleDownloadPDF = () => {
    exportFaultReportPDF({
      records: filteredRecords,
      activeCount: activeRecords.length,
      resolvedCount: resolvedRecords.length,
      totalLostMW,
      totalCustomers: totalAffectedCustomers,
      operatorName: `${activeOperator.name} (${activeOperator.id})`,
    });
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    logCustomInconvenience({
      category: customCategory,
      scope: customScope,
      equipmentId: 'CUSTOM-FIELD',
      equipmentName: customEquipment.trim() || 'FutureX Line / Switchyard',
      severity: customSeverity,
      measuredValue: customMeasured.trim() || 'Abnormal Field Condition',
      nominalLimit: customNominal.trim() || 'Standard Operating Envelope',
      impactSummary: customImpact.trim() || 'Operational disturbance logged by duty engineer.',
      affectedCustomers: Number(customCustomers) || 0,
      lostMW: Number(customLostMW) || 0,
      rootCause: customCause.trim() || 'Field / Weather / Equipment disturbance.',
      recommendedAction: customAction.trim() || 'Inspect affected equipment and clear fault.',
    });
    setIsCustomModalOpen(false);
    setCustomMeasured('');
    setCustomNominal('');
    setCustomImpact('');
    setCustomCause('');
    setCustomAction('');
    setCustomLostMW(0);
    setCustomCustomers(0);
  };

  const getCategoryIcon = (cat: InconvenienceCategory) => {
    switch (cat) {
      case 'TRIPPING':
      case 'EARTH_FAULT':
        return <Power className="w-4 h-4 text-rose-400" />;
      case 'OVER_VOLTAGE':
        return <TrendingUp className="w-4 h-4 text-amber-400" />;
      case 'LOW_VOLTAGE':
        return <TrendingDown className="w-4 h-4 text-orange-400" />;
      case 'OVER_CURRENT':
        return <Flame className="w-4 h-4 text-rose-400" />;
      case 'LOW_CURRENT':
        return <Activity className="w-4 h-4 text-sky-400" />;
      case 'THUNDER_LIGHTNING':
        return <CloudLightning className="w-4 h-4 text-purple-400" />;
      case 'TRANSFORMER_FAULT':
        return <Wrench className="w-4 h-4 text-amber-400" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-amber-400" />;
    }
  };

  return (
    <section className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 shadow-sm space-y-4 font-mono">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div
            className={`p-2 rounded-lg border ${
              activeRecords.length > 0
                ? 'bg-rose-950/80 border-rose-700 text-rose-400 animate-pulse'
                : 'bg-emerald-950/80 border-emerald-800 text-emerald-400'
            }`}
          >
            <CloudLightning className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-100">
              Line & Transformer Fault Report & Result Breakdown
            </h2>
            <p className="text-[11px] text-slate-400">
              Real-time diagnostic report of Tripping, Over/Low Voltage, Over/Low Current, Thunder & Lightning, and Transformer Faults
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => setIsCustomModalOpen(true)}
            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] uppercase tracking-wider transition flex items-center gap-1"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Add Report Entry</span>
          </button>

          {activeRecords.length > 0 && (
            <button
              onClick={() => {
                restoreAllFeeders();
                resolveAllInconveniences();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] uppercase tracking-wider transition flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear & Restore All</span>
            </button>
          )}

          <button
            onClick={handleDownloadCSV}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-700 text-emerald-300 text-[11px] font-bold uppercase transition flex items-center gap-1 cursor-pointer"
            title="Download Line & Transformer Fault Report as CSV"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Download CSV</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            className="px-2.5 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 border border-rose-700 text-rose-200 text-[11px] font-bold uppercase transition flex items-center gap-1 cursor-pointer"
            title="Download Line & Transformer Fault Report as PDF"
          >
            <FileDown className="w-3.5 h-3.5 text-rose-400" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Overall Result Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div
          className={`p-3 rounded-xl border ${
            activeRecords.length > 0
              ? 'bg-rose-950/35 border-rose-800'
              : 'bg-emerald-950/25 border-emerald-800/70'
          }`}
        >
          <span className="text-[10px] text-slate-400 block">ACTIVE REPORT ITEMS</span>
          <div
            className={`text-xl font-extrabold mt-0.5 ${
              activeRecords.length > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {activeRecords.length}{' '}
            <span className="text-[11px] font-normal text-slate-400">
              ({resolvedRecords.length} resolved)
            </span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-400 block">UNSERVED / LOST LOAD</span>
          <div className="text-xl font-extrabold text-amber-400 mt-0.5">
            {totalLostMW} <span className="text-xs font-normal text-slate-400">MW</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-400 block">CUSTOMERS IMPACTED</span>
          <div className="text-xl font-extrabold text-sky-400 mt-0.5">
            {totalAffectedCustomers.toLocaleString()}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
          <span className="text-[10px] text-slate-400 block">SCOPE DISTRIBUTION</span>
          <div className="text-[11px] text-slate-200 mt-1 space-y-0.5">
            <div>
              Line: <strong className="text-sky-300">{activeRecords.filter((r) => r.scope === 'LINE').length}</strong> • Tx:{' '}
              <strong className="text-amber-300">{activeRecords.filter((r) => r.scope === 'TRANSFORMER').length}</strong>
            </div>
            <div>
              Bus: <strong className="text-purple-300">{activeRecords.filter((r) => r.scope === 'BUSBAR').length}</strong> • Storm:{' '}
              <strong className="text-rose-300">{activeRecords.filter((r) => r.scope === 'WEATHER').length}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Category Breakdown Tiles + Visual Distribution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {categoryBreakdown.map((item) => {
            const isSelected = categoryFilter === item.category;
            return (
              <button
                key={item.category}
                onClick={() =>
                  setCategoryFilter(isSelected ? 'ALL' : item.category)
                }
                className={`p-2.5 rounded-xl border text-left transition ${
                  isSelected
                    ? 'bg-sky-950/70 border-sky-500 ring-1 ring-sky-500'
                    : item.activeCount > 0
                    ? 'bg-rose-950/30 border-rose-800/80 hover:border-rose-600'
                    : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  {getCategoryIcon(item.category)}
                  <span
                    className={`text-sm font-extrabold ${
                      item.activeCount > 0 ? 'text-rose-400' : 'text-slate-400'
                    }`}
                  >
                    {item.activeCount}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-200 mt-1.5 truncate">
                  {item.fullLabel}
                </div>
                <div className="text-[9px] text-slate-400">
                  {item.totalCount} total logged
                </div>
              </button>
            );
          })}
        </div>

        {/* Recharts Breakdown Bar Chart */}
        <div className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col">
          <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2">
            <span className="font-bold uppercase tracking-wider text-slate-200">
              Report Category Breakdown
            </span>
            <span>Active + Logged Incidents</span>
          </div>
          <div className="h-[150px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryBreakdown}
                margin={{ top: 4, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#94a3b8', fontSize: 9 }}
                  axisLine={{ stroke: '#334155' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="totalCount" name="Incidents" radius={[4, 4, 0, 0]}>
                  {categoryBreakdown.map((entry) => (
                    <Cell key={entry.category} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Fault & Disturbance Simulation / Test Strip */}
      <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <span className="font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            Test / Trigger Line, Transformer & Weather Report Results:
          </span>
          <span className="text-slate-400">
            Updates live SCADA telemetry, alerts & breakdown analysis immediately
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <button
            onClick={() => injectInconvenience('tripping')}
            className="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-200 font-bold transition"
          >
            ⚡ Line Tripping (50/51)
          </button>
          <button
            onClick={() => injectInconvenience('earth-fault')}
            className="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-200 font-bold transition"
          >
            🛑 Earth Fault (51N)
          </button>
          <button
            onClick={() => injectInconvenience('over-voltage')}
            className="px-2.5 py-1 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-800 text-amber-200 font-bold transition"
          >
            📈 Over Voltage
          </button>
          <button
            onClick={() => injectInconvenience('low-voltage')}
            className="px-2.5 py-1 rounded-lg bg-orange-950/70 hover:bg-orange-900 border border-orange-800 text-orange-200 font-bold transition"
          >
            📉 Low Voltage
          </button>
          <button
            onClick={() => injectInconvenience('over-current')}
            className="px-2.5 py-1 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-200 font-bold transition"
          >
            🔥 Over Current
          </button>
          <button
            onClick={() => injectInconvenience('low-current')}
            className="px-2.5 py-1 rounded-lg bg-sky-950/70 hover:bg-sky-900 border border-sky-800 text-sky-200 font-bold transition"
          >
            〰️ Low Current
          </button>
          <button
            onClick={() => injectInconvenience('thunder-lightning')}
            className="px-2.5 py-1 rounded-lg bg-purple-950/70 hover:bg-purple-900 border border-purple-700 text-purple-200 font-bold transition"
          >
            ⛈️ Thunder & Lightning
          </button>
          <button
            onClick={() => injectInconvenience('tx-fault')}
            className="px-2.5 py-1 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-800 text-amber-200 font-bold transition"
          >
            🛠️ Transformer Fault
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'ACTIVE', 'RESOLVED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1 rounded-lg font-bold border transition ${
                statusFilter === st
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'LINE', 'TRANSFORMER', 'BUSBAR', 'WEATHER'] as const).map((sc) => (
            <button
              key={sc}
              onClick={() => setScopeFilter(sc)}
              className={`px-2.5 py-1 rounded-lg font-semibold border transition ${
                scopeFilter === sc
                  ? 'bg-amber-600 border-amber-500 text-slate-950'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {sc}
            </button>
          ))}
          {categoryFilter !== 'ALL' && (
            <button
              onClick={() => setCategoryFilter('ALL')}
              className="px-2 py-1 rounded-lg bg-slate-800 text-sky-300 border border-slate-700 font-bold"
            >
              Clear Filter ({CATEGORY_META[categoryFilter].short}) ×
            </button>
          )}
        </div>
      </div>

      {/* Breakdown & Result Cards List */}
      <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1 scrollbar-thin">
        {filteredRecords.length === 0 ? (
          <div className="p-8 rounded-xl bg-emerald-950/20 border border-emerald-800/60 text-center space-y-1.5">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <div className="text-sm font-bold text-emerald-300">
              All FutureX Lines, Transformers & Busbars Operating Smoothly
            </div>
            <p className="text-[11px] text-slate-400">
              No tripping, over/low voltage, over/low current, thunder/lightning, or transformer fault reports matched your filter.
            </p>
          </div>
        ) : (
          filteredRecords.map((rec) => {
            const meta = CATEGORY_META[rec.category] || CATEGORY_META.OTHER;
            const isActive = rec.status === 'ACTIVE';
            const matchingFeeder = feeders.find((f) => f.id === rec.equipmentId);
            const matchingTx = transformers.find((t) => t.id === rec.equipmentId);

            return (
              <div
                key={rec.id}
                className={`p-3.5 rounded-xl border transition space-y-2.5 text-xs ${
                  !isActive
                    ? 'bg-slate-950/60 border-slate-800/80 opacity-75'
                    : rec.severity === 'CRITICAL'
                    ? 'bg-rose-950/35 border-rose-700/80'
                    : 'bg-amber-950/30 border-amber-700/80'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 mt-0.5">
                      {getCategoryIcon(rec.category)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase border ${
                            !isActive
                              ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                              : rec.severity === 'CRITICAL'
                              ? 'bg-rose-900 text-rose-100 border-rose-700'
                              : 'bg-amber-900 text-amber-100 border-amber-700'
                          }`}
                        >
                          {rec.status} • {rec.severity}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-950 border border-slate-700 text-sky-300">
                          {meta.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-950 border border-slate-800 text-slate-400">
                          {rec.scope}
                        </span>
                        {rec.isLiveTelemetry && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-rose-950 border border-rose-800 text-rose-300">
                            LIVE TELEMETRY
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-white mt-1">
                        {rec.equipmentName}
                      </h3>
                    </div>
                  </div>

                  <div className="text-right text-[10px] text-slate-400">
                    <div>
                      {rec.date} • {rec.timestamp}
                    </div>
                    <div>ID: {rec.id}</div>
                  </div>
                </div>

                {/* Telemetry Comparison & Result Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-slate-950/80 p-2.5 rounded-lg border border-slate-800/80 text-[11px]">
                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">
                      Measured vs Nominal Limit
                    </span>
                    <div className="font-bold text-rose-300">{rec.measuredValue}</div>
                    <div className="text-[10px] text-slate-400">Limit: {rec.nominalLimit}</div>
                  </div>

                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">
                      Impact & Result Breakdown
                    </span>
                    <div className="text-slate-200">{rec.impactSummary}</div>
                    {(rec.lostMW > 0 || rec.affectedCustomers > 0) && (
                      <div className="text-[10px] text-amber-300 font-bold mt-0.5">
                        Lost: {rec.lostMW} MW • {rec.affectedCustomers.toLocaleString()} customers
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="text-[9px] text-slate-400 uppercase block">
                      Root Cause & Corrective Action
                    </span>
                    <div className="text-slate-300">{rec.rootCause}</div>
                    <div className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                      Action: {rec.recommendedAction}
                    </div>
                  </div>
                </div>

                {/* Resolution / Quick Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10px]">
                  <div className="text-slate-400">
                    {rec.resolvedAt ? (
                      <span className="text-emerald-400">
                        Resolved at {rec.resolvedAt} by {rec.resolvedBy}
                      </span>
                    ) : (
                      <span>Operator intervention / telemetry correction available</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isActive && matchingFeeder && matchingFeeder.breakerState !== 'CLOSED' && (
                      <button
                        onClick={() => toggleFeederBreaker(matchingFeeder.id)}
                        className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold uppercase flex items-center gap-1 transition"
                      >
                        <Power className="w-3 h-3" />
                        <span>Re-Close {matchingFeeder.townName} CB</span>
                      </button>
                    )}

                    {isActive && matchingTx && onNavigateToTransformers && (
                      <button
                        onClick={onNavigateToTransformers}
                        className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold uppercase transition"
                      >
                        Inspect / Replace Tx
                      </button>
                    )}

                    {isActive &&
                      (rec.category === 'OVER_VOLTAGE' ||
                        rec.category === 'LOW_VOLTAGE' ||
                        rec.category === 'FREQUENCY_DRIFT' ||
                        rec.category === 'SF6_LOW' ||
                        rec.category === 'BATTERY_LOW') && (
                        <button
                          onClick={openParamsModal}
                          className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white font-bold uppercase flex items-center gap-1 transition"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>Calibrate Parameters</span>
                        </button>
                      )}

                    {isActive && !rec.isLiveTelemetry && (
                      <button
                        onClick={() => resolveInconvenience(rec.id)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-emerald-800 border border-slate-700 text-emerald-300 font-bold uppercase transition"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Custom Inconvenience Logging Modal */}
      {isCustomModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => setIsCustomModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmitCustom}
            className="w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl text-slate-100 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>Log Line / Transformer / Weather Report</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Inconvenience Type</label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as InconvenienceCategory)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                >
                  {Object.entries(CATEGORY_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Scope</label>
                <select
                  value={customScope}
                  onChange={(e) => setCustomScope(e.target.value as InconvenienceScope)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                >
                  <option value="LINE">Line / 11kV Feeder</option>
                  <option value="TRANSFORMER">Transformer</option>
                  <option value="BUSBAR">Busbar / Aux</option>
                  <option value="WEATHER">Thunder / Lightning / Storm</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Severity</label>
                <select
                  value={customSeverity}
                  onChange={(e) => setCustomSeverity(e.target.value as AlertSeverity)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
                >
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="WARNING">WARNING</option>
                  <option value="INFO">INFO</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Affected Equipment</label>
                <input
                  type="text"
                  value={customEquipment}
                  onChange={(e) => setCustomEquipment(e.target.value)}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Measured Value</label>
                <input
                  type="text"
                  value={customMeasured}
                  onChange={(e) => setCustomMeasured(e.target.value)}
                  placeholder="e.g. 142 kV / Lightning strike"
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Nominal Limit</label>
                <input
                  type="text"
                  value={customNominal}
                  onChange={(e) => setCustomNominal(e.target.value)}
                  placeholder="e.g. 132 ±5% kV"
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Lost Load (MW)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={customLostMW}
                  onChange={(e) => setCustomLostMW(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Affected Customers</label>
                <input
                  type="number"
                  min={0}
                  value={customCustomers}
                  onChange={(e) => setCustomCustomers(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Impact Result Summary</label>
              <input
                type="text"
                value={customImpact}
                onChange={(e) => setCustomImpact(e.target.value)}
                placeholder="Describe resulting service interruption, voltage drop, or equipment stress..."
                required
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Root Cause</label>
                <input
                  type="text"
                  value={customCause}
                  onChange={(e) => setCustomCause(e.target.value)}
                  placeholder="e.g. Thunderstorm wind & lightning flashover"
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Recommended Action</label>
                <input
                  type="text"
                  value={customAction}
                  onChange={(e) => setCustomAction(e.target.value)}
                  placeholder="e.g. Inspect insulators & arrester counter"
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsCustomModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold uppercase"
              >
                Save Report
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
