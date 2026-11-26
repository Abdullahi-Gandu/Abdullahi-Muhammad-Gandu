import React, { useState, useEffect, useMemo } from 'react';
import {
  KeyRound,
  Lock,
  Unlock,
  ShieldCheck,
  ShieldAlert,
  User,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Clock,
  BadgeCheck,
  RefreshCw,
  FileText,
  Zap,
  History,
  Activity,
  Sparkles,
  UserPlus,
  Search,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';
import { OperatorProfile } from '../types/dispatch';
import { QrOperatorAuthCard } from './QrOperatorAuthCard';

interface OperatorLoginDashboardProps {
  onOpenReport?: () => void;
  onOpenRoster?: () => void;
}

export const OperatorLoginDashboard: React.FC<OperatorLoginDashboardProps> = ({
  onOpenReport,
  onOpenRoster,
}) => {
  const {
    operators,
    activeOperator,
    isLoggedIn,
    currentSession,
    logs,
    hourlyLogs,
    loginOperator,
    logoutOperator,
    lockConsole,
    updateOperatorPin,
    addOperator,
  } = useDispatch();

  const [selectedOpId, setSelectedOpId] = useState<string>(activeOperator.id);
  const [nameInput, setNameInput] = useState<string>('');
  const [isNameFocused, setIsNameFocused] = useState<boolean>(false);
  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Change PIN form state
  const [oldPin, setOldPin] = useState<string>('');
  const [newPin, setNewPin] = useState<string>('');
  const [pinChangeMsg, setPinChangeMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    setSelectedOpId((prev) =>
      operators.some((op) => op.id === prev) ? prev : activeOperator.id
    );
  }, [operators, activeOperator.id]);

  const selectedOp = useMemo(
    () => operators.find((op) => op.id === selectedOpId) || activeOperator,
    [operators, selectedOpId, activeOperator]
  );

  // Current shift recommendation based on local hour
  const currentShiftLabel = useMemo(() => {
    const hr = new Date().getHours();
    if (hr >= 6 && hr < 14) return 'Morning Shift';
    if (hr >= 14 && hr < 22) return 'Afternoon Shift';
    return 'Night Shift';
  }, []);

  // Smart name suggestions filtered by typed name/badge/email
  const nameSuggestions = useMemo(() => {
    const q = nameInput.trim().toLowerCase();
    const list = q
      ? operators.filter(
          (op) =>
            op.name.toLowerCase().includes(q) ||
            op.id.toLowerCase().includes(q) ||
            (op.badgeNumber && op.badgeNumber.toLowerCase().includes(q)) ||
            op.role.toLowerCase().includes(q)
        )
      : operators;

    // Sort current-shift operators first
    return [...list].sort((a, b) => {
      const aMatch = a.shift.includes(currentShiftLabel) ? 0 : 1;
      const bMatch = b.shift.includes(currentShiftLabel) ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [operators, nameInput, currentShiftLabel]);

  const exactNameExists = useMemo(() => {
    const q = nameInput.trim().toLowerCase();
    if (!q) return true;
    return operators.some((op) => op.name.toLowerCase() === q);
  }, [operators, nameInput]);

  const handleSelectSuggestedOperator = (op: OperatorProfile) => {
    setSelectedOpId(op.id);
    setNameInput(op.name);
    setIsNameFocused(false);
    setPin('');
    setErrorMsg('');
  };

  const handleQuickRegisterAndAuthenticate = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    const assignedPin = pin.trim().length >= 4 ? pin.trim() : '1234';
    const colors = ['bg-sky-600', 'bg-emerald-600', 'bg-amber-600', 'bg-purple-600'];
    const newId = `FX-OP-${String(operators.length + 1).padStart(2, '0')}`;
    const newOp: OperatorProfile = {
      id: newId,
      name: trimmed,
      role: 'Duty System Operator',
      shift:
        currentShiftLabel === 'Morning Shift'
          ? 'Morning Shift (06:00 - 14:00)'
          : currentShiftLabel === 'Afternoon Shift'
          ? 'Afternoon Shift (14:00 - 22:00)'
          : 'Night Shift (22:00 - 06:00)',
      avatarColor: colors[operators.length % colors.length],
      pin: assignedPin,
      badgeNumber: `TCN-FX-${7000 + (operators.length + 1) * 20}`,
      lastLogin: 'Just now',
    };
    addOperator(newOp);
    setSelectedOpId(newId);
    setIsNameFocused(false);
    setSuccessMsg(
      `Registered & authenticated as ${trimmed} (${newId}). Default PIN: ${assignedPin}.`
    );
    setPin('');
    setTimeout(() => setSuccessMsg(''), 4000);
  };

  const handleKeypadPress = (val: string) => {
    if (pin.length < 8) {
      setPin((prev) => prev + val);
      setErrorMsg('');
    }
  };

  const handleKeypadBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleKeypadClear = () => {
    setPin('');
    setErrorMsg('');
  };

  const handleLoginSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pin.trim()) {
      setErrorMsg('Please enter your security PIN to authenticate.');
      return;
    }

    const result = loginOperator(selectedOpId, pin.trim());
    if (result.success) {
      setSuccessMsg(`Authenticated as ${selectedOp.name} (${selectedOp.id}). Terminal unlocked.`);
      setErrorMsg('');
      setPin('');
      setTimeout(() => setSuccessMsg(''), 3500);
    } else {
      setErrorMsg(result.error || 'Incorrect security PIN. Authorization denied.');
      setPin('');
    }
  };

  const handleQuickPreset = (op: OperatorProfile) => {
    setSelectedOpId(op.id);
    setNameInput(op.name);
    setPin(op.pin);
    setErrorMsg('');
  };

  const handlePinUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateOperatorPin(selectedOp.id, oldPin.trim(), newPin.trim());
    if (res.success) {
      setPinChangeMsg({
        type: 'ok',
        text: `PIN updated for ${selectedOp.name} (${selectedOp.id}).`,
      });
      setOldPin('');
      setNewPin('');
    } else {
      setPinChangeMsg({
        type: 'err',
        text: res.error || 'Failed to update PIN.',
      });
    }
    setTimeout(() => setPinChangeMsg(null), 3500);
  };

  // Operator-specific activity stats
  const activeOpLogs = useMemo(
    () =>
      logs.filter(
        (l) => l.operatorId === activeOperator.id || l.operatorName === activeOperator.name
      ),
    [logs, activeOperator]
  );

  const activeOpHourlyCount = useMemo(
    () =>
      hourlyLogs.filter(
        (h) => h.operatorId === activeOperator.id || h.operatorName === activeOperator.name
      ).length,
    [hourlyLogs, activeOperator]
  );

  const breakerOpsCount = useMemo(
    () =>
      activeOpLogs.filter(
        (l) =>
          l.category === 'PARAM_CHANGE' &&
          (l.action.includes('Breaker') || l.action.includes('Feeder'))
      ).length,
    [activeOpLogs]
  );

  // Security & Auth audit trail
  const securityLogs = useMemo(
    () =>
      logs.filter(
        (l) =>
          l.equipment === 'SCADA Security Gateway' ||
          l.action.toLowerCase().includes('login') ||
          l.action.toLowerCase().includes('lock') ||
          l.action.toLowerCase().includes('pin') ||
          l.action.toLowerCase().includes('handover')
      ),
    [logs]
  );

  return (
    <div className="space-y-4 font-mono">
      {/* Top Status & Quick Action Banner */}
      <div
        className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm ${
          isLoggedIn
            ? 'bg-slate-900/95 border-slate-800'
            : 'bg-amber-950/40 border-amber-700/80 ring-1 ring-amber-500/40'
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl border ${
              isLoggedIn
                ? 'bg-emerald-950/80 border-emerald-800 text-emerald-400'
                : 'bg-amber-950 border-amber-700 text-amber-400 animate-pulse'
            }`}
          >
            {isLoggedIn ? <ShieldCheck className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-100">
                Operator Authentication & Login Dashboard
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                  isLoggedIn
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                    : 'bg-amber-600 text-slate-950 border-amber-500 animate-pulse'
                }`}
              >
                {isLoggedIn ? 'AUTHENTICATED' : 'TERMINAL LOCKED'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Active Duty Operator:{' '}
              <strong className="text-white">{activeOperator.name}</strong> ({activeOperator.id} •{' '}
              {activeOperator.badgeNumber || 'TCN-FX-REG'}) • {activeOperator.shift}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenReport && (
            <button
              onClick={onOpenReport}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-bold uppercase flex items-center gap-1.5 transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Operator Report</span>
            </button>
          )}
          {onOpenRoster && (
            <button
              onClick={onOpenRoster}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold uppercase flex items-center gap-1.5 transition"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span>Manage Roster</span>
            </button>
          )}
          {isLoggedIn && (
            <>
              <button
                onClick={lockConsole}
                className="px-3 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900 border border-amber-700 text-amber-300 text-xs font-bold uppercase flex items-center gap-1.5 transition"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Terminal</span>
              </button>
              <button
                onClick={logoutOperator}
                className="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-300 text-xs font-bold uppercase flex items-center gap-1.5 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Off</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Session Telemetry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <BadgeCheck className="w-3.5 h-3.5 text-sky-400" /> Active Session ID
          </div>
          <div className="text-lg font-extrabold text-white mt-1">
            {currentSession?.sessionId || 'NONE'}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-500" />
            <span>
              Login: {currentSession?.loginTime || '--:--'} ({currentSession?.loginDate || 'Today'})
            </span>
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-emerald-400" /> Operator Actions
          </div>
          <div className="text-lg font-extrabold text-emerald-400 mt-1">
            {activeOpLogs.length}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Logged under {activeOperator.id}
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> Breaker Operations
          </div>
          <div className="text-lg font-extrabold text-amber-300 mt-1">
            {breakerOpsCount}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {activeOpHourlyCount} hourly logsheets saved
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-sky-400" /> Registered Operators
          </div>
          <div className="text-lg font-extrabold text-sky-300 mt-1">{operators.length}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Individual PINs active
          </div>
        </div>
      </div>

      {/* Main 2-Column Login & Security Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Interactive Operator Sign-In & PIN Pad */}
        <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-100">
                Operator Authentication & Name Suggestion Gate
              </h3>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-sky-950 border border-sky-800 text-sky-300 font-bold uppercase">
              AUTH GATE
            </span>
          </div>

          {/* Your Name Input with Smart Live Suggestions */}
          <div className="p-3 rounded-xl bg-slate-950/90 border border-sky-800/70 space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <label className="font-bold text-sky-300 uppercase flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>1. Your Name (With Smart Suggestions)</span>
              </label>
              <span className="text-[10px] text-emerald-400">
                Current Watch: {currentShiftLabel}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={nameInput}
                onFocus={() => setIsNameFocused(true)}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setIsNameFocused(true);
                }}
                placeholder="Type your name or badge ID (suggestions appear below)..."
                className="w-full bg-slate-900 border border-slate-700 focus:border-sky-500 rounded-lg pl-8 pr-16 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-hidden"
              />
              {nameInput && (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput('');
                    setIsNameFocused(true);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Clickable Name Suggestion Chips */}
            <div className="space-y-1.5">
              <div className="text-[10px] text-slate-400 uppercase font-semibold">
                Suggested Operator Names:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {nameSuggestions.map((op) => {
                  const isRecommendedShift = op.shift.includes(currentShiftLabel);
                  const isSelected = selectedOpId === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => handleSelectSuggestedOperator(op)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] transition flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-sky-600 border-sky-400 text-white font-bold shadow'
                          : 'bg-slate-900 border-slate-700 hover:border-sky-500 text-slate-200'
                      }`}
                    >
                      <span>{op.name}</span>
                      {isRecommendedShift && (
                        <span className="text-[9px] px-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold">
                          SHIFT MATCH
                        </span>
                      )}
                    </button>
                  );
                })}

                {nameInput.trim() && !exactNameExists && (
                  <button
                    type="button"
                    onClick={handleQuickRegisterAndAuthenticate}
                    className="px-2.5 py-1 rounded-lg border border-amber-600 bg-amber-950/70 hover:bg-amber-900 text-amber-200 text-[11px] font-bold flex items-center gap-1.5 transition"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-amber-400" />
                    <span>Authenticate & Enroll as "{nameInput.trim()}"</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Dropdown Matching Results when focused & typing */}
            {isNameFocused && nameInput.trim() && nameSuggestions.length > 0 && (
              <div className="border-t border-slate-800 pt-2 space-y-1">
                {nameSuggestions.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handleSelectSuggestedOperator(op)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-950/70 border border-slate-800 hover:border-sky-700 text-left flex items-center justify-between text-[11px] transition"
                  >
                    <div>
                      <span className="font-bold text-white">{op.name}</span>
                      <span className="text-slate-400 ml-2">
                        {op.role} • {op.badgeNumber || op.id}
                      </span>
                    </div>
                    <span className="text-[10px] text-sky-400 font-bold">Select →</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Operator Selection Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-300 uppercase">
                Registered Operator Profiles
              </span>
              <span className="text-slate-400">{operators.length} authorized personnel</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {operators.map((op) => {
                const isSelected = selectedOpId === op.id;
                const isActive = activeOperator.id === op.id && isLoggedIn;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handleSelectSuggestedOperator(op)}
                    className={`p-3 rounded-xl border text-left transition flex items-center gap-3 ${
                      isSelected
                        ? 'bg-sky-950/75 border-sky-500 ring-1 ring-sky-500/50 shadow'
                        : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-lg ${
                        op.avatarColor || 'bg-sky-600'
                      } flex items-center justify-center text-white font-black text-xs uppercase shrink-0`}
                    >
                      {op.name.slice(0, 2)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-100 truncate">
                          {op.name}
                        </span>
                        {isActive ? (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold uppercase shrink-0">
                            ON DUTY
                          </span>
                        ) : (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-900 text-slate-400 border border-slate-700 shrink-0">
                            {op.id}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {op.role}
                      </div>
                      <div className="text-[9px] text-slate-500 truncate mt-0.5">
                        Badge: {op.badgeNumber || 'TCN-FX'} • Last: {op.lastLogin || 'Never'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PIN Form & Keypad */}
          <form onSubmit={handleLoginSubmit} className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-300 uppercase flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                <span>2. Enter Security PIN for {selectedOp.name}</span>
              </label>
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="text-[10px] text-slate-400 hover:text-slate-200 flex items-center gap-1"
              >
                {showPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showPin ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <input
              type={showPin ? 'text' : 'password'}
              maxLength={8}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setErrorMsg('');
              }}
              placeholder="Enter 4-digit PIN..."
              className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 focus:ring-1 focus:ring-amber-400 rounded-xl px-4 py-2.5 text-center text-xl font-bold tracking-widest text-slate-100 placeholder:text-slate-600 focus:outline-hidden"
            />

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-700 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleKeypadPress(num)}
                  className="py-2.5 bg-slate-950 hover:bg-slate-800 active:bg-sky-900 border border-slate-800 hover:border-slate-600 rounded-lg text-sm font-bold text-slate-100 transition"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={handleKeypadClear}
                className="py-2.5 bg-slate-950 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-800 rounded-lg text-xs font-bold text-rose-400 transition"
              >
                CLEAR
              </button>
              <button
                type="button"
                onClick={() => handleKeypadPress('0')}
                className="py-2.5 bg-slate-950 hover:bg-slate-800 active:bg-sky-900 border border-slate-800 hover:border-slate-600 rounded-lg text-sm font-bold text-slate-100 transition"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleKeypadBackspace}
                className="py-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 rounded-lg text-xs font-bold text-slate-300 transition"
              >
                ⌫ DEL
              </button>
            </div>

            {/* Quick Credential Assist */}
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] space-y-1.5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-semibold text-slate-300 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" /> Quick Passcode Autofill:
                </span>
                <span className="text-slate-500">Click to select & fill</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {operators.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handleQuickPreset(op)}
                    className={`px-2 py-1 rounded border text-[10px] transition flex items-center gap-1 ${
                      selectedOpId === op.id
                        ? 'bg-sky-950 border-sky-700 text-sky-300 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>{op.name.split(' ')[0]}:</span>
                    <span className="font-bold text-amber-300">{op.pin}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>Authorize & Sign In as {selectedOp.name}</span>
            </button>
          </form>
        </div>

        {/* Right: Mobile QR Code Generator, PIN Management & Security Audit History */}
        <div className="lg:col-span-5 space-y-4">
          <QrOperatorAuthCard
            suggestedOperatorId={selectedOpId}
            onAuthenticated={(_opId, opName) => {
              setSuccessMsg(`Mobile QR Verified! Authenticated & unlocked as ${opName}.`);
              setTimeout(() => setSuccessMsg(''), 4500);
            }}
          />

          {/* Update Operator Security PIN */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-sky-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
                  Change Security PIN ({selectedOp.id})
                </h3>
              </div>
              <span className="text-[10px] text-slate-400">{selectedOp.name}</span>
            </div>

            <form onSubmit={handlePinUpdate} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Current PIN</label>
                  <input
                    type="password"
                    maxLength={8}
                    value={oldPin}
                    onChange={(e) => setOldPin(e.target.value)}
                    placeholder="****"
                    required
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">New PIN (4+ digits)</label>
                  <input
                    type="password"
                    maxLength={8}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="****"
                    required
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>
              </div>

              {pinChangeMsg && (
                <div
                  className={`p-2 rounded-lg text-[11px] border ${
                    pinChangeMsg.type === 'ok'
                      ? 'bg-emerald-950/70 border-emerald-700 text-emerald-300'
                      : 'bg-rose-950/70 border-rose-700 text-rose-300'
                  }`}
                >
                  {pinChangeMsg.text}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-sky-700 border border-slate-700 hover:border-sky-500 text-slate-100 font-bold text-[11px] uppercase transition"
              >
                Update Security PIN
              </button>
            </form>
          </div>

          {/* Security & Authentication Audit Log */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
                  Login & Security Audit Trail
                </h3>
              </div>
              <span className="text-[10px] text-slate-400">{securityLogs.length} events</span>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {securityLogs.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No authentication events recorded yet.
                </p>
              ) : (
                securityLogs.slice(0, 15).map((entry) => (
                  <div
                    key={entry.id}
                    className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 text-[11px] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sky-300 truncate">{entry.action}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">{entry.timestamp}</span>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">{entry.details}</p>
                    <div className="text-[9px] text-slate-500">
                      Operator: {entry.operatorName} ({entry.operatorId})
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
