import React, { useState, useEffect, useMemo } from 'react';
import {
  X, Save, Loader2, Briefcase, DollarSign, Users, Search, MapPin, Calendar, Sprout
} from 'lucide-react';
import { Work, WorkEmployee } from '../../types';
import { getLocalDateISOString } from '../../utils/dateUtils';
import { useFarmData } from '../../context/FarmContext';

interface WorkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (work: Omit<Work, 'id'>) => Promise<void>;
  initialData?: Work | null;
  employees: WorkEmployee[];
}

type AttendanceStatus = 'absent' | 'half' | 'full';

const WORK_TYPE_PRESETS = ['Araw', 'Weeding', 'Planting', 'Clearing'];

const WorkModal: React.FC<WorkModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  employees
}) => {
  const { lands } = useFarmData();

  const [date, setDate] = useState(getLocalDateISOString());
  const [type, setType] = useState('');
  const [wage, setWage] = useState<string>('0');
  const [landId, setLandId] = useState('');
  const [notes, setNotes] = useState('');
  const [searchEmp, setSearchEmp] = useState('');
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setDate(initialData.date);
        setType(initialData.type);
        setWage(initialData.wage.toString());
        setLandId(initialData.landId || '');
        setNotes(initialData.notes || '');

        const map: Record<string, AttendanceStatus> = {};
        initialData.attendance.forEach(a => {
          map[a.employeeId] = a.status === 'half' ? 'half' : 'full';
        });
        setAttendance(map);
      } else {
        setDate(getLocalDateISOString());
        setType('Araw');
        setWage('0');
        setLandId('');
        setNotes('');
        setAttendance({});
      }
      setSearchEmp('');
    }
  }, [isOpen, initialData]);

  const activeEmployees = useMemo(
    () =>
      employees
        .filter(e => e.type !== 'resign')
        .filter(e => !searchEmp.trim() || e.name.toLowerCase().includes(searchEmp.trim().toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees, searchEmp]
  );

  const displayResigned = useMemo(
    () =>
      employees
        .filter(e => e.type === 'resign' && attendance[e.id] && attendance[e.id] !== 'absent')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [employees, attendance]
  );

  const numericWage = parseFloat(wage) || 0;

  const payoutSummary = useMemo(() => {
    let fullCount = 0;
    let halfCount = 0;
    Object.values(attendance).forEach(st => {
      if (st === 'full') fullCount++;
      else if (st === 'half') halfCount++;
    });
    const totalPayout = fullCount * numericWage + halfCount * (numericWage / 2);
    return { fullCount, halfCount, totalPayout };
  }, [attendance, numericWage]);

  if (!isOpen) return null;

  const setStatus = (empId: string, status: AttendanceStatus) => {
    setAttendance(prev => {
      const next = { ...prev };
      if (status === 'absent') {
        delete next[empId];
      } else {
        next[empId] = status;
      }
      return next;
    });
  };

  const setAllActiveStatus = (status: AttendanceStatus) => {
    setAttendance(prev => {
      const next = { ...prev };
      activeEmployees.forEach(emp => {
        if (status === 'absent') {
          delete next[emp.id];
        } else {
          next[emp.id] = status;
        }
      });
      return next;
    });
  };

  const handleNumberInput = (val: string) => {
    if (val.length > 1 && val.startsWith('0') && val[1] !== '.') {
      return val.substring(1);
    }
    return val;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type.trim()) {
      alert('Please enter a work type.');
      return;
    }

    setIsLoading(true);
    try {
      const attendanceList = Object.entries(attendance)
        .filter(([, st]) => st === 'full' || st === 'half')
        .map(([employeeId, st]) => ({
          employeeId,
          status: st as 'full' | 'half',
        }));

      const workData: Omit<Work, 'id'> = {
        date,
        type: type.trim(),
        wage: numericWage,
        ...(landId ? { landId } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        attendance: attendanceList,
        createdAt: initialData?.createdAt || new Date().toISOString(),
      };
      await onSave(workData);
      onClose();
    } catch (error) {
      console.error('Failed to save work', error);
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm border border-sage-300/70 rounded-xl bg-[#F4F7F1] text-sage-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all';

  const renderEmployeeRow = (emp: WorkEmployee, isResigned = false) => {
    const status: AttendanceStatus = attendance[emp.id] || 'absent';
    const pay = status === 'full' ? numericWage : status === 'half' ? numericWage / 2 : 0;

    return (
      <div
        key={emp.id}
        className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-colors ${
          status === 'full'
            ? 'bg-white border-emerald-300/80'
            : status === 'half'
            ? 'bg-white border-amber-300/80'
            : 'bg-[#F4F7F1] border-sage-300/60'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full bg-sage-200/80 text-sage-800 text-xs font-bold flex items-center justify-center shrink-0">
            {emp.name.charAt(0)}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-sage-900 truncate">{emp.name}</div>
            <div className={`text-[10px] capitalize ${isResigned ? 'text-rose-600' : 'text-sage-500'}`}>
              {emp.type}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 ml-auto">
          <div className="inline-flex rounded-lg bg-sage-200/60 p-0.5 border border-sage-300/60">
            {(
              [
                { id: 'full', label: 'Full', activeClass: 'bg-emerald-700 text-white shadow-xs' },
                { id: 'half', label: 'Half (÷2)', activeClass: 'bg-amber-600 text-white shadow-xs' },
                { id: 'absent', label: 'Absent', activeClass: 'bg-sage-700 text-white shadow-xs' },
              ] as const
            ).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatus(emp.id, opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  status === opt.id
                    ? opt.activeClass
                    : 'text-sage-700 hover:text-sage-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span
            className={`w-20 text-right font-mono text-xs font-bold tabular-nums ${
              pay > 0 ? 'text-emerald-800' : 'text-sage-400'
            }`}
          >
            ₱{pay.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 bg-sage-900/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh] border border-sage-200/80 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
              <Sprout size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-lg tracking-tight">
                {initialData ? 'Edit Araw / Work Entry' : 'New Araw / Work Entry'}
              </h2>
              <p className="text-xs text-sage-200">
                Fixed daily wage · Half day automatically divides wage by 2
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Work Type Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sage-600 mr-1">
                Quick Type:
              </span>
              {WORK_TYPE_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setType(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                    type.toLowerCase() === preset.toLowerCase()
                      ? 'bg-sage-800 text-sage-50 border-sage-800'
                      : 'bg-[#F4F7F1] text-sage-700 border-sage-300/70 hover:bg-sage-200/70'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-sage-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <Calendar size={11} /> Date *
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-sage-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <Briefcase size={11} /> Work Type *
                </label>
                <input
                  type="text"
                  required
                  value={type}
                  onChange={e => setType(e.target.value)}
                  placeholder="e.g. Araw"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-sage-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <DollarSign size={11} /> Fixed Wage (₱) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  required
                  value={wage}
                  onFocus={e => e.target.select()}
                  onChange={e => setWage(handleNumberInput(e.target.value))}
                  className={`${inputClass} font-semibold tabular-nums`}
                />
                <p className="text-[11px] text-sage-600 mt-1 tabular-nums">
                  Half day: <strong>₱{(numericWage / 2).toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-sage-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <MapPin size={11} /> Land (Optional)
                </label>
                <select
                  value={landId}
                  onChange={e => setLandId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">General / All</option>
                  {lands.map(l => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-sage-600 uppercase tracking-wider mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="e.g. Cleaning weeds in lower block..."
                className={inputClass}
              />
            </div>

            {/* Attendance */}
            <div className="space-y-3 border-t border-sage-300/60 pt-4">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-sage-800 uppercase tracking-wider">
                  <Users size={14} className="text-sage-600" />
                  Attendance ({payoutSummary.fullCount + payoutSummary.halfCount} selected)
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAllActiveStatus('full')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100/80 hover:bg-emerald-200/80 text-emerald-900 border border-emerald-300/70 text-[11px] font-semibold transition-colors"
                  >
                    All Full
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllActiveStatus('half')}
                    className="px-2.5 py-1 rounded-lg bg-amber-100/80 hover:bg-amber-200/80 text-amber-900 border border-amber-300/70 text-[11px] font-semibold transition-colors"
                  >
                    All Half
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllActiveStatus('absent')}
                    className="px-2.5 py-1 rounded-lg bg-sage-200/80 hover:bg-sage-300/80 text-sage-800 text-[11px] font-semibold transition-colors"
                  >
                    Clear
                  </button>
                  <div className="relative w-40">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sage-500" />
                    <input
                      type="text"
                      value={searchEmp}
                      onChange={e => setSearchEmp(e.target.value)}
                      placeholder="Filter..."
                      className="w-full pl-7 pr-2.5 py-1 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-lg text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-[#E6ECE1]/70 p-3 rounded-2xl border border-sage-300/60 space-y-2 max-h-64 overflow-y-auto">
                {activeEmployees.length > 0 ? (
                  activeEmployees.map(emp => renderEmployeeRow(emp, false))
                ) : (
                  <div className="text-xs text-sage-500 text-center py-6">
                    No active work employees found.
                  </div>
                )}

                {displayResigned.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <div className="text-[10px] font-bold text-sage-500 uppercase tracking-wider px-1">
                      Resigned (Selected)
                    </div>
                    {displayResigned.map(emp => renderEmployeeRow(emp, true))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-[#E6ECE1] px-6 py-4 border-t border-sage-300/60 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100/80 text-emerald-900 border border-emerald-300/70 font-semibold tabular-nums">
                Full: {payoutSummary.fullCount}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100/80 text-amber-900 border border-amber-300/70 font-semibold tabular-nums">
                Half: {payoutSummary.halfCount}
              </span>
              <span className="text-sage-800 font-semibold tabular-nums ml-1">
                Total:{' '}
                <strong className="font-mono text-sm text-emerald-900">
                  ₱{payoutSummary.totalPayout.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="px-4 py-2 text-xs font-semibold text-sage-700 hover:bg-sage-200/70 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-5 py-2 bg-sage-800 hover:bg-sage-900 text-sage-50 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm disabled:opacity-70"
              >
                {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                {initialData ? 'Save Changes' : 'Save Work'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default WorkModal;
