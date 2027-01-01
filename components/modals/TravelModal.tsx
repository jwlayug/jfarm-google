import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X, Save, Loader2, Map, Disc, Navigation, Plus, Trash2, User,
  Calendar, Copy, Check, ChevronDown, Sparkles
} from 'lucide-react';
import { Travel, Employee, Land, Plate, Destination, Group } from '../../types';
import { getLocalDateISOString } from '../../utils/dateUtils';
import { useFarmData } from '../../context/FarmContext';

interface TravelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (travel: Omit<Travel, 'id'>) => Promise<void>;
  initialData?: Travel | null;
  latestGroupTravel?: Travel | null;
  recentGroupTravels?: Travel[];
  defaultLandId?: string;
  group: Group | null;
  employees: Employee[];
  lands: Land[];
  plates: Plate[];
  destinations: Destination[];
}

const EXPENSE_OPTIONS = ['Edi', 'Jeep', 'Meryenda', 'Gas', 'Others'];

const TravelModal: React.FC<TravelModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  latestGroupTravel,
  recentGroupTravels = [],
  defaultLandId,
  group,
  employees,
  lands,
  plates,
  destinations
}) => {
  const { ticketOwners } = useFarmData();
  const [isLoading, setIsLoading] = useState(false);
  const [justSavedToast, setJustSavedToast] = useState(false);
  const [copiedBanner, setCopiedBanner] = useState(false);

  // Section refs for quick HTML5 jump pills
  const logisticsRef = useRef<HTMLElement | null>(null);
  const metricsRef = useRef<HTMLElement | null>(null);
  const attendanceRef = useRef<HTMLElement | null>(null);
  const expensesRef = useRef<HTMLElement | null>(null);
  const ticketInputRef = useRef<HTMLInputElement | null>(null);

  // Form Fields
  const [date, setDate] = useState(getLocalDateISOString());
  const [ticket, setTicket] = useState('');
  const [ticketOwner, setTicketOwner] = useState('');
  const [landId, setLandId] = useState('');
  const [plateId, setPlateId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [driverTip, setDriverTip] = useState<string>('0');
  const [tons, setTons] = useState<string>('0');
  const [bags, setBags] = useState<string>('0');
  const [sugarcanePrice, setSugarcanePrice] = useState<string>('0');
  const [molasses, setMolasses] = useState<string>('0');
  const [molassesPrice, setMolassesPrice] = useState<string>('0');
  const [additionalPotMoney, setAdditionalPotMoney] = useState<string>('0');
  const [wage, setWage] = useState<string>('0');
  const [reminder, setReminder] = useState('');

  // Attendance: Map employeeId -> boolean
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});

  // Expenses
  const [expenses, setExpenses] = useState<{ name: string; amount: string }[]>([]);

  const applyTemplateValues = (source: Travel, keepTodayDate: boolean) => {
    setDate(keepTodayDate ? getLocalDateISOString() : (source.date || getLocalDateISOString()));
    setTicket('');
    setTicketOwner(source.ticketOwner || '');
    setLandId(source.land || '');
    setPlateId(source.plateNumber || '');
    setDestinationId(source.destination || '');
    setDriverId(source.driver || '');
    setDriverTip('0');
    setTons('0');
    setBags('0');
    setSugarcanePrice((source.sugarcane_price || 0).toString());
    setMolasses('0');
    setMolassesPrice((source.molasses_price || 0).toString());
    setAdditionalPotMoney('0');
    setWage((source.wage !== undefined ? source.wage : (group?.wage || 0)).toString());
    setReminder('');

    if (group) {
      const attMap: Record<string, boolean> = {};
      source.attendance?.forEach(a => {
        attMap[a.employeeId] = a.present;
      });
      group.employees.forEach(empId => {
        if (attMap[empId] === undefined) attMap[empId] = true;
      });
      setAttendance(attMap);
    }
    setExpenses([]);
  };

  useEffect(() => {
    if (isOpen && group) {
      setJustSavedToast(false);
      setCopiedBanner(false);

      if (initialData) {
        setDate(initialData.date || getLocalDateISOString());
        setTicket(initialData.ticket || '');
        setTicketOwner(initialData.ticketOwner || '');
        setLandId(initialData.land);
        setPlateId(initialData.plateNumber);
        setDestinationId(initialData.destination);
        setDriverId(initialData.driver);
        setDriverTip((initialData.driverTip || 0).toString());
        setTons((initialData.tons || 0).toString());
        setBags((initialData.bags || 0).toString());
        setSugarcanePrice((initialData.sugarcane_price || 0).toString());
        setMolasses((initialData.molasses || 0).toString());
        setMolassesPrice((initialData.molasses_price || 0).toString());
        setAdditionalPotMoney((initialData.additionalPotMoney || 0).toString());
        setWage((initialData.wage !== undefined ? initialData.wage : (group.wage || 0)).toString());
        setReminder(initialData.reminder || '');

        const attMap: Record<string, boolean> = {};
        initialData.attendance.forEach(a => {
          attMap[a.employeeId] = a.present;
        });
        group.employees.forEach(empId => {
          if (attMap[empId] === undefined) attMap[empId] = false;
        });
        setAttendance(attMap);

        setExpenses(initialData.expenses?.map(e => ({ name: e.name, amount: e.amount.toString() })) || []);
      } else {
        setDate(getLocalDateISOString());
        setTicket('');
        setTicketOwner('');
        setLandId(defaultLandId || '');
        setPlateId('');
        setDestinationId('');
        setDriverId('');
        setDriverTip('0');
        setTons('0');
        setBags('0');
        setSugarcanePrice('0');
        setMolasses('0');
        setMolassesPrice('0');
        setAdditionalPotMoney('0');
        setWage((group.wage || 0).toString());
        setReminder('');

        const attMap: Record<string, boolean> = {};
        group.employees.forEach(empId => {
          attMap[empId] = true;
        });
        setAttendance(attMap);

        setExpenses([]);
      }
    }
  }, [isOpen, initialData, group, defaultLandId]);

  // Esc key closes cleanly when not saving
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  const groupMemberObjects = useMemo(
    () => (group ? employees.filter(e => group.employees.includes(e.id)) : []),
    [employees, group]
  );
  const driverOptions = useMemo(
    () => employees.filter(e => e.type === 'Driver'),
    [employees]
  );

  // Deduplicated 1-tap recent route presets
  const routePresets = useMemo(() => {
    const seen = new Set<string>();
    const list: {
      key: string;
      landId: string;
      plateId: string;
      destinationId: string;
      driverId: string;
      label: string;
    }[] = [];

    for (const t of recentGroupTravels) {
      if (!t.land || !t.plateNumber || !t.destination) continue;
      const key = `${t.land}|${t.plateNumber}|${t.destination}|${t.driver || ''}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const landName = lands.find(l => l.id === t.land)?.name || t.land;
      const plateName = plates.find(p => p.id === t.plateNumber)?.name || t.plateNumber;
      const destName = destinations.find(d => d.id === t.destination)?.name || t.destination;
      list.push({
        key,
        landId: t.land,
        plateId: t.plateNumber,
        destinationId: t.destination,
        driverId: t.driver || '',
        label: `${landName} · ${plateName} · ${destName}`,
      });
      if (list.length >= 3) break;
    }
    return list;
  }, [recentGroupTravels, lands, plates, destinations]);

  // Live payout preview values for HTML5 <output> bar
  const liveMetrics = useMemo(() => {
    const presentStaffCount = groupMemberObjects.filter(
      e => !!attendance[e.id] && e.type === 'Staff'
    ).length;
    const presentTotalCount = groupMemberObjects.filter(e => !!attendance[e.id]).length;
    const numericTons = parseFloat(tons) || 0;
    const numericWage = parseFloat(wage) || 0;
    const numericPot = parseFloat(additionalPotMoney) || 0;
    const totalWagePot = numericTons * numericWage + numericPot;
    const perStaffWage = presentStaffCount > 0 ? totalWagePot / presentStaffCount : 0;
    const totalExpenses = expenses.reduce((sum, exp) => sum + (parseFloat(exp.amount) || 0), 0);

    return {
      presentStaffCount,
      presentTotalCount,
      totalWagePot,
      perStaffWage,
      totalExpenses,
    };
  }, [groupMemberObjects, attendance, tons, wage, additionalPotMoney, expenses]);

  if (!isOpen || !group) return null;

  const handleAttendanceChange = (empId: string) => {
    setAttendance(prev => ({ ...prev, [empId]: !prev[empId] }));
  };

  const addExpense = () => {
    setExpenses([...expenses, { name: '', amount: '0' }]);
  };

  const updateExpense = (index: number, field: 'name' | 'amount', value: any) => {
    const newExpenses = [...expenses];
    newExpenses[index] = { ...newExpenses[index], [field]: value };
    setExpenses(newExpenses);
  };

  const removeExpense = (index: number) => {
    setExpenses(expenses.filter((_, i) => i !== index));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const handleNumberInput = (value: string) => {
    if (value.length > 1 && value.startsWith('0') && value[1] !== '.') {
      return value.substring(1);
    }
    return value;
  };

  const handleCopyLastTrip = () => {
    if (!latestGroupTravel) return;
    applyTemplateValues(latestGroupTravel, true);
    setCopiedBanner(true);
    setTimeout(() => ticketInputRef.current?.focus(), 60);
  };

  const saveTravelRecord = async (keepOpenForNext: boolean) => {
    if (!landId || !plateId || !destinationId || !driverId) {
      alert('Please fill in all required fields (Land, Plate, Destination, Driver).');
      return;
    }

    setIsLoading(true);
    try {
      const attendanceArray = Object.entries(attendance).map(([id, present]) => ({
        employeeId: id,
        present: present as boolean
      }));

      const generatedName = ticket ? `${formatDate(date)}` : `Trip to ${lands.find(l => l.id === landId)?.name}`;

      const travelData: Omit<Travel, 'id'> = {
        name: generatedName,
        date,
        land: landId,
        driver: driverId,
        driverTip: parseFloat(driverTip) || 0,
        plateNumber: plateId,
        destination: destinationId,
        ticket,
        ticketOwner,
        tons: parseFloat(tons) || 0,
        bags: parseFloat(bags) || 0,
        sugarcane_price: parseFloat(sugarcanePrice) || 0,
        molasses: parseFloat(molasses) || 0,
        molasses_price: parseFloat(molassesPrice) || 0,
        additionalPotMoney: parseFloat(additionalPotMoney) || 0,
        wage: parseFloat(wage) || 0,
        groupId: group.id,
        attendance: attendanceArray,
        expenses: expenses.map(e => ({ ...e, amount: parseFloat(e.amount) || 0 })),
        reminder
      };

      await onSave(travelData);

      if (keepOpenForNext) {
        setTicket('');
        setTons('0');
        setBags('0');
        setMolasses('0');
        setAdditionalPotMoney('0');
        setDriverTip('0');
        setExpenses([]);
        setReminder('');
        setJustSavedToast(true);
        setTimeout(() => setJustSavedToast(false), 3000);
        setTimeout(() => ticketInputRef.current?.focus(), 60);
      } else {
        onClose();
      }
    } catch (error) {
      console.error('Failed to save travel', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveTravelRecord(false);
  };

  const allPresent = groupMemberObjects.length > 0 && liveMetrics.presentTotalCount === groupMemberObjects.length;

  const toggleAllAttendance = () => {
    const nextVal = !allPresent;
    const nextMap: Record<string, boolean> = { ...attendance };
    groupMemberObjects.forEach(emp => {
      nextMap[emp.id] = nextVal;
    });
    setAttendance(nextMap);
  };

  const scrollToSection = (ref: React.RefObject<HTMLElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const inputClass =
    'w-full px-3 py-2 border border-sage-200/80 rounded-xl text-sm bg-sage-50/40 text-sage-900 focus:bg-white focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 focus:outline-none transition-all';
  const labelClass = 'block text-[11px] font-semibold text-sage-500 mb-1';

  return (
    <div
      className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="travel-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 border border-sage-200/80">
        {/* Header */}
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex flex-wrap justify-between items-center gap-3 shrink-0">
          <div>
            <h2 id="travel-modal-title" className="text-white font-bold text-lg tracking-tight">
              {initialData ? 'Edit Travel' : 'Add New Travel'}
            </h2>
            <p className="text-sage-200 text-xs mt-0.5">Group: {group.name}</p>
          </div>

          <div className="flex items-center gap-2">
            {!initialData && latestGroupTravel && (
              <button
                type="button"
                onClick={handleCopyLastTrip}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-white hover:bg-white/25 text-xs font-semibold transition-colors"
                title="Pre-fill Land, Plate, Destination, Driver & Wage from latest trip"
              >
                <Copy size={13} /> Copy Last Trip
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Sticky Quick Jump Nav + Status Banners */}
        <div className="px-6 py-2 border-b border-sage-100 bg-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <nav className="flex items-center gap-1.5 overflow-x-auto py-0.5" aria-label="Travel form sections">
            {[
              { label: 'Logistics', ref: logisticsRef },
              { label: 'Metrics', ref: metricsRef },
              { label: `Attendance (${liveMetrics.presentTotalCount}/${groupMemberObjects.length})`, ref: attendanceRef },
              { label: `Expenses (${expenses.length})`, ref: expensesRef },
            ].map(item => (
              <button
                key={item.label}
                type="button"
                onClick={() => scrollToSection(item.ref)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-sage-600 bg-sage-50 hover:bg-sage-100 hover:text-sage-900 transition-colors whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {justSavedToast && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
              <Check size={12} /> Saved! Ready for next load.
            </span>
          )}
          {!justSavedToast && copiedBanner && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sage-50 text-sage-700 border border-sage-200 text-[11px] font-medium">
              <Sparkles size={12} /> Route & crew pre-filled — enter Ticket # & Tons.
            </span>
          )}
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-6 space-y-6">

            {/* 1. Logistics Section */}
            <section ref={logisticsRef} className="space-y-3 scroll-mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sage-100 pb-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
                  <Map size={14} className="text-sage-500" /> Logistics
                </h3>
                {!initialData && routePresets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-sage-400">
                      Recent:
                    </span>
                    {routePresets.map(preset => (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => {
                          setLandId(preset.landId);
                          setPlateId(preset.plateId);
                          setDestinationId(preset.destinationId);
                          if (preset.driverId) setDriverId(preset.driverId);
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-medium border transition-colors ${
                          landId === preset.landId &&
                          plateId === preset.plateId &&
                          destinationId === preset.destinationId
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : 'bg-sage-50 text-sage-600 border-sage-200 hover:bg-sage-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelClass}>Travel Date *</label>
                  <input
                    type="date" value={date} onChange={e => setDate(e.target.value)} required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Land Source *</label>
                  <select
                    value={landId} onChange={e => setLandId(e.target.value)} required
                    className={inputClass}
                  >
                    <option value="">Select Land</option>
                    {lands.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Truck Plate *</label>
                  <select
                    value={plateId} onChange={e => setPlateId(e.target.value)} required
                    className={inputClass}
                  >
                    <option value="">Select Plate</option>
                    {plates.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Destination *</label>
                  <select
                    value={destinationId} onChange={e => setDestinationId(e.target.value)} required
                    className={inputClass}
                  >
                    <option value="">Select Destination</option>
                    {destinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
            </section>

            {/* 2. Core Metrics & Crew */}
            <section ref={metricsRef} className="space-y-3 scroll-mt-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2 border-b border-sage-100 pb-2">
                <Disc size={14} className="text-sage-500" /> Trip Metrics & Pricing
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelClass}>Ticket #</label>
                  <input
                    ref={ticketInputRef}
                    type="text" value={ticket} onChange={e => setTicket(e.target.value)}
                    placeholder="e.g. T-105"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Ticket Owner</label>
                  <select
                    value={ticketOwner} onChange={e => setTicketOwner(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select Owner</option>
                    {Array.from(new Set([
                      ...ticketOwners.map(o => o.name),
                      ...(ticketOwner ? [ticketOwner] : [])
                    ]))
                      .sort((a, b) => a.localeCompare(b))
                      .map(ownerName => (
                        <option key={ownerName} value={ownerName}>{ownerName}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Driver *</label>
                  <select
                    value={driverId} onChange={e => setDriverId(e.target.value)} required
                    className={inputClass}
                  >
                    <option value="">Select Driver</option>
                    {driverOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Tons (Weight)</label>
                  <input
                    type="number" inputMode="decimal" step="0.01" value={tons}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setTons(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Wage Rate (₱)</label>
                  <input
                    type="number" inputMode="decimal" step="0.01" value={wage}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setWage(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Add'l Pot Money (₱)</label>
                  <input
                    type="number" inputMode="decimal" step="0.01" value={additionalPotMoney}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setAdditionalPotMoney(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Sugarcane Price (₱)</label>
                  <input
                    type="number" inputMode="decimal" step="0.01" value={sugarcanePrice}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setSugarcanePrice(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Bags</label>
                  <input
                    type="number" inputMode="numeric" step="1" value={bags}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setBags(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              </div>

              {/* Optional Details (Always Open) */}
              <div className="rounded-2xl border border-sage-200/70 bg-sage-50/30 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-sage-700">
                  <Calendar size={14} className="text-sage-500" />
                  Optional Details (Molasses, Driver Tip, Reminders)
                </div>
                <div className="mt-3 pt-3 border-t border-sage-100 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className={labelClass}>Driver Tip (₱)</label>
                      <input
                        type="number" inputMode="decimal" value={driverTip}
                        onFocus={(e) => e.target.select()}
                        onChange={e => setDriverTip(handleNumberInput(e.target.value))}
                        className={`${inputClass} tabular-nums bg-white`}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Molasses (kg/tons)</label>
                      <input
                        type="number" inputMode="decimal" step="0.01" value={molasses}
                        onFocus={(e) => e.target.select()}
                        onChange={e => setMolasses(handleNumberInput(e.target.value))}
                        className={`${inputClass} tabular-nums bg-white`}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Molasses Price (₱)</label>
                      <input
                        type="number" inputMode="decimal" step="0.01" value={molassesPrice}
                        onFocus={(e) => e.target.select()}
                        onChange={e => setMolassesPrice(handleNumberInput(e.target.value))}
                        className={`${inputClass} tabular-nums bg-white`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Notes & Reminder</label>
                    <textarea
                      value={reminder}
                      onChange={e => setReminder(e.target.value)}
                      placeholder="Add any reminders or notes for this trip..."
                      className={`${inputClass} min-h-[64px] bg-white`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Interactive Attendance Pill Toggles */}
            <section ref={attendanceRef} className="space-y-3 scroll-mt-4">
              <div className="flex items-center justify-between border-b border-sage-100 pb-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
                  <User size={14} className="text-sage-500" /> Group Attendance
                  <span className="text-[11px] font-medium normal-case tracking-normal text-sage-500 tabular-nums">
                    ({liveMetrics.presentTotalCount}/{groupMemberObjects.length} present · {liveMetrics.presentStaffCount} staff)
                  </span>
                </h3>
                {groupMemberObjects.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAllAttendance}
                    className="text-xs font-medium text-sage-600 hover:text-sage-800 px-2.5 py-1 rounded-lg hover:bg-sage-50 transition-colors"
                  >
                    {allPresent ? 'Uncheck All' : 'Check All'}
                  </button>
                )}
              </div>

              <div className="bg-sage-50/50 p-3.5 rounded-2xl border border-sage-100">
                {groupMemberObjects.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {groupMemberObjects.map(emp => {
                      const isPresent = !!attendance[emp.id];
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          role="switch"
                          aria-checked={isPresent}
                          onClick={() => handleAttendanceChange(emp.id)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all ${
                            isPresent
                              ? 'bg-white border-emerald-300/80 text-sage-900 shadow-sm'
                              : 'bg-white/50 border-sage-200/60 text-sage-400 hover:border-sage-300'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                                isPresent
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-sage-100 text-transparent border border-sage-200'
                              }`}
                            >
                              <Check size={12} strokeWidth={3} />
                            </span>
                            <span className="text-xs font-semibold truncate">{emp.name}</span>
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                              isPresent
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-sage-100 text-sage-400'
                            }`}
                          >
                            {isPresent ? 'Present' : 'Absent'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-sage-400 italic py-2 text-center">No members in this group.</p>
                )}
              </div>
            </section>

            {/* 4. Additional Expenses */}
            <section ref={expensesRef} className="space-y-3 scroll-mt-4">
              <div className="flex items-center justify-between border-b border-sage-100 pb-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
                  <Navigation size={14} className="text-sage-500" /> Trip Expenses
                </h3>
                <button
                  type="button"
                  onClick={addExpense}
                  className="text-xs font-semibold bg-sage-50 border border-sage-200/80 text-sage-700 px-3 py-1 rounded-lg hover:bg-sage-100 inline-flex items-center gap-1 transition-colors"
                >
                  <Plus size={13} /> Add Expense
                </button>
              </div>
              <div className="space-y-2">
                {expenses.map((exp, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <select
                      value={exp.name} onChange={e => updateExpense(idx, 'name', e.target.value)}
                      className={`flex-1 ${inputClass}`}
                    >
                      <option value="" disabled>Select Expense</option>
                      {EXPENSE_OPTIONS.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                    <input
                      type="number" inputMode="decimal" placeholder="Amount"
                      value={exp.amount}
                      onFocus={(e) => e.target.select()}
                      onChange={e => updateExpense(idx, 'amount', handleNumberInput(e.target.value))}
                      className={`w-28 ${inputClass} tabular-nums`}
                    />
                    <button
                      type="button"
                      onClick={() => removeExpense(idx)}
                      className="text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg p-2 transition-colors"
                      aria-label="Remove expense"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
                {expenses.length === 0 && (
                  <p className="text-xs text-sage-400 italic">No extra expenses added.</p>
                )}
              </div>
            </section>

          </div>

          {/* Sticky Live Payout <output> Footer */}
          <div className="bg-sage-50/70 px-6 py-3.5 border-t border-sage-100 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
            <output
              aria-live="polite"
              className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sage-600 tabular-nums"
            >
              <span>
                Staff: <strong className="text-sage-900">{liveMetrics.presentStaffCount}</strong>
              </span>
              <span>
                Wage Pot:{' '}
                <strong className="text-sage-900">
                  ₱{liveMetrics.totalWagePot.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-emerald-800">
                Per Staff:{' '}
                <strong>
                  ₱{liveMetrics.perStaffWage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </span>
              {liveMetrics.totalExpenses > 0 && (
                <span>
                  Expenses:{' '}
                  <strong className="text-rose-600">
                    ₱{liveMetrics.totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </span>
              )}
            </output>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-sage-600 hover:bg-sage-100 rounded-xl transition-colors"
                disabled={isLoading}
              >
                Cancel
              </button>
              {!initialData && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => saveTravelRecord(true)}
                  className="px-3.5 py-2 bg-white border border-sage-300 text-sage-800 rounded-xl text-xs font-semibold hover:bg-sage-50 transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Plus size={14} /> Save & Add Another
                </button>
              )}
              <button
                type="submit"
                disabled={isLoading}
                className="px-5 py-2 bg-sage-700 text-white rounded-xl text-xs font-semibold hover:bg-sage-800 transition-colors flex items-center gap-2 shadow-sm disabled:opacity-60"
              >
                {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {initialData ? 'Save Changes' : 'Create Travel Record'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TravelModal;
