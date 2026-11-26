import React, { useState, useEffect } from 'react';
import {
  X,
  RefreshCw,
  AlertTriangle,
  Zap,
  CheckCircle2,
  Sliders,
  Thermometer,
  Gauge,
} from 'lucide-react';
import { TransformerUnit } from '../types/dispatch';
import { useDispatch } from '../context/DispatchContext';

interface ReplaceTransformerModalProps {
  transformer: TransformerUnit | null;
  onClose: () => void;
}

interface PresetSpec {
  label: string;
  tag: string;
  name: string;
  designation: string;
  ratingMVA: number;
  highKV: number;
  lowKV: number;
  tapMin: number;
  tapMax: number;
  tapPosition: number;
  sf6GasPressureBar: number;
}

export const ReplaceTransformerModal: React.FC<ReplaceTransformerModalProps> = ({
  transformer,
  onClose,
}) => {
  const { replaceTransformer } = useDispatch();

  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [ratingMVA, setRatingMVA] = useState(60);
  const [highKV, setHighKV] = useState(132);
  const [lowKV, setLowKV] = useState(33);
  const [activeMW, setActiveMW] = useState(15);
  const [tapMin, setTapMin] = useState(1);
  const [tapMax, setTapMax] = useState(17);
  const [tapPosition, setTapPosition] = useState(9);
  const [sf6GasPressureBar, setSf6GasPressureBar] = useState(6.2);
  const [oilTempC, setOilTempC] = useState(48.0);
  const [windingTempC, setWindingTempC] = useState(54.0);
  const [reason, setReason] = useState('Fault Replacement / Consumption Upgrade');

  useEffect(() => {
    if (transformer) {
      setName(transformer.name);
      setDesignation(transformer.designation);
      setRatingMVA(transformer.ratingMVA);
      setHighKV(transformer.highKV);
      setLowKV(transformer.lowKV);
      setActiveMW(transformer.activeMW);
      setTapMin(transformer.tapMin);
      setTapMax(transformer.tapMax);
      setTapPosition(transformer.tapPosition);
      setSf6GasPressureBar(transformer.sf6GasPressureBar);
      setOilTempC(48.0);
      setWindingTempC(54.0);
      setReason(
        transformer.status !== 'NORMAL' || transformer.windingTempC > 85
          ? 'Emergency Fault Replacement (Thermal / Winding Fault)'
          : 'Consumption Capacity Upgrade'
      );
    }
  }, [transformer]);

  if (!transformer) return null;

  const isPowerTx = transformer.highKV >= 100;
  const unitCode = transformer.id.includes('T1')
    ? 'T1A'
    : transformer.id.includes('T2')
    ? 'T2A'
    : transformer.id.includes('TR1')
    ? 'TR-1'
    : 'TR-2';

  const presets: PresetSpec[] = isPowerTx
    ? [
        {
          label: 'Spare 60 MVA (Standard)',
          tag: 'LIKE-FOR-LIKE',
          name: `Power Transformer ${unitCode} Spare (60 MVA)`,
          designation: '132/33kV Power Transformer (Spare)',
          ratingMVA: 60,
          highKV: 132,
          lowKV: 33,
          tapMin: 1,
          tapMax: 17,
          tapPosition: 9,
          sf6GasPressureBar: 6.4,
        },
        {
          label: 'Upgrade 100 MVA (High Demand)',
          tag: '+67% CAPACITY',
          name: `Power Transformer ${unitCode} Heavy (100 MVA)`,
          designation: '132/33kV High-Capacity Power Transformer',
          ratingMVA: 100,
          highKV: 132,
          lowKV: 33,
          tapMin: 1,
          tapMax: 21,
          tapPosition: 11,
          sf6GasPressureBar: 6.5,
        },
        {
          label: 'Upgrade 150 MVA (Grid Expansion)',
          tag: 'MAX CAPACITY',
          name: `Power Transformer ${unitCode} Ultra (150 MVA)`,
          designation: '132/33kV Grid Expansion Transformer',
          ratingMVA: 150,
          highKV: 132,
          lowKV: 33,
          tapMin: 1,
          tapMax: 21,
          tapPosition: 11,
          sf6GasPressureBar: 6.6,
        },
      ]
    : [
        {
          label: 'Spare 15 MVA (Standard)',
          tag: 'LIKE-FOR-LIKE',
          name: `Injection Transformer ${unitCode} Spare (15 MVA)`,
          designation: `33/11kV Step-down to 11kV Bus ${unitCode === 'TR-1' ? 'A' : 'B'}`,
          ratingMVA: 15,
          highKV: 33,
          lowKV: 11,
          tapMin: 1,
          tapMax: 9,
          tapPosition: 5,
          sf6GasPressureBar: 6.3,
        },
        {
          label: 'Upgrade 25 MVA (Town Growth)',
          tag: '+67% CAPACITY',
          name: `Injection Transformer ${unitCode} (25 MVA)`,
          designation: `33/11kV High-Consumption Bus ${unitCode === 'TR-1' ? 'A' : 'B'}`,
          ratingMVA: 25,
          highKV: 33,
          lowKV: 11,
          tapMin: 1,
          tapMax: 13,
          tapPosition: 7,
          sf6GasPressureBar: 6.4,
        },
        {
          label: 'Upgrade 30 MVA (Peak Surge)',
          tag: 'DOUBLE MVA',
          name: `Injection Transformer ${unitCode} Heavy (30 MVA)`,
          designation: `33/11kV Heavy-Duty Injection Bus ${unitCode === 'TR-1' ? 'A' : 'B'}`,
          ratingMVA: 30,
          highKV: 33,
          lowKV: 11,
          tapMin: 1,
          tapMax: 17,
          tapPosition: 9,
          sf6GasPressureBar: 6.5,
        },
      ];

  const applyPreset = (p: PresetSpec) => {
    setName(p.name);
    setDesignation(p.designation);
    setRatingMVA(p.ratingMVA);
    setHighKV(p.highKV);
    setLowKV(p.lowKV);
    setTapMin(p.tapMin);
    setTapMax(p.tapMax);
    setTapPosition(p.tapPosition);
    setSf6GasPressureBar(p.sf6GasPressureBar);
    setOilTempC(46.5);
    setWindingTempC(52.0);
  };

  const projectedLoadPct =
    ratingMVA > 0 ? Math.min(150, Math.round((activeMW / ratingMVA) * 100)) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    replaceTransformer(
      transformer.id,
      {
        name: name.trim() || transformer.name,
        designation: designation.trim() || transformer.designation,
        ratingMVA: Number(ratingMVA),
        highKV: Number(highKV),
        lowKV: Number(lowKV),
        activeMW: Number(activeMW),
        tapMin: Number(tapMin),
        tapMax: Number(tapMax),
        tapPosition: Math.max(Number(tapMin), Math.min(Number(tapMax), Number(tapPosition))),
        sf6GasPressureBar: Number(sf6GasPressureBar),
        oilTempC: Number(oilTempC),
        windingTempC: Number(windingTempC),
        coolingFansAuto: true,
        coolingFansRunning: false,
      },
      reason.trim() || 'Transformer Replacement / Upgrade'
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 overflow-y-auto font-mono"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl text-slate-100 space-y-4 my-6"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-950/80 border border-amber-700 text-amber-400">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                Replace / Upgrade Substation Transformer
              </h3>
              <p className="text-[11px] text-slate-400">
                Swap faulted unit or upgrade MVA capacity for FutureX consumption demand ({transformer.id})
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

        {/* Outgoing Unit Status Banner */}
        <div
          className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
            transformer.status !== 'NORMAL' || transformer.windingTempC > 85
              ? 'bg-rose-950/40 border-rose-800 text-rose-200'
              : 'bg-slate-950 border-slate-800 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {transformer.status !== 'NORMAL' ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <div>
              <div className="font-bold text-white">Current Unit: {transformer.name}</div>
              <div className="text-[10px] text-slate-400">
                Load: {transformer.activeMW} MW ({transformer.loadPct}%) • Winding: {transformer.windingTempC}°C • Status:{' '}
                <strong className={transformer.status === 'NORMAL' ? 'text-emerald-400' : 'text-rose-400'}>
                  {transformer.status}
                </strong>
              </div>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block">PROJECTED NEW LOADING</span>
            <span
              className={`text-sm font-extrabold ${
                projectedLoadPct > 85
                  ? 'text-rose-400'
                  : projectedLoadPct > 70
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {projectedLoadPct}% ({ratingMVA} MVA)
            </span>
          </div>
        </div>

        {/* Quick Replacement / Upgrade Presets */}
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
            1. Quick Spare / Capacity Upgrade Units
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {presets.map((preset) => {
              const selected = ratingMVA === preset.ratingMVA && name === preset.name;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    selected
                      ? 'bg-sky-950/70 border-sky-500 text-white'
                      : 'bg-slate-950/90 border-slate-800 hover:border-slate-600 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800 font-bold">
                      {preset.tag}
                    </span>
                    {selected && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />}
                  </div>
                  <div className="text-xs font-bold text-slate-100">{preset.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {preset.highKV}/{preset.lowKV} kV • {preset.tapMax} Taps
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Replacement Specifications */}
        <div className="space-y-3 bg-slate-950/80 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-sky-400" />
            <span>2. Replacement Unit Nameplate & Commissioning Specs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Unit Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Designation / Bus Assignment</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 focus:border-sky-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Rating (MVA)</label>
              <input
                type="number"
                min={1}
                step={1}
                value={ratingMVA}
                onChange={(e) => setRatingMVA(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-amber-300 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Primary (kV)</label>
              <input
                type="number"
                min={1}
                step={0.1}
                value={highKV}
                onChange={(e) => setHighKV(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sky-300 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Secondary (kV)</label>
              <input
                type="number"
                min={1}
                step={0.1}
                value={lowKV}
                onChange={(e) => setLowKV(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-purple-300 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Active Load (MW)</label>
              <input
                type="number"
                min={0}
                step={0.1}
                value={activeMW}
                onChange={(e) => setActiveMW(Number(e.target.value))}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-emerald-300 font-bold focus:border-sky-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 text-[10px] mb-1 flex items-center gap-1">
                <Thermometer className="w-3 h-3 text-amber-400" /> Oil (°C)
              </label>
              <input
                type="number"
                step="0.1"
                value={oilTempC}
                onChange={(e) => setOilTempC(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1 flex items-center gap-1">
                <Thermometer className="w-3 h-3 text-rose-400" /> Winding (°C)
              </label>
              <input
                type="number"
                step="0.1"
                value={windingTempC}
                onChange={(e) => setWindingTempC(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1 flex items-center gap-1">
                <Gauge className="w-3 h-3 text-sky-400" /> SF6 (bar)
              </label>
              <input
                type="number"
                step="0.1"
                value={sf6GasPressureBar}
                onChange={(e) => setSf6GasPressureBar(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Tap Pos</label>
              <input
                type="number"
                min={tapMin}
                max={tapMax}
                value={tapPosition}
                onChange={(e) => setTapPosition(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-amber-300 font-bold"
              />
            </div>

            <div>
              <label className="block text-slate-400 text-[10px] mb-1">Max Taps</label>
              <input
                type="number"
                min={3}
                max={33}
                value={tapMax}
                onChange={(e) => setTapMax(Number(e.target.value))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block text-slate-400 text-[10px] mb-1">Replacement Reason / Work Order Note</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Winding fault on T1A, swapped with spare 100 MVA transformer for peak load"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-hidden"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-extrabold uppercase tracking-wider transition flex items-center gap-1.5 shadow"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Commission Replacement Unit</span>
          </button>
        </div>
      </form>
    </div>
  );
};
