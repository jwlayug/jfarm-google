import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, Car } from 'lucide-react';
import { Driver, Employee } from '../../types';

interface DriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (driver: Omit<Driver, 'id'>) => Promise<void>;
  initialData?: Driver | null;
  employees: Employee[];
}

const DriverModal: React.FC<DriverModalProps> = ({ isOpen, onClose, onSave, initialData, employees }) => {
  const [employeeId, setEmployeeId] = useState('');
  const [wage, setWage] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmployeeId(initialData?.employeeId || '');
      setWage(initialData?.wage || 0);
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) return;

    setIsLoading(true);
    try {
      await onSave({ employeeId, wage });
      onClose();
    } catch (error) {
      console.error("Failed to save driver", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Filter only employees of type 'Driver' (optional, based on your business logic, but helps UI)
  // Or keep all if type isn't strictly enforced
  const driverEmployees = employees.filter(e => e.type === 'Driver');

  return (
    <div className="fixed inset-0 bg-sage-950/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-sage-200/80 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
              <Car size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                {initialData ? 'Edit Driver Details' : 'Add New Driver'}
              </h2>
              <p className="text-[11px] text-sage-200">Driver profile & per-trip base wage</p>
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

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Select Employee</label>
              <select
                required
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={!!initialData}
                className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white disabled:bg-sage-100 disabled:text-sage-400"
              >
                <option value="">-- Select an Employee --</option>
                {driverEmployees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name} (ID: {emp.id})</option>
                ))}
              </select>
              <p className="text-[11px] text-sage-400 mt-1">Only employees marked as &apos;Driver&apos; are listed.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Base Wage (Per Trip ₱)</label>
              <input
                type="number"
                min="0"
                required
                value={wage}
                onChange={(e) => setWage(parseFloat(e.target.value) || 0)}
                className="w-full px-3.5 py-2.5 text-sm font-semibold tabular-nums border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white"
              />
            </div>
          </div>

          <div className="bg-sage-50/80 px-6 py-4 border-t border-sage-100 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-sage-600 hover:bg-sage-200/60 rounded-xl transition-colors"
              disabled={isLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 shadow-sm disabled:opacity-70"
            >
              {isLoading ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              {initialData ? 'Save Changes' : 'Add Driver'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DriverModal;