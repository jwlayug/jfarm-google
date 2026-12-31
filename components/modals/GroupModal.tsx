import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, Loader2, Check, Search, Users, Calendar, DollarSign } from 'lucide-react';
import { Group, Employee } from '../../types';

interface GroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (group: Omit<Group, 'id'>) => Promise<void>;
  initialData?: Group | null;
  availableEmployees: Employee[];
}

function buildWeeklyGroupName(baseName: string): string {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const gmt8 = new Date(utc + 3600000 * 8);

  const day = gmt8.getDay(); // 0 (Sun) - 6 (Sat)
  const diff = gmt8.getDate() - day + (day === 0 ? -6 : 1);

  const monday = new Date(gmt8);
  monday.setDate(diff);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const getMonthName = (d: Date) => d.toLocaleString('en-US', { month: 'long' });
  const monMonth = getMonthName(monday);
  const sunMonth = getMonthName(sunday);

  const dateSuffix =
    monMonth === sunMonth
      ? `${monMonth} ${monday.getDate()} - ${sunday.getDate()}`
      : `${monMonth} ${monday.getDate()} - ${sunMonth} ${sunday.getDate()}`;

  return `${baseName} - ${dateSuffix}`;
}

const GroupModal: React.FC<GroupModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  availableEmployees
}) => {
  const [name, setName] = useState('');
  const [wage, setWage] = useState<number>(0);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setName(initialData.name);
        setWage(initialData.wage);
        setSelectedEmployeeIds(initialData.employees || []);
      } else {
        setName('');
        setWage(0);
        setSelectedEmployeeIds([]);
      }
      setMemberSearch('');
    }
  }, [isOpen, initialData]);

  const filteredEmployees = useMemo(
    () =>
      availableEmployees
        .filter((emp) => emp.type !== 'Driver' && emp.type !== 'Resigned')
        .filter((emp) => emp.name.toLowerCase().includes(memberSearch.toLowerCase())),
    [availableEmployees, memberSearch]
  );

  const previewName = useMemo(() => {
    if (initialData || !name.trim()) return '';
    return buildWeeklyGroupName(name.trim());
  }, [initialData, name]);

  if (!isOpen) return null;

  const toggleEmployee = (id: string) => {
    setSelectedEmployeeIds((prev) =>
      prev.includes(id) ? prev.filter((eId) => eId !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    filteredEmployees.length > 0 &&
    filteredEmployees.every((emp) => selectedEmployeeIds.includes(emp.id));

  const handleToggleAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedEmployeeIds((prev) =>
        prev.filter((id) => !filteredEmployees.some((e) => e.id === id))
      );
    } else {
      const newIds = filteredEmployees.map((e) => e.id);
      setSelectedEmployeeIds((prev) => Array.from(new Set([...prev, ...newIds])));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      const finalName = !initialData ? buildWeeklyGroupName(name.trim()) : name.trim();

      const groupData: Omit<Group, 'id'> = {
        name: finalName,
        wage,
        employees: selectedEmployeeIds,
        created_at: initialData?.created_at || new Date().toISOString().split('T')[0]
      };
      await onSave(groupData);
      onClose();
    } catch (error) {
      console.error('Failed to save group', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-sage-950/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] border border-sage-200/80 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
              <Users size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                {initialData ? 'Edit Group' : 'Create New Group'}
              </h2>
              <p className="text-[11px] text-sage-200 mt-0.5">
                Set the group name, per-ton wage rate, and active crew members.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alpha Team"
                  className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-400 transition-all text-sage-900 bg-sage-50/40 focus:bg-white"
                />
                {!initialData && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-sage-500">
                    <Calendar size={12} className="text-sage-400 shrink-0" />
                    {previewName ? (
                      <span>
                        Saves as <strong className="text-sage-800">{previewName}</strong>
                      </span>
                    ) : (
                      <span>Current week range (Mon–Sun) will be appended automatically.</span>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                  Wage Rate (₱ / ton)
                </label>
                <div className="relative">
                  <DollarSign
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400"
                  />
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={wage}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setWage(parseFloat(e.target.value) || 0)}
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm font-semibold tabular-nums border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-400 transition-all text-sage-900 bg-sage-50/40 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Member Selection */}
            <div className="border-t border-sage-100 pt-4 space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-700 uppercase tracking-wider">
                    <Users size={14} className="text-sage-500" />
                    Assign Crew
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                    {selectedEmployeeIds.length} selected
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {filteredEmployees.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleAllFiltered}
                      className="text-xs font-semibold text-sage-600 hover:text-sage-900 px-2.5 py-1 rounded-lg bg-sage-50 hover:bg-sage-100 border border-sage-200/70 transition-colors"
                    >
                      {allFilteredSelected ? 'Clear All' : 'Select All'}
                    </button>
                  )}
                  <div className="relative w-44">
                    <Search
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sage-400"
                      size={13}
                    />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Search crew..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-sage-200 rounded-xl focus:outline-none focus:border-sage-400 text-sage-800 bg-sage-50/50 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-sage-200/80 bg-sage-50/50 p-3 h-64 overflow-y-auto">
                {filteredEmployees.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {filteredEmployees.map((emp) => {
                      const isSelected = selectedEmployeeIds.includes(emp.id);
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          role="switch"
                          aria-checked={isSelected}
                          onClick={() => toggleEmployee(emp.id)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-white border-emerald-300/90 text-sage-900 shadow-xs'
                              : 'bg-white/60 border-sage-200/60 text-sage-500 hover:border-sage-300'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-sage-200/80 text-sage-600'
                              }`}
                            >
                              {emp.name.charAt(0)}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-xs font-semibold truncate">
                                {emp.name}
                              </span>
                              <span className="block text-[10px] text-sage-400">{emp.type}</span>
                            </span>
                          </span>
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-emerald-600 text-white'
                                : 'bg-sage-100 text-transparent border border-sage-200'
                            }`}
                          >
                            <Check size={12} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-sage-400 text-sm">
                    No employees found matching &ldquo;{memberSearch}&rdquo;
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="bg-sage-50/50 px-6 py-4 border-t border-sage-100 flex justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-sage-600 hover:bg-sage-100 rounded-xl transition-colors"
              disabled={isLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 bg-sage-700 text-white rounded-xl text-xs font-semibold hover:bg-sage-800 transition-colors flex items-center gap-2 shadow-sm disabled:opacity-70"
            >
              {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {initialData ? 'Save Changes' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GroupModal;
