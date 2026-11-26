import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  FeederLine,
  TransformerUnit,
  DispatchAlert,
  DispatchLogEntry,
  SubstationMetrics,
  GridStatus,
  BreakerState,
  OperatorProfile,
  OperatorSession,
  ElectricalHourlyLog,
  SubstationElectricalParams,
  InconvenienceRecord,
  SirenProfile,
} from '../types/dispatch';
import { dispatchAudio, inferSirenProfile } from '../utils/audioAlert';
import { dispatchNotifier } from '../utils/notifications';
import { smsDispatcher } from '../utils/smsNotifier';

interface DispatchContextType {
  // State
  metrics: SubstationMetrics;
  feeders: FeederLine[];
  transformers: TransformerUnit[];
  alerts: DispatchAlert[];
  logs: DispatchLogEntry[];
  hourlyLogs: ElectricalHourlyLog[];
  inconvenienceEvents: InconvenienceRecord[];
  liveInconveniences: InconvenienceRecord[];
  operators: OperatorProfile[];
  activeOperator: OperatorProfile;
  activeScenario: string;
  soundMuted: boolean;
  notificationPermission: NotificationPermission;

  smsRecipient: string;
  updateSmsRecipient: (phone: string) => void;
  isSmsModalOpen: boolean;
  openSmsModal: () => void;
  closeSmsModal: () => void;

  isOperatorModalOpen: boolean;
  openOperatorModal: () => void;
  closeOperatorModal: () => void;

  isStatusModalOpen: boolean;
  openStatusModal: () => void;
  closeStatusModal: () => void;
  isParamsModalOpen: boolean;
  openParamsModal: () => void;
  closeParamsModal: () => void;
  substationParams: SubstationElectricalParams;
  updateSubstationParams: (updated: Partial<SubstationElectricalParams>, reason?: string) => void;
  resetSubstationParams: () => void;
  sendSMSAlert: (title: string, body: string) => Promise<void>;

  // Operator Auth & Unique Login
  isLoggedIn: boolean;
  currentSession: OperatorSession | null;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  loginOperator: (id: string, pin: string) => { success: boolean; error?: string };
  authenticateOperatorViaQr: (operatorId: string, deviceLabel?: string) => { success: boolean; error?: string };
  logoutOperator: () => void;
  lockConsole: () => void;
  unlockConsole: (pin: string) => { success: boolean; error?: string };
  updateOperatorPin: (id: string, oldPin: string, newPin: string) => { success: boolean; error?: string };

  // Actions
  setActiveOperatorById: (id: string) => void;
  updateActiveOperator: (updated: Partial<OperatorProfile>) => void;
  updateOperator: (id: string, updated: Partial<OperatorProfile>) => void;
  deleteOperator: (id: string) => void;
  addOperator: (operator: OperatorProfile) => void;
  updateFeeder: (id: string, updated: Partial<FeederLine>) => void;
  toggleFeederBreaker: (feederId: string) => void;
  adjustTransformerTap: (txId: string, delta: number) => void;
  toggleCoolingFans: (txId: string) => void;
  updateTransformer: (txId: string, updated: Partial<TransformerUnit>) => void;
  replaceTransformer: (txId: string, replacement: Partial<TransformerUnit>, reason?: string) => void;
  resetTransformers: () => void;
  emergencyShedFeeder: (feederId: string, reason?: string) => void;
  restoreAllFeeders: () => void;
  acknowledgeAlert: (alertId: string) => void;
  acknowledgeAllAlerts: () => void;
  clearResolvedAlerts: () => void;
  saveElectricalHourlyLog: (logData: Omit<ElectricalHourlyLog, 'id' | 'timestamp' | 'date'>) => void;
  updateHourlyLog: (id: string, updated: Partial<ElectricalHourlyLog>) => void;
  deleteHourlyLog: (id: string) => void;
  addLogEntry: (
    category: DispatchLogEntry['category'],
    action: string,
    equipment: string,
    details: string
  ) => void;
  runScenario: (scenarioKey: 'normal' | 'hadejia-trip' | 'kafin-hausa-trip' | 'tx-overheat' | 'grid-low-freq' | 'irrigation-surge') => void;
  injectInconvenience: (
    kind:
      | 'tripping'
      | 'over-voltage'
      | 'low-voltage'
      | 'over-current'
      | 'low-current'
      | 'thunder-lightning'
      | 'tx-fault'
      | 'earth-fault',
    targetId?: string
  ) => void;
  logCustomInconvenience: (
    record: Omit<InconvenienceRecord, 'id' | 'timestamp' | 'date' | 'status'>
  ) => void;
  resolveInconvenience: (id: string) => void;
  resolveAllInconveniences: () => void;
  toggleSound: () => void;
  activeSirenProfile: SirenProfile;
  testSirenProfile: (profile: SirenProfile) => void;
  requestNotificationPermission: () => Promise<void>;
  sendTestNotification: () => Promise<void>;
  setIncomingVoltage: (kv: number) => void;
}

const DispatchContext = createContext<DispatchContextType | null>(null);

const DEFAULT_OPERATORS: OperatorProfile[] = [
  {
    id: 'FX-OP-01',
    name: 'A. Muhammad Gandu',
    role: 'Lead Despatch Engineer',
    shift: 'Morning Shift (06:00 - 14:00)',
    phone: '+234 803 123 4567',
    alternatePhone: '+234 806 725 4663',
    email: 'amuhammadgandu31@gmail.com',
    department: '132/33kV Transmission Operations',
    address: 'Block A-04, Senior Staff Quarters, Hadejia Road',
    emergencyContactName: 'H. Muhammad Gandu',
    emergencyContactPhone: '+234 803 444 9100',
    certification: 'NEMSA HV Switching License Level IV',
    dateJoined: '2019-03-14',
    notes: 'Lead control engineer responsible for 132kV grid tie synchronization and 8 x 11kV receiving feeders.',
    avatarColor: 'bg-sky-600',
    pin: '1234',
    badgeNumber: 'TCN-FX-7041',
    lastLogin: 'Today, 06:00 WAT',
  },
  {
    id: 'FX-OP-02',
    name: 'S. Ibrahim',
    role: 'Duty System Operator',
    shift: 'Afternoon Shift (14:00 - 22:00)',
    phone: '+234 802 987 6543',
    alternatePhone: '+234 809 312 8841',
    email: 's.ibrahim@substation-ops.ng',
    department: 'System Control & Load Dispatch',
    address: 'Plot 12, GRA Phase II, Hadejia',
    emergencyContactName: 'A. Ibrahim',
    emergencyContactPhone: '+234 802 118 7620',
    certification: 'TCN Grid Dispatch Level III',
    dateJoined: '2020-07-01',
    notes: 'Afternoon watch specialist handling peak town feeder load balancing and OLTC voltage regulation.',
    avatarColor: 'bg-emerald-600',
    pin: '2345',
    badgeNumber: 'TCN-FX-7082',
    lastLogin: 'Yesterday, 14:00 WAT',
  },
  {
    id: 'FX-OP-03',
    name: 'B. Haruna',
    role: 'Switchyard Tech',
    shift: 'Morning Shift (06:00 - 14:00)',
    phone: '+234 805 555 1212',
    alternatePhone: '+234 814 220 9934',
    email: 'b.haruna@substation-ops.ng',
    department: 'Switchyard & Transformer Maintenance',
    address: 'Quarter 09, Substation Technician Estate',
    emergencyContactName: 'U. Haruna',
    emergencyContactPhone: '+234 805 881 4022',
    certification: 'SF6 Breaker & Transformer Diagnostics Cert.',
    dateJoined: '2021-11-18',
    notes: 'Monitors SF6 gas pressure, cooling fan banks, and 110V DC station battery bank.',
    avatarColor: 'bg-amber-600',
    pin: '3456',
    badgeNumber: 'TCN-FX-7103',
    lastLogin: 'Yesterday, 06:00 WAT',
  },
  {
    id: 'FX-OP-04',
    name: 'M. Abdullahi',
    role: 'Control Room Operator',
    shift: 'Night Shift (22:00 - 06:00)',
    phone: '+234 806 777 8899',
    alternatePhone: '+234 703 901 2450',
    email: 'm.abdullahi@substation-ops.ng',
    department: 'Protection & Night Watch Operations',
    address: 'No. 27, Malam Madori Bypass Quarters',
    emergencyContactName: 'F. Abdullahi',
    emergencyContactPhone: '+234 806 339 1175',
    certification: 'Relay 50/51 & 51N Protection Cert.',
    dateJoined: '2022-05-09',
    notes: 'Night shift control room operator and hourly electrical parameter logsheet verifier.',
    avatarColor: 'bg-purple-600',
    pin: '4567',
    badgeNumber: 'TCN-FX-7158',
    lastLogin: '2 days ago, 22:00 WAT',
  },
];

// Exactly the 8 11kV receiving feeders requested by the user
const INITIAL_11KV_FEEDERS: FeederLine[] = [
  {
    id: 'FDR-11K-01',
    name: 'Hadejia 11kV Feeder',
    townName: 'Hadejia',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.15,
    ratedCapacityMW: 6.5,
    currentMW: 5.2,
    reactiveMVAR: 1.4,
    currentAmps: 284,
    powerFactor: 0.96,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 92,
    isCriticalCustomer: true,
    customersCount: 68000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-02',
    name: 'Kafin Hausa 11kV Feeder',
    townName: 'Kafin Hausa',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.10,
    ratedCapacityMW: 5.5,
    currentMW: 4.1,
    reactiveMVAR: 1.1,
    currentAmps: 224,
    powerFactor: 0.96,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 42000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-03',
    name: 'Auyo 11kV Feeder',
    townName: 'Auyo',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.12,
    ratedCapacityMW: 5.0,
    currentMW: 3.8,
    reactiveMVAR: 0.9,
    currentAmps: 208,
    powerFactor: 0.97,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 31000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-04',
    name: 'Malam Madori 11kV Feeder',
    townName: 'Malam Madori',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.08,
    ratedCapacityMW: 5.5,
    currentMW: 4.4,
    reactiveMVAR: 1.2,
    currentAmps: 241,
    powerFactor: 0.96,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 45000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-05',
    name: 'Guri 11kV Feeder',
    townName: 'Guri',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.05,
    ratedCapacityMW: 4.0,
    currentMW: 2.7,
    reactiveMVAR: 0.7,
    currentAmps: 148,
    powerFactor: 0.97,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 26000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-06',
    name: 'Kirikasamma 11kV Feeder',
    townName: 'Kirikasamma',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.10,
    ratedCapacityMW: 4.5,
    currentMW: 3.1,
    reactiveMVAR: 0.8,
    currentAmps: 170,
    powerFactor: 0.96,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 29000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-07',
    name: 'Kaugama 11kV Feeder',
    townName: 'Kaugama',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.14,
    ratedCapacityMW: 4.5,
    currentMW: 2.9,
    reactiveMVAR: 0.75,
    currentAmps: 159,
    powerFactor: 0.96,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 28000,
    protectionTripped: false,
  },
  {
    id: 'FDR-11K-08',
    name: 'Birniwa 11kV Feeder',
    townName: 'Birniwa',
    substation: 'FutureX 132/33/11kV Substation',
    ratedVoltageKV: 11,
    actualVoltageKV: 11.06,
    ratedCapacityMW: 4.5,
    currentMW: 3.2,
    reactiveMVAR: 0.85,
    currentAmps: 175,
    powerFactor: 0.96,
    frequencyHz: 50.00,
    breakerState: 'CLOSED',
    overloadThresholdPct: 90,
    isCriticalCustomer: false,
    customersCount: 33000,
    protectionTripped: false,
  },
];

// Transformers at FutureX Substation: 132/33kV Power Transformers & 33/11kV Injection Transformers
const INITIAL_TRANSFORMERS: TransformerUnit[] = [
  {
    id: 'TX-132-T1',
    name: 'Power Transformer T1A (60 MVA)',
    designation: '132/33kV Power Transformer',
    ratingMVA: 60,
    highKV: 132,
    lowKV: 33,
    oilTempC: 58.2,
    windingTempC: 66.4,
    ambientTempC: 34.2,
    tapPosition: 9,
    tapMax: 17,
    tapMin: 1,
    loadPct: 54,
    activeMW: 16.2,
    reactiveMVAR: 4.2,
    sf6GasPressureBar: 6.2,
    coolingFansAuto: true,
    coolingFansRunning: false,
    status: 'NORMAL',
  },
  {
    id: 'TX-132-T2',
    name: 'Power Transformer T2A (60 MVA)',
    designation: '132/33kV Power Transformer',
    ratingMVA: 60,
    highKV: 132,
    lowKV: 33,
    oilTempC: 55.6,
    windingTempC: 63.8,
    ambientTempC: 34.2,
    tapPosition: 9,
    tapMax: 17,
    tapMin: 1,
    loadPct: 45,
    activeMW: 13.2,
    reactiveMVAR: 3.6,
    sf6GasPressureBar: 6.3,
    coolingFansAuto: true,
    coolingFansRunning: false,
    status: 'NORMAL',
  },
  {
    id: 'TX-33-TR1',
    name: 'Injection Transformer TR-1 (15 MVA)',
    designation: '33/11kV Step-down to 11kV Bus A',
    ratingMVA: 15,
    highKV: 33,
    lowKV: 11,
    oilTempC: 54.0,
    windingTempC: 61.2,
    ambientTempC: 34.2,
    tapPosition: 5,
    tapMax: 9,
    tapMin: 1,
    loadPct: 76,
    activeMW: 15.6,
    reactiveMVAR: 4.1,
    sf6GasPressureBar: 6.1,
    coolingFansAuto: true,
    coolingFansRunning: true,
    status: 'NORMAL',
  },
  {
    id: 'TX-33-TR2',
    name: 'Injection Transformer TR-2 (15 MVA)',
    designation: '33/11kV Step-down to 11kV Bus B',
    ratingMVA: 15,
    highKV: 33,
    lowKV: 11,
    oilTempC: 52.8,
    windingTempC: 59.7,
    ambientTempC: 34.2,
    tapPosition: 5,
    tapMax: 9,
    tapMin: 1,
    loadPct: 69,
    activeMW: 13.8,
    reactiveMVAR: 3.7,
    sf6GasPressureBar: 6.2,
    coolingFansAuto: true,
    coolingFansRunning: true,
    status: 'NORMAL',
  },
];

export const DispatchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Operators
  const [operators, setOperators] = useState<OperatorProfile[]>(() => {
    const saved = localStorage.getItem('futurex_operators');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((op: Partial<OperatorProfile>, idx: number) => ({
            ...DEFAULT_OPERATORS[idx % DEFAULT_OPERATORS.length],
            ...op,
            pin: op.pin || DEFAULT_OPERATORS[idx % DEFAULT_OPERATORS.length]?.pin || '1234',
            badgeNumber: op.badgeNumber || DEFAULT_OPERATORS[idx % DEFAULT_OPERATORS.length]?.badgeNumber || `TCN-FX-${7040 + idx * 30}`,
            lastLogin: op.lastLogin || 'Today, 06:00 WAT',
          }));
        }
      } catch {
        // fallback
      }
    }
    return DEFAULT_OPERATORS;
  });

  const [activeOperator, setActiveOperator] = useState<OperatorProfile>(() => {
    return operators[0] || DEFAULT_OPERATORS[0];
  });

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    const saved = localStorage.getItem('futurex_is_logged_in');
    return saved !== null ? saved === 'true' : true;
  });

  const [currentSession, setCurrentSession] = useState<OperatorSession | null>(() => {
    const saved = localStorage.getItem('futurex_current_session');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    const initialOp = DEFAULT_OPERATORS[0];
    return {
      sessionId: 'SES-001',
      operatorId: initialOp.id,
      operatorName: initialOp.name,
      role: initialOp.role,
      shift: initialOp.shift,
      loginTime: new Date().toLocaleTimeString([], { hour12: false }),
      loginDate: new Date().toLocaleDateString(),
      isActive: true,
    };
  });

  const [isLoginModalOpen, setIsLoginModalOpen] = useState<boolean>(false);
  const openLoginModal = useCallback(() => setIsLoginModalOpen(true), []);
  const closeLoginModal = useCallback(() => setIsLoginModalOpen(false), []);

  // State
  const [feeders, setFeeders] = useState<FeederLine[]>(INITIAL_11KV_FEEDERS);
  const [transformers, setTransformers] = useState<TransformerUnit[]>(() => {
    const saved = localStorage.getItem('futurex_transformers');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 4) {
          return parsed;
        }
      } catch {
        // fallback
      }
    }
    return INITIAL_TRANSFORMERS;
  });

  const DEFAULT_SUBSTATION_PARAMS: SubstationElectricalParams = {
    incomingVoltage132kV: 132.4,
    busVoltage33kVOffset: 0,
    busVoltage11kVAOffset: 0,
    busVoltage11kVBOffset: 0,
    baseFrequencyHz: 50.0,
    ambientTempC: 34.2,
    stationBatteryVoltDC: 118.5,
    sf6GasPressureBar: 6.2,
    powerFactorOverride: null,
    txLossMW: 0.6,
  };

  const [substationParams, setSubstationParams] = useState<SubstationElectricalParams>(() => {
    const saved = localStorage.getItem('futurex_substation_params');
    if (saved) {
      try {
        return { ...DEFAULT_SUBSTATION_PARAMS, ...JSON.parse(saved) };
      } catch {
        // fallback
      }
    }
    return DEFAULT_SUBSTATION_PARAMS;
  });

  const [alerts, setAlerts] = useState<DispatchAlert[]>([]);
  const [inconvenienceEvents, setInconvenienceEvents] = useState<InconvenienceRecord[]>(() => {
    const saved = localStorage.getItem('futurex_inconveniences');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback
      }
    }
    return [];
  });
  const [activeScenario, setActiveScenario] = useState<string>('Normal Grid Operation');
  const [soundMuted, setSoundMuted] = useState<boolean>(dispatchAudio.getMuted());
  const [activeSirenProfile, setActiveSirenProfile] = useState<SirenProfile>(
    dispatchAudio.getActiveSirenProfile()
  );
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    dispatchNotifier.getStatus().permission
  );
  const [smsRecipient, setSmsRecipient] = useState<string>(() => smsDispatcher.getRecipient());
  const [isSmsModalOpen, setIsSmsModalOpen] = useState<boolean>(false);
  const [isOperatorModalOpen, setIsOperatorModalOpen] = useState<boolean>(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState<boolean>(false);
  const [isParamsModalOpen, setIsParamsModalOpen] = useState<boolean>(false);

  const openSmsModal = useCallback(() => setIsSmsModalOpen(true), []);
  const closeSmsModal = useCallback(() => setIsSmsModalOpen(false), []);

  const openOperatorModal = useCallback(() => setIsOperatorModalOpen(true), []);
  const closeOperatorModal = useCallback(() => setIsOperatorModalOpen(false), []);

  const openStatusModal = useCallback(() => setIsStatusModalOpen(true), []);
  const closeStatusModal = useCallback(() => setIsStatusModalOpen(false), []);

  const openParamsModal = useCallback(() => setIsParamsModalOpen(true), []);
  const closeParamsModal = useCallback(() => setIsParamsModalOpen(false), []);

  const updateSmsRecipient = useCallback((phone: string) => {
    const updated = smsDispatcher.setRecipient(phone);
    setSmsRecipient(updated);
    dispatchAudio.playAckChime();
  }, []);

  const sendSMSAlert = useCallback(async (title: string, body: string) => {
    await smsDispatcher.sendSMS({
      title,
      body,
      type: 'OUTAGE',
    });
  }, []);

  // Electrical parameter hourly logs
  const [hourlyLogs, setHourlyLogs] = useState<ElectricalHourlyLog[]>(() => {
    const saved = localStorage.getItem('futurex_electrical_logs');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return [];
      }
    }
    // Seed initial historical log
    return [
      {
        id: 'LOG-HR-001',
        timestamp: '07:00:00',
        date: new Date().toLocaleDateString(),
        operatorId: 'FX-OP-01',
        operatorName: 'A. Muhammad Gandu',
        shift: 'Morning Shift (06:00 - 14:00)',
        voltage132kV: 132.4,
        voltage33kV: 33.2,
        voltage11kVBusA: 11.15,
        voltage11kVBusB: 11.12,
        frequencyHz: 50.02,
        ambientTempC: 33.8,
        stationBatteryVoltDC: 118.6,
        sf6GasPressureBar: 6.2,
        t1OilTempC: 58.2,
        t1WindingTempC: 66.4,
        t2OilTempC: 55.6,
        t2WindingTempC: 63.8,
        feederReadings: {
          'Hadejia 11kV Feeder': { currentAmps: 284, mw: 5.2, voltageKV: 11.15, status: 'CLOSED' },
          'Kafin Hausa 11kV Feeder': { currentAmps: 224, mw: 4.1, voltageKV: 11.10, status: 'CLOSED' },
          'Auyo 11kV Feeder': { currentAmps: 208, mw: 3.8, voltageKV: 11.12, status: 'CLOSED' },
          'Malam Madori 11kV Feeder': { currentAmps: 241, mw: 4.4, voltageKV: 11.08, status: 'CLOSED' },
          'Guri 11kV Feeder': { currentAmps: 148, mw: 2.7, voltageKV: 11.05, status: 'CLOSED' },
          'Kirikasamma 11kV Feeder': { currentAmps: 170, mw: 3.1, voltageKV: 11.10, status: 'CLOSED' },
          'Kaugama 11kV Feeder': { currentAmps: 159, mw: 2.9, voltageKV: 11.14, status: 'CLOSED' },
          'Birniwa 11kV Feeder': { currentAmps: 175, mw: 3.2, voltageKV: 11.06, status: 'CLOSED' },
        },
        totalLoadMW: 29.4,
        totalCurrentAmps: 1609,
        remarks: 'Normal morning load. All 8 receiving 11kV town feeders energized. Battery bank on float charge.',
      },
    ];
  });

  // Shift & Dispatch Logs
  const [logs, setLogs] = useState<DispatchLogEntry[]>([
    {
      id: 'LOG-001',
      timestamp: new Date(Date.now() - 3600000).toLocaleTimeString(),
      operatorId: activeOperator.id,
      operatorName: activeOperator.name,
      action: 'Shift Handover Accepted',
      equipment: 'FutureX 132/33kV Control Room',
      details: 'Assumed duty as Lead Despatch Operator. All 8 11kV feeders in service. System frequency 50.00 Hz.',
      category: 'COMMUNICATION',
    },
  ]);

  const prevFrequencyRef = useRef<number>(50.00);
  const isContinuousSirenPlayingRef = useRef<boolean>(false);

  // Persistence helpers
  useEffect(() => {
    localStorage.setItem('futurex_operators', JSON.stringify(operators));
  }, [operators]);

  useEffect(() => {
    localStorage.setItem('futurex_electrical_logs', JSON.stringify(hourlyLogs));
  }, [hourlyLogs]);

  useEffect(() => {
    localStorage.setItem('futurex_transformers', JSON.stringify(transformers));
  }, [transformers]);

  useEffect(() => {
    localStorage.setItem('futurex_substation_params', JSON.stringify(substationParams));
  }, [substationParams]);

  useEffect(() => {
    localStorage.setItem('futurex_inconveniences', JSON.stringify(inconvenienceEvents));
  }, [inconvenienceEvents]);

  // Compute live substation metrics
  const totalFeederLoadMW = feeders
    .filter((f) => f.breakerState === 'CLOSED')
    .reduce((sum, f) => sum + f.currentMW, 0);

  const totalFeederMVAR = feeders
    .filter((f) => f.breakerState === 'CLOSED')
    .reduce((sum, f) => sum + f.reactiveMVAR, 0);

  const totalCapacityMW = feeders.reduce((sum, f) => sum + f.ratedCapacityMW, 0);

  const apparentPowerMVA = Math.sqrt(
    totalFeederLoadMW * totalFeederLoadMW + totalFeederMVAR * totalFeederMVAR
  );
  const calculatedPowerFactor =
    apparentPowerMVA > 0 ? Number((totalFeederLoadMW / apparentPowerMVA).toFixed(3)) : 0.96;
  const powerFactor =
    substationParams.powerFactorOverride !== null && substationParams.powerFactorOverride > 0
      ? Number(substationParams.powerFactorOverride.toFixed(3))
      : calculatedPowerFactor;

  // Realistic frequency dynamics around operator-configured base frequency (default 50.00 Hz)
  const baseFreq = substationParams.baseFrequencyHz;
  const loadDeficitMW = totalFeederLoadMW - 29.4;
  const liveFreq = Number((baseFreq - loadDeficitMW * 0.008).toFixed(3));

  const tx0NomTap = Math.max(1, Math.round((transformers[0].tapMin + transformers[0].tapMax) / 2));
  const tx2NomTap = Math.max(1, Math.round((transformers[2].tapMin + transformers[2].tapMax) / 2));
  const tx3NomTap = Math.max(1, Math.round((transformers[3].tapMin + transformers[3].tapMax) / 2));

  const busVoltage33kV = Number(
    (
      (substationParams.incomingVoltage132kV / 4.0) * (transformers[0].tapPosition / tx0NomTap) +
      substationParams.busVoltage33kVOffset
    ).toFixed(2)
  );
  const busVoltage11kVA = Number(
    (
      (busVoltage33kV / 3.0) * (transformers[2].tapPosition / tx2NomTap) +
      substationParams.busVoltage11kVAOffset
    ).toFixed(2)
  );
  const busVoltage11kVB = Number(
    (
      (busVoltage33kV / 3.0) * (transformers[3].tapPosition / tx3NomTap) +
      substationParams.busVoltage11kVBOffset
    ).toFixed(2)
  );

  const outageCount = feeders.filter(
    (f) => f.breakerState !== 'CLOSED' || f.protectionTripped
  ).length;

  const activeCriticalAlerts = alerts.filter(
    (a) => a.severity === 'CRITICAL' && !a.cleared
  ).length;

  let gridStatus: GridStatus = 'NORMAL';
  if (activeCriticalAlerts > 0 || outageCount > 0 || Math.abs(liveFreq - 50.0) > 0.3) {
    gridStatus = activeCriticalAlerts > 1 || Math.abs(liveFreq - 50.0) > 0.6 ? 'EMERGENCY' : 'ALERT';
  }

  const metrics: SubstationMetrics = {
    substationName: 'FutureX Substation',
    substationType: '132/33/11kV Transmission Substation',
    incomingVoltage132kV: Number(substationParams.incomingVoltage132kV.toFixed(1)),
    busVoltage33kV,
    busVoltage11kVA,
    busVoltage11kVB,
    frequencyHz: liveFreq,
    rocofHzPerSec: Number(((liveFreq - prevFrequencyRef.current) / 2.0).toFixed(3)),
    totalIncomingMW: Number((totalFeederLoadMW + substationParams.txLossMW).toFixed(1)),
    totalFeederLoadMW: Number(totalFeederLoadMW.toFixed(1)),
    totalCapacityMW,
    totalReactiveMVAR: Number(totalFeederMVAR.toFixed(1)),
    powerFactor,
    ambientTempC: Number(substationParams.ambientTempC.toFixed(1)),
    stationBatteryVoltDC: Number(substationParams.stationBatteryVoltDC.toFixed(1)),
    sf6GasPressureBar: Number(substationParams.sf6GasPressureBar.toFixed(1)),
    gridStatus,
    outageCount,
    criticalAlertCount: activeCriticalAlerts,
    activeOperator,
  };

  // Real-time live telemetry anomaly evaluation (Lines, Transformers, Voltages, Currents, Aux)
  const nowTimeStr = new Date().toLocaleTimeString([], { hour12: false });
  const nowDateStr = new Date().toLocaleDateString();
  const liveInconveniences: InconvenienceRecord[] = [];

  // 1. Busbar Over-Voltage / Low-Voltage
  if (metrics.incomingVoltage132kV > 138.6) {
    liveInconveniences.push({
      id: 'LIVE-OV-132',
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: 'OVER_VOLTAGE',
      scope: 'BUSBAR',
      equipmentId: 'BUS-132KV',
      equipmentName: '132kV Incoming Transmission Bus',
      severity: metrics.incomingVoltage132kV > 142 ? 'CRITICAL' : 'WARNING',
      measuredValue: `${metrics.incomingVoltage132kV} kV`,
      nominalLimit: '125.4 – 138.6 kV (±5%)',
      impactSummary: 'Excessive dielectric insulation stress on 132kV switchgear, arresters, and T1A/T2A primary windings.',
      affectedCustomers: 0,
      lostMW: 0,
      rootCause: 'Upstream grid reactive surplus / sudden load rejection or incorrect OLTC tap setting.',
      recommendedAction: 'Step down OLTC tap on T1A/T2A or request grid dispatch voltage reduction.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  } else if (metrics.incomingVoltage132kV < 125.4) {
    liveInconveniences.push({
      id: 'LIVE-LV-132',
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: 'LOW_VOLTAGE',
      scope: 'BUSBAR',
      equipmentId: 'BUS-132KV',
      equipmentName: '132kV Incoming Transmission Bus',
      severity: metrics.incomingVoltage132kV < 120 ? 'CRITICAL' : 'WARNING',
      measuredValue: `${metrics.incomingVoltage132kV} kV`,
      nominalLimit: '125.4 – 138.6 kV (±5%)',
      impactSummary: 'Under-voltage cascade across 33kV and 11kV receiving buses; risk of motor stalling & Relay 27 trips.',
      affectedCustomers: 294000,
      lostMW: 0,
      rootCause: 'Heavy regional demand sag or weak 132kV transmission corridor.',
      recommendedAction: 'Raise T1A/T2A OLTC taps and shed non-critical feeders if voltage drops below 120 kV.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  }

  if (metrics.busVoltage33kV > 34.65 || metrics.busVoltage33kV < 31.35) {
    const isOver = metrics.busVoltage33kV > 34.65;
    liveInconveniences.push({
      id: `LIVE-${isOver ? 'OV' : 'LV'}-33`,
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: isOver ? 'OVER_VOLTAGE' : 'LOW_VOLTAGE',
      scope: 'BUSBAR',
      equipmentId: 'BUS-33KV',
      equipmentName: '33kV Main Switchboard Bus',
      severity: 'WARNING',
      measuredValue: `${metrics.busVoltage33kV} kV`,
      nominalLimit: '31.35 – 34.65 kV',
      impactSummary: isOver
        ? '33kV secondary bus over-voltage impacting injection transformers TR-1 & TR-2.'
        : '33kV secondary bus low voltage depressing downstream 11kV town feeders.',
      affectedCustomers: isOver ? 0 : 294000,
      lostMW: 0,
      rootCause: isOver ? 'High incoming 132kV or elevated tap position.' : 'Low 132kV infeed or heavy 33kV draw.',
      recommendedAction: isOver ? 'Lower T1A/T2A OLTC tap.' : 'Raise T1A/T2A OLTC tap.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  }

  if (metrics.busVoltage11kVA > 11.55 || metrics.busVoltage11kVA < 10.45) {
    const isOver = metrics.busVoltage11kVA > 11.55;
    liveInconveniences.push({
      id: `LIVE-${isOver ? 'OV' : 'LV'}-11A`,
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: isOver ? 'OVER_VOLTAGE' : 'LOW_VOLTAGE',
      scope: 'BUSBAR',
      equipmentId: 'BUS-11KVA',
      equipmentName: '11kV Receiving Bus Section A',
      severity: 'WARNING',
      measuredValue: `${metrics.busVoltage11kVA} kV`,
      nominalLimit: '10.45 – 11.55 kV',
      impactSummary: isOver
        ? 'Customer distribution transformers on Bus A exposed to over-excitation.'
        : 'Town feeders on Bus A experiencing brownout / low consumer voltage.',
      affectedCustomers: 168000,
      lostMW: 0,
      rootCause: isOver ? 'TR-1 tap too high or sudden feeder loss.' : 'TR-1 tap too low or peak feeder current.',
      recommendedAction: isOver ? 'Lower TR-1 OLTC tap.' : 'Raise TR-1 OLTC tap.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  }

  // 2. Frequency drift
  if (Math.abs(metrics.frequencyHz - 50.0) > 0.25) {
    liveInconveniences.push({
      id: 'LIVE-FREQ-DRIFT',
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: 'FREQUENCY_DRIFT',
      scope: 'BUSBAR',
      equipmentId: 'GRID-FREQ',
      equipmentName: 'FutureX System Frequency Meter',
      severity: Math.abs(metrics.frequencyHz - 50.0) > 0.5 ? 'CRITICAL' : 'WARNING',
      measuredValue: `${metrics.frequencyHz.toFixed(2)} Hz`,
      nominalLimit: '49.80 – 50.20 Hz',
      impactSummary:
        metrics.frequencyHz < 50
          ? 'Under-frequency generation deficit; UFLS automatic shedding stages risk triggering.'
          : 'Over-frequency governor excursion on grid tie.',
      affectedCustomers: 0,
      lostMW: 0,
      rootCause: 'National grid generation-demand imbalance.',
      recommendedAction: 'Coordinate with NCC/RCC; prepare Stage 1 UFLS feeder shedding if < 49.40 Hz.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  }

  // 3. SF6 & DC Battery Aux
  if (metrics.sf6GasPressureBar < 5.5) {
    liveInconveniences.push({
      id: 'LIVE-SF6-LOW',
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: 'SF6_LOW',
      scope: 'BUSBAR',
      equipmentId: 'SWYD-SF6',
      equipmentName: '132kV SF6 Circuit Breaker Gas Bank',
      severity: metrics.sf6GasPressureBar < 5.0 ? 'CRITICAL' : 'WARNING',
      measuredValue: `${metrics.sf6GasPressureBar} bar`,
      nominalLimit: '≥ 5.8 bar',
      impactSummary: 'Reduced arc-quenching dielectric strength; risk of breaker lockout on fault.',
      affectedCustomers: 0,
      lostMW: 0,
      rootCause: 'Valve seal micro-leak or ambient pressure drop.',
      recommendedAction: 'Dispatch Switchyard Tech to inspect SF6 cylinder manifold and top up pressure.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  }

  if (metrics.stationBatteryVoltDC < 105 || metrics.stationBatteryVoltDC > 128) {
    liveInconveniences.push({
      id: 'LIVE-DC-BAT',
      timestamp: nowTimeStr,
      date: nowDateStr,
      category: 'BATTERY_LOW',
      scope: 'BUSBAR',
      equipmentId: 'AUX-110VDC',
      equipmentName: '110V DC Station Battery Bank',
      severity: 'WARNING',
      measuredValue: `${metrics.stationBatteryVoltDC} V DC`,
      nominalLimit: '108.0 – 125.0 V DC',
      impactSummary: 'Protection relay trip coils and SCADA RTU backup supply degraded.',
      affectedCustomers: 0,
      lostMW: 0,
      rootCause: 'Float charger fault or deep discharge cycle.',
      recommendedAction: 'Inspect DC battery charger rectifier and equalize cells.',
      status: 'ACTIVE',
      isLiveTelemetry: true,
    });
  }

  // 4. All 8 x 11kV Feeders (Tripping, Over-Current, Low-Current, Over/Low Feeder Voltage)
  feeders.forEach((f) => {
    if (f.breakerState !== 'CLOSED' || f.protectionTripped) {
      const isEarthFault = f.relayTarget === 'Earth Fault 51N' || f.tripReason?.toLowerCase().includes('earth');
      liveInconveniences.push({
        id: `LIVE-TRIP-${f.id}`,
        timestamp: nowTimeStr,
        date: nowDateStr,
        category: isEarthFault ? 'EARTH_FAULT' : 'TRIPPING',
        scope: 'LINE',
        equipmentId: f.id,
        equipmentName: f.name,
        severity: 'CRITICAL',
        measuredValue: `${f.breakerState} (0 A / 0 MW)`,
        nominalLimit: `CLOSED (${f.ratedCapacityMW} MW rated)`,
        impactSummary: `${f.townName} de-energized: ${f.currentMW.toFixed(1)} MW unserved across ${f.customersCount.toLocaleString()} customers.`,
        affectedCustomers: f.customersCount,
        lostMW: Number(f.currentMW.toFixed(2)),
        rootCause: f.tripReason || 'Breaker opened / Protection relay operation.',
        recommendedAction: `Verify ${f.relayTarget || '50/51 & 51N'} flags, patrol ${f.townName} line, and close CB.`,
        status: 'ACTIVE',
        isLiveTelemetry: true,
      });
    } else {
      const loadRatio = f.ratedCapacityMW > 0 ? (f.currentMW / f.ratedCapacityMW) * 100 : 0;
      const ratedAmps = Math.round((f.ratedCapacityMW * 1000) / (Math.sqrt(3) * f.ratedVoltageKV * 0.96));

      if (loadRatio >= f.overloadThresholdPct || f.currentAmps >= ratedAmps * 0.92) {
        liveInconveniences.push({
          id: `LIVE-OC-${f.id}`,
          timestamp: nowTimeStr,
          date: nowDateStr,
          category: 'OVER_CURRENT',
          scope: 'LINE',
          equipmentId: f.id,
          equipmentName: f.name,
          severity: loadRatio >= 100 ? 'CRITICAL' : 'WARNING',
          measuredValue: `${f.currentAmps} A (${f.currentMW} MW / ${loadRatio.toFixed(0)}%)`,
          nominalLimit: `≤ ${ratedAmps} A (${f.ratedCapacityMW} MW)`,
          impactSummary: 'Conductor overheating, accelerated sag, and imminent Relay 50/51 overcurrent trip.',
          affectedCustomers: f.customersCount,
          lostMW: 0,
          rootCause: 'Peak town consumption or irrigation pumping load surge.',
          recommendedAction: 'Monitor closely, back-feed lateral via tie switch, or shed non-priority load.',
          status: 'ACTIVE',
          isLiveTelemetry: true,
        });
      } else if (f.currentAmps < 75 || loadRatio < 25) {
        liveInconveniences.push({
          id: `LIVE-LC-${f.id}`,
          timestamp: nowTimeStr,
          date: nowDateStr,
          category: 'LOW_CURRENT',
          scope: 'LINE',
          equipmentId: f.id,
          equipmentName: f.name,
          severity: 'WARNING',
          measuredValue: `${f.currentAmps} A (${f.currentMW} MW / ${loadRatio.toFixed(0)}%)`,
          nominalLimit: `≥ 75 A (Normal band 25–90%)`,
          impactSummary: `Abnormal low current draw on ${f.townName} line; possible blown D-fuse, open jumper, or broken downstream conductor.`,
          affectedCustomers: Math.round(f.customersCount * 0.35),
          lostMW: Number(Math.max(0, 2.2 - f.currentMW).toFixed(2)),
          rootCause: 'Downstream lateral isolation, open-phase conductor fault, or collapsed feeder demand.',
          recommendedAction: `Dispatch fault patrol team to check ${f.townName} sectionalizers & distribution transformers.`,
          status: 'ACTIVE',
          isLiveTelemetry: true,
        });
      }

      if (f.actualVoltageKV > 11.55 || f.actualVoltageKV < 10.45) {
        const isHigh = f.actualVoltageKV > 11.55;
        liveInconveniences.push({
          id: `LIVE-${isHigh ? 'OV' : 'LV'}-${f.id}`,
          timestamp: nowTimeStr,
          date: nowDateStr,
          category: isHigh ? 'OVER_VOLTAGE' : 'LOW_VOLTAGE',
          scope: 'LINE',
          equipmentId: f.id,
          equipmentName: f.name,
          severity: 'WARNING',
          measuredValue: `${f.actualVoltageKV} kV`,
          nominalLimit: '10.45 – 11.55 kV',
          impactSummary: isHigh
            ? `${f.townName} receiving voltage above +5% statutory ceiling.`
            : `${f.townName} receiving voltage below -5% statutory floor.`,
          affectedCustomers: f.customersCount,
          lostMW: 0,
          rootCause: isHigh ? 'Excessive bus voltage or reactive feedback.' : 'Heavy feeder voltage drop.',
          recommendedAction: 'Adjust 33/11kV injection transformer OLTC tap.',
          status: 'ACTIVE',
          isLiveTelemetry: true,
        });
      }
    }
  });

  // 5. All 4 Transformers (Thermal Fault, Over-Current / High Load %)
  transformers.forEach((tx) => {
    if (tx.windingTempC > 85 || tx.oilTempC > 80 || tx.status !== 'NORMAL') {
      liveInconveniences.push({
        id: `LIVE-TXFAULT-${tx.id}`,
        timestamp: nowTimeStr,
        date: nowDateStr,
        category: 'TRANSFORMER_FAULT',
        scope: 'TRANSFORMER',
        equipmentId: tx.id,
        equipmentName: tx.name,
        severity: tx.windingTempC > 95 || tx.status === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
        measuredValue: `Wdg ${tx.windingTempC}°C / Oil ${tx.oilTempC}°C`,
        nominalLimit: 'Wdg ≤ 85°C / Oil ≤ 80°C',
        impactSummary: 'Transformer insulation thermal degradation; risk of Buchholz gas trip or winding failure.',
        affectedCustomers: 0,
        lostMW: 0,
        rootCause: 'Sustained overload, cooling fan failure, or high ambient heat.',
        recommendedAction: 'Force cooling fans ON, transfer load, or Replace / Upgrade Transformer MVA.',
        status: 'ACTIVE',
        isLiveTelemetry: true,
      });
    }
    if (tx.loadPct > 85) {
      liveInconveniences.push({
        id: `LIVE-TXOC-${tx.id}`,
        timestamp: nowTimeStr,
        date: nowDateStr,
        category: 'OVER_CURRENT',
        scope: 'TRANSFORMER',
        equipmentId: tx.id,
        equipmentName: tx.name,
        severity: tx.loadPct > 100 ? 'CRITICAL' : 'WARNING',
        measuredValue: `${tx.loadPct}% (${tx.activeMW} MW / ${tx.ratingMVA} MVA)`,
        nominalLimit: `≤ 85% (${tx.ratingMVA} MVA)`,
        impactSummary: `${tx.name} exceeding safe continuous loading threshold for current consumption demand.`,
        affectedCustomers: 0,
        lostMW: 0,
        rootCause: 'Growing town demand exceeding transformer nameplate MVA.',
        recommendedAction: 'Replace / Upgrade transformer with higher MVA unit or balance bus load.',
        status: 'ACTIVE',
        isLiveTelemetry: true,
      });
    }
  });

  // Adaptive sound and siren control based on active unacknowledged critical fault type
  useEffect(() => {
    const unacknowledgedCriticalAlerts = alerts.filter(
      (a) => a.severity === 'CRITICAL' && !a.acknowledged && !a.cleared
    );
    if (unacknowledgedCriticalAlerts.length > 0 && !soundMuted) {
      const latest = unacknowledgedCriticalAlerts[0];
      const profile =
        latest.sirenProfile || inferSirenProfile(`${latest.title} ${latest.details}`);
      setActiveSirenProfile(profile);
      dispatchAudio.setActiveSirenProfile(profile);
      if (!isContinuousSirenPlayingRef.current) {
        dispatchAudio.startContinuousSiren(profile);
        isContinuousSirenPlayingRef.current = true;
      }
    } else {
      if (isContinuousSirenPlayingRef.current) {
        dispatchAudio.stopContinuousSiren();
        isContinuousSirenPlayingRef.current = false;
      }
      setActiveSirenProfile('CRITICAL');
    }
  }, [alerts, soundMuted]);

  // Log dispatch entry
  const addLogEntry = useCallback(
    (
      category: DispatchLogEntry['category'],
      action: string,
      equipment: string,
      details: string
    ) => {
      const newEntry: DispatchLogEntry = {
        id: `LOG-${Date.now().toString().slice(-6)}`,
        timestamp: new Date().toLocaleTimeString(),
        operatorId: activeOperator.id,
        operatorName: activeOperator.name,
        action,
        equipment,
        details,
        category,
      };
      setLogs((prev) => [newEntry, ...prev.slice(0, 79)]);
    },
    [activeOperator]
  );

  // Trigger alert and automated push notification
  const triggerAlert = useCallback(
    (alert: Omit<DispatchAlert, 'id' | 'timestamp' | 'acknowledged' | 'cleared'>) => {
      const id = `ALT-${Date.now().toString().slice(-6)}`;
      const timestamp = new Date().toLocaleTimeString();
      const profile =
        alert.sirenProfile || inferSirenProfile(`${alert.title} ${alert.details}`);
      const fullAlert: DispatchAlert = {
        ...alert,
        id,
        timestamp,
        acknowledged: false,
        cleared: false,
        sirenProfile: profile,
      };

      setAlerts((prev) => [fullAlert, ...prev]);
      setActiveSirenProfile(profile);

      if (alert.severity === 'CRITICAL') {
        dispatchAudio.setActiveSirenProfile(profile);
        dispatchAudio.playSirenProfile(profile);
        // Automated SMS text message to +2348067254663
        smsDispatcher.sendSMS({
          title: `CRITICAL ALERT: ${alert.title}`,
          body: `${alert.equipmentName}: ${alert.details}`,
          type: 'OUTAGE',
          equipment: alert.equipmentName,
        });
      } else if (alert.severity === 'WARNING') {
        dispatchAudio.playWarningProfile(profile);
      }

      // Automated Push Notification with vibration to Android/PC
      dispatchNotifier.sendAlert({
        title: `[${alert.severity}] FutureX 132/33kV: ${alert.title}`,
        body: `${alert.equipmentName}: ${alert.details}`,
        severity: alert.severity,
        tag: `futurex-${alert.equipmentId}`,
      });

      addLogEntry(
        alert.severity === 'CRITICAL' ? 'OUTAGE' : 'PROTECTION',
        `ALARM: ${alert.title}`,
        alert.equipmentName,
        alert.details
      );
    },
    [addLogEntry]
  );

  // Live telemetry subtle fluctuation
  useEffect(() => {
    const interval = window.setInterval(() => {
      setFeeders((prev) =>
        prev.map((f) => {
          if (f.breakerState !== 'CLOSED') return f;
          const noise = (Math.random() - 0.5) * 0.12;
          const newMW = Math.max(0.5, Math.min(f.ratedCapacityMW, Number((f.currentMW + noise).toFixed(2))));
          const newAmps = Math.round((newMW * 1000) / (Math.sqrt(3) * f.actualVoltageKV * f.powerFactor));
          return {
            ...f,
            currentMW: newMW,
            currentAmps: newAmps,
          };
        })
      );

      // Transformer temperatures slight diurnal fluctuation
      setTransformers((prev) =>
        prev.map((t) => ({
          ...t,
          oilTempC: Number((t.oilTempC + (Math.random() - 0.5) * 0.08).toFixed(1)),
          windingTempC: Number((t.windingTempC + (Math.random() - 0.5) * 0.08).toFixed(1)),
        }))
      );

      prevFrequencyRef.current = liveFreq;
    }, 2500);

    return () => clearInterval(interval);
  }, [liveFreq]);

  // Operator management
  const setActiveOperatorById = useCallback(
    (id: string) => {
      const found = operators.find((op) => op.id === id);
      if (found) {
        setActiveOperator(found);
        dispatchAudio.playAckChime();
        addLogEntry(
          'COMMUNICATION',
          'Duty Operator Handover',
          'FutureX Console',
          `Active control handed over to ${found.name} (${found.role}, ${found.shift})`
        );
      }
    },
    [addLogEntry, operators]
  );

  const addOperator = useCallback((newOp: OperatorProfile) => {
    setOperators((prev) => [...prev, newOp]);
    setActiveOperator(newOp);
    dispatchAudio.playAckChime();
    addLogEntry(
      'COMMUNICATION',
      'New Operator Enrolled',
      'FutureX Console',
      `Registered operator: ${newOp.name} (${newOp.role}, ${newOp.shift})`
    );
  }, [addLogEntry]);

  // Update active operator's name and details
  const updateActiveOperator = useCallback(
    (updated: Partial<OperatorProfile>) => {
      setActiveOperator((prev) => {
        const next = { ...prev, ...updated };
        setOperators((ops) => ops.map((op) => (op.id === prev.id ? next : op)));
        addLogEntry(
          'COMMUNICATION',
          'Duty Operator Name / Profile Assigned',
          'FutureX Console',
          `Active operator name changed to: ${next.name} (${next.role}, ${next.shift})`
        );
        return next;
      });
      dispatchAudio.playAckChime();
    },
    [addLogEntry]
  );

  // Update any operator in the station directory
  const updateOperator = useCallback(
    (id: string, updated: Partial<OperatorProfile>) => {
      setOperators((ops) =>
        ops.map((op) => {
          if (op.id === id) {
            const next = { ...op, ...updated };
            if (activeOperator.id === id) {
              setActiveOperator(next);
            }
            return next;
          }
          return op;
        })
      );
      dispatchAudio.playAckChime();
    },
    [activeOperator.id]
  );

  // Remove an operator
  const deleteOperator = useCallback(
    (id: string) => {
      setOperators((ops) => {
        if (ops.length <= 1) return ops;
        const next = ops.filter((op) => op.id !== id);
        if (activeOperator.id === id) {
          setActiveOperator(next[0]);
        }
        return next;
      });
      dispatchAudio.playAckChime();
    },
    [activeOperator.id]
  );

  // Unique Operator Login, Logout, Lock, and PIN management
  const loginOperator = useCallback(
    (id: string, pin: string) => {
      const op = operators.find((o) => o.id === id);
      if (!op) {
        return { success: false, error: 'Operator profile not found.' };
      }
      if (op.pin !== pin) {
        dispatchAudio.playWarningChime();
        return { success: false, error: 'Incorrect PIN. Authorization denied.' };
      }

      const now = new Date();
      const newSession: OperatorSession = {
        sessionId: `SES-${Date.now().toString().slice(-6)}`,
        operatorId: op.id,
        operatorName: op.name,
        role: op.role,
        shift: op.shift,
        loginTime: now.toLocaleTimeString([], { hour12: false }),
        loginDate: now.toLocaleDateString(),
        isActive: true,
      };

      setActiveOperator(op);
      setCurrentSession(newSession);
      setIsLoggedIn(true);
      setIsLoginModalOpen(false);

      const loginTimestampStr = `${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      setOperators((prev) =>
        prev.map((o) => (o.id === id ? { ...o, lastLogin: loginTimestampStr } : o))
      );

      localStorage.setItem('futurex_is_logged_in', 'true');
      localStorage.setItem('futurex_current_session', JSON.stringify(newSession));

      dispatchAudio.playAckChime();
      addLogEntry(
        'COMMUNICATION',
        'Operator Authenticated / Shift Login',
        'SCADA Security Gateway',
        `Operator ${op.name} (${op.id}) authenticated with PIN. Assumed active control of FutureX 132/33kV.`
      );

      return { success: true };
    },
    [operators, addLogEntry]
  );

  const authenticateOperatorViaQr = useCallback(
    (operatorId: string, deviceLabel = 'Mobile Handset') => {
      const op = operators.find((o) => o.id === operatorId);
      if (!op) {
        return { success: false, error: 'Operator profile not found.' };
      }

      const now = new Date();
      const newSession: OperatorSession = {
        sessionId: `SES-QR-${Date.now().toString().slice(-6)}`,
        operatorId: op.id,
        operatorName: op.name,
        role: op.role,
        shift: op.shift,
        loginTime: now.toLocaleTimeString([], { hour12: false }),
        loginDate: now.toLocaleDateString(),
        isActive: true,
      };

      setActiveOperator(op);
      setCurrentSession(newSession);
      setIsLoggedIn(true);
      setIsLoginModalOpen(false);

      const loginTimestampStr = `${now.toLocaleDateString()} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      setOperators((prev) =>
        prev.map((o) => (o.id === operatorId ? { ...o, lastLogin: loginTimestampStr } : o))
      );

      localStorage.setItem('futurex_is_logged_in', 'true');
      localStorage.setItem('futurex_current_session', JSON.stringify(newSession));

      dispatchAudio.playAckChime();
      addLogEntry(
        'COMMUNICATION',
        'Operator Authenticated via Mobile QR Scan',
        'SCADA Security Gateway',
        `Operator ${op.name} (${op.id}) authenticated desktop terminal via ${deviceLabel} QR verification.`
      );

      return { success: true };
    },
    [operators, addLogEntry]
  );

  const logoutOperator = useCallback(() => {
    if (currentSession) {
      const endedSession = {
        ...currentSession,
        logoutTime: new Date().toLocaleTimeString([], { hour12: false }),
        isActive: false,
      };
      setCurrentSession(endedSession);
      localStorage.setItem('futurex_current_session', JSON.stringify(endedSession));
    }
    setIsLoggedIn(false);
    localStorage.setItem('futurex_is_logged_in', 'false');
    setIsLoginModalOpen(true);
    dispatchAudio.playWarningChime();
    addLogEntry(
      'COMMUNICATION',
      'Operator Logged Out / Console Secured',
      'SCADA Security Gateway',
      `Operator ${activeOperator.name} signed off duty. SCADA controls secured.`
    );
  }, [currentSession, activeOperator.name, addLogEntry]);

  const lockConsole = useCallback(() => {
    setIsLoggedIn(false);
    localStorage.setItem('futurex_is_logged_in', 'false');
    setIsLoginModalOpen(true);
    dispatchAudio.playWarningChime();
    addLogEntry(
      'COMMUNICATION',
      'Console Lock Screen Engaged',
      'SCADA Security Gateway',
      `Station console locked by Operator ${activeOperator.name}. PIN authorization required to operate breakers.`
    );
  }, [activeOperator.name, addLogEntry]);

  const unlockConsole = useCallback(
    (pin: string) => {
      if (activeOperator.pin === pin) {
        setIsLoggedIn(true);
        localStorage.setItem('futurex_is_logged_in', 'true');
        setIsLoginModalOpen(false);
        dispatchAudio.playAckChime();
        addLogEntry(
          'COMMUNICATION',
          'Console Unlocked',
          'SCADA Security Gateway',
          `Console unlocked by ${activeOperator.name} via security PIN.`
        );
        return { success: true };
      } else {
        dispatchAudio.playWarningChime();
        return { success: false, error: 'Incorrect PIN. Console remains locked.' };
      }
    },
    [activeOperator, addLogEntry]
  );

  const updateOperatorPin = useCallback(
    (id: string, oldPin: string, newPin: string) => {
      const op = operators.find((o) => o.id === id);
      if (!op) return { success: false, error: 'Operator not found.' };
      if (op.pin !== oldPin) {
        return { success: false, error: 'Current PIN is incorrect.' };
      }
      if (!newPin || newPin.length < 4) {
        return { success: false, error: 'New PIN must be at least 4 digits.' };
      }

      setOperators((prev) =>
        prev.map((o) => (o.id === id ? { ...o, pin: newPin } : o))
      );
      if (activeOperator.id === id) {
        setActiveOperator((prev) => ({ ...prev, pin: newPin }));
      }

      dispatchAudio.playAckChime();
      addLogEntry(
        'COMMUNICATION',
        'Operator PIN Changed',
        'SCADA Security Gateway',
        `Security PIN updated for Operator ${op.name} (${op.id}).`
      );
      return { success: true };
    },
    [operators, activeOperator.id, addLogEntry]
  );

  // Update Feeder name, town, or capacity
  const updateFeeder = useCallback((id: string, updated: Partial<FeederLine>) => {
    setFeeders((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...updated } : f))
    );
    dispatchAudio.playAckChime();
  }, []);

  // Feeder Breaker Toggle (Trip / Close)
  const toggleFeederBreaker = useCallback(
    (feederId: string) => {
      if (!isLoggedIn) {
        setIsLoginModalOpen(true);
        dispatchAudio.playWarningChime();
        return;
      }
      setFeeders((prev) =>
        prev.map((f) => {
          if (f.id !== feederId) return f;
          const willBeClosed = f.breakerState !== 'CLOSED';
          const nextState: BreakerState = willBeClosed ? 'CLOSED' : 'OPEN';

          dispatchAudio.playBreakerSound(willBeClosed ? 'CLOSE' : 'TRIP');

          addLogEntry(
            'PARAM_CHANGE',
            willBeClosed ? '11kV Feeder Breaker Closed' : '11kV Feeder Breaker Tripped/Opened',
            f.name,
            `${willBeClosed ? 'Re-energized' : 'Manual isolation by'} Operator ${activeOperator.name}. Load: ${f.currentMW} MW.`
          );

          if (!willBeClosed) {
            triggerAlert({
              equipmentId: f.id,
              equipmentName: f.name,
              severity: 'CRITICAL',
              title: `11kV LINE OUTAGE - ${f.townName.toUpperCase()}`,
              details: `${f.name} circuit breaker opened by Operator ${activeOperator.name}. ${f.customersCount.toLocaleString()} customers in ${f.townName} affected.`,
            });
            setInconvenienceEvents((prevInc) => [
              {
                id: `INC-${Date.now().toString().slice(-6)}`,
                timestamp: new Date().toLocaleTimeString([], { hour12: false }),
                date: new Date().toLocaleDateString(),
                category: 'TRIPPING',
                scope: 'LINE',
                equipmentId: f.id,
                equipmentName: f.name,
                severity: 'CRITICAL',
                measuredValue: `OPEN (0 A / 0 MW)`,
                nominalLimit: `CLOSED (${f.ratedCapacityMW} MW rated)`,
                impactSummary: `${f.townName} interrupted: ${f.currentMW} MW dropped (${f.customersCount.toLocaleString()} customers off).`,
                affectedCustomers: f.customersCount,
                lostMW: f.currentMW,
                rootCause: `Breaker opened manually by Operator ${activeOperator.name}.`,
                recommendedAction: 'Close breaker once switching clearance is confirmed.',
                status: 'ACTIVE',
              },
              ...prevInc.slice(0, 99),
            ]);
          } else {
            const nowT = new Date().toLocaleTimeString([], { hour12: false });
            setInconvenienceEvents((prevInc) =>
              prevInc.map((inc) =>
                inc.equipmentId === f.id && inc.status === 'ACTIVE'
                  ? { ...inc, status: 'RESOLVED', resolvedAt: nowT, resolvedBy: activeOperator.name }
                  : inc
              )
            );
          }

          return {
            ...f,
            breakerState: nextState,
            protectionTripped: false,
            tripReason: undefined,
          };
        })
      );
    },
    [isLoggedIn, activeOperator.name, addLogEntry, triggerAlert]
  );

  // Emergency load shed a specific feeder
  const emergencyShedFeeder = useCallback(
    (feederId: string, reason = 'Load Shedding Directive') => {
      if (!isLoggedIn) {
        setIsLoginModalOpen(true);
        dispatchAudio.playWarningChime();
        return;
      }
      setFeeders((prev) =>
        prev.map((f) => {
          if (f.id !== feederId) return f;
          dispatchAudio.playBreakerSound('TRIP');

          triggerAlert({
            equipmentId: f.id,
            equipmentName: f.name,
            severity: 'CRITICAL',
            title: `EMERGENCY LOAD SHED: ${f.townName.toUpperCase()}`,
            details: `${f.name} shed by Operator ${activeOperator.name}. Reason: ${reason}. Load relief: ${f.currentMW} MW.`,
            autoShedTriggered: true,
          });

          setInconvenienceEvents((prevInc) => [
            {
              id: `INC-${Date.now().toString().slice(-6)}`,
              timestamp: new Date().toLocaleTimeString([], { hour12: false }),
              date: new Date().toLocaleDateString(),
              category: 'TRIPPING',
              scope: 'LINE',
              equipmentId: f.id,
              equipmentName: f.name,
              severity: 'CRITICAL',
              measuredValue: `TRIPPED / SHED`,
              nominalLimit: `CLOSED (${f.ratedCapacityMW} MW)`,
              impactSummary: `Emergency shed on ${f.townName}: ${f.currentMW} MW dropped (${f.customersCount.toLocaleString()} customers off).`,
              affectedCustomers: f.customersCount,
              lostMW: f.currentMW,
              rootCause: reason,
              recommendedAction: 'Restore feeder after grid stability returns.',
              status: 'ACTIVE',
            },
            ...prevInc.slice(0, 99),
          ]);

          return {
            ...f,
            breakerState: 'TRIPPED',
            protectionTripped: true,
            tripReason: reason,
          };
        })
      );
    },
    [isLoggedIn, activeOperator.name, triggerAlert]
  );

  // Restore all 8 feeders and turn alarm OFF
  const restoreAllFeeders = useCallback(() => {
    if (!isLoggedIn) {
      setIsLoginModalOpen(true);
      dispatchAudio.playWarningChime();
      return;
    }
    // 1. Immediately turn off the alarm siren and play restoration chime
    dispatchAudio.stopContinuousSiren();
    dispatchAudio.playRestorationChime();
    isContinuousSirenPlayingRef.current = false;

    // 2. Mark all alerts cleared & acknowledged
    setAlerts((prev) => prev.map((a) => ({ ...a, acknowledged: true, cleared: true })));

    // Resolve all active inconvenience events
    const nowT = new Date().toLocaleTimeString([], { hour12: false });
    setInconvenienceEvents((prevInc) =>
      prevInc.map((inc) =>
        inc.status === 'ACTIVE'
          ? { ...inc, status: 'RESOLVED', resolvedAt: nowT, resolvedBy: activeOperator.name }
          : inc
      )
    );

    // 3. Close all 8 11kV receiving feeders
    setFeeders((prev) =>
      prev.map((f) => ({
        ...f,
        breakerState: 'CLOSED',
        protectionTripped: false,
        tripReason: undefined,
      }))
    );

    // 4. Reset transformers to normal
    setTransformers((prev) =>
      prev.map((t) => ({
        ...t,
        status: 'NORMAL',
        windingTempC: Math.min(66.4, t.windingTempC),
        oilTempC: Math.min(58.2, t.oilTempC),
      }))
    );

    // 5. Send automated SMS text message to +2348067254663
    smsDispatcher.sendSMS({
      title: 'SYSTEM RESTORED - ALARM OFF',
      body: `FutureX 132/33kV: All 8 receiving 11kV feeders (Hadejia, Kafin Hausa, Auyo, Malam Madori, Guri, Kirikasamma, Kaugama, Birniwa) closed & energized. Frequency 50.00 Hz nominal. Sirens deactivated. Operator: ${activeOperator.name}`,
      type: 'RESTORATION',
    });

    addLogEntry(
      'OUTAGE',
      'All 8 11kV Receiving Feeders Restored (Alarm Off)',
      'FutureX 11kV Switchboard',
      `Full re-energization executed by Operator ${activeOperator.name}. Alarm siren deactivated, SMS sent to +2348067254663.`
    );
  }, [isLoggedIn, activeOperator.name, addLogEntry]);

  // Transformer Tap Adjustment
  const adjustTransformerTap = useCallback(
    (txId: string, delta: number) => {
      if (!isLoggedIn) {
        setIsLoginModalOpen(true);
        dispatchAudio.playWarningChime();
        return;
      }
      setTransformers((prev) =>
        prev.map((t) => {
          if (t.id !== txId) return t;
          const newTap = Math.max(t.tapMin, Math.min(t.tapMax, t.tapPosition + delta));
          dispatchAudio.playBreakerSound('CLOSE');

          addLogEntry(
            'PARAM_CHANGE',
            'OLTC Tap Changer Position Changed',
            t.name,
            `Operator ${activeOperator.name} adjusted tap from ${t.tapPosition} to ${newTap}. Low-side voltage regulated.`
          );

          return {
            ...t,
            tapPosition: newTap,
          };
        })
      );
    },
    [isLoggedIn, activeOperator.name, addLogEntry]
  );

  // Toggle cooling fans
  const toggleCoolingFans = useCallback(
    (txId: string) => {
      setTransformers((prev) =>
        prev.map((t) => {
          if (t.id !== txId) return t;
          const nextRunning = !t.coolingFansRunning;
          addLogEntry(
            'PARAM_CHANGE',
            `Transformer Cooling Forced ${nextRunning ? 'ON' : 'OFF'}`,
            t.name,
            `Operator ${activeOperator.name} changed forced ventilation state.`
          );
          return {
            ...t,
            coolingFansRunning: nextRunning,
          };
        })
      );
    },
    [activeOperator.name, addLogEntry]
  );

  // Update transformer parameters
  const updateTransformer = useCallback(
    (txId: string, updated: Partial<TransformerUnit>) => {
      setTransformers((prev) =>
        prev.map((t) => {
          if (t.id !== txId) return t;
          const nextRating = updated.ratingMVA ?? t.ratingMVA;
          const nextMW = updated.activeMW ?? t.activeMW;
          const computedLoadPct =
            updated.loadPct !== undefined
              ? updated.loadPct
              : nextRating > 0
              ? Math.min(150, Math.round((nextMW / nextRating) * 100))
              : t.loadPct;
          const nextWdg = updated.windingTempC ?? t.windingTempC;
          const computedStatus: TransformerUnit['status'] =
            updated.status ?? (nextWdg > 95 ? 'CRITICAL' : nextWdg > 85 ? 'WARNING' : 'NORMAL');
          return {
            ...t,
            ...updated,
            loadPct: computedLoadPct,
            status: computedStatus,
          };
        })
      );
      dispatchAudio.playAckChime();
    },
    []
  );

  // Replace or upgrade a transformer in case of fault or consumption need
  const replaceTransformer = useCallback(
    (txId: string, replacement: Partial<TransformerUnit>, reason = 'Fault / Consumption Capacity Upgrade') => {
      if (!isLoggedIn) {
        setIsLoginModalOpen(true);
        dispatchAudio.playWarningChime();
        return;
      }

      setTransformers((prev) =>
        prev.map((t) => {
          if (t.id !== txId) return t;
          const newRating = replacement.ratingMVA ?? t.ratingMVA;
          const activeMW = replacement.activeMW ?? t.activeMW;
          const newLoadPct = newRating > 0 ? Math.min(150, Math.round((activeMW / newRating) * 100)) : t.loadPct;
          const newWindingTemp = replacement.windingTempC ?? 54.0;
          const newOilTemp = replacement.oilTempC ?? 47.5;
          const newStatus: TransformerUnit['status'] =
            newWindingTemp > 95 ? 'CRITICAL' : newWindingTemp > 85 ? 'WARNING' : 'NORMAL';

          const nextUnit: TransformerUnit = {
            ...t,
            ...replacement,
            id: t.id,
            ratingMVA: newRating,
            activeMW,
            loadPct: newLoadPct,
            oilTempC: newOilTemp,
            windingTempC: newWindingTemp,
            ambientTempC: substationParams.ambientTempC,
            status: newStatus,
          };

          addLogEntry(
            'PARAM_CHANGE',
            'Transformer Replaced / Upgraded',
            nextUnit.name,
            `Operator ${activeOperator.name} replaced ${t.name} (${t.ratingMVA} MVA) with ${nextUnit.name} (${nextUnit.ratingMVA} MVA, ${nextUnit.highKV}/${nextUnit.lowKV}kV). Reason: ${reason}. New loading: ${newLoadPct}%.`
          );

          return nextUnit;
        })
      );

      // Clear any active fault/overheat alert tied to this transformer
      setAlerts((prev) =>
        prev.map((a) =>
          a.equipmentId === txId ? { ...a, acknowledged: true, cleared: true } : a
        )
      );

      dispatchAudio.playRestorationChime();
    },
    [isLoggedIn, substationParams.ambientTempC, activeOperator.name, addLogEntry]
  );

  const resetTransformers = useCallback(() => {
    setTransformers(INITIAL_TRANSFORMERS);
    dispatchAudio.playAckChime();
    addLogEntry(
      'PARAM_CHANGE',
      'Transformers Restored to Baseline',
      'FutureX Switchyard',
      `Operator ${activeOperator.name} restored all 4 transformers to baseline substation ratings.`
    );
  }, [activeOperator.name, addLogEntry]);

  // Edit FutureX Substation electrical parameters
  const updateSubstationParams = useCallback(
    (updated: Partial<SubstationElectricalParams>, reason = 'Manual SCADA Parameter Calibration') => {
      setSubstationParams((prev) => {
        const next = { ...prev, ...updated };
        if (updated.ambientTempC !== undefined) {
          setTransformers((txs) =>
            txs.map((t) => ({ ...t, ambientTempC: Number(updated.ambientTempC) }))
          );
        }
        return next;
      });
      dispatchAudio.playAckChime();
      addLogEntry(
        'PARAM_CHANGE',
        'FutureX Electrical Parameters Edited',
        'FutureX 132/33/11kV Substation',
        `Operator ${activeOperator.name} updated electrical parameters (${reason}).`
      );
    },
    [activeOperator.name, addLogEntry]
  );

  const resetSubstationParams = useCallback(() => {
    setSubstationParams({
      incomingVoltage132kV: 132.4,
      busVoltage33kVOffset: 0,
      busVoltage11kVAOffset: 0,
      busVoltage11kVBOffset: 0,
      baseFrequencyHz: 50.0,
      ambientTempC: 34.2,
      stationBatteryVoltDC: 118.5,
      sf6GasPressureBar: 6.2,
      powerFactorOverride: null,
      txLossMW: 0.6,
    });
    dispatchAudio.playAckChime();
    addLogEntry(
      'PARAM_CHANGE',
      'FutureX Electrical Parameters Reset to Nominal',
      'FutureX 132/33/11kV Substation',
      `Operator ${activeOperator.name} reset substation electrical parameters to nominal defaults.`
    );
  }, [activeOperator.name, addLogEntry]);

  // Save hourly electrical parameter logsheet (snapsheet) entry
  const saveElectricalHourlyLog = useCallback(
    (logData: Omit<ElectricalHourlyLog, 'id' | 'timestamp' | 'date'>) => {
      const now = new Date();
      const newEntry: ElectricalHourlyLog = {
        ...logData,
        id: `LOG-HR-${Date.now().toString().slice(-6)}`,
        timestamp: now.toLocaleTimeString([], { hour12: false }),
        date: now.toLocaleDateString(),
      };
      setHourlyLogs((prev) => [newEntry, ...prev]);
      dispatchAudio.playAckChime();
      addLogEntry(
        'DISPATCH',
        'Hourly Electrical Logsheet Recorded',
        'FutureX Station Log',
        `Operator ${activeOperator.name} recorded parameters. Bus 132kV: ${logData.voltage132kV}kV, 33kV: ${logData.voltage33kV}kV, 11kV: ${logData.voltage11kVBusA}kV, Freq: ${logData.frequencyHz}Hz, Total Load: ${logData.totalLoadMW}MW.`
      );
    },
    [activeOperator.name, addLogEntry]
  );

  // Edit an existing saved snapsheet / hourly logsheet entry
  const updateHourlyLog = useCallback(
    (id: string, updated: Partial<ElectricalHourlyLog>) => {
      setHourlyLogs((prev) =>
        prev.map((log) => {
          if (log.id !== id) return log;
          const nextReadings = updated.feederReadings ?? log.feederReadings;
          const recalcMW = Object.values(nextReadings).reduce(
            (sum, item) => sum + (item.status === 'CLOSED' ? Number(item.mw) : 0),
            0
          );
          const recalcAmps = Object.values(nextReadings).reduce(
            (sum, item) => sum + (item.status === 'CLOSED' ? Number(item.currentAmps) : 0),
            0
          );
          return {
            ...log,
            ...updated,
            feederReadings: nextReadings,
            totalLoadMW:
              updated.totalLoadMW !== undefined
                ? updated.totalLoadMW
                : Number(recalcMW.toFixed(2)),
            totalCurrentAmps:
              updated.totalCurrentAmps !== undefined
                ? updated.totalCurrentAmps
                : Math.round(recalcAmps),
          };
        })
      );
      dispatchAudio.playAckChime();
      addLogEntry(
        'PARAM_CHANGE',
        'Snapsheet / Logsheet Entry Edited',
        id,
        `Operator ${activeOperator.name} modified saved snapsheet record ${id}.`
      );
    },
    [activeOperator.name, addLogEntry]
  );

  const deleteHourlyLog = useCallback((id: string) => {
    setHourlyLogs((prev) => prev.filter((l) => l.id !== id));
  }, []);

  // Alert acknowledgments
  const acknowledgeAlert = useCallback(
    (alertId: string) => {
      dispatchAudio.playAckChime();
      setAlerts((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
      );
      addLogEntry('ALARM_ACK', 'Alert Acknowledged by Operator', alertId, `Acknowledged by ${activeOperator.name}`);
    },
    [activeOperator.name, addLogEntry]
  );

  const acknowledgeAllAlerts = useCallback(() => {
    dispatchAudio.playAckChime();
    setAlerts((prev) => prev.map((a) => ({ ...a, acknowledged: true })));
    addLogEntry('ALARM_ACK', 'All Active Station Alarms Acknowledged', 'FutureX Console', `Silenced by ${activeOperator.name}`);
  }, [activeOperator.name, addLogEntry]);

  const clearResolvedAlerts = useCallback(() => {
    setAlerts((prev) => prev.filter((a) => !a.acknowledged));
  }, []);

  // Simulation drill scenarios for the user and operators
  const runScenario = useCallback(
    (scenarioKey: 'normal' | 'hadejia-trip' | 'kafin-hausa-trip' | 'tx-overheat' | 'grid-low-freq' | 'irrigation-surge') => {
      if (scenarioKey === 'normal') {
        setActiveScenario('Normal Grid Operation');
        dispatchAudio.stopContinuousSiren();
        dispatchAudio.playRestorationChime();
        isContinuousSirenPlayingRef.current = false;
        setFeeders(INITIAL_11KV_FEEDERS);
        setTransformers(INITIAL_TRANSFORMERS);
        setSubstationParams((prev) => ({
          ...prev,
          incomingVoltage132kV: 132.4,
          busVoltage33kVOffset: 0,
          busVoltage11kVAOffset: 0,
          busVoltage11kVBOffset: 0,
          baseFrequencyHz: 50.0,
        }));
        setAlerts([]);
        const nowT = new Date().toLocaleTimeString([], { hour12: false });
        setInconvenienceEvents((prevInc) =>
          prevInc.map((inc) =>
            inc.status === 'ACTIVE'
              ? { ...inc, status: 'RESOLVED', resolvedAt: nowT, resolvedBy: activeOperator.name }
              : inc
          )
        );
        addLogEntry('DISPATCH', 'Substation Reset to Normal Operation (Alarm Off)', 'FutureX Switchyard', 'All 8 11kV feeders and transformers nominal.');
        smsDispatcher.sendSMS({
          title: 'SYSTEM RESTORED (NORMAL)',
          body: `FutureX 132/33kV: All 8 receiving 11kV town feeders nominal. Grid frequency 50.00 Hz. Alarm siren deactivated. Operator: ${activeOperator.name}`,
          type: 'RESTORATION',
        });
      } else if (scenarioKey === 'hadejia-trip') {
        setActiveScenario('Hadejia 11kV Feeder Overcurrent Trip');
        setFeeders((prev) =>
          prev.map((f) => {
            if (f.id === 'FDR-11K-01') {
              return {
                ...f,
                breakerState: 'TRIPPED',
                protectionTripped: true,
                tripReason: 'Overcurrent Relay 50/51 Trip - Phase B-C Fault',
                relayTarget: 'Overcurrent 50/51',
              };
            }
            return f;
          })
        );
        dispatchAudio.playBreakerSound('TRIP');
        triggerAlert({
          equipmentId: 'FDR-11K-01',
          equipmentName: 'Hadejia 11kV Feeder',
          severity: 'CRITICAL',
          title: '11kV LINE OUTAGE - HADEJIA TOWN',
          details: 'Phase B-C fault on Hadejia distribution ring. CB-11K-01 tripped on Relay 50/51. 5.2 MW dropped. 68,000 customers off.',
        });
      } else if (scenarioKey === 'kafin-hausa-trip') {
        setActiveScenario('Kafin Hausa 11kV Earth Fault Trip');
        setFeeders((prev) =>
          prev.map((f) => {
            if (f.id === 'FDR-11K-02') {
              return {
                ...f,
                breakerState: 'TRIPPED',
                protectionTripped: true,
                tripReason: 'Earth Fault Relay 51N Trip - Tree Branch Contact',
                relayTarget: 'Earth Fault 51N',
              };
            }
            return f;
          })
        );
        dispatchAudio.playBreakerSound('TRIP');
        triggerAlert({
          equipmentId: 'FDR-11K-02',
          equipmentName: 'Kafin Hausa 11kV Feeder',
          severity: 'CRITICAL',
          title: '11kV LINE OUTAGE - KAFIN HAUSA',
          details: 'Earth fault detected on Kafin Hausa 11kV line. CB-11K-02 tripped on 51N. 4.1 MW dropped. 42,000 customers affected.',
        });
      } else if (scenarioKey === 'tx-overheat') {
        setActiveScenario('Power Transformer T1A High Winding Temp');
        setTransformers((prev) =>
          prev.map((t) => {
            if (t.id === 'TX-132-T1') {
              return {
                ...t,
                windingTempC: 98.4,
                oilTempC: 86.2,
                status: 'CRITICAL',
                coolingFansRunning: true,
              };
            }
            return t;
          })
        );
        triggerAlert({
          equipmentId: 'TX-132-T1',
          equipmentName: 'Power Transformer T1A (60 MVA)',
          severity: 'CRITICAL',
          title: 'TRANSFORMER THERMAL OVERLOAD (>95°C)',
          details: 'T1A winding temperature reached 98.4°C. Check cooling radiator fans and transfer 33kV load to Transformer T2A.',
        });
      } else if (scenarioKey === 'grid-low-freq') {
        setActiveScenario('National Grid Low Frequency Excursion (49.32 Hz)');
        triggerAlert({
          equipmentId: 'GRID-132KV',
          equipmentName: 'Incoming 132kV Grid Tie',
          severity: 'WARNING',
          title: 'GRID UNDER-FREQUENCY WARNING (49.32 Hz)',
          details: 'National Grid frequency dropped below statutory tolerance (49.80 - 50.20 Hz). Under-Frequency Load Shedding (UFLS) stage armed.',
        });
      } else if (scenarioKey === 'irrigation-surge') {
        setActiveScenario('Auyo & Guri Evening Irrigation Pumping Surge');
        setFeeders((prev) =>
          prev.map((f) => {
            if (f.id === 'FDR-11K-03') return { ...f, currentMW: 4.9, currentAmps: 268 }; // Auyo
            if (f.id === 'FDR-11K-05') return { ...f, currentMW: 3.8, currentAmps: 208 }; // Guri
            return f;
          })
        );
        triggerAlert({
          equipmentId: 'FDR-11K-03',
          equipmentName: 'Auyo 11kV Feeder',
          severity: 'WARNING',
          title: 'FEEDER THERMAL OVERLOAD WARNING (98%)',
          details: 'Auyo irrigation pumping peak pushed feeder to 4.9 MW (rated 5.0 MW). Monitor 11kV bus voltage.',
        });
      }
    },
    [activeOperator.name, addLogEntry, triggerAlert]
  );

  // Inject specific line / transformer / weather inconveniences (Tripping, Over/Low Voltage, Over/Low Current, Thunder & Lightning, Tx Fault, Earth Fault)
  const injectInconvenience = useCallback(
    (
      kind:
        | 'tripping'
        | 'over-voltage'
        | 'low-voltage'
        | 'over-current'
        | 'low-current'
        | 'thunder-lightning'
        | 'tx-fault'
        | 'earth-fault',
      targetId?: string
    ) => {
      const nowT = new Date().toLocaleTimeString([], { hour12: false });
      const nowD = new Date().toLocaleDateString();
      const id = `INC-${Date.now().toString().slice(-6)}`;

      if (kind === 'tripping') {
        const target = feeders.find((f) => f.id === (targetId || 'FDR-11K-01')) || feeders[0];
        setFeeders((prev) =>
          prev.map((f) =>
            f.id === target.id
              ? {
                  ...f,
                  breakerState: 'TRIPPED',
                  protectionTripped: true,
                  tripReason: 'Overcurrent Relay 50/51 Line Trip',
                  relayTarget: 'Overcurrent 50/51',
                }
              : f
          )
        );
        dispatchAudio.playBreakerSound('TRIP');
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'TRIPPING',
            scope: 'LINE',
            equipmentId: target.id,
            equipmentName: target.name,
            severity: 'CRITICAL',
            measuredValue: `TRIPPED (0 A / 0 MW)`,
            nominalLimit: `CLOSED (${target.ratedCapacityMW} MW rated)`,
            impactSummary: `${target.townName} feeder tripped; ${target.currentMW} MW lost and ${target.customersCount.toLocaleString()} customers without supply.`,
            affectedCustomers: target.customersCount,
            lostMW: target.currentMW,
            rootCause: 'Relay 50/51 instantaneous phase overcurrent protection trip.',
            recommendedAction: 'Patrol feeder corridor, inspect poles/insulators, then re-close CB.',
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: target.id,
          equipmentName: target.name,
          severity: 'CRITICAL',
          title: `LINE TRIPPING - ${target.townName.toUpperCase()}`,
          details: `${target.name} tripped on Relay 50/51. ${target.customersCount.toLocaleString()} customers affected.`,
          sirenProfile: 'TRIPPING',
        });
      } else if (kind === 'earth-fault') {
        const target = feeders.find((f) => f.id === (targetId || 'FDR-11K-02')) || feeders[1];
        setFeeders((prev) =>
          prev.map((f) =>
            f.id === target.id
              ? {
                  ...f,
                  breakerState: 'TRIPPED',
                  protectionTripped: true,
                  tripReason: 'Earth Fault Relay 51N Trip - Ground/Tree Contact',
                  relayTarget: 'Earth Fault 51N',
                }
              : f
          )
        );
        dispatchAudio.playBreakerSound('TRIP');
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'EARTH_FAULT',
            scope: 'LINE',
            equipmentId: target.id,
            equipmentName: target.name,
            severity: 'CRITICAL',
            measuredValue: `51N TRIP (Earth Leakage > 120A)`,
            nominalLimit: 'Residual Earth Current < 20A',
            impactSummary: `${target.townName} line isolated by 51N ground fault relay; ${target.currentMW} MW lost.`,
            affectedCustomers: target.customersCount,
            lostMW: target.currentMW,
            rootCause: 'Broken pin insulator or vegetation touching live phase conductor to cross-arm earth.',
            recommendedAction: 'Clear earth fault along line span and test insulation before energizing.',
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: target.id,
          equipmentName: target.name,
          severity: 'CRITICAL',
          title: `EARTH FAULT 51N TRIP - ${target.townName.toUpperCase()}`,
          details: `Ground fault cleared by CB trip on ${target.name}.`,
          sirenProfile: 'EARTH_FAULT',
        });
      } else if (kind === 'over-voltage') {
        setSubstationParams((prev) => ({
          ...prev,
          incomingVoltage132kV: 141.8,
          busVoltage33kVOffset: 0,
          busVoltage11kVAOffset: 0,
          busVoltage11kVBOffset: 0,
        }));
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'OVER_VOLTAGE',
            scope: 'BUSBAR',
            equipmentId: 'BUS-132KV',
            equipmentName: '132kV / 33kV / 11kV Busbars',
            severity: 'CRITICAL',
            measuredValue: '141.8 kV (35.5 kV / 11.8 kV)',
            nominalLimit: '125.4 – 138.6 kV (±5%)',
            impactSummary: 'System-wide over-voltage (+7.4%) stressing transformer core saturation & surge arresters.',
            affectedCustomers: 0,
            lostMW: 0,
            rootCause: 'Ferranti rise / upstream grid reactive power excess.',
            recommendedAction: 'Step down OLTC taps on T1A/T2A & TR-1/TR-2 immediately or edit 132kV parameter.',
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: 'BUS-132KV',
          equipmentName: 'FutureX 132/33kV Busbar',
          severity: 'CRITICAL',
          title: 'OVER-VOLTAGE INCONVENIENCE (141.8 kV)',
          details: 'Incoming 132kV voltage exceeded +5% ceiling (141.8 kV). Regulate OLTC taps downward.',
          sirenProfile: 'OVER_VOLTAGE',
        });
      } else if (kind === 'low-voltage') {
        setSubstationParams((prev) => ({
          ...prev,
          incomingVoltage132kV: 120.6,
          busVoltage33kVOffset: 0,
          busVoltage11kVAOffset: 0,
          busVoltage11kVBOffset: 0,
        }));
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'LOW_VOLTAGE',
            scope: 'BUSBAR',
            equipmentId: 'BUS-132KV',
            equipmentName: '132kV / 33kV / 11kV Busbars',
            severity: 'CRITICAL',
            measuredValue: '120.6 kV (30.1 kV / 10.05 kV)',
            nominalLimit: '125.4 – 138.6 kV (±5%)',
            impactSummary: 'Severe under-voltage (-8.6%) causing consumer brownout and high motor draw across 8 feeders.',
            affectedCustomers: 294000,
            lostMW: 0,
            rootCause: 'Upstream 132kV line voltage collapse during heavy regional peak.',
            recommendedAction: 'Raise OLTC taps on T1A/T2A and shed non-priority feeders if voltage continues dropping.',
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: 'BUS-132KV',
          equipmentName: 'FutureX 132/33kV Busbar',
          severity: 'CRITICAL',
          title: 'LOW-VOLTAGE INCONVENIENCE (120.6 kV)',
          details: 'Incoming 132kV dropped to 120.6 kV (-8.6%). 11kV town feeders in brownout.',
          sirenProfile: 'LOW_VOLTAGE',
        });
      } else if (kind === 'over-current') {
        const target = feeders.find((f) => f.id === (targetId || 'FDR-11K-04')) || feeders[3];
        const surgeMW = Number((target.ratedCapacityMW * 1.06).toFixed(2));
        const surgeAmps = Math.round((surgeMW * 1000) / (Math.sqrt(3) * target.actualVoltageKV * 0.96));
        setFeeders((prev) =>
          prev.map((f) =>
            f.id === target.id
              ? { ...f, breakerState: 'CLOSED', currentMW: surgeMW, currentAmps: surgeAmps }
              : f
          )
        );
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'OVER_CURRENT',
            scope: 'LINE',
            equipmentId: target.id,
            equipmentName: target.name,
            severity: 'CRITICAL',
            measuredValue: `${surgeAmps} A (${surgeMW} MW / 106%)`,
            nominalLimit: `≤ ${Math.round((target.ratedCapacityMW * 1000) / (Math.sqrt(3) * 11 * 0.96))} A (${target.ratedCapacityMW} MW)`,
            impactSummary: `${target.townName} line carrying 106% thermal over-current; risk of conductor anneal or Relay 50/51 trip.`,
            affectedCustomers: target.customersCount,
            lostMW: 0,
            rootCause: 'Heavy commercial/agricultural motor peak on 11kV feeder.',
            recommendedAction: 'Transfer partial load or open breaker briefly to prevent thermal conductor damage.',
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: target.id,
          equipmentName: target.name,
          severity: 'WARNING',
          title: `OVER-CURRENT WARNING - ${target.townName.toUpperCase()} (${surgeAmps}A)`,
          details: `${target.name} overloaded at ${surgeAmps} A (${surgeMW} MW).`,
          sirenProfile: 'OVER_CURRENT',
        });
      } else if (kind === 'low-current') {
        const target = feeders.find((f) => f.id === (targetId || 'FDR-11K-07')) || feeders[6];
        setFeeders((prev) =>
          prev.map((f) =>
            f.id === target.id
              ? { ...f, breakerState: 'CLOSED', currentMW: 0.68, currentAmps: 37 }
              : f
          )
        );
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'LOW_CURRENT',
            scope: 'LINE',
            equipmentId: target.id,
            equipmentName: target.name,
            severity: 'WARNING',
            measuredValue: '37 A (0.68 MW / 15%)',
            nominalLimit: '≥ 75 A normal operating band',
            impactSummary: `Abnormal low current on ${target.townName} despite closed breaker; indicates open jumper or downstream transformer fuse blow.`,
            affectedCustomers: Math.round(target.customersCount * 0.4),
            lostMW: 2.2,
            rootCause: 'Suspected broken jumper, open phase on pole recloser, or multiple blown D-fuses.',
            recommendedAction: `Send linesmen to patrol ${target.townName} main trunk and check sectionalizers.`,
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: target.id,
          equipmentName: target.name,
          severity: 'WARNING',
          title: `LOW-CURRENT ANOMALY - ${target.townName.toUpperCase()} (37A)`,
          details: `${target.name} current dropped abnormally to 37 A while closed. Suspect downstream lateral break.`,
          sirenProfile: 'LOW_CURRENT',
        });
      } else if (kind === 'thunder-lightning') {
        const target = feeders.find((f) => f.id === (targetId || 'FDR-11K-05')) || feeders[4];
        setFeeders((prev) =>
          prev.map((f) =>
            f.id === target.id
              ? {
                  ...f,
                  breakerState: 'TRIPPED',
                  protectionTripped: true,
                  tripReason: 'Thunder & Lightning Surge Arrestor Flashover (Relay 50/51N)',
                  relayTarget: 'Instantaneous 50',
                }
              : f
          )
        );
        dispatchAudio.playBreakerSound('TRIP');
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'THUNDER_LIGHTNING',
            scope: 'WEATHER',
            equipmentId: target.id,
            equipmentName: `${target.name} & 132kV Surge Arresters`,
            severity: 'CRITICAL',
            measuredValue: 'Lightning Impulse > 95 kVp / Arrester Counter +1',
            nominalLimit: 'BIL 95 kV (11kV) / 650 kV (132kV)',
            impactSummary: `Severe thunderstorm & direct lightning strike caused insulator flashover on ${target.townName}; ${target.currentMW} MW dropped.`,
            affectedCustomers: target.customersCount,
            lostMW: target.currentMW,
            rootCause: 'Atmospheric lightning discharge / thundercloud induction surge along overhead lines.',
            recommendedAction: 'Inspect lightning arresters, check cracked porcelain disc insulators & transformer bushings before reclosing.',
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: target.id,
          equipmentName: `${target.name} (Lightning)`,
          severity: 'CRITICAL',
          title: `THUNDER & LIGHTNING FLASHOVER - ${target.townName.toUpperCase()}`,
          details: `Lightning impulse triggered surge arresters and tripped ${target.name}. Inspect insulators & Tx bushings.`,
          sirenProfile: 'THUNDER_LIGHTNING',
        });
      } else if (kind === 'tx-fault') {
        const target = transformers.find((t) => t.id === (targetId || 'TX-132-T1')) || transformers[0];
        setTransformers((prev) =>
          prev.map((t) =>
            t.id === target.id
              ? {
                  ...t,
                  windingTempC: 99.2,
                  oilTempC: 87.5,
                  status: 'CRITICAL',
                  coolingFansRunning: true,
                }
              : t
          )
        );
        setInconvenienceEvents((prev) => [
          {
            id,
            timestamp: nowT,
            date: nowD,
            category: 'TRANSFORMER_FAULT',
            scope: 'TRANSFORMER',
            equipmentId: target.id,
            equipmentName: target.name,
            severity: 'CRITICAL',
            measuredValue: 'Winding 99.2°C / Oil 87.5°C',
            nominalLimit: 'Winding ≤ 85°C / Oil ≤ 80°C',
            impactSummary: `${target.name} experiencing severe thermal/Buchholz distress; imminent trip hazard for station transformation.`,
            affectedCustomers: 0,
            lostMW: 0,
            rootCause: 'Internal winding hot-spot, oil circulation block, or sustained consumption overload.',
            recommendedAction: `Transfer load off ${target.name} and use "Replace Faulted Unit" to swap or upgrade MVA.`,
            status: 'ACTIVE',
          },
          ...prev.slice(0, 99),
        ]);
        triggerAlert({
          equipmentId: target.id,
          equipmentName: target.name,
          severity: 'CRITICAL',
          title: `TRANSFORMER FAULT / OVERHEAT - ${target.name}`,
          details: `${target.name} winding at 99.2°C. Cooling fans forced ON; consider replacing or upgrading unit.`,
          sirenProfile: 'TRANSFORMER_FAULT',
        });
      }

      addLogEntry(
        'OUTAGE',
        `Inconvenience Recorded: ${kind.toUpperCase()}`,
        'FutureX Disturbance Monitor',
        `Operator ${activeOperator.name} logged/simulated ${kind} inconvenience.`
      );
    },
    [feeders, transformers, triggerAlert, addLogEntry, activeOperator.name]
  );

  const logCustomInconvenience = useCallback(
    (record: Omit<InconvenienceRecord, 'id' | 'timestamp' | 'date' | 'status'>) => {
      const now = new Date();
      const newRec: InconvenienceRecord = {
        ...record,
        id: `INC-${Date.now().toString().slice(-6)}`,
        timestamp: now.toLocaleTimeString([], { hour12: false }),
        date: now.toLocaleDateString(),
        status: 'ACTIVE',
      };
      setInconvenienceEvents((prev) => [newRec, ...prev.slice(0, 99)]);
      const mappedProfile = inferSirenProfile(`${record.category} ${record.impactSummary}`);
      setActiveSirenProfile(mappedProfile);
      dispatchAudio.playSirenProfile(mappedProfile);
      addLogEntry(
        'OUTAGE',
        `Manual Fault Report Logged (${record.category})`,
        record.equipmentName,
        `${record.impactSummary} Root cause: ${record.rootCause}`
      );
    },
    [addLogEntry]
  );

  const resolveInconvenience = useCallback(
    (id: string) => {
      const nowT = new Date().toLocaleTimeString([], { hour12: false });
      setInconvenienceEvents((prev) =>
        prev.map((inc) =>
          inc.id === id
            ? { ...inc, status: 'RESOLVED', resolvedAt: nowT, resolvedBy: activeOperator.name }
            : inc
        )
      );
      dispatchAudio.playAckChime();
      addLogEntry('DISPATCH', 'Inconvenience Resolved', id, `Marked resolved by ${activeOperator.name}.`);
    },
    [activeOperator.name, addLogEntry]
  );

  const resolveAllInconveniences = useCallback(() => {
    const nowT = new Date().toLocaleTimeString([], { hour12: false });
    setInconvenienceEvents((prev) =>
      prev.map((inc) =>
        inc.status === 'ACTIVE'
          ? { ...inc, status: 'RESOLVED', resolvedAt: nowT, resolvedBy: activeOperator.name }
          : inc
      )
    );
    dispatchAudio.playAckChime();
  }, [activeOperator.name]);

  const toggleSound = useCallback(() => {
    const next = dispatchAudio.toggleMute();
    setSoundMuted(next);
  }, []);

  const testSirenProfile = useCallback((profile: SirenProfile) => {
    setActiveSirenProfile(profile);
    dispatchAudio.playSirenProfile(profile, true);
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    const perm = await dispatchNotifier.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      dispatchNotifier.sendAlert({
        title: 'FutureX Substation Alerts Enabled',
        body: 'Automated push notifications armed for Hadejia, Kafin Hausa, Auyo, Malam Madori, Guri, Kirikasamma, Kaugama, Birniwa.',
        severity: 'INFO',
        tag: 'futurex-welcome',
      });
    }
  }, []);

  const sendTestNotification = useCallback(async () => {
    await dispatchNotifier.sendAlert({
      title: 'TEST DISPATCH ALERT - FutureX 132/33kV',
      body: `Automated push alert test by Operator ${activeOperator.name}. Haptic pulse verified for 11kV receiving feeders.`,
      severity: 'CRITICAL',
      tag: 'test-futurex',
    });
    dispatchAudio.playWarningChime();
  }, [activeOperator.name]);

  const setIncomingVoltage = useCallback((kv: number) => {
    setSubstationParams((prev) => ({ ...prev, incomingVoltage132kV: kv }));
  }, []);

  return (
    <DispatchContext.Provider
      value={{
        metrics,
        feeders,
        transformers,
        alerts,
        logs,
        hourlyLogs,
        inconvenienceEvents,
        liveInconveniences,
        operators,
        activeOperator,
        activeScenario,
        soundMuted,
        notificationPermission,
        smsRecipient,
        updateSmsRecipient,
        isSmsModalOpen,
        openSmsModal,
        closeSmsModal,
        isOperatorModalOpen,
        openOperatorModal,
        closeOperatorModal,
        isStatusModalOpen,
        openStatusModal,
        closeStatusModal,
        isParamsModalOpen,
        openParamsModal,
        closeParamsModal,
        substationParams,
        updateSubstationParams,
        resetSubstationParams,
        sendSMSAlert,
        // Operator Auth & Unique Login
        isLoggedIn,
        currentSession,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
        loginOperator,
        authenticateOperatorViaQr,
        logoutOperator,
        lockConsole,
        unlockConsole,
        updateOperatorPin,
        setActiveOperatorById,
        updateActiveOperator,
        updateOperator,
        deleteOperator,
        addOperator,
        updateFeeder,
        toggleFeederBreaker,
        adjustTransformerTap,
        toggleCoolingFans,
        updateTransformer,
        replaceTransformer,
        resetTransformers,
        emergencyShedFeeder,
        restoreAllFeeders,
        acknowledgeAlert,
        acknowledgeAllAlerts,
        clearResolvedAlerts,
        saveElectricalHourlyLog,
        updateHourlyLog,
        deleteHourlyLog,
        addLogEntry,
        runScenario,
        injectInconvenience,
        logCustomInconvenience,
        resolveInconvenience,
        resolveAllInconveniences,
        toggleSound,
        activeSirenProfile,
        testSirenProfile,
        requestNotificationPermission,
        sendTestNotification,
        setIncomingVoltage,
      }}
    >
      {children}
    </DispatchContext.Provider>
  );
};

export function useDispatch() {
  const ctx = useContext(DispatchContext);
  if (!ctx) {
    throw new Error('useDispatch must be used within a DispatchProvider');
  }
  return ctx;
}
