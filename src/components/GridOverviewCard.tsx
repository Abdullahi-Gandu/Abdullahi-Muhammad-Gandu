import React from 'react';
import {
  Zap,
  Activity,
  AlertTriangle,
  ShieldAlert,
  Layers,
  Thermometer,
  Gauge,
  Sliders,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';

export const GridOverviewCard: React.FC<{ onNavigateToAlerts?: () => void }> = ({
  onNavigateToAlerts,
}) => {
  const {
    metrics,
    feeders,
    transformers,
    restoreAllFeeders,
    emergencyShedFeeder,
    openStatusModal,
    openParamsModal,
  } = useDispatch();

  const loadRatioPct =
    metrics.totalCapacityMW > 0 ? (metrics.totalFeederLoadMW / metrics.totalCapacityMW) * 100 : 0;
  const freqDiff = metrics.frequencyHz - 50.0;
  const isFreqWarning = Math.abs(freqDiff) > 0.15;
  const isFreqCritical = Math.abs(freqDiff) > 0.4;

  // Live current flows across voltage levels
  const total11kVCurrentAmps = feeders
    .filter((f) => f.breakerState === 'CLOSED')
    .reduce((sum, f) => sum + f.currentAmps, 0);

  const est33kVCurrentAmps =
    metrics.busVoltage33kV > 0
      ? Math.round(
          (metrics.totalFeederLoadMW * 1000) /
            (Math.sqrt(3) * metrics.busVoltage33kV * (metrics.powerFactor || 0.96))
        )
      : 0;

  const est132kVCurrentAmps =
    metrics.incomingVoltage132kV > 0
      ? Math.round(
          (metrics.totalIncomingMW * 1000) /
            (Math.sqrt(3) * metrics.incomingVoltage132kV * (metrics.powerFactor || 0.96))
        )
      : 0;

  // Transformer thermal readings
  const tx1 = transformers[0];
  const tx2 = transformers[1];
  const maxWindingTemp = Math.max(...transformers.map((t) => t.windingTempC));
  const maxOilTemp = Math.max(...transformers.map((t) => t.oilTempC));

  // Frequency meter pointer position (49.00 Hz to 51.00 Hz range mapped 0% to 100%)
  const freqGaugePct = Math.min(100, Math.max(0, ((metrics.frequencyHz - 49.0) / 2.0) * 100));

  return (
    <section className="bg-slate-900/70 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3.5 font-mono shadow-sm">
      {/* Main Section Heading */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-amber-950/70 border border-amber-700/70 text-amber-400">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-amber-400">
              132/33KV SUBSTATION
            </h2>
            <p className="text-[10px] text-slate-400">
              System Parameters — Voltage, Current Flows, Temperature & Frequency Meter
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          <button
            onClick={openParamsModal}
            className="px-2.5 py-0.5 rounded bg-sky-950/90 hover:bg-sky-900 border border-sky-700 text-sky-300 font-bold uppercase transition flex items-center gap-1 cursor-pointer"
          >
            <Sliders className="w-3 h-3" />
            <span>Edit Parameters</span>
          </button>
          <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
            LOAD: <strong className="text-sky-400">{metrics.totalFeederLoadMW} MW</strong> / {metrics.totalCapacityMW} MW
          </span>
          <button
            onClick={openStatusModal}
            className={`px-2 py-0.5 rounded border font-bold uppercase transition cursor-pointer ${
              metrics.gridStatus === 'NORMAL'
                ? 'bg-emerald-950/80 border-emerald-700 text-emerald-400'
                : metrics.gridStatus === 'ALERT'
                ? 'bg-amber-950/80 border-amber-700 text-amber-300'
                : 'bg-rose-950/90 border-rose-700 text-rose-300 animate-pulse'
            }`}
          >
            {metrics.gridStatus}
          </button>
        </div>
      </div>

      {/* Primary System Parameters Grid under 132/33KV SUBSTATION: Voltage, Current Flows, Temperature, Frequency Meter */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. VOLTAGE */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sky-400" /> Voltage
            </span>
            <span className="text-[10px] text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-800">
              BUSBARS
            </span>
          </div>

          <div className="my-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">132kV Incoming:</span>
              <span className="font-extrabold text-sky-400">{metrics.incomingVoltage132kV} kV</span>
            </div>
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">33kV Main Bus:</span>
              <span className="font-extrabold text-amber-400">{metrics.busVoltage33kV} kV</span>
            </div>
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">11kV Bus (A / B):</span>
              <span className="font-extrabold text-purple-400">
                {metrics.busVoltage11kVA} / {metrics.busVoltage11kVB} kV
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] pt-2 border-t border-slate-800/80 text-slate-400">
            <span>DC Aux: {metrics.stationBatteryVoltDC}V DC</span>
            <span className="text-slate-300">PF: {metrics.powerFactor}</span>
          </div>
        </div>

        {/* 2. CURRENT FLOWS */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-amber-400" /> Current Flows
            </span>
            <span className="text-[10px] bg-slate-900 text-sky-300 px-1.5 py-0.5 rounded border border-slate-800">
              LIVE AMPS
            </span>
          </div>

          <div className="my-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">132kV Incomer:</span>
              <span className="font-extrabold text-sky-300">{est132kVCurrentAmps} A</span>
            </div>
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">33kV Bus Tie:</span>
              <span className="font-extrabold text-amber-300">{est33kVCurrentAmps} A</span>
            </div>
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">11kV Feeders (Σ):</span>
              <span className="font-extrabold text-emerald-400">{total11kVCurrentAmps.toLocaleString()} A</span>
            </div>
          </div>

          <div className="space-y-1 pt-1.5 border-t border-slate-800/80">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>{metrics.totalIncomingMW} MW In / {metrics.totalFeederLoadMW} MW Out</span>
              <span className="text-emerald-400">{loadRatioPct.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  loadRatioPct > 90 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, loadRatioPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 3. TEMPERATURE */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Thermometer className="w-3.5 h-3.5 text-rose-400" /> Temperature
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded border font-bold ${
                maxWindingTemp > 90
                  ? 'bg-rose-950 text-rose-300 border-rose-700 animate-pulse'
                  : maxWindingTemp > 80
                  ? 'bg-amber-950 text-amber-300 border-amber-700'
                  : 'bg-emerald-950 text-emerald-400 border-emerald-800'
              }`}
            >
              {maxWindingTemp > 90 ? 'HIGH TEMP' : 'THERMAL OK'}
            </span>
          </div>

          <div className="my-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">Ambient Switchyard:</span>
              <span className="font-extrabold text-slate-100">{metrics.ambientTempC} °C</span>
            </div>
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">T1A Oil / Winding:</span>
              <span
                className={`font-extrabold ${
                  (tx1?.windingTempC || 0) > 85 ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {tx1?.oilTempC ?? '--'}°C / {tx1?.windingTempC ?? '--'}°C
              </span>
            </div>
            <div className="flex justify-between items-center p-1.5 rounded bg-slate-900/90 border border-slate-800/80">
              <span className="text-slate-400">T2A Oil / Winding:</span>
              <span
                className={`font-extrabold ${
                  (tx2?.windingTempC || 0) > 85 ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                {tx2?.oilTempC ?? '--'}°C / {tx2?.windingTempC ?? '--'}°C
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] pt-2 border-t border-slate-800/80 text-slate-400">
            <span>Peak Oil: {maxOilTemp.toFixed(1)}°C</span>
            <span>Peak Wdg: {maxWindingTemp.toFixed(1)}°C</span>
          </div>
        </div>

        {/* 4. FREQUENCY METER */}
        <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Frequency Meter
            </span>
            <span className="text-[10px] text-slate-400">50.00 Hz Nom</span>
          </div>

          <div className="my-2 text-center space-y-2">
            <div className="flex items-baseline justify-center gap-1.5">
              <span
                className={`text-2xl sm:text-3xl font-black tracking-tight ${
                  isFreqCritical
                    ? 'text-rose-400 animate-pulse'
                    : isFreqWarning
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {metrics.frequencyHz.toFixed(2)}
              </span>
              <span className="text-xs font-bold text-slate-400">Hz</span>
            </div>

            {/* Digital Frequency Meter Scale (49.0 - 51.0 Hz) */}
            <div className="space-y-1">
              <div className="relative h-2.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                {/* Nominal green zone 49.8 - 50.2 Hz (40% to 60%) */}
                <div
                  className="absolute top-0 bottom-0 bg-emerald-900/60"
                  style={{ left: '40%', width: '20%' }}
                />
                {/* Center 50.00 Hz marker */}
                <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-slate-400/70" />
                {/* Live frequency needle */}
                <div
                  className={`absolute top-0 bottom-0 w-1.5 -ml-0.75 rounded-full transition-all duration-300 ${
                    isFreqCritical
                      ? 'bg-rose-500'
                      : isFreqWarning
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ left: `${freqGaugePct}%` }}
                />
              </div>
              <div className="flex justify-between text-[9px] text-slate-500">
                <span>49.0</span>
                <span className="text-emerald-400 font-bold">50.0 Hz</span>
                <span>51.0</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="bg-slate-900 p-1 rounded border border-slate-800 text-slate-300">
                RoCoF: <strong className="text-sky-400">{metrics.rocofHzPerSec}</strong> Hz/s
              </div>
              <div className="bg-slate-900 p-1 rounded border border-slate-800 text-slate-300">
                SF6: <strong className="text-sky-400">{metrics.sf6GasPressureBar} bar</strong>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-400 flex justify-between">
            <span>Band: 49.80–50.20 Hz</span>
            <span className={isFreqWarning ? 'text-amber-400 font-bold' : 'text-emerald-400'}>
              {isFreqCritical ? 'EXCURSION' : isFreqWarning ? 'DRIFT' : 'SYNC OK'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Compact Outage & Quick Dispatch Bar inside 132/33KV SUBSTATION */}
      <div
        className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-3 ${
          metrics.outageCount > 0
            ? 'bg-rose-950/40 border-rose-800/80'
            : 'bg-slate-950/70 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2.5 text-xs">
          <ShieldAlert
            className={`w-4 h-4 shrink-0 ${
              metrics.outageCount > 0 ? 'text-rose-400 animate-pulse' : 'text-emerald-400'
            }`}
          />
          {metrics.outageCount > 0 ? (
            <span className="text-rose-200 font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              {metrics.outageCount} x 11kV Receiving Feeder Outage Active
            </span>
          ) : (
            <span className="text-emerald-400 font-semibold">
              All 8 x 11kV Town Feeders Energized • Available Margin: +
              {(metrics.totalCapacityMW - metrics.totalFeederLoadMW).toFixed(1)} MW
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {metrics.outageCount > 0 ? (
            <button
              onClick={restoreAllFeeders}
              className="px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold uppercase transition"
            >
              Restore All 8 Feeders
            </button>
          ) : (
            <>
              <button
                onClick={() => emergencyShedFeeder('FDR-11K-01', 'UFLS Stage 1 Shed')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-700 text-slate-300 hover:text-rose-200 transition"
              >
                Shed Hadejia
              </button>
              <button
                onClick={() => emergencyShedFeeder('FDR-11K-02', 'UFLS Stage 2 Shed')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-950/70 border border-slate-700 hover:border-rose-700 text-slate-300 hover:text-rose-200 transition"
              >
                Shed K/Hausa
              </button>
            </>
          )}
          <button
            onClick={openStatusModal}
            className="text-amber-400 hover:text-amber-300 font-bold underline cursor-pointer px-1"
          >
            Diagnostics ({metrics.outageCount})
          </button>
          {onNavigateToAlerts && (
            <button
              onClick={onNavigateToAlerts}
              className="text-sky-400 hover:text-sky-300 underline cursor-pointer px-1"
            >
              Alarm Log ({metrics.criticalAlertCount})
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
