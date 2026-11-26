import React, { useState, useEffect } from 'react';
import {
  Zap,
  Save,
  X,
  Hospital,
  Sliders,
  Users,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { FeederLine } from '../types/dispatch';
import { useDispatch } from '../context/DispatchContext';

interface EditFeederModalProps {
  feeder: FeederLine | null;
  onClose: () => void;
}

export const EditFeederModal: React.FC<EditFeederModalProps> = ({ feeder, onClose }) => {
  const { updateFeeder, addLogEntry, activeOperator } = useDispatch();

  const [name, setName] = useState('');
  const [townName, setTownName] = useState('');
  const [ratedCapacityMW, setRatedCapacityMW] = useState<string>('5.0');
  const [overloadThresholdPct, setOverloadThresholdPct] = useState<string>('90');
  const [customersCount, setCustomersCount] = useState<string>('40000');
  const [isCriticalCustomer, setIsCriticalCustomer] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (feeder) {
      setName(feeder.name);
      setTownName(feeder.townName);
      setRatedCapacityMW(String(feeder.ratedCapacityMW));
      setOverloadThresholdPct(String(feeder.overloadThresholdPct));
      setCustomersCount(String(feeder.customersCount));
      setIsCriticalCustomer(feeder.isCriticalCustomer);
      setSavedNotice(false);
    }
  }, [feeder]);

  if (!feeder) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCap = Math.max(0.5, Number(ratedCapacityMW) || feeder.ratedCapacityMW);
    const parsedThreshold = Math.min(100, Math.max(50, Number(overloadThresholdPct) || feeder.overloadThresholdPct));
    const parsedCustomers = Math.max(0, Math.round(Number(customersCount) || feeder.customersCount));

    updateFeeder(feeder.id, {
      name: name.trim() || feeder.name,
      townName: townName.trim() || feeder.townName,
      ratedCapacityMW: parsedCap,
      overloadThresholdPct: parsedThreshold,
      customersCount: parsedCustomers,
      isCriticalCustomer,
    });

    addLogEntry(
      'PARAM_CHANGE',
      '11kV Feeder Configuration Updated',
      name.trim() || feeder.name,
      `Operator ${activeOperator.name} updated feeder settings: Town=${townName.trim()}, Capacity=${parsedCap}MW, Threshold=${parsedThreshold}%, Priority=${isCriticalCustomer ? 'YES' : 'NO'}.`
    );

    setSavedNotice(true);
    setTimeout(() => {
      onClose();
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 font-mono animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-5 shadow-2xl text-slate-100 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-sky-950 border border-sky-800 text-sky-400">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-100">
                Edit Feeder Parameters
              </h3>
              <p className="text-[11px] text-slate-400">
                {feeder.id} • 11kV Outgoing Bay Configuration
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div>
            <label className="block text-[11px] text-slate-300 font-semibold mb-1">
              Feeder Designation / Label
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 font-bold focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 font-semibold mb-1 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-sky-400" /> Town / Area
              </label>
              <input
                type="text"
                value={townName}
                onChange={(e) => setTownName(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 font-semibold mb-1 flex items-center gap-1">
                <Users className="w-3 h-3 text-amber-400" /> Customers Served
              </label>
              <input
                type="number"
                min={0}
                value={customersCount}
                onChange={(e) => setCustomersCount(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-300 font-semibold mb-1 flex items-center gap-1">
                <Zap className="w-3 h-3 text-emerald-400" /> Rated Capacity (MW)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="30"
                value={ratedCapacityMW}
                onChange={(e) => setRatedCapacityMW(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 font-semibold mb-1 flex items-center gap-1">
                <Sliders className="w-3 h-3 text-rose-400" /> Overload Alert (%)
              </label>
              <input
                type="number"
                min="50"
                max="100"
                value={overloadThresholdPct}
                onChange={(e) => setOverloadThresholdPct(e.target.value)}
                required
                className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
              />
            </div>
          </div>

          <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer hover:border-amber-700/80 transition">
            <div className="flex items-center gap-2">
              <Hospital className="w-4 h-4 text-amber-400" />
              <div>
                <div className="font-bold text-slate-200">Priority Critical Feeder</div>
                <div className="text-[10px] text-slate-400">Hospital, Waterworks, or Essential Load</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={isCriticalCustomer}
              onChange={(e) => setIsCriticalCustomer(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
          </label>

          {savedNotice && (
            <div className="p-2 rounded bg-emerald-950/90 border border-emerald-700 text-emerald-300 text-xs flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Feeder settings saved!</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold uppercase text-[11px] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold uppercase text-[11px] flex items-center gap-1.5 shadow transition"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Feeder</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
