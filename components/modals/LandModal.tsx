import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, Map } from 'lucide-react';
import { Land } from '../../types';

interface LandModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (land: Omit<Land, 'id'>) => Promise<void>;
  initialData?: Land | null;
}

const LandModal: React.FC<LandModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
  const [name, setName] = useState('');
  const [size, setSize] = useState<string>('');
  const [isRent, setIsRent] = useState(false);
  const [rentDuration, setRentDuration] = useState<number>(0);
  const [rentCost, setRentCost] = useState<number>(0);
  const [rentYears, setRentYears] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setSize(initialData?.size || '');
      setIsRent(initialData?.isRent || false);
      setRentDuration(initialData?.rentDuration || 0);
      setRentCost(initialData?.rentCost || 0);
      setRentYears(initialData?.rentYears || '');
    } else {
      // Reset state when closed for next open
      setName('');
      setSize('');
      setIsRent(false);
      setRentDuration(0);
      setRentCost(0);
      setRentYears('');
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      await onSave({
        name,
        size: size || null,
        isRent,
        ...(isRent ? {
          rentDuration,
          rentCost,
          rentYears
        } : {
          isRent: false,
          rentDuration: null,
          rentCost: null,
          rentYears: null
        })
      } as any);
      onClose();
    } catch (error) {
      console.error("Failed to save land", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-sage-950/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-sage-200/80 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
              <Map size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                {initialData ? 'Edit Land' : 'Add New Land'}
              </h2>
              <p className="text-[11px] text-sage-200">Plot details & lease terms</p>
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
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Land Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. North Field"
                className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Size</label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="e.g. 5.5 Ha or Lot A"
                className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white"
              />
            </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isRent"
              checked={isRent}
              onChange={(e) => setIsRent(e.target.checked)}
              className="w-4 h-4 text-sage-600 border-gray-300 rounded focus:ring-sage-500"
            />
            <label htmlFor="isRent" className="text-sm font-medium text-sage-700 cursor-pointer select-none">
              Is Rented?
            </label>
          </div>

          {isRent && (
            <div className="space-y-4 pt-1 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-sage-700 mb-1">Duration (Years)</label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      required={isRent}
                      value={rentDuration}
                      onChange={(e) => setRentDuration(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-400 focus:border-transparent transition-all text-sage-800 bg-white"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sage-400 text-xs">Yrs</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-sage-700 mb-1">Cost (Per Year/Term)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400 text-xs">₱</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required={isRent}
                      value={rentCost}
                      onChange={(e) => setRentCost(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-400 focus:border-transparent transition-all text-sage-800 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Total Calculation Display */}
              {rentDuration > 0 && rentCost > 0 && (
                <div className="bg-sage-50 p-2 rounded-lg border border-sage-100 flex justify-between items-center px-3">
                  <span className="text-xs text-sage-500 font-medium">Total Rent Cost:</span>
                  <span className="text-sm font-bold text-sage-700">
                    ₱ {(rentDuration * rentCost).toLocaleString()}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-sage-700 mb-1">Rent Years</label>
                <input
                  type="text"
                  required={isRent}
                  value={rentYears}
                  onChange={(e) => setRentYears(e.target.value)}
                  placeholder="e.g. 2026-2027, 2027-2028"
                  className="w-full px-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-400 focus:border-transparent transition-all text-sage-800 bg-white"
                />
                <p className="text-xs text-sage-400 mt-1">Specify the covered years (e.g., "2026-2027, 2027-2028")</p>
              </div>
            </div>
          )}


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
              {initialData ? 'Save Changes' : 'Add Land'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LandModal;