import React, { useState, useEffect } from 'react';
import {
  X,
  Sliders,
  Zap,
  Thermometer,
  Activity,
  RotateCcw,
  Save,
  BatteryCharging,
  Gauge,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';

interface EditSubstationParamsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EditSubstationParamsModal: React.FC<EditSubstationParamsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    metrics,
    substationParams,
    transformers,
    updateSubstationParams,
    resetSubstationParams,
    updateTransformer,
  } = useDispatch();

  const [v132, setV132] = useState(metrics.incomingVoltage132kV);
  const [v33, setV33] = useState(metrics.busVoltage33kV);
  const [v11A, setV11A] = useState(metrics.busVoltage11kVA);
  const [v11B, setV11B] = useState(metrics.busVoltage11kVB);
  const [baseFreq, setBaseFreq] = useState(substationParams.baseFrequencyHz);
  const [ambientTemp, setAmbientTemp] = useState(substationParams.ambientTempC);
  const [batteryDC, setBatteryDC] = useState(substationParams.stationBatteryVoltDC);
  const [sf6Bar, setSf6Bar] = useState(substationParams.sf6GasPressureBar);
  const [useManualPF, setUseManualPF] = useState(substationParams.powerFactorOverride !== null);
  const [manualPF, setManualPF] = useState(substationParams.powerFactorOverride ?? metrics.powerFactor);
  const [txLossMW, setTxLossMW] = useState(substationParams.txLossMW);
  const [reason, setReason] = useState('Operator SCADA Calibration');

  // Transformer quick thermal/MW edits
  const [txEdits, setTxEdits] = useState<
    Record<string, { oilTempC: number; windingTempC: number; activeMW: number }>
  >({});

  useEffect(() => {
    if (isOpen) {
      setV132(metrics.incomingVoltage132kV);
      setV33(metrics.busVoltage33kV);
      setV11A(metrics.busVoltage11kVA);
      setV11B(metrics.busVoltage11kVB);
      setBaseFreq(substationParams.baseFrequencyHz);
      setAmbientTemp(substationParams.ambientTempC);
      setBatteryDC(substationParams.stationBatteryVoltDC);
      setSf6Bar(substationParams.sf6GasPressureBar);
      setUseManualPF(substationParams.powerFactorOverride !== null);
      setManualPF(substationParams.powerFactorOverride ?? metrics.powerFactor);
      setTxLossMW(substationParams.txLossMW);
      setReason('Operator SCADA Calibration');

      const map: Record<string, { oilTempC: number; windingTempC: number; activeMW: number }> = {};
      transformers.forEach((t) => {
        map[t.id] = {
          oilTempC: t.oilTempC,
          windingTempC: t.windingTempC,
          activeMW: t.activeMW,
        };
      });
      setTxEdits(map);
    }
  }, [isOpen, metrics, substationParams, transformers]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    // Compute exact offsets from tap-derived base voltages so the user's edited kV displays cleanly
    const tx0 = transformers[0];
    const tx2 = transformers[2];
    const tx3 = transformers[3];
    const tx0NomTap = Math.max(1, Math.round((tx0.tapMin + tx0.tapMax) / 2));
    const tx2NomTap = Math.max(1, Math.round((tx2.tapMin + tx2.tapMax) / 2));
    const tx3NomTap = Math.max(1, Math.round((tx3.tapMin + tx3.tapMax) / 2));

    const base33 = (Number(v132) / 4.0) * (tx0.tapPosition / tx0NomTap);
    const offset33 = Number((Number(v33) - base33).toFixed(3));

    const target33 = Number(v33);
    const base11A = (target33 / 3.0) * (tx2.tapPosition / tx2NomTap);
    const base11B = (target33 / 3.0) * (tx3.tapPosition / tx3NomTap);
    const offset11A = Number((Number(v11A) - base11A).toFixed(3));
    const offset11B = Number((Number(v11B) - base11B).toFixed(3));

    updateSubstationParams(
      {
        incomingVoltage132kV: Number(v132),
        busVoltage33kVOffset: offset33,
        busVoltage11kVAOffset: offset11A,
        busVoltage11kVBOffset: offset11B,
        baseFrequencyHz: Number(baseFreq),
        ambientTempC: Number(ambientTemp),
        stationBatteryVoltDC: Number(batteryDC),
        sf6GasPressureBar: Number(sf6Bar),
        powerFactorOverride: useManualPF ? Number(manualPF) : null,
        txLossMW: Number(txLossMW),
      },
      reason.trim() || 'Operator SCADA Calibration'
    );

    // Apply transformer thermal / active MW edits if changed
    transformers.forEach((t) => {
      const edited = txEdits[t.id];
      if (!edited) return;
      if (
        edited.oilTempC !== t.oilTempC ||
        edited.windingTempC !== t.windingTempC ||
        edited.activeMW !== t.activeMW
      ) {
        updateTransformer(t.id, {
          oilTempC: Number(edited.oilTempC),
          windingTempC: Number(edited.windingTempC),
          activeMW: Number(edited.activeMW),
        });
      }
    });

    onClose();
  };

  const handleReset = () => {
    resetSubstationParams();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto font-mono"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl text-slate-100 space-y-4 my-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-950 border border-sky-800 text-sky-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Edit FutureX Substation Electrical Parameters
              </h3>
              <p className="text-[11px] text-slate-400">
                Calibrate live bus voltages, frequency, auxiliaries, power factor, and transformer telemetry
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section 1: Busbar Voltages */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            <span>1. Busbar Voltages (132kV / 33kV / 11kV)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 text-[10px] mb-1">132kV Incoming (kV)</label>
              <input
                type="number"
                step="0.1"
                value={v132}
                onChange={(e) => {
                  const next132 = Number(e.target.value);
                  setV132(next132);
                }}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sky-400 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">33kV Main Bus (kV)</label>
              <input
                type="number"
                step="0.01"
                value={v33}
                onChange={(e) => setV33(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-amber-400 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">11kV Bus A (kV)</label>
              <input
                type="number"
                step="0.01"
                value={v11A}
                onChange={(e) => setV11A(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-purple-400 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">11kV Bus B (kV)</label>
              <input
                type="number"
                step="0.01"
                value={v11B}
                onChange={(e) => setV11B(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-purple-400 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Frequency, Power Factor & Station Auxiliaries */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" />
            <span>2. Frequency, Power Factor & Switchyard Auxiliaries</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Base Frequency (Hz)</label>
              <input
                type="number"
                step="0.01"
                min={45}
                max={55}
                value={baseFreq}
                onChange={(e) => setBaseFreq(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-emerald-400 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1 flex items-center gap-1">
                <Thermometer className="w-3 h-3 text-amber-400" /> Ambient Temp (°C)
              </label>
              <input
                type="number"
                step="0.1"
                value={ambientTemp}
                onChange={(e) => setAmbientTemp(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1 flex items-center gap-1">
                <BatteryCharging className="w-3 h-3 text-emerald-400" /> 110V DC Battery (V)
              </label>
              <input
                type="number"
                step="0.1"
                value={batteryDC}
                onChange={(e) => setBatteryDC(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-emerald-300 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1 flex items-center gap-1">
                <Gauge className="w-3 h-3 text-sky-400" /> SF6 Gas Pressure (bar)
              </label>
              <input
                type="number"
                step="0.1"
                value={sf6Bar}
                onChange={(e) => setSf6Bar(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sky-300 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Tx Losses (MW)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={txLossMW}
                onChange={(e) => setTxLossMW(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-400 text-[10px]">Power Factor</label>
                <label className="flex items-center gap-1 text-[10px] text-sky-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useManualPF}
                    onChange={(e) => setUseManualPF(e.target.checked)}
                    className="rounded border-slate-700"
                  />
                  Manual
                </label>
              </div>
              <input
                type="number"
                step="0.001"
                min={0.5}
                max={1.0}
                disabled={!useManualPF}
                value={manualPF}
                onChange={(e) => setManualPF(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 font-bold disabled:opacity-40"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Transformer Thermal & Load Quick Edit */}
        <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Thermometer className="w-3.5 h-3.5" />
            <span>3. Transformer Thermal & Load Calibration</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {transformers.map((t) => {
              const edit = txEdits[t.id] || {
                oilTempC: t.oilTempC,
                windingTempC: t.windingTempC,
                activeMW: t.activeMW,
              };
              return (
                <div key={t.id} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200 truncate text-[11px]">{t.name}</span>
                    <span className="text-[10px] text-slate-400">{t.ratingMVA} MVA</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[9px] text-slate-400">Load (MW)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={edit.activeMW}
                        onChange={(e) =>
                          setTxEdits((prev) => ({
                            ...prev,
                            [t.id]: { ...edit, activeMW: Number(e.target.value) },
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-sky-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-400">Oil (°C)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={edit.oilTempC}
                        onChange={(e) =>
                          setTxEdits((prev) => ({
                            ...prev,
                            [t.id]: { ...edit, oilTempC: Number(e.target.value) },
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-amber-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-400">Wdg (°C)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={edit.windingTempC}
                        onChange={(e) =>
                          setTxEdits((prev) => ({
                            ...prev,
                            [t.id]: { ...edit, windingTempC: Number(e.target.value) },
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-rose-300 font-bold"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Calibration Note */}
        <div className="text-xs">
          <label className="block text-slate-400 text-[10px] mb-1">Calibration / Dispatch Log Note</label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-hidden"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold transition flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Nominal</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold uppercase tracking-wider transition flex items-center gap-1.5 shadow"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Apply Electrical Parameters</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
