import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, BellRing } from 'lucide-react';
import { CustomReminder } from '../../types';
import { getLocalDateISOString } from '../../utils/dateUtils';

interface CustomReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (reminder: Omit<CustomReminder, 'id'>) => Promise<void>;
  initialData?: CustomReminder | null;
}

const CustomReminderModal: React.FC<CustomReminderModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [dueDate, setDueDate] = useState(getLocalDateISOString());
  const [daysBefore, setDaysBefore] = useState('3');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setTitle(initialData.title);
      setMessage(initialData.message || '');
      setDueDate(initialData.dueDate || getLocalDateISOString());
      setDaysBefore(String(initialData.daysBefore ?? 0));
      setPriority(initialData.priority || 'medium');
    } else {
      setTitle('');
      setMessage('');
      setDueDate(getLocalDateISOString());
      setDaysBefore('3');
      setPriority('medium');
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;

    setIsLoading(true);
    try {
      const parsedDays = Math.max(0, parseInt(daysBefore, 10) || 0);
      await onSave({
        title: title.trim(),
        message: message.trim() || undefined,
        dueDate,
        daysBefore: parsedDays,
        priority,
        completed: initialData?.completed ?? false,
        createdAt: initialData?.createdAt || new Date().toISOString(),
      });
      onClose();
    } catch (error) {
      console.error('Failed to save custom reminder', error);
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 text-sm border border-sage-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all text-sage-900 bg-sage-50/60 focus:bg-white';

  return (
    <div className="fixed inset-0 bg-sage-950/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-sage-200/80 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
              <BellRing size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                {initialData ? 'Edit Custom Reminder' : 'New Custom Reminder'}
              </h2>
              <p className="text-[11px] text-sage-200">Schedule a reminder alert in the header bell</p>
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
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                Reminder Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Renew truck registration, Buy fertilizer"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                  Target Date *
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                  Alert Days Before
                </label>
                <input
                  type="number"
                  min="0"
                  max="365"
                  value={daysBefore}
                  onChange={(e) => setDaysBefore(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                  className={inputClass}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High (Urgent)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-sage-600 uppercase tracking-wider mb-1.5">
                Notes (optional)
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Additional details or instructions..."
                className={inputClass}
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
              {initialData ? 'Save Changes' : 'Create Reminder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CustomReminderModal;
