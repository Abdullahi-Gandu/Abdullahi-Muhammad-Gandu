import React, { useState, useEffect, useCallback, useRef } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Smartphone,
  RefreshCw,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Wifi,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';

interface QrOperatorAuthCardProps {
  suggestedOperatorId: string;
  compact?: boolean;
  onAuthenticated?: (operatorId: string, operatorName: string) => void;
}

type QrStatus = 'INITIALIZING' | 'PENDING' | 'SCANNED' | 'APPROVED' | 'EXPIRED' | 'ERROR';

export const QrOperatorAuthCard: React.FC<QrOperatorAuthCardProps> = ({
  suggestedOperatorId,
  compact = false,
  onAuthenticated,
}) => {
  const { operators, authenticateOperatorViaQr } = useDispatch();

  const [challengeId, setChallengeId] = useState<string>('');
  const [nonce, setNonce] = useState<string>('');
  const [pairingCode, setPairingCode] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [status, setStatus] = useState<QrStatus>('INITIALIZING');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [scanUrl, setScanUrl] = useState<string>('');
  const [deviceLabel, setDeviceLabel] = useState<string>('');
  const [approvedInfo, setApprovedInfo] = useState<{ id: string; name: string } | null>(null);
  const [errorText, setErrorText] = useState<string>('');
  const [copyFeedback, setCopyFeedback] = useState<string>('');

  const handledApprovalRef = useRef<string | null>(null);
  const operatorsRef = useRef(operators);
  operatorsRef.current = operators;

  const completeDesktopLogin = useCallback(
    (opId: string, opName: string, device?: string, cId?: string) => {
      if (cId && handledApprovalRef.current === cId) return;
      if (cId) handledApprovalRef.current = cId;
      setStatus('APPROVED');
      setApprovedInfo({ id: opId, name: opName });
      if (device) setDeviceLabel(device);
      authenticateOperatorViaQr(opId, device || 'Mobile Handset');
      if (onAuthenticated) {
        onAuthenticated(opId, opName);
      }
    },
    [authenticateOperatorViaQr, onAuthenticated]
  );

  const createQrSession = useCallback(async () => {
    setStatus('INITIALIZING');
    setErrorText('');
    setApprovedInfo(null);
    setDeviceLabel('');
    handledApprovalRef.current = null;

    try {
      const res = await fetch('/api/qr-auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestedOperatorId,
          operators: operatorsRef.current.map((op) => ({
            id: op.id,
            name: op.name,
            role: op.role,
            shift: op.shift,
            badgeNumber: op.badgeNumber,
            avatarColor: op.avatarColor,
            pin: op.pin,
          })),
        }),
      });

      if (!res.ok) {
        throw new Error('Unable to initialize QR authentication challenge.');
      }

      const data = (await res.json()) as {
        challengeId: string;
        nonce: string;
        code: string;
        expiresAt: number;
      };

      const url = `${window.location.origin}/?qrAuth=${encodeURIComponent(
        data.challengeId
      )}&nonce=${encodeURIComponent(data.nonce)}`;

      const dataUrl = await QRCode.toDataURL(url, {
        width: compact ? 180 : 210,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });

      setChallengeId(data.challengeId);
      setNonce(data.nonce);
      setPairingCode(data.code);
      setExpiresAt(data.expiresAt);
      setSecondsLeft(Math.max(0, Math.floor((data.expiresAt - Date.now()) / 1000)));
      setScanUrl(url);
      setQrDataUrl(dataUrl);
      setStatus('PENDING');
    } catch (err) {
      setStatus('ERROR');
      setErrorText(err instanceof Error ? err.message : 'QR generator failed.');
    }
  }, [suggestedOperatorId, compact]);

  // Generate QR on mount or when suggestedOperatorId changes (if not already approved/scanned)
  useEffect(() => {
    createQrSession();
  }, [createQrSession]);

  // Countdown timer
  useEffect(() => {
    if (!expiresAt || status === 'APPROVED' || status === 'EXPIRED') return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        setStatus('EXPIRED');
        clearInterval(timer);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, status]);

  // WebSocket listener + resilient HTTP status polling fallback
  useEffect(() => {
    if (!challengeId || !nonce) return;

    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProto}//${window.location.host}/ws/qr-auth?challengeId=${encodeURIComponent(
      challengeId
    )}&nonce=${encodeURIComponent(nonce)}`;

    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            challengeId?: string;
            status?: string;
            operatorId?: string;
            operatorName?: string;
            approvedOperatorId?: string;
            approvedOperatorName?: string;
            deviceLabel?: string;
          };

          if (msg.type === 'qr_auth:scanned') {
            setStatus((prev) => (prev === 'APPROVED' ? prev : 'SCANNED'));
            if (msg.deviceLabel) setDeviceLabel(msg.deviceLabel);
          } else if (msg.type === 'qr_auth:expired') {
            setStatus('EXPIRED');
          } else if (msg.type === 'qr_auth:approved' && msg.operatorId && msg.operatorName) {
            completeDesktopLogin(
              msg.operatorId,
              msg.operatorName,
              msg.deviceLabel,
              msg.challengeId || challengeId
            );
          } else if (
            msg.type === 'qr_auth:connected' &&
            msg.status === 'APPROVED' &&
            msg.approvedOperatorId &&
            msg.approvedOperatorName
          ) {
            completeDesktopLogin(
              msg.approvedOperatorId,
              msg.approvedOperatorName,
              msg.deviceLabel,
              challengeId
            );
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };
    } catch {
      // Fallback polling below handles environments without WS
    }

    const pollInterval = window.setInterval(async () => {
      try {
        const res = await fetch(
          `/api/qr-auth/session/${encodeURIComponent(challengeId)}?nonce=${encodeURIComponent(
            nonce
          )}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          status: string;
          approvedOperatorId?: string;
          approvedOperatorName?: string;
          deviceLabel?: string;
        };
        if (data.status === 'SCANNED') {
          setStatus((prev) => (prev === 'APPROVED' ? prev : 'SCANNED'));
          if (data.deviceLabel) setDeviceLabel(data.deviceLabel);
        } else if (data.status === 'EXPIRED') {
          setStatus('EXPIRED');
        } else if (
          data.status === 'APPROVED' &&
          data.approvedOperatorId &&
          data.approvedOperatorName
        ) {
          completeDesktopLogin(
            data.approvedOperatorId,
            data.approvedOperatorName,
            data.deviceLabel,
            challengeId
          );
        }
      } catch {
        // Ignore transient network errors
      }
    }, 2000);

    return () => {
      clearInterval(pollInterval);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      } else if (ws && ws.readyState === WebSocket.CONNECTING) {
        ws.onopen = () => ws?.close();
      }
    };
  }, [challengeId, nonce, completeDesktopLogin]);

  const handleCopyUrl = () => {
    if (!scanUrl) return;
    navigator.clipboard.writeText(scanUrl);
    setCopyFeedback('Mobile QR auth link copied!');
    setTimeout(() => setCopyFeedback(''), 2500);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const targetOp = operators.find((o) => o.id === suggestedOperatorId);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <QrCode className="w-4 h-4 text-sky-400" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
            Mobile QR Code Login & Session Pairing
          </h3>
        </div>

        <span
          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border flex items-center gap-1 ${
            status === 'APPROVED'
              ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
              : status === 'SCANNED'
              ? 'bg-amber-950 text-amber-300 border-amber-700 animate-pulse'
              : status === 'EXPIRED' || status === 'ERROR'
              ? 'bg-rose-950 text-rose-300 border-rose-700'
              : 'bg-sky-950 text-sky-300 border-sky-700'
          }`}
        >
          <Wifi className="w-3 h-3" />
          <span>
            {status === 'INITIALIZING' && 'Generating...'}
            {status === 'PENDING' && 'Awaiting Mobile Scan'}
            {status === 'SCANNED' && 'Mobile Connected - Verifying PIN'}
            {status === 'APPROVED' && 'Authenticated'}
            {status === 'EXPIRED' && 'QR Expired'}
            {status === 'ERROR' && 'Offline'}
          </span>
        </span>
      </div>

      <div className={`flex flex-col ${compact ? 'sm:flex-row' : 'sm:flex-row'} items-center gap-4`}>
        {/* QR Matrix Card */}
        <div className="relative shrink-0">
          <div className="p-2.5 rounded-xl bg-white border-2 border-sky-500/70 shadow-lg">
            {qrDataUrl && status !== 'EXPIRED' ? (
              <img
                src={qrDataUrl}
                alt="Operator Mobile Login QR Code"
                className={compact ? 'w-36 h-36' : 'w-44 h-44'}
              />
            ) : (
              <div
                className={`${
                  compact ? 'w-36 h-36' : 'w-44 h-44'
                } bg-slate-900 rounded-lg flex flex-col items-center justify-center text-center p-3 gap-2`}
              >
                {status === 'EXPIRED' ? (
                  <>
                    <AlertTriangle className="w-6 h-6 text-amber-400" />
                    <span className="text-[10px] text-amber-200 font-bold">
                      QR Challenge Expired
                    </span>
                    <button
                      type="button"
                      onClick={createQrSession}
                      className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold uppercase cursor-pointer"
                    >
                      Generate New QR
                    </button>
                  </>
                ) : (
                  <RefreshCw className="w-6 h-6 text-sky-400 animate-spin" />
                )}
              </div>
            )}
          </div>

          {status === 'APPROVED' && approvedInfo && (
            <div className="absolute inset-0 rounded-xl bg-emerald-950/90 border-2 border-emerald-500 flex flex-col items-center justify-center text-center p-3 gap-1.5">
              <ShieldCheck className="w-8 h-8 text-emerald-400" />
              <div className="text-xs font-extrabold text-emerald-200">DESKTOP UNLOCKED</div>
              <div className="text-[10px] text-white font-semibold">{approvedInfo.name}</div>
            </div>
          )}
        </div>

        {/* Instructions & Pairing Details */}
        <div className="flex-1 space-y-2.5 text-xs w-full">
          <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400 flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                <span>Pair Code:</span>
                <strong className="text-amber-300 tracking-wider">{pairingCode || '----'}</strong>
              </span>
              <span className="text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-500" />
                <span className={secondsLeft <= 20 ? 'text-rose-400 font-bold' : 'text-slate-200'}>
                  {formatTime(secondsLeft)}
                </span>
              </span>
            </div>
            {targetOp && (
              <div className="text-[10px] text-slate-400">
                Suggested Operator: <strong className="text-slate-200">{targetOp.name}</strong> ({targetOp.id})
              </div>
            )}
            {deviceLabel && (
              <div className="text-[10px] text-amber-300">
                Paired Device: <strong>{deviceLabel}</strong>
              </div>
            )}
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Scan this QR code with your phone camera to open the FutureX Mobile Authenticator, verify your 4-digit PIN, and automatically unlock this desktop dashboard.
          </p>

          {errorText && (
            <div className="p-2 rounded bg-rose-950/70 border border-rose-800 text-rose-300 text-[10px]">
              {errorText}
            </div>
          )}

          {copyFeedback && (
            <div className="p-1.5 rounded bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-[10px] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>{copyFeedback}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={createQrSession}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold uppercase flex items-center gap-1 transition cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 text-sky-400" />
              <span>Refresh QR</span>
            </button>

            <button
              type="button"
              onClick={handleCopyUrl}
              disabled={!scanUrl}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold uppercase flex items-center gap-1 transition cursor-pointer disabled:opacity-40"
            >
              <Copy className="w-3 h-3 text-amber-400" />
              <span>Copy Link</span>
            </button>

            {scanUrl && (
              <a
                href={scanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-sky-950 hover:bg-sky-900 border border-sky-700 text-sky-300 text-[10px] font-bold uppercase flex items-center gap-1 transition"
                title="Open mobile authentication screen in a new tab"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Open Mobile Auth</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
