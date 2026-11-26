import React, { useState, useMemo, useEffect } from 'react';
import {
  User,
  Users,
  Phone,
  Mail,
  MapPin,
  Shield,
  Building2,
  Award,
  Calendar,
  HeartPulse,
  Edit2,
  Save,
  Plus,
  Trash2,
  Search,
  Copy,
  CheckCircle2,
  Download,
  UserCheck,
  KeyRound,
  X,
  FileText,
} from 'lucide-react';
import { useDispatch } from '../context/DispatchContext';
import { OperatorProfile } from '../types/dispatch';

export const IndividualDirectoryDashboard: React.FC = () => {
  const {
    operators,
    activeOperator,
    updateOperator,
    addOperator,
    deleteOperator,
    setActiveOperatorById,
    updateSmsRecipient,
    addLogEntry,
  } = useDispatch();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(activeOperator.id);
  const [mode, setMode] = useState<'VIEW' | 'EDIT' | 'CREATE'>('VIEW');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Form fields for edit / create
  const [name, setName] = useState('');
  const [role, setRole] = useState<OperatorProfile['role']>('Duty System Operator');
  const [shift, setShift] = useState<OperatorProfile['shift']>('Morning Shift (06:00 - 14:00)');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [department, setDepartment] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [certification, setCertification] = useState('');
  const [dateJoined, setDateJoined] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [pin, setPin] = useState('1234');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!operators.some((op) => op.id === selectedId) && operators.length > 0) {
      setSelectedId(operators[0].id);
    }
  }, [operators, selectedId]);

  const selectedPerson = useMemo(
    () => operators.find((op) => op.id === selectedId) || activeOperator,
    [operators, selectedId, activeOperator]
  );

  const filteredPeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return operators;
    return operators.filter((op) =>
      [
        op.name,
        op.id,
        op.email,
        op.phone,
        op.alternatePhone,
        op.role,
        op.department,
        op.badgeNumber,
        op.address,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [operators, searchQuery]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const populateForm = (op: OperatorProfile) => {
    setName(op.name);
    setRole(op.role);
    setShift(op.shift);
    setEmail(op.email || '');
    setPhone(op.phone || '');
    setAlternatePhone(op.alternatePhone || '');
    setDepartment(op.department || '');
    setAddress(op.address || '');
    setEmergencyContactName(op.emergencyContactName || '');
    setEmergencyContactPhone(op.emergencyContactPhone || '');
    setCertification(op.certification || '');
    setDateJoined(op.dateJoined || '');
    setBadgeNumber(op.badgeNumber || '');
    setPin(op.pin || '1234');
    setNotes(op.notes || '');
  };

  const handleStartEdit = () => {
    populateForm(selectedPerson);
    setMode('EDIT');
  };

  const handleStartCreate = () => {
    setName('');
    setRole('Duty System Operator');
    setShift('Morning Shift (06:00 - 14:00)');
    setEmail('');
    setPhone('');
    setAlternatePhone('');
    setDepartment('132/33kV Substation Operations');
    setAddress('');
    setEmergencyContactName('');
    setEmergencyContactPhone('');
    setCertification('');
    setDateJoined(new Date().toISOString().slice(0, 10));
    setBadgeNumber(`TCN-FX-${7000 + (operators.length + 1) * 20}`);
    setPin('1234');
    setNotes('');
    setMode('CREATE');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    updateOperator(selectedPerson.id, {
      name: name.trim(),
      role,
      shift,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      alternatePhone: alternatePhone.trim() || undefined,
      department: department.trim() || undefined,
      address: address.trim() || undefined,
      emergencyContactName: emergencyContactName.trim() || undefined,
      emergencyContactPhone: emergencyContactPhone.trim() || undefined,
      certification: certification.trim() || undefined,
      dateJoined: dateJoined.trim() || undefined,
      badgeNumber: badgeNumber.trim() || undefined,
      pin: pin.trim() || '1234',
      notes: notes.trim() || undefined,
    });

    addLogEntry(
      'COMMUNICATION',
      'Individual Information Updated',
      `${name.trim()} (${selectedPerson.id})`,
      `Updated contact/profile information (Email: ${email.trim() || 'N/A'}, Phone: ${phone.trim() || 'N/A'}).`
    );

    setMode('VIEW');
    showToast(`Saved individual information for ${name.trim()}.`);
  };

  const handleCreatePerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const colors = ['bg-sky-600', 'bg-emerald-600', 'bg-amber-600', 'bg-purple-600', 'bg-rose-600'];
    const newId = `FX-OP-${String(operators.length + 1).padStart(2, '0')}`;
    const newPerson: OperatorProfile = {
      id: newId,
      name: name.trim(),
      role,
      shift,
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
      alternatePhone: alternatePhone.trim() || undefined,
      department: department.trim() || undefined,
      address: address.trim() || undefined,
      emergencyContactName: emergencyContactName.trim() || undefined,
      emergencyContactPhone: emergencyContactPhone.trim() || undefined,
      certification: certification.trim() || undefined,
      dateJoined: dateJoined.trim() || undefined,
      badgeNumber: badgeNumber.trim() || `TCN-FX-${7000 + (operators.length + 1) * 20}`,
      pin: pin.trim() || '1234',
      notes: notes.trim() || undefined,
      avatarColor: colors[operators.length % colors.length],
      lastLogin: 'Never',
    };

    addOperator(newPerson);
    setSelectedId(newId);
    setMode('VIEW');
    showToast(`Added ${newPerson.name} to Individual Directory.`);
  };

  const handleCopy = (label: string, val?: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    showToast(`Copied ${label}: ${val}`);
  };

  const handleExportCSV = () => {
    const headers = [
      'ID',
      'Badge Number',
      'Full Name',
      'Role',
      'Department',
      'Shift',
      'Email',
      'Primary Phone',
      'Alternate Phone',
      'Address',
      'Emergency Contact',
      'Emergency Phone',
      'Certification',
      'Date Joined',
    ];
    const rows = operators.map((op) => [
      op.id,
      op.badgeNumber || '',
      op.name,
      op.role,
      op.department || '',
      op.shift,
      op.email || '',
      op.phone || '',
      op.alternatePhone || '',
      op.address || '',
      op.emergencyContactName || '',
      op.emergencyContactPhone || '',
      op.certification || '',
      op.dateJoined || '',
    ]);

    const csv =
      'data:text/csv;charset=utf-8,' +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `substation_individual_directory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported Individual Directory CSV.');
  };

  const emailCount = operators.filter((o) => Boolean(o.email)).length;
  const phoneCount = operators.filter((o) => Boolean(o.phone)).length;

  return (
    <div className="space-y-4 font-mono">
      {toastMsg && (
        <div className="p-3 rounded-xl bg-emerald-950 border border-emerald-700 text-emerald-200 text-xs flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">{toastMsg}</span>
          </div>
          <button onClick={() => setToastMsg(null)} className="text-emerald-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dashboard Header */}
      <div className="bg-slate-900/95 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-950 border border-sky-800 text-sky-400">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-100">
              Individual Information & Contact Directory Dashboard
            </h2>
            <p className="text-[11px] text-slate-400">
              Complete personnel records: phone numbers, emails, departments, addresses & emergency contacts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold uppercase flex items-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={handleStartCreate}
            className="px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold uppercase flex items-center gap-1.5 shadow transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Individual</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sky-400" /> Total Personnel
          </div>
          <div className="text-xl font-extrabold text-white mt-1">{operators.length}</div>
          <div className="text-[10px] text-slate-400">Registered staff profiles</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-amber-400" /> Verified Emails
          </div>
          <div className="text-xl font-extrabold text-amber-300 mt-1">
            {emailCount} / {operators.length}
          </div>
          <div className="text-[10px] text-slate-400">Email dispatch reachable</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-emerald-400" /> Direct Contacts
          </div>
          <div className="text-xl font-extrabold text-emerald-400 mt-1">
            {phoneCount} / {operators.length}
          </div>
          <div className="text-[10px] text-slate-400">Phone & SMS lines on file</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[10px] text-slate-400 uppercase flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-sky-400" /> Current Duty Lead
          </div>
          <div className="text-sm font-extrabold text-sky-300 mt-1 truncate">
            {activeOperator.name}
          </div>
          <div className="text-[10px] text-slate-400 truncate">
            {activeOperator.email || activeOperator.phone || activeOperator.id}
          </div>
        </div>
      </div>

      {/* Main Master-Detail Directory Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Searchable Individual Directory List */}
        <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-3 flex flex-col">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone, badge..."
              className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-hidden"
            />
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredPeople.map((person) => {
              const isSelected = mode !== 'CREATE' && selectedPerson.id === person.id;
              const isDuty = activeOperator.id === person.id;
              return (
                <button
                  key={person.id}
                  onClick={() => {
                    setSelectedId(person.id);
                    setMode('VIEW');
                  }}
                  className={`w-full p-3 rounded-xl border text-left transition flex items-start gap-2.5 ${
                    isSelected
                      ? 'bg-sky-950/60 border-sky-500 ring-1 ring-sky-500/40'
                      : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg ${
                      person.avatarColor || 'bg-sky-600'
                    } flex items-center justify-center text-white font-black text-xs uppercase shrink-0`}
                  >
                    {person.name.slice(0, 2)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-100 truncate">
                        {person.name}
                      </span>
                      {isDuty && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-bold uppercase shrink-0">
                          ON DUTY
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-sky-400 truncate">{person.role}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5 flex items-center gap-1">
                      <Mail className="w-2.5 h-2.5 shrink-0 text-slate-500" />
                      <span className="truncate">{person.email || 'No email set'}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                      <Phone className="w-2.5 h-2.5 shrink-0 text-slate-500" />
                      <span>{person.phone || 'No phone set'}</span>
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredPeople.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-6">
                No individual records matched "{searchQuery}".
              </p>
            )}
          </div>
        </div>

        {/* Right: Detailed Individual Profile / Editor */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-5">
          {mode === 'VIEW' ? (
            <div className="space-y-4">
              {/* Profile Top Banner */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-14 h-14 rounded-xl ${
                      selectedPerson.avatarColor || 'bg-sky-600'
                    } flex items-center justify-center text-white font-black text-xl uppercase shadow-md`}
                  >
                    {selectedPerson.name.slice(0, 2)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-extrabold text-white">
                        {selectedPerson.name}
                      </h3>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-sky-950 border border-sky-800 text-sky-300 font-bold">
                        {selectedPerson.id}
                      </span>
                      {selectedPerson.badgeNumber && (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-bold">
                          Badge: {selectedPerson.badgeNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-sky-400 font-semibold mt-0.5">
                      {selectedPerson.role} • {selectedPerson.department || 'Substation Operations'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{selectedPerson.shift}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleStartEdit}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold uppercase flex items-center gap-1.5 transition"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit Info</span>
                  </button>
                  {activeOperator.id !== selectedPerson.id && (
                    <button
                      onClick={() => {
                        setActiveOperatorById(selectedPerson.id);
                        showToast(`${selectedPerson.name} assigned as active Duty Operator.`);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold uppercase flex items-center gap-1.5 transition"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Set Active</span>
                    </button>
                  )}
                  {operators.length > 1 && (
                    <button
                      onClick={() => {
                        deleteOperator(selectedPerson.id);
                        showToast(`Removed ${selectedPerson.name} from directory.`);
                      }}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-700 text-slate-400 hover:text-rose-300 transition"
                      title="Delete individual record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Contact & Address Information Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Primary & Alternate Contact Card */}
                <div className="p-3.5 rounded-xl bg-slate-950/85 border border-slate-800 space-y-2.5 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5 pb-1.5 border-b border-slate-800">
                    <Phone className="w-3.5 h-3.5" /> Direct Contact Channels
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400">Primary Phone</div>
                      <div className="font-bold text-slate-100">
                        {selectedPerson.phone || 'Not provided'}
                      </div>
                    </div>
                    {selectedPerson.phone && (
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={`tel:${selectedPerson.phone}`}
                          className="px-2 py-1 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[10px] font-bold"
                        >
                          Call
                        </a>
                        <button
                          onClick={() => {
                            updateSmsRecipient(selectedPerson.phone!);
                            showToast(`SMS dispatch target updated to ${selectedPerson.phone}`);
                          }}
                          className="px-2 py-1 rounded bg-sky-950 hover:bg-sky-900 border border-sky-800 text-sky-300 text-[10px] font-bold"
                          title="Route substation SMS alerts to this phone"
                        >
                          Use SMS
                        </button>
                        <button
                          onClick={() => handleCopy('Phone', selectedPerson.phone)}
                          className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-white"
                          title="Copy phone"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] text-slate-400">Alternate / WhatsApp Phone</div>
                      <div className="font-semibold text-slate-200">
                        {selectedPerson.alternatePhone || 'Not provided'}
                      </div>
                    </div>
                    {selectedPerson.alternatePhone && (
                      <button
                        onClick={() => handleCopy('Alternate Phone', selectedPerson.alternatePhone)}
                        className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-white"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400">Email Address</div>
                      <div className="font-bold text-amber-300 truncate">
                        {selectedPerson.email || 'Not provided'}
                      </div>
                    </div>
                    {selectedPerson.email && (
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={`mailto:${selectedPerson.email}`}
                          className="px-2 py-1 rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-700 text-amber-300 text-[10px] font-bold"
                        >
                          Email
                        </a>
                        <button
                          onClick={() => handleCopy('Email', selectedPerson.email)}
                          className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-400 hover:text-white"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Address & Emergency Contact Card */}
                <div className="p-3.5 rounded-xl bg-slate-950/85 border border-slate-800 space-y-2.5 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5 pb-1.5 border-b border-slate-800">
                    <HeartPulse className="w-3.5 h-3.5" /> Address & Emergency Contact
                  </div>

                  <div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-sky-400" /> Residential / Station Quarters Address
                    </div>
                    <div className="font-semibold text-slate-200 mt-0.5">
                      {selectedPerson.address || 'Not provided'}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/70 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] text-slate-400">Emergency Contact / Next of Kin</div>
                      <div className="font-bold text-slate-100">
                        {selectedPerson.emergencyContactName || 'Not provided'}
                      </div>
                      <div className="text-[11px] text-rose-300">
                        {selectedPerson.emergencyContactPhone || ''}
                      </div>
                    </div>
                    {selectedPerson.emergencyContactPhone && (
                      <a
                        href={`tel:${selectedPerson.emergencyContactPhone}`}
                        className="px-2 py-1 rounded bg-rose-950 hover:bg-rose-900 border border-rose-800 text-rose-200 text-[10px] font-bold shrink-0"
                      >
                        Call NOK
                      </a>
                    )}
                  </div>
                </div>

                {/* Employment, Certification & Security Card */}
                <div className="md:col-span-2 p-3.5 rounded-xl bg-slate-950/85 border border-slate-800 space-y-3 text-xs">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 pb-1.5 border-b border-slate-800">
                    <Shield className="w-3.5 h-3.5" /> Department, Licensing & Duty Profile
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-sky-400" /> Department
                      </div>
                      <div className="font-semibold text-slate-100 mt-0.5">
                        {selectedPerson.department || 'Transmission Operations'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Award className="w-3 h-3 text-amber-400" /> Certification / License
                      </div>
                      <div className="font-semibold text-amber-300 mt-0.5">
                        {selectedPerson.certification || 'Standard Substation Authorization'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-emerald-400" /> Date Joined / Last Login
                      </div>
                      <div className="font-semibold text-slate-200 mt-0.5">
                        {selectedPerson.dateJoined || 'N/A'} • {selectedPerson.lastLogin || 'Never'}
                      </div>
                    </div>
                  </div>

                  {selectedPerson.notes && (
                    <div className="pt-2 border-t border-slate-800/70">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 mb-0.5">
                        <FileText className="w-3 h-3 text-slate-400" /> Individual Duty Notes
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {selectedPerson.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* EDIT or CREATE Individual Information Form */
            <form
              onSubmit={mode === 'EDIT' ? handleSaveEdit : handleCreatePerson}
              className="space-y-3.5 text-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-sky-400" />
                  <h3 className="text-sm font-bold uppercase tracking-wider text-white">
                    {mode === 'EDIT'
                      ? `Edit Individual Information (${selectedPerson.id})`
                      : 'Register New Individual Profile'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMode('VIEW')}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="e.g. A. Muhammad Gandu"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 font-bold focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="operator@substation.ng"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-amber-300 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Primary Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+234 803 000 0000"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Alternate Phone</label>
                  <input
                    type="text"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="+234 806 000 0000"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as OperatorProfile['role'])}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  >
                    <option value="Lead Despatch Engineer">Lead Despatch Engineer</option>
                    <option value="Duty System Operator">Duty System Operator</option>
                    <option value="Switchyard Tech">Switchyard Tech</option>
                    <option value="Protection Engineer">Protection Engineer</option>
                    <option value="Control Room Operator">Control Room Operator</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Shift Assignment</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value as OperatorProfile['shift'])}
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  >
                    <option value="Morning Shift (06:00 - 14:00)">Morning Shift (06:00 - 14:00)</option>
                    <option value="Afternoon Shift (14:00 - 22:00)">Afternoon Shift (14:00 - 22:00)</option>
                    <option value="Night Shift (22:00 - 06:00)">Night Shift (22:00 - 06:00)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="132/33kV Transmission Operations"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Certification / License</label>
                  <input
                    type="text"
                    value={certification}
                    onChange={(e) => setCertification(e.target.value)}
                    placeholder="NEMSA HV Switching License"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Residential / Quarters Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Staff Quarters / Residential Address"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Emergency Contact Name</label>
                  <input
                    type="text"
                    value={emergencyContactName}
                    onChange={(e) => setEmergencyContactName(e.target.value)}
                    placeholder="Next of kin full name"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Emergency Contact Phone</label>
                  <input
                    type="text"
                    value={emergencyContactPhone}
                    onChange={(e) => setEmergencyContactPhone(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Badge Number</label>
                  <input
                    type="text"
                    value={badgeNumber}
                    onChange={(e) => setBadgeNumber(e.target.value)}
                    placeholder="TCN-FX-7041"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-amber-300 focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1 flex items-center gap-1">
                      <KeyRound className="w-3 h-3 text-amber-400" /> Login PIN
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      required
                      className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Date Joined</label>
                    <input
                      type="date"
                      value={dateJoined}
                      onChange={(e) => setDateJoined(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-2 py-2 text-slate-100 focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-400 mb-1">Individual Notes</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Responsibilities, medical/emergency notes, or clearance scope..."
                    className="w-full bg-slate-950 border border-slate-700 focus:border-sky-500 rounded-lg px-3 py-2 text-slate-100 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('VIEW')}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold uppercase text-[11px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold uppercase text-[11px] flex items-center gap-1.5 shadow"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{mode === 'EDIT' ? 'Save Changes' : 'Create Individual'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
