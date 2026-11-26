import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Menu,
  Zap,
  Power,
  RotateCcw,
  Bell,
  Volume2,
  VolumeX,
  Phone,
  Edit2,
  Lock,
  Unlock,
  KeyRound,
  UserCheck,
  FileText,
  ClipboardList,
  BookOpen,
  Layers,
  Activity,
  Sliders,
  Sparkles,
  ShieldAlert,
  Radio,
  Search,
  Hospital,
  ChevronRight,
  LogOut,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  Users,
  CloudLightning,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';
import { FeederLine } from '../types/dispatch';
import { BreakerConfirmationModal } from './BreakerConfirmationModal';
import { EditFeederModal } from './EditFeederModal';
import { PWAInstallButton } from './PWAInstallButton';

export type ConsoleTabView =
  | 'OVERVIEW'
  | 'SLD'
  | 'FEEDERS'
  | 'TRANSFORMERS'
  | 'INCONVENIENCES'
  | 'LOGSHEET'
  | 'LOGIN'
  | 'DIRECTORY'
  | 'OPERATORS'
  | 'REPORTS'
  | 'ALERTS'
  | 'LOGS';

interface CommandMenuDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: ConsoleTabView;
  onSelectTab: (tab: ConsoleTabView) => void;
  onOpenSimulation: () => void;
  onFocusFeeder?: (feederId: string) => void;
}

export const CommandMenuDrawer: React.FC<CommandMenuDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  onOpenSimulation,
  onFocusFeeder,
}) => {
  const {
    feeders,
    metrics,
    alerts,
    liveInconveniences,
    soundMuted,
    toggleSound,
    notificationPermission,
    requestNotificationPermission,
    sendTestNotification,
    acknowledgeAllAlerts,
    restoreAllFeeders,
    toggleFeederBreaker,
    emergencyShedFeeder,
    openStatusModal,
    openParamsModal,
    openSmsModal,
    smsRecipient,
    openLoginModal,
    lockConsole,
    logoutOperator,
    isLoggedIn,
    activeOperator,
    openOperatorModal,
  } = useDispatch();

  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<'ALL' | 'BUTTONS' | 'FEEDERS'>('ALL');
  const [confirmingFeeder, setConfirmingFeeder] = useState<FeederLine | null>(null);
  const [editingFeeder, setEditingFeeder] = useState<FeederLine | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !confirmingFeeder && !editingFeeder) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, confirmingFeeder, editingFeeder]);

  const unackCount = alerts.filter((a) => !a.acknowledged).length;

  const navigateAndClose = (tab: ConsoleTabView) => {
    onSelectTab(tab);
    onClose();
  };

  const importantButtons = useMemo(
    () => [
      {
        id: 'restore-all',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'Restore All 8 Feeders (Alarm Off)',
        sublabel: `Re-energize all 11kV town feeders (${metrics.outageCount} currently out)`,
        icon: RotateCcw,
        tone: 'emerald',
        onClick: () => {
          restoreAllFeeders();
        },
      },
      {
        id: 'silence-siren',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'Acknowledge & Silence All Alarms',
        sublabel: `${unackCount} unacknowledged alert${unackCount === 1 ? '' : 's'} active`,
        icon: Bell,
        tone: unackCount > 0 ? 'rose' : 'slate',
        onClick: () => {
          acknowledgeAllAlerts();
        },
      },
      {
        id: 'grid-diagnostics',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'View Grid Problem Diagnostics',
        sublabel: `Status: ${metrics.gridStatus} • Freq ${metrics.frequencyHz.toFixed(2)} Hz`,
        icon: ShieldAlert,
        tone: metrics.gridStatus === 'NORMAL' ? 'sky' : 'amber',
        onClick: () => {
          onClose();
          openStatusModal();
        },
      },
      {
        id: 'edit-substation-params',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'Edit FutureX Electrical Parameters',
        sublabel: `132kV (${metrics.incomingVoltage132kV}kV), 33kV, 11kV, Frequency, Temps & SF6`,
        icon: Sliders,
        tone: 'sky',
        onClick: () => {
          onClose();
          openParamsModal();
        },
      },
      {
        id: 'replace-transformers',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'Replace / Upgrade Substation Transformers',
        sublabel: 'Swap faulted units or increase MVA capacity for demand',
        icon: Layers,
        tone: 'amber',
        onClick: () => navigateAndClose('TRANSFORMERS'),
      },
      {
        id: 'inconveniences-breakdown',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'Line & Transformer Fault Report',
        sublabel: `${liveInconveniences.length} active (Tripping, Over/Low V, Over/Low A, Lightning)`,
        icon: CloudLightning,
        tone: liveInconveniences.length > 0 ? 'rose' : 'sky',
        onClick: () => navigateAndClose('REPORTS'),
      },
      {
        id: 'simulation-drills',
        group: 'EMERGENCY & GRID CONTROL',
        label: 'Emergency Fault & Outage Drills',
        sublabel: 'Inject feeder trips, transformer overheat, or UFLS drills',
        icon: Sparkles,
        tone: 'amber',
        onClick: () => {
          onClose();
          onOpenSimulation();
        },
      },
      {
        id: 'sms-recipient',
        group: 'ALERTS & COMMUNICATIONS',
        label: `Edit SMS Dispatch Phone (${smsRecipient})`,
        sublabel: 'Change automated outage SMS alert recipient',
        icon: Phone,
        tone: 'sky',
        onClick: () => {
          onClose();
          openSmsModal();
        },
      },
      {
        id: 'audio-toggle',
        group: 'ALERTS & COMMUNICATIONS',
        label: soundMuted ? 'Unmute Alarm Siren Audio' : 'Mute Alarm Siren Audio',
        sublabel: soundMuted ? 'Audio is currently MUTED' : 'Audio siren is ARMED',
        icon: soundMuted ? VolumeX : Volume2,
        tone: soundMuted ? 'slate' : 'emerald',
        onClick: toggleSound,
      },
      {
        id: 'push-notify',
        group: 'ALERTS & COMMUNICATIONS',
        label:
          notificationPermission !== 'granted'
            ? 'Enable Device Push Notifications'
            : 'Send Test Push Notification',
        sublabel:
          notificationPermission === 'granted'
            ? 'Push alerts armed on this device'
            : 'Grant permission for mobile/desktop alerts',
        icon: Radio,
        tone: notificationPermission === 'granted' ? 'emerald' : 'amber',
        onClick:
          notificationPermission !== 'granted'
            ? requestNotificationPermission
            : sendTestNotification,
      },
      {
        id: 'operator-login',
        group: 'OPERATOR & SECURITY',
        label: isLoggedIn
          ? `Switch Duty Operator (${activeOperator.name})`
          : 'Unlock Terminal with Operator PIN',
        sublabel: isLoggedIn
          ? `Authenticated as ${activeOperator.id} • ${activeOperator.role}`
          : 'Terminal LOCKED — PIN required for breaker switching',
        icon: isLoggedIn ? KeyRound : Unlock,
        tone: isLoggedIn ? 'sky' : 'amber',
        onClick: () => {
          onClose();
          openLoginModal();
        },
      },
      {
        id: 'lock-console',
        group: 'OPERATOR & SECURITY',
        label: isLoggedIn ? 'Lock SCADA Terminal' : 'Terminal Currently Locked',
        sublabel: 'Require 4-digit PIN before any breaker operation',
        icon: Lock,
        tone: 'amber',
        onClick: () => {
          onClose();
          if (isLoggedIn) {
            lockConsole();
          } else {
            openLoginModal();
          }
        },
      },
      {
        id: 'operator-login-dashboard',
        group: 'OPERATOR & SECURITY',
        label: 'Open Operator Authentication Dashboard',
        sublabel: 'Name suggestions, PIN authentication, session telemetry & security audit trail',
        icon: KeyRound,
        tone: 'amber',
        onClick: () => navigateAndClose('LOGIN'),
      },
      {
        id: 'individual-directory-dashboard',
        group: 'OPERATOR & SECURITY',
        label: 'Individual Information & Contacts Dashboard',
        sublabel: 'View/edit personnel emails, phone numbers, addresses & emergency contacts',
        icon: Users,
        tone: 'sky',
        onClick: () => navigateAndClose('DIRECTORY'),
      },
      {
        id: 'assign-operator',
        group: 'OPERATOR & SECURITY',
        label: 'Assign / Edit Operator Name & Profile',
        sublabel: 'Quick edit duty operator name, role, shift, or PIN',
        icon: UserCheck,
        tone: 'sky',
        onClick: () => {
          onClose();
          openOperatorModal();
        },
      },
      {
        id: 'logout-operator',
        group: 'OPERATOR & SECURITY',
        label: 'Sign Off Duty (Logout Session)',
        sublabel: 'Close active operator shift session and secure terminal',
        icon: LogOut,
        tone: 'rose',
        onClick: () => {
          onClose();
          logoutOperator();
        },
      },
      {
        id: 'independent-report',
        group: 'REPORTS & LOGGING',
        label: 'Generate Independent Operator Report',
        sublabel: 'Print/PDF, CSV & JSON audit trail by operator',
        icon: FileText,
        tone: 'amber',
        onClick: () => navigateAndClose('REPORTS'),
      },
      {
        id: 'hourly-logsheet',
        group: 'REPORTS & LOGGING',
        label: 'Record Hourly Electrical Logsheet',
        sublabel: 'Log 132kV/33kV/11kV bus voltages, frequency & temperatures',
        icon: ClipboardList,
        tone: 'emerald',
        onClick: () => navigateAndClose('LOGSHEET'),
      },
    ],
    [
      metrics.outageCount,
      metrics.gridStatus,
      metrics.frequencyHz,
      metrics.incomingVoltage132kV,
      liveInconveniences.length,
      unackCount,
      smsRecipient,
      soundMuted,
      notificationPermission,
      isLoggedIn,
      activeOperator.name,
      activeOperator.id,
      activeOperator.role,
      restoreAllFeeders,
      acknowledgeAllAlerts,
      openStatusModal,
      openParamsModal,
      onOpenSimulation,
      openSmsModal,
      toggleSound,
      requestNotificationPermission,
      sendTestNotification,
      openLoginModal,
      lockConsole,
      openOperatorModal,
      logoutOperator,
    ]
  );

  const navScreens: {
    id: ConsoleTabView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'OVERVIEW', label: 'Overview HUD', icon: Activity },
    { id: 'REPORTS', label: 'Report (All Reports)', icon: FileText },
    { id: 'SLD', label: 'SLD Schematic', icon: Layers },
    { id: 'FEEDERS', label: '8 x 11kV Feeders', icon: Zap },
    { id: 'TRANSFORMERS', label: 'Transformers', icon: Sliders },
    { id: 'LOGSHEET', label: 'Operator Logsheet', icon: ClipboardList },
    { id: 'LOGIN', label: 'Operator Auth', icon: KeyRound },
    { id: 'DIRECTORY', label: 'Individual Info', icon: Users },
    { id: 'OPERATORS', label: 'Operators & Assignment', icon: UserCheck },
    { id: 'ALERTS', label: 'Push Alerts', icon: Bell },
    { id: 'LOGS', label: 'Shift Logbook', icon: BookOpen },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredButtons = importantButtons.filter((b) => {
    if (!normalizedQuery) return true;
    return (
      b.label.toLowerCase().includes(normalizedQuery) ||
      b.sublabel.toLowerCase().includes(normalizedQuery) ||
      b.group.toLowerCase().includes(normalizedQuery)
    );
  });

  const filteredFeeders = feeders.filter((f) => {
    if (!normalizedQuery) return true;
    return (
      f.name.toLowerCase().includes(normalizedQuery) ||
      f.townName.toLowerCase().includes(normalizedQuery) ||
      f.id.toLowerCase().includes(normalizedQuery)
    );
  });

  if (!isOpen) return null;

  const groupedButtons = filteredButtons.reduce<Record<string, typeof importantButtons>>(
    (acc, btn) => {
      if (!acc[btn.group]) acc[btn.group] = [];
      acc[btn.group].push(btn);
      return acc;
    },
    {}
  );

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs font-mono animate-in fade-in duration-150"
        onClick={onClose}
      >
        <aside
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xl h-full bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col text-slate-100 overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="px-4 py-3.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-950 border border-sky-800 text-sky-400">
                <Menu className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-white">
                  SCADA Command & Feeder Menu
                </h2>
                <p className="text-[10px] text-slate-400">
                  All important station controls & 8 x 11kV receiving feeders
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <PWAInstallButton />
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Operator & Grid Status Strip */}
          <div className="px-4 py-2 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-2">
              <span
                className={`px-1.5 py-0.5 rounded font-bold uppercase border ${
                  isLoggedIn
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    : 'bg-amber-600 text-slate-950 border-amber-500'
                }`}
              >
                {isLoggedIn ? 'UNLOCKED' : 'LOCKED'}
              </span>
              <span className="text-slate-300">
                Operator: <strong className="text-white">{activeOperator.name}</strong> ({activeOperator.id})
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <span>Freq: <strong className="text-emerald-400">{metrics.frequencyHz.toFixed(2)} Hz</strong></span>
              <span>•</span>
              <span>Load: <strong className="text-sky-400">{metrics.totalFeederLoadMW} MW</strong></span>
            </div>
          </div>

          {/* Search & Section Filter Bar */}
          <div className="px-4 py-3 bg-slate-900/60 border-b border-slate-800 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any button or feeder (e.g. Hadejia, SMS, Report, Lock)..."
                className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg pl-8 pr-8 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-hidden"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setSectionFilter('ALL')}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold uppercase border transition ${
                  sectionFilter === 'ALL'
                    ? 'bg-sky-600 border-sky-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                All ({importantButtons.length + feeders.length})
              </button>
              <button
                onClick={() => setSectionFilter('BUTTONS')}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold uppercase border transition ${
                  sectionFilter === 'BUTTONS'
                    ? 'bg-sky-600 border-sky-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Important Buttons ({filteredButtons.length})
              </button>
              <button
                onClick={() => setSectionFilter('FEEDERS')}
                className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold uppercase border transition flex items-center justify-center gap-1 ${
                  sectionFilter === 'FEEDERS'
                    ? 'bg-sky-600 border-sky-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <span>Feeders ({filteredFeeders.length}/8)</span>
                {metrics.outageCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                )}
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Console Screen Navigation */}
            {sectionFilter !== 'FEEDERS' && !normalizedQuery && (
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2 flex items-center justify-between">
                  <span>CONSOLE SCREENS</span>
                  <span className="text-sky-400">Active: {activeTab}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {navScreens.map((screen) => {
                    const Icon = screen.icon;
                    const isActive = activeTab === screen.id;
                    return (
                      <button
                        key={screen.id}
                        onClick={() => navigateAndClose(screen.id)}
                        className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-semibold transition flex items-center gap-1.5 ${
                          isActive
                            ? 'bg-sky-600/20 border-sky-500 text-sky-300'
                            : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0 text-sky-400" />
                        <span className="truncate">{screen.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* All Important Station Buttons */}
            {sectionFilter !== 'FEEDERS' && (
              <div className="space-y-4">
                {Object.entries(groupedButtons).map(([groupName, btns]) => (
                  <div key={groupName}>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                      {groupName}
                    </div>
                    <div className="space-y-1.5">
                      {btns.map((btn) => {
                        const Icon = btn.icon;
                        const toneClasses =
                          btn.tone === 'emerald'
                            ? 'bg-emerald-950/50 border-emerald-800/80 hover:border-emerald-500 text-emerald-300'
                            : btn.tone === 'rose'
                            ? 'bg-rose-950/50 border-rose-800/80 hover:border-rose-500 text-rose-300'
                            : btn.tone === 'amber'
                            ? 'bg-amber-950/40 border-amber-800/80 hover:border-amber-500 text-amber-300'
                            : btn.tone === 'sky'
                            ? 'bg-sky-950/40 border-sky-800/80 hover:border-sky-500 text-sky-300'
                            : 'bg-slate-900 border-slate-800 hover:border-slate-600 text-slate-300';

                        return (
                          <button
                            key={btn.id}
                            onClick={btn.onClick}
                            className={`w-full p-2.5 rounded-xl border text-left transition flex items-center justify-between gap-3 group ${toneClasses}`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800 shrink-0">
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-100 group-hover:text-white truncate">
                                  {btn.label}
                                </div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {btn.sublabel}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {filteredButtons.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-3">
                    No command buttons matched "{searchQuery}".
                  </p>
                )}
              </div>
            )}

            {/* Each and Every 11kV Receiving Feeder Menu */}
            {sectionFilter !== 'BUTTONS' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    EACH & EVERY 11kV FEEDER MENU ({filteredFeeders.length})
                  </span>
                  <button
                    onClick={() => navigateAndClose('FEEDERS')}
                    className="text-[10px] text-sky-400 hover:text-sky-300 underline flex items-center gap-0.5"
                  >
                    <span>Open Full Feeder Panel</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {filteredFeeders.map((feeder) => {
                    const isEnergized = feeder.breakerState === 'CLOSED';
                    const isTripped =
                      feeder.breakerState === 'TRIPPED' || feeder.protectionTripped;
                    const loadPct = (feeder.currentMW / feeder.ratedCapacityMW) * 100;

                    return (
                      <div
                        key={feeder.id}
                        className={`rounded-xl border p-3 transition ${
                          isTripped
                            ? 'bg-rose-950/35 border-rose-800'
                            : isEnergized
                            ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                            : 'bg-slate-900/60 border-amber-800/70'
                        }`}
                      >
                        {/* Top row: Feeder Name + Telemetry */}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-white">
                                {feeder.name}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-950 border border-slate-800 text-slate-400">
                                {feeder.id}
                              </span>
                              {feeder.isCriticalCustomer && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-950 border border-amber-700 text-amber-300 font-bold flex items-center gap-0.5">
                                  <Hospital className="w-2.5 h-2.5" /> PRIORITY
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                              <span>
                                Load:{' '}
                                <strong className="text-slate-200">
                                  {isEnergized ? feeder.currentMW.toFixed(1) : '0.0'} /{' '}
                                  {feeder.ratedCapacityMW} MW
                                </strong>{' '}
                                ({isEnergized ? loadPct.toFixed(0) : 0}%)
                              </span>
                              <span>•</span>
                              <span>
                                Current:{' '}
                                <strong className="text-sky-300">
                                  {isEnergized ? feeder.currentAmps : 0} A
                                </strong>
                              </span>
                              <span>•</span>
                              <span>{feeder.customersCount.toLocaleString()} cust.</span>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border shrink-0 flex items-center gap-1 ${
                              isTripped
                                ? 'bg-rose-900 text-rose-200 border-rose-700 animate-pulse'
                                : isEnergized
                                ? 'bg-emerald-950 text-emerald-400 border-emerald-800'
                                : 'bg-amber-950 text-amber-300 border-amber-800'
                            }`}
                          >
                            {isTripped ? (
                              <AlertTriangle className="w-2.5 h-2.5" />
                            ) : (
                              <CheckCircle2 className="w-2.5 h-2.5" />
                            )}
                            <span>{feeder.breakerState}</span>
                          </span>
                        </div>

                        {/* Individual Feeder Menu Action Buttons */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-2.5 pt-2.5 border-t border-slate-800/80">
                          <button
                            onClick={() => setConfirmingFeeder(feeder)}
                            className={`px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase border transition flex items-center justify-center gap-1 ${
                              isEnergized
                                ? 'bg-rose-950/80 hover:bg-rose-900 border-rose-800 text-rose-200'
                                : 'bg-emerald-950/80 hover:bg-emerald-900 border-emerald-800 text-emerald-200'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{isEnergized ? 'Trip CB' : 'Close CB'}</span>
                          </button>

                          <button
                            onClick={() =>
                              emergencyShedFeeder(feeder.id, 'Manual Command Menu Shed')
                            }
                            disabled={!isEnergized}
                            className="px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase border bg-slate-950 hover:bg-amber-950/60 border-slate-800 hover:border-amber-700 text-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center gap-1"
                          >
                            <ShieldAlert className="w-3 h-3" />
                            <span>Shed</span>
                          </button>

                          <button
                            onClick={() => setEditingFeeder(feeder)}
                            className="px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase border bg-slate-950 hover:bg-sky-950/60 border-slate-800 hover:border-sky-700 text-sky-300 transition flex items-center justify-center gap-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          <button
                            onClick={() => {
                              if (onFocusFeeder) {
                                onFocusFeeder(feeder.id);
                              }
                              navigateAndClose('FEEDERS');
                            }}
                            className="px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase border bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300 transition flex items-center justify-center gap-1"
                          >
                            <Zap className="w-3 h-3 text-sky-400" />
                            <span>Inspect</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {filteredFeeders.length === 0 && (
                    <p className="text-xs text-slate-500 text-center py-3">
                      No feeders matched "{searchQuery}".
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Drawer Footer */}
          <div className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
            <span>
              Operator: <strong className="text-slate-200">{activeOperator.name}</strong>
            </span>
            <span>ESC to close</span>
          </div>
        </aside>
      </div>

      {/* Safety Interlock Confirmation Modal */}
      {confirmingFeeder && (
        <BreakerConfirmationModal
          breaker={{
            type: 'feeder',
            id: confirmingFeeder.id,
            name: `${confirmingFeeder.name} (11kV)`,
            currentState: confirmingFeeder.breakerState,
            voltage: confirmingFeeder.ratedVoltageKV,
            currentMW: confirmingFeeder.currentMW,
          }}
          onConfirm={() => {
            toggleFeederBreaker(confirmingFeeder.id);
            setConfirmingFeeder(null);
          }}
          onCancel={() => setConfirmingFeeder(null)}
        />
      )}

      {/* Edit Feeder Modal */}
      <EditFeederModal
        feeder={editingFeeder}
        onClose={() => setEditingFeeder(null)}
      />
    </>
  );
};
