import React, { useMemo, useState, useCallback } from 'react';
import { Calendar as BigCalendar, dateFnsLocalizer, Event, View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay, addMonths, addWeeks, addDays, isSameDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import {
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, Check,
  MessageSquare, Truck, CreditCard
} from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { Travel, Loan } from '../types';
import CalendarEventModal from '../components/modals/CalendarEventModal';
import LoanDetailsModal from '../components/modals/LoanDetailsModal';
import CustomToolbar from '../components/CustomToolbar';

const locales = {
  'en-US': enUS,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (d: Date) => startOfWeek(d, { weekStartsOn: 1 }),
  getDay,
  locales,
});

interface CalendarEvent extends Event {
  resource: Travel | Loan | null;
  landName: string;
  driverName: string;
  plateName: string;
  destName: string;
  eventType: 'travel' | 'loan';
}

const CalendarPage: React.FC = () => {
  const { travels, lands, employees, destinations, plates, loans, farms, activeFarmId } = useFarmData();
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);

  // Controlled Navigation & Selection State
  const [date, setDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [view, setView] = useState<View>('month');

  // Filter Checkboxes (matching left-panel checklist aesthetic)
  const [showTravels, setShowTravels] = useState(true);
  const [showActiveLoans, setShowActiveLoans] = useState(true);
  const [showPaidLoans, setShowPaidLoans] = useState(true);

  const activeFarmName = farms.find(f => f.id === activeFarmId)?.name || 'JFarm';

  const onNavigate = useCallback((newDate: Date) => {
    setDate(newDate);
    setSelectedDate(newDate);
  }, []);

  const onView = useCallback((newView: View) => setView(newView), []);

  const handleStepNav = (dir: -1 | 1) => {
    let next: Date;
    if (view === 'day') next = addDays(date, dir);
    else if (view === 'week') next = addWeeks(date, dir);
    else next = addMonths(date, dir);
    setDate(next);
    setSelectedDate(next);
  };

  const handleToday = () => {
    const now = new Date();
    setDate(now);
    setSelectedDate(now);
  };

  const allEvents = useMemo(() => {
    const parseSafeDate = (dateStr?: string) => {
      if (!dateStr) return null;
      const d = new Date(`${dateStr}T00:00:00`);
      if (!isNaN(d.getTime())) return d;
      const fallback = new Date(dateStr);
      return !isNaN(fallback.getTime()) ? fallback : null;
    };

    const travelEvents: CalendarEvent[] = travels.map((travel) => {
      const parsedStart = parseSafeDate(travel.date) || new Date();
      const start = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate(), 0, 0, 0);
      const end = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate(), 23, 59, 59);

      const landName = lands.find(l => l.id === travel.land)?.name || 'Unknown Land';
      const driverName = employees.find(e => e.id === travel.driver)?.name || 'Unknown Driver';
      const matchedPlate = plates.find(p => p.id === travel.plateNumber);
      const plateName = matchedPlate ? matchedPlate.name : (travel.plateNumber || 'N/A');
      const destName = destinations.find(d => d.id === travel.destination)?.name || 'Unknown Dest';

      return {
        title: `${landName} → ${destName}`,
        start,
        end,
        allDay: true,
        resource: travel,
        landName,
        driverName,
        plateName,
        destName,
        eventType: 'travel' as const,
      };
    });

    const loanEvents: CalendarEvent[] = loans
      .map((loan): CalendarEvent | null => {
        const parsedStart = parseSafeDate(loan.dueDate);
        if (!parsedStart) return null;
        const start = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate(), 0, 0, 0);
        const end = new Date(parsedStart.getFullYear(), parsedStart.getMonth(), parsedStart.getDate(), 23, 59, 59);

        return {
          title: `${loan.description} - ${loan.paid ? 'Paid' : 'Due'}`,
          start,
          end,
          allDay: true,
          resource: loan,
          landName: '',
          driverName: '',
          plateName: '',
          destName: '',
          eventType: 'loan' as const,
        };
      })
      .filter((e): e is CalendarEvent => e !== null);

    return [...travelEvents, ...loanEvents];
  }, [travels, lands, employees, destinations, plates, loans]);

  const events = useMemo(() => {
    return allEvents.filter((ev) => {
      if (ev.eventType === 'travel') return showTravels;
      const loan = ev.resource as Loan | null;
      if (loan?.paid) return showPaidLoans;
      return showActiveLoans;
    });
  }, [allEvents, showTravels, showActiveLoans, showPaidLoans]);

  // Day-key -> event count map for bottom-left cell counters
  const dayEventCounts = useMemo(() => {
    const map: Record<string, number> = {};
    events.forEach((ev) => {
      if (!ev.start || isNaN(ev.start.getTime())) return;
      const key = format(ev.start, 'yyyy-MM-dd');
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [events]);

  const selectedDayEvents = useMemo(() => {
    return events.filter((ev) => ev.start && !isNaN(ev.start.getTime()) && isSameDay(ev.start, selectedDate));
  }, [events, selectedDate]);

  const handleSelectEvent = (event: CalendarEvent) => {
    if (event.eventType === 'travel') {
      setSelectedEvent(event);
      setIsModalOpen(true);
    } else if (event.eventType === 'loan') {
      setSelectedEvent(event);
      setIsLoanModalOpen(true);
    }
  };

  return (
    <div className="flex flex-col">
      <div className="bg-white rounded-2xl shadow-lg shadow-sage-100/70 border border-sage-200/80 overflow-hidden flex flex-col lg:flex-row lg:h-[780px]">
        {/* Left Sidebar Panel */}
        <aside className="w-full lg:w-64 xl:w-72 bg-sage-50/70 border-b lg:border-b-0 lg:border-r border-sage-200/70 p-5 flex flex-col gap-5 shrink-0">
          {/* Farm & Active Date Header */}
          <div>
            <div className="text-sm font-bold text-sage-900 truncate">{activeFarmName}</div>
            <div className="text-[11px] text-sage-500 mt-0.5">
              {format(selectedDate, 'EEEE, MMM do yyyy')}
            </div>

            <div className="flex items-center justify-between gap-2 mt-4">
              <button
                type="button"
                onClick={handleToday}
                className="px-4 py-1.5 rounded-md bg-sage-200/80 hover:bg-sage-300/80 text-sage-800 text-[11px] font-bold tracking-wider uppercase transition-colors"
              >
                TODAY
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepNav(-1)}
                  className="p-1.5 rounded-md text-sage-500 hover:text-sage-900 hover:bg-sage-200/60 transition-colors"
                  title="Previous"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepNav(1)}
                  className="p-1.5 rounded-md text-sage-500 hover:text-sage-900 hover:bg-sage-200/60 transition-colors"
                  title="Next"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Filter Checklist */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sage-500">
              CALENDAR FILTERS
            </div>

            {[
              {
                label: `Travels (${travels.length})`,
                checked: showTravels,
                onToggle: () => setShowTravels(v => !v),
                checkColor: 'bg-sage-600',
              },
              {
                label: `Active Loans (${loans.filter(l => !l.paid).length})`,
                checked: showActiveLoans,
                onToggle: () => setShowActiveLoans(v => !v),
                checkColor: 'bg-rose-500',
              },
              {
                label: `Paid Loans (${loans.filter(l => l.paid).length})`,
                checked: showPaidLoans,
                onToggle: () => setShowPaidLoans(v => !v),
                checkColor: 'bg-emerald-600',
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onToggle}
                className="w-full flex items-center gap-3 px-3 py-2.5 bg-white rounded-md border border-sage-200/70 shadow-sm hover:border-sage-300 transition-all text-left"
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 transition-colors ${
                    item.checked ? `${item.checkColor} text-white` : 'bg-white border border-sage-300 text-transparent'
                  }`}
                >
                  <Check size={11} strokeWidth={3} />
                </span>
                <span className="text-xs font-medium text-sage-800 truncate">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Selected Day Agenda */}
          <div className="flex-1 min-h-0 flex flex-col space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sage-500 flex items-center justify-between">
              <span>{format(selectedDate, 'MMM d')} SCHEDULE</span>
              <span className="text-sage-400 tabular-nums">{selectedDayEvents.length}</span>
            </div>

            <div className="space-y-1.5 overflow-y-auto pr-0.5 max-h-60 lg:max-h-none">
              {selectedDayEvents.length > 0 ? (
                selectedDayEvents.map((ev, idx) => {
                  const isTravel = ev.eventType === 'travel';
                  const loan = !isTravel ? (ev.resource as Loan) : null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectEvent(ev)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 bg-white rounded-md border border-sage-200/70 shadow-sm hover:border-sage-400 hover:shadow transition-all text-left"
                    >
                      <span
                        className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                          isTravel
                            ? 'bg-sage-100 text-sage-700'
                            : loan?.paid
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {isTravel ? <Truck size={12} /> : <CreditCard size={12} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-sage-900 truncate">{ev.title}</div>
                        {isTravel && (
                          <div className="text-[10px] text-sage-400 truncate">
                            {(ev.resource as Travel)?.tons || 0}t · {ev.plateName}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="px-3 py-4 bg-white/70 rounded-md border border-dashed border-sage-300/70 text-center text-[11px] text-sage-400">
                  No events on this day.
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Main Calendar Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Top Accent Banner Strip */}
          <div className="h-11 bg-gradient-to-r from-sage-500 via-sage-600 to-sage-700 px-6 flex items-end shrink-0">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-t-xl text-xs font-semibold text-sage-800 shadow-sm">
              <CalendarIcon size={14} className="text-sage-600" />
              <span>Calendar</span>
            </div>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden px-2 pb-3 min-h-[640px]">
            <style>{`
              .rbc-calendar {
                font-family: inherit;
              }
              .rbc-toolbar {
                margin-bottom: 0;
              }
              .rbc-month-view {
                border: none;
              }
              .rbc-header {
                padding: 12px 10px 8px;
                font-weight: 600;
                color: #6b7c68;
                border-bottom: 1px solid #eef2ec !important;
                border-left: none !important;
                text-transform: none;
                font-size: 0.75rem;
                text-align: left;
              }
              .rbc-day-bg {
                border-left: 1px solid #eef2ec !important;
                transition: background-color 0.15s ease, box-shadow 0.15s ease;
                cursor: pointer;
              }
              .rbc-day-bg:first-child {
                border-left: none !important;
              }
              .rbc-month-row {
                border-top: 1px solid #eef2ec !important;
              }
              .rbc-off-range-bg {
                background-color: #fafbf9;
              }
              .rbc-today {
                background-color: #f4f7f2 !important;
              }

              /* Push date numbers to bottom-right of each month cell */
              .rbc-row-content {
                display: flex;
                flex-direction: column;
                height: 100%;
                padding-top: 4px;
              }
              .rbc-row-content > .rbc-row:first-child {
                order: 99;
                margin-top: auto;
                padding-top: 2px;
              }
              .rbc-date-cell {
                padding: 3px 8px 5px;
                text-align: right;
              }
              .rbc-off-range .rbc-date-cell {
                color: #cbd5c9;
              }

              /* Keep horizontal spacing on segment wrapper so 100%-width pills fit cleanly inside each cell */
              .rbc-row-segment {
                padding: 1px 5px !important;
                box-sizing: border-box;
              }

              /* Clean modern event pills */
              .rbc-event {
                background-color: #587654;
                border: none !important;
                border-radius: 6px;
                color: #ffffff;
                padding: 3px 7px !important;
                font-size: 10.5px;
                line-height: 1.25;
                margin: 0 !important;
                width: 100%;
                box-sizing: border-box;
                box-shadow: 0 1px 2px rgba(24, 39, 24, 0.08);
                overflow: hidden;
                transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease;
              }
              .rbc-event-content {
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                width: 100%;
              }
              .rbc-event:hover {
                filter: brightness(0.95);
                transform: translateY(-0.5px);
                box-shadow: 0 3px 6px rgba(24, 39, 24, 0.14);
                z-index: 20;
              }
              .rbc-event:focus {
                outline: none;
              }
              .rbc-show-more {
                display: inline-block;
                margin: 2px 5px;
                padding: 1px 6px;
                border-radius: 5px;
                background-color: #eef2ec;
                font-size: 10px;
                font-weight: 600;
                color: #466043;
                text-decoration: none;
              }
              .rbc-show-more:hover {
                background-color: #dde5da;
              }
            `}</style>

            <BigCalendar
              localizer={localizer}
              events={events}
              startAccessor="start"
              endAccessor="end"
              style={{ height: '100%', minHeight: '630px' }}
              views={['month', 'week', 'day']}
              defaultView="month"
              view={view}
              onView={onView}
              date={date}
              onNavigate={onNavigate}
              selectable
              onSelectSlot={(slotInfo) => setSelectedDate(slotInfo.start)}
              onDrillDown={(d) => setSelectedDate(d)}
              onSelectEvent={handleSelectEvent}
              popup
              components={{
                toolbar: CustomToolbar,
                dateCellWrapper: ({ value, children }: any) => {
                  const isSelected = isSameDay(value, selectedDate);
                  const isToday = isSameDay(value, new Date());
                  if (!React.isValidElement(children)) return children;
                  const childProps = (children as React.ReactElement<any>).props || {};
                  const extraClass = isSelected
                    ? 'bg-sage-50/40 ring-2 ring-inset ring-sage-500/70'
                    : isToday
                      ? 'bg-sage-50/60'
                      : '';
                  return React.cloneElement(children as React.ReactElement<any>, {
                    className: `${childProps.className || ''} ${extraClass}`.trim(),
                    onClick: () => setSelectedDate(value),
                  });
                },
                month: {
                  dateHeader: ({ date: cellDate, isOffRange }) => {
                    const key = format(cellDate, 'yyyy-MM-dd');
                    const count = dayEventCounts[key] || 0;
                    const isSelected = isSameDay(cellDate, selectedDate);
                    const isToday = isSameDay(cellDate, new Date());
                    return (
                      <div
                        onClick={() => setSelectedDate(cellDate)}
                        className="flex items-center justify-between w-full cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1 text-[10px] text-sage-300 font-medium">
                          {count > 0 && (
                            <>
                              <MessageSquare size={10} className="fill-sage-300 text-sage-300" />
                              <span className="tabular-nums text-sage-400">
                                {String(count).padStart(2, '0')}
                              </span>
                            </>
                          )}
                        </span>
                        <span
                          className={`text-xs tabular-nums ${
                            isSelected
                              ? 'font-bold text-sage-700'
                              : isToday
                                ? 'font-bold text-sage-900'
                                : isOffRange
                                  ? 'font-medium text-sage-300'
                                  : 'font-semibold text-sage-700'
                          }`}
                        >
                          {format(cellDate, 'dd')}
                        </span>
                      </div>
                    );
                  },
                },
                event: ({ event }) => {
                  const calendarEvent = event as CalendarEvent;
                  if (calendarEvent.eventType === 'travel') {
                    return (
                      <div className="flex items-center gap-1.5 min-w-0 w-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-white/80 shrink-0" />
                        <span className="truncate text-[10.5px] font-medium">
                          {calendarEvent.landName} → {calendarEvent.destName}
                        </span>
                      </div>
                    );
                  }
                  const loan = calendarEvent.resource as Loan;
                  return (
                    <div className="flex items-center gap-1.5 min-w-0 w-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/80 shrink-0" />
                      <span className="truncate text-[10.5px] font-medium">
                        {loan?.description} · {loan?.paid ? 'Paid' : 'Due'}
                      </span>
                    </div>
                  );
                },
              }}
              eventPropGetter={(event) => {
                const calendarEvent = event as CalendarEvent;
                const isOffMonth =
                  calendarEvent.start &&
                  (calendarEvent.start.getMonth() !== date.getMonth() ||
                    calendarEvent.start.getFullYear() !== date.getFullYear());

                if (calendarEvent.eventType === 'loan') {
                  const loan = calendarEvent.resource as Loan;
                  return {
                    style: {
                      backgroundColor: loan.paid ? '#059669' : '#e11d48',
                      opacity: isOffMonth ? 0.55 : 1,
                    },
                  };
                }

                return {
                  style: {
                    backgroundColor: isOffMonth ? '#d5ded4' : '#587654',
                    color: isOffMonth ? '#587654' : '#ffffff',
                  },
                };
              }}
            />
          </div>
        </div>
      </div>

      <CalendarEventModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        travel={selectedEvent?.resource as Travel || null}
        landName={selectedEvent?.landName}
        driverName={selectedEvent?.driverName}
        plateName={selectedEvent?.plateName}
        destinationName={selectedEvent?.destName}
      />

      <LoanDetailsModal
        isOpen={isLoanModalOpen}
        onClose={() => setIsLoanModalOpen(false)}
        loan={selectedEvent?.resource as Loan || null}
        onUpdate={() => {}}
        readOnly={true}
      />
    </div>
  );
};

export default CalendarPage;
