import React, { useState, useEffect } from 'react';
import {
  Zap,
  ShieldCheck,
  KeyRound,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  Unlock,
  ArrowLeft,
} from 'lucide-react';

interface MobileQrOperator {
  id: string;
  name: string;
  role: string;
  shift: string;
  badgeNumber?: string;
  avatarColor?: string;
}

interface MobileQrAuthViewProps {
  challengeId: string;
  nonce: string;
  onExitToDashboard: () => void;
}

export const MobileQrAuthView: React.FC<MobileQrAuthViewProps> = ({
  challengeId,
  nonce,
  onExitToDashboard,
}) => {
  const [loading, setLoading] = useState(true);
  const [pairingCode, setPairingCode] = useState('');
  const [operators, setOperators] = useState<MobileQrOperator[]>([]);
  const [selectedOpId, setSelectedOpId] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [approvedOperatorName, setApprovedOperatorName] = useState('');

  const getDeviceLabel = () => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'Android Mobile Handset';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Mobile Device';
    return 'Mobile Browser Authenticator';
  };

  useEffect(() => {
    let cancelled = false;

    const initScan = async () => {
      try {
        // Notify desktop immediately that mobile scanned the QR code
        const scanRes = await fetch('/api/qr-auth/scan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId,
            nonce,
            deviceLabel: getDeviceLabel(),
          }),
        });

        const data = (await scanRes.json()) as {
          error?: string;
          status?: string;
          code?: string;
          suggestedOperatorId?: string;
          operators?: MobileQrOperator[];
        };

        if (cancelled) return;
        if (!scanRes.ok) {
          setErrorMsg(data.error || 'QR link is invalid or expired.');
          setLoading(false);
          return;
        }

        setPairingCode(data.code || '');
        const list = data.operators || [];
        setOperators(list);
        setSelectedOpId(
          data.suggestedOperatorId && list.some((o) => o.id === data.suggestedOperatorId)
            ? data.suggestedOperatorId
            : list[0]?.id || ''
        );
        setLoading(false);
      } catch {
        if (!cancelled) {
          setErrorMsg('Unable to reach FutureX Substation Authentication Server.');
          setLoading(false);
        }
      }
    };

    initScan();
    return () => {
      cancelled = true;
    };
  }, [challengeId, nonce]);

  const handleKeypadPress = (val: string) => {
    if (pin.length < 8) {
      setPin((prev) => prev + val);
      setErrorMsg('');
    }
  };

  const handleApprove = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedOpId) {
      setErrorMsg('Select your operator profile.');
      return;
    }
    if (!pin.trim()) {
      setErrorMsg('Enter your 4-digit security PIN.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/qr-auth/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          nonce,
          operatorId: selectedOpId,
          pin: pin.trim(),
          deviceLabel: getDeviceLabel(),
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        operatorName?: string;
        error?: string;
      };

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Authentication rejected.');
        setPin('');
      } else {
        setApprovedOperatorName(data.operatorName || selectedOpId);
      }
    } catch {
      setErrorMsg('Network error sending approval to desktop terminal.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedOp = operators.find((o) => o.id === selectedOpId);

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex items-center justify-center p-4 font-mono">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Banner */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-950 border border-sky-800">
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h1 className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                132/33/11KV SUBSTATION
              </h1>
              <p className="text-[10px] text-slate-400 flex items-center gap-1">
                <Smartphone className="w-3 h-3 text-sky-400" />
                <span>Mobile QR Operator Authenticator</span>
              </p>
            </div>
          </div>

          {pairingCode && (
            <span className="px-2 py-1 rounded bg-sky-950 border border-sky-700 text-sky-300 text-xs font-bold">
              {pairingCode}
            </span>
          )}
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-400">Connecting to Desktop Substation Console...</p>
            </div>
          ) : approvedOperatorName ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-950 border-2 border-emerald-500 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-8 h-8 text-emerald-400" />
              </div>
              <h2 className="text-base font-extrabold text-emerald-300 uppercase">
                Desktop Dashboard Authenticated
              </h2>
              <p className="text-xs text-slate-300">
                Session unlocked for <strong className="text-white">{approvedOperatorName}</strong>.
                You may now close this mobile authenticator or return to the console.
              </p>
              <button
                type="button"
                onClick={onExitToDashboard}
                className="mt-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold uppercase text-sky-300 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Open Substation Console</span>
              </button>
            </div>
          ) : errorMsg && operators.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
              <p className="text-xs text-rose-300 font-bold">{errorMsg}</p>
              <button
                type="button"
                onClick={onExitToDashboard}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-bold uppercase"
              >
                Return to Console
              </button>
            </div>
          ) : (
            <form onSubmit={handleApprove} className="space-y-4">
              {/* Operator Selection */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase text-slate-400 block">
                  1. Confirm Operator Identity
                </label>
                <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto">
                  {operators.map((op) => {
                    const isSelected = selectedOpId === op.id;
                    return (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => {
                          setSelectedOpId(op.id);
                          setErrorMsg('');
                        }}
                        className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                          isSelected
                            ? 'bg-sky-950 border-sky-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{op.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {op.role} • {op.id}
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PIN Entry */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold uppercase text-slate-300 flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    <span>2. Security PIN ({selectedOp?.name || 'Operator'})</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="text-[10px] text-slate-400 flex items-center gap-1"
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
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-xl px-4 py-2.5 text-center text-xl font-bold tracking-widest text-slate-100 focus:outline-hidden"
                />

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-700 text-rose-300 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleKeypadPress(num)}
                      className="py-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-sm font-bold text-slate-100"
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPin('')}
                    className="py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs font-bold text-rose-400"
                  >
                    CLEAR
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeypadPress('0')}
                    className="py-2.5 bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-lg text-sm font-bold text-slate-100"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={() => setPin((p) => p.slice(0, -1))}
                    className="py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-xs font-bold text-slate-300"
                  >
                    DEL
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>
                  {submitting ? 'Authenticating Desktop...' : 'Approve & Unlock Desktop Dashboard'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
