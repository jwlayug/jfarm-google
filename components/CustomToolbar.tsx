import React from 'react';
import { ToolbarProps, View } from 'react-big-calendar';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const VIEW_OPTIONS: { key: View; label: string }[] = [
  { key: 'day', label: 'DAY' },
  { key: 'week', label: 'WEEK' },
  { key: 'month', label: 'MONTH' },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const CustomToolbar: React.FC<ToolbarProps> = (props) => {
  const { date, view, onView, onNavigate } = props;

  const currentYear = date.getFullYear();
  const currentMonth = date.getMonth();
  const yearOptions = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);

  const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextMonth = Number(e.target.value);
    onNavigate('DATE', new Date(currentYear, nextMonth, 1));
  };

  const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextYear = Number(e.target.value);
    onNavigate('DATE', new Date(nextYear, currentMonth, 1));
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 px-6 pt-5 pb-3 border-b border-sage-100 bg-white shrink-0">
      <div className="flex flex-wrap items-center gap-3">
        {view === 'day' ? (
          <h2 className="text-2xl font-light text-sage-900 tracking-tight">
            {format(date, 'EEEE, MMM do')}
          </h2>
        ) : (
          <div className="flex items-center gap-1.5">
            <select
              value={currentMonth}
              onChange={handleMonthChange}
              aria-label="Select month"
              className="text-2xl font-light text-sage-900 tracking-tight bg-transparent hover:bg-sage-50 rounded-lg px-1.5 py-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sage-500/20 transition-colors"
            >
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx} className="text-sm font-normal">
                  {m}
                </option>
              ))}
            </select>
            <select
              value={currentYear}
              onChange={handleYearChange}
              aria-label="Select year"
              className="text-2xl font-light text-sage-500 tracking-tight bg-transparent hover:bg-sage-50 rounded-lg px-1.5 py-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-sage-500/20 transition-colors tabular-nums"
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr} className="text-sm font-normal">
                  {yr}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="inline-flex items-center gap-1 bg-sage-50 p-1 rounded-lg border border-sage-200/70">
          <button
            type="button"
            onClick={() => onNavigate('PREV')}
            className="p-1 rounded-md text-sage-500 hover:text-sage-900 hover:bg-white transition-colors"
            title="Previous"
            aria-label="Previous period"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('TODAY')}
            className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-sage-700 hover:bg-white transition-colors"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => onNavigate('NEXT')}
            className="p-1 rounded-md text-sage-500 hover:text-sage-900 hover:bg-white transition-colors"
            title="Next"
            aria-label="Next period"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-6">
        {VIEW_OPTIONS.map((opt) => {
          const isActive = view === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => onView(opt.key)}
              className={`pb-2 text-[11px] font-bold tracking-widest transition-all border-b-2 ${
                isActive
                  ? 'text-sage-900 border-sage-600'
                  : 'text-sage-400 border-transparent hover:text-sage-700'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default CustomToolbar;
