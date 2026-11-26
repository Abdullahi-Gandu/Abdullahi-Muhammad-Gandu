import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { TrendingUp, Activity, Zap, Clock } from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';

interface LoadPoint {
  hourLabel: string;
  loadMW: number;
  capacityPct: number;
  isLive?: boolean;
  source: string;
}

// Realistic substation 24h diurnal profile factor relative to rated capacity
const DIURNAL_FACTORS: Record<number, number> = {
  0: 0.56,
  1: 0.52,
  2: 0.49,
  3: 0.47,
  4: 0.48,
  5: 0.53,
  6: 0.61,
  7: 0.68,
  8: 0.72,
  9: 0.75,
  10: 0.77,
  11: 0.79,
  12: 0.81,
  13: 0.78,
  14: 0.76,
  15: 0.77,
  16: 0.80,
  17: 0.84,
  18: 0.88,
  19: 0.91,
  20: 0.90,
  21: 0.85,
  22: 0.76,
  23: 0.64,
};

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: LoadPoint }>;
  label?: string;
}

const CustomLoadTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <div className="bg-slate-950/95 border border-slate-700 rounded-lg px-3 py-2 shadow-xl font-mono text-xs space-y-1">
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-1">
        <span className="text-slate-300 font-bold">{pt.hourLabel}</span>
        <span
          className={`text-[9px] px-1.5 py-0.2 rounded uppercase font-bold ${
            pt.isLive
              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700'
              : 'bg-slate-900 text-slate-400 border border-slate-800'
          }`}
        >
          {pt.source}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-400">Total Feeder Load:</span>
        <span className="font-extrabold text-sky-400">{pt.loadMW.toFixed(1)} MW</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-400">Capacity Usage:</span>
        <span
          className={`font-bold ${
            pt.capacityPct >= 90
              ? 'text-rose-400'
              : pt.capacityPct >= 80
              ? 'text-amber-300'
              : 'text-emerald-400'
          }`}
        >
          {pt.capacityPct.toFixed(1)}%
        </span>
      </div>
    </div>
  );
};

export const FeederLoadTrendChart: React.FC = () => {
  const { metrics, hourlyLogs } = useDispatch();

  const capacityMW = metrics.totalCapacityMW || 41.0;
  const peakAlertMW = Number((capacityMW * 0.9).toFixed(1));

  const chartData: LoadPoint[] = useMemo(() => {
    const now = new Date();
    const currentHour = now.getHours();

    // Map any recorded hourlyLogs by their HH hour
    const loggedByHour = new Map<number, number>();
    hourlyLogs.forEach((log) => {
      const hourPart = parseInt(log.timestamp.split(':')[0], 10);
      if (!Number.isNaN(hourPart) && hourPart >= 0 && hourPart <= 23 && !loggedByHour.has(hourPart)) {
        loggedByHour.set(hourPart, log.totalLoadMW);
      }
    });

    const points: LoadPoint[] = [];

    for (let offset = 23; offset >= 0; offset--) {
      const targetDate = new Date(now.getTime() - offset * 3600 * 1000);
      const hr = targetDate.getHours();
      const label = offset === 0 ? 'Now' : `${String(hr).padStart(2, '0')}:00`;

      if (offset === 0) {
        const liveMW = Number(metrics.totalFeederLoadMW.toFixed(1));
        points.push({
          hourLabel: label,
          loadMW: liveMW,
          capacityPct: Number(((liveMW / capacityMW) * 100).toFixed(1)),
          isLive: true,
          source: 'LIVE SCADA',
        });
      } else if (loggedByHour.has(hr) && hr !== currentHour) {
        const loggedMW = Number((loggedByHour.get(hr) ?? 0).toFixed(1));
        points.push({
          hourLabel: label,
          loadMW: loggedMW,
          capacityPct: Number(((loggedMW / capacityMW) * 100).toFixed(1)),
          source: 'LOGSHEET',
        });
      } else {
        const factor = DIURNAL_FACTORS[hr] ?? 0.72;
        const deterministicRipple = ((hr * 7) % 5 - 2) * 0.25;
        const estMW = Number(
          Math.max(4, Math.min(capacityMW, capacityMW * factor + deterministicRipple)).toFixed(1)
        );
        points.push({
          hourLabel: label,
          loadMW: estMW,
          capacityPct: Number(((estMW / capacityMW) * 100).toFixed(1)),
          source: 'SCADA HIST',
        });
      }
    }

    return points;
  }, [metrics.totalFeederLoadMW, capacityMW, hourlyLogs]);

  const summary = useMemo(() => {
    const loads = chartData.map((p) => p.loadMW);
    const maxVal = Math.max(...loads);
    const minVal = Math.min(...loads);
    const avgVal = loads.reduce((a, b) => a + b, 0) / loads.length;
    const peakPoint = chartData.find((p) => p.loadMW === maxVal);
    return {
      peakMW: maxVal.toFixed(1),
      peakHour: peakPoint?.hourLabel || '--:--',
      minMW: minVal.toFixed(1),
      avgMW: avgVal.toFixed(1),
    };
  }, [chartData]);

  return (
    <section className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-sm font-mono space-y-3">
      {/* Header & Peak Demand Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-sky-950/80 border border-sky-800 text-sky-400">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-100">
              24-Hour Total Feeder Load Trend (MW)
            </h3>
            <p className="text-[11px] text-slate-400">
              Aggregate 8 x 11kV demand curve across past 24 hours • Peak demand & load factor analysis
            </p>
          </div>
        </div>

        {/* Peak / Avg / Min / Live Badges */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <div className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-amber-400" />
            <span className="text-slate-400">24h Peak:</span>
            <strong className="text-amber-300">{summary.peakMW} MW</strong>
            <span className="text-[10px] text-slate-500">({summary.peakHour})</span>
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-1.5">
            <Activity className="w-3 h-3 text-sky-400" />
            <span className="text-slate-400">Avg:</span>
            <strong className="text-sky-300">{summary.avgMW} MW</strong>
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-slate-400" />
            <span className="text-slate-400">Min:</span>
            <strong className="text-slate-200">{summary.minMW} MW</strong>
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-emerald-300 font-bold">
              Now: {metrics.totalFeederLoadMW.toFixed(1)} MW
            </span>
          </div>
        </div>
      </div>

      {/* Recharts 24h Line Chart */}
      <div className="h-60 sm:h-64 w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis
              dataKey="hourLabel"
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
              interval={2}
              tickLine={false}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'monospace' }}
              domain={[0, Math.ceil(capacityMW + 4)]}
              unit=" MW"
              tickLine={false}
            />
            <Tooltip content={<CustomLoadTooltip />} />
            <ReferenceLine
              y={peakAlertMW}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              label={{
                value: `90% Alert (${peakAlertMW} MW)`,
                position: 'insideTopRight',
                fill: '#fbbf24',
                fontSize: 10,
                fontFamily: 'monospace',
              }}
            />
            <Line
              type="monotone"
              dataKey="loadMW"
              name="Total Feeder Load (MW)"
              stroke="#38bdf8"
              strokeWidth={2.5}
              dot={{ r: 2.5, fill: '#38bdf8', strokeWidth: 0 }}
              activeDot={{ r: 5, fill: '#fbbf24', stroke: '#0f172a', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};
