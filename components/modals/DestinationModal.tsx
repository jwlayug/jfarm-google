import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, Navigation } from 'lucide-react';
import { Destination } from '../../types';

interface DestinationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (destination: Omit<Destination, 'id'>) => Promise<void>;
  initialData?: Destination | null;
}

const DestinationModal: React.FC<DestinationModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#778873');
  const [isLoading, setIsLoading] = useState(false);

  const predefinedColors = [
    '#778873', '#A1BC98', '#D2DCB6', '#E5ECD0', 
    '#F87171', '#FBBF24', '#60A5FA', '#818CF8', '#A78BFA'
  ];

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setColor(initialData?.color || '#778873');
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      await onSave({ name, color });
      onClose();
    } catch (error) {
      console.error("Failed to save destination", error);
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
              <Navigation size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                {initialData ? 'Edit Destination' : 'Add New Destination'}
              </h2>
              <p className="text-[11px] text-sage-200">Delivery mill & calendar color tag</p>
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
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">Destination Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Central Mill"
                className="w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-2">Color Tag</label>
              <div className="flex flex-wrap gap-2.5 mb-3">
                {predefinedColors.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full cursor-pointer border-2 transition-transform hover:scale-110 ${color === c ? 'border-sage-900 scale-110 ring-2 ring-sage-400/50' : 'border-white shadow-xs'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2.5 bg-sage-50/70 px-3 py-2 rounded-xl border border-sage-200/80">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-7 w-10 p-0 border-0 bg-transparent cursor-pointer"
                />
                <span className="text-xs text-sage-600 font-mono uppercase">{color}</span>
              </div>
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
              {initialData ? 'Save Changes' : 'Add Destination'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DestinationModal;