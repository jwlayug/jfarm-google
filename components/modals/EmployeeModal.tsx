import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, User } from 'lucide-react';
import { Employee } from '../../types';

interface EmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: Omit<Employee, 'id'>) => Promise<void>;
  initialData?: Employee | null;
}

const EmployeeModal: React.FC<EmployeeModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
  const [name, setName] = useState('');
  const [type, setType] = useState('Driver');
  const [isLoading, setIsLoading] = useState(false);

  // Reset or populate form when modal opens/closes or data changes
  useEffect(() => {
    if (isOpen && initialData) {
      setName(initialData.name);
      setType(initialData.type);
    } else if (isOpen && !initialData) {
      setName('');
      setType('Staff');
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      await onSave({ name, type });
      onClose();
    } catch (error) {
      console.error("Failed to save", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-sage-950/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-sage-200/80 w-full max-w-md overflow-hidden transform transition-all animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
              <User size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                {initialData ? 'Edit Employee' : 'Add New Employee'}
              </h2>
              <p className="text-[11px] text-sage-200">Crew member profile & role</p>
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

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe"
                className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Employee Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 bg-sage-50/60 focus:bg-white text-sage-900 transition-all"
              >
                <option value="Staff">Staff</option>
                <option value="Driver">Driver</option>
                <option value="Resigned">Resigned</option>
              </select>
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
              {initialData ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeModal;