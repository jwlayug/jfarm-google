import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, Map, Disc, Navigation, Plus, Trash2, User, Calendar } from 'lucide-react';
import { Travel, Employee, Land, Plate, Destination, Group } from '../../types';
import { getLocalDateISOString } from '../../utils/dateUtils';

interface TravelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (travel: Omit<Travel, 'id'>) => Promise<void>;
  initialData?: Travel | null;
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
  group,
  employees,
  lands,
  plates,
  destinations
}) => {
  const [isLoading, setIsLoading] = useState(false);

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
  const [expenses, setExpenses] = useState<{ name: string, amount: string }[]>([]);

  useEffect(() => {
    if (isOpen && group) {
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
        setWage((initialData.wage || group.wage || 0).toString());
        setReminder(initialData.reminder || '');

        // Map array to object
        const attMap: Record<string, boolean> = {};
        initialData.attendance.forEach(a => {
          attMap[a.employeeId] = a.present;
        });
        // Ensure all current group members are in the map (default false if new member)
        group.employees.forEach(empId => {
          if (attMap[empId] === undefined) attMap[empId] = false;
        });
        setAttendance(attMap);

        setExpenses(initialData.expenses?.map(e => ({ name: e.name, amount: e.amount.toString() })) || []);
      } else {
        // New Travel
        setDate(getLocalDateISOString());
        setTicket('');
        setTicketOwner('');
        setLandId('');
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

        // Default all group members to Present (true)
        const attMap: Record<string, boolean> = {};
        group.employees.forEach(empId => {
          attMap[empId] = true;
        });
        setAttendance(attMap);

        setExpenses([]);
      }
    }
  }, [isOpen, initialData, group]);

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
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const handleNumberInput = (value: string) => {
    // Replace leading zero if user types a number (e.g. "01" -> "1")
    if (value.length > 1 && value.startsWith('0') && value[1] !== '.') {
      return value.substring(1);
    }
    return value;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!landId || !plateId || !destinationId || !driverId) {
      alert("Please fill in all required fields (Land, Plate, Destination, Driver).");
      return;
    }

    setIsLoading(true);
    try {
      // Reconstruct Attendance Array
      const attendanceArray = Object.entries(attendance).map(([id, present]) => ({
        employeeId: id,
        present: present as boolean
      }));

      // Create name automatically based on Ticket or Land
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
      onClose();
    } catch (error) {
      console.error("Failed to save travel", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Get full employee objects for the group members
  const groupMemberObjects = employees.filter(e => group.employees.includes(e.id));
  const driverOptions = employees.filter(e => e.type === 'Driver');
  const presentCount = groupMemberObjects.filter(e => !!attendance[e.id]).length;
  const allPresent = groupMemberObjects.length > 0 && presentCount === groupMemberObjects.length;

  const toggleAllAttendance = () => {
    const nextVal = !allPresent;
    const nextMap: Record<string, boolean> = { ...attendance };
    groupMemberObjects.forEach(emp => {
      nextMap[emp.id] = nextVal;
    });
    setAttendance(nextMap);
  };

  const inputClass =
    'w-full px-3 py-2 border border-sage-200/80 rounded-xl text-sm bg-sage-50/40 text-sage-900 focus:bg-white focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 focus:outline-none transition-all';
  const labelClass = 'block text-[11px] font-semibold text-sage-500 mb-1';

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 border border-sage-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-sage-100 bg-sage-50/40 flex justify-between items-center shrink-0">
          <div>
            <h2 className="text-sage-900 font-bold text-lg tracking-tight">
              {initialData ? 'Edit Travel' : 'Add New Travel'}
            </h2>
            <p className="text-sage-500 text-xs mt-0.5">Group: {group.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-sage-400 hover:text-sage-700 hover:bg-sage-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto p-6 space-y-7">

            {/* 1. Logistics Section */}
            <section className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2 border-b border-sage-100 pb-2">
                <Map size={14} className="text-sage-500" /> Logistics
              </h3>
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

            {/* 2. Details & Metrics */}
            <section className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2 border-b border-sage-100 pb-2">
                <Disc size={14} className="text-sage-500" /> Details & Metrics
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                <div>
                  <label className={labelClass}>Ticket #</label>
                  <input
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
                    <option value="James">James</option>
                    <option value="Zenie">Zenie</option>
                    <option value="Rey">Rey</option>
                    <option value="Others">Others</option>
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
                  <label className={labelClass}>Driver Tip (₱)</label>
                  <input
                    type="number" value={driverTip}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setDriverTip(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Tons (Weight)</label>
                  <input
                    type="number" step="0.01" value={tons}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setTons(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Bags</label>
                  <input
                    type="number" step="1" value={bags}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setBags(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Sugarcane Price (₱)</label>
                  <input
                    type="number" step="0.01" value={sugarcanePrice}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setSugarcanePrice(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Molasses (kg/tons)</label>
                  <input
                    type="number" step="0.01" value={molasses}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setMolasses(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Molasses Price (₱)</label>
                  <input
                    type="number" step="0.01" value={molassesPrice}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setMolassesPrice(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Add'l Pot Money (₱)</label>
                  <input
                    type="number" step="0.01" value={additionalPotMoney}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setAdditionalPotMoney(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Wage Rate (₱)</label>
                  <input
                    type="number" step="0.01" value={wage}
                    onFocus={(e) => e.target.select()}
                    onChange={e => setWage(handleNumberInput(e.target.value))}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              </div>
            </section>

            {/* 3. Reminder */}
            <section className="space-y-3">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2 border-b border-sage-100 pb-2">
                <Calendar size={14} className="text-sage-500" /> Notes & Reminder
              </h3>
              <textarea
                value={reminder}
                onChange={e => setReminder(e.target.value)}
                placeholder="Add any reminders or notes for this trip..."
                className={`${inputClass} min-h-[72px]`}
              />
            </section>

            {/* 4. Group Attendance */}
            <section className="space-y-3">
              <div className="flex items-center justify-between border-b border-sage-100 pb-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
                  <User size={14} className="text-sage-500" /> Group Attendance
                  <span className="text-[11px] font-medium normal-case tracking-normal text-sage-500">
                    ({presentCount}/{groupMemberObjects.length} present)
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {groupMemberObjects.map(emp => {
                      const isPresent = !!attendance[emp.id];
                      return (
                        <label
                          key={emp.id}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all ${
                            isPresent
                              ? 'bg-white border-sage-300 text-sage-900'
                              : 'bg-white/60 border-sage-200/60 text-sage-400 hover:border-sage-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isPresent}
                            onChange={() => handleAttendanceChange(emp.id)}
                            className="w-4 h-4 text-sage-700 rounded border-sage-300 focus:ring-sage-500"
                          />
                          <span className="text-xs font-semibold truncate">
                            {emp.name}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-sage-400 italic py-2 text-center">No members in this group.</p>
                )}
              </div>
            </section>

            {/* 5. Additional Expenses */}
            <section className="space-y-3">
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
                      type="number" placeholder="Amount"
                      value={exp.amount}
                      onFocus={(e) => e.target.select()}
                      onChange={e => updateExpense(idx, 'amount', handleNumberInput(e.target.value))}
                      className={`w-28 ${inputClass} tabular-nums`}
                    />
                    <button
                      type="button"
                      onClick={() => removeExpense(idx)}
                      className="text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg p-2 transition-colors"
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

          {/* Footer */}
          <div className="bg-sage-50/40 px-6 py-4 border-t border-sage-100 flex justify-end gap-2.5 shrink-0">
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
              className="px-5 py-2 bg-sage-700 text-white rounded-xl text-xs font-semibold hover:bg-sage-800 transition-colors flex items-center gap-2 shadow-sm disabled:opacity-60"
            >
              {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {initialData ? 'Save Changes' : 'Create Travel Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TravelModal;