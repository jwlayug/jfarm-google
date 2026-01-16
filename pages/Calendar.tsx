import React, { useMemo, useState, useCallback } from 'react';
import { Calendar as BigCalendar, dateFnsLocalizer, Event, View } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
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
    startOfWeek,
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
    const { travels, lands, employees, destinations, plates, loans } = useFarmData();
    const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);

    // Controlled State for Navigation
    const [date, setDate] = useState(new Date());
    const [view, setView] = useState<View>('month');

    const onNavigate = useCallback((newDate: Date) => setDate(newDate), [setDate]);
    const onView = useCallback((newView: View) => setView(newView), [setView]);

    const events = useMemo(() => {
        const travelEvents = travels.map((travel) => {
            let start = new Date();
            let end = new Date();

            if (travel.date) {
                start = new Date(`${travel.date}T00:00:00`);
                end = new Date(`${travel.date}T23:59:59`);
            }

            const landName = lands.find(l => l.id === travel.land)?.name || 'Unknown Land';

            // Resolve Driver Name (Driver is Employee ID)
            const driverName = employees.find(e => e.id === travel.driver)?.name || 'Unknown Driver';

            // Resolve Plate Name (travel.plateNumber might be ID or Name)
            const matchedPlate = plates.find(p => p.id === travel.plateNumber);
            const plateName = matchedPlate ? matchedPlate.name : (travel.plateNumber || 'N/A');

            const destName = destinations.find(d => d.id === travel.destination)?.name || 'Unknown Dest';

            return {
                title: `${landName} -> ${destName}`,
                start,
                end,
                allDay: true,
                resource: travel,
                landName,
                driverName,
                plateName,
                destName,
                eventType: 'travel' as const
            };
        });

        const loanEvents = loans.map((loan) => {
            const dueDate = new Date(loan.dueDate);
            // Ensure no time component shift issues by using the string date
            const start = new Date(`${loan.dueDate}T00:00:00`);
            const end = new Date(`${loan.dueDate}T23:59:59`);

            return {
                title: `Loan Due: ${loan.description}`,
                start,
                end,
                allDay: true,
                resource: loan,
                landName: '',
                driverName: '',
                plateName: '',
                destName: '',
                eventType: 'loan' as const
            };
        });

        return [...travelEvents, ...loanEvents];
    }, [travels, lands, employees, destinations, plates, loans]);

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
        <div className="h-full flex flex-col space-y-4 p-2">
            <div className="flex-1 bg-white p-6 rounded-3xl shadow-xl shadow-sage-50/50 border border-white ring-1 ring-sage-100 overflow-hidden relative flex flex-col">
                <style>{`
            /* Modern Font Reset */
            .rbc-calendar {
                font-family: inherit;
            }
            
            /* Remove default toolbar margin as we handle it */
            .rbc-toolbar {
                margin-bottom: 0; 
            }

            /* Month View Container */
            .rbc-month-view {
                border: none; /* Remove outer border for cleaner look */
                border-top: 1px solid #dad7cd;
            }

            /* Headers (Mon, Tue...) */
            .rbc-header {
                padding: 20px 0 12px;
                font-weight: 800;
                color: #588157; /* Darker Sage for text */
                border-bottom: 2px solid #dad7cd !important;
                text-transform: uppercase;
                font-size: 0.7rem;
                letter-spacing: 0.1em;
                text-align: center;
            }
            .rbc-header + .rbc-header {
                border-left: none !important;
            }

            /* Grid Cells */
            .rbc-day-bg {
                border-left: 1px dashed #dad7cd !important; /* Sage grid */
            }
            .rbc-month-row {
                 border-top: 1px dashed #dad7cd; /* Sage grid */
            }
            .rbc-month-row + .rbc-month-row {
                 border-top: 1px dashed #dad7cd !important;
            }

            /* Today Cell */
            .rbc-today {
                background-color: #f7fee7 !important; /* Sage-50 */
                position: relative;
            }
            /* Add a marker strip to the left or top */
            .rbc-today::after {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                height: 4px;
                background-color: #588157; /* Sage-600 */
                border-radius: 2px 2px 0 0;
            }

            /* Date Number */
            .rbc-date-cell {
                padding: 8px;
                font-weight: 600;
                color: #9ca3af;
                font-size: 0.8rem;
            }
            .rbc-now .rbc-date-cell {
                 color: #588157; /* Highlight today's number */
                 font-weight: 900;
                 background: #f0fdf4;
                 border-radius: 50%;
                 width: 24px;
                 height: 24px;
                 display: flex;
                 align-items: center;
                 justify-content: center;
                 margin: 4px;
            }

            /* Off Range (Next/Prev Month dates) */
            .rbc-off-range-bg {
                background: #fdfdfd; 
            }
            .rbc-off-range .rbc-date-cell {
                color: #e5e7eb;
            }

            /* Events */
            .rbc-event {
                background-color: #ffffff;
                border: 1px solid #e5e7eb; /* Softer border */
                border-left: 2px solid #588157; /* Accent left border for visibility */
                border-radius: 4px; /* Tighter radius */
                color: #344e41;
                padding: 1px 4px; /* Significantly reduced padding */
                font-size: 0.7rem; /* Smaller font */
                line-height: 1.2;
                box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
                margin: 1px 2px !important; /* Minimal margin */
                transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                overflow: hidden;
            }
            .rbc-event:hover {
                transform: translateY(-1px);
                box-shadow: 0 4px 6px -1px rgba(88, 129, 87, 0.15);
                border-color: #a3b18a;
                z-index: 50;
            }
            .rbc-event.rbc-selected {
                background-color: #f0fdf4;
                border-color: #588157;
            }
            
            /* Remove blue focus outlines */
            .rbc-event:focus {
                outline: none;
            }
         `}</style>

                <BigCalendar
                    localizer={localizer}
                    events={events}
                    startAccessor="start"
                    endAccessor="end"
                    style={{ height: '100%', minHeight: '650px' }}
                    views={['month']}
                    defaultView='month'

                    // Controlled props
                    view={view}
                    onView={onView}
                    date={date}
                    onNavigate={onNavigate}

                    onSelectEvent={handleSelectEvent}
                    popup
                    components={{
                        toolbar: CustomToolbar,
                        event: ({ event }) => {
                            const calendarEvent = event as CalendarEvent;

                            if (calendarEvent.eventType === 'travel') {
                                return (
                                    <div className="flex items-center gap-1 overflow-hidden w-full">
                                        <div className="w-1 h-1 rounded-full bg-sage-500 shrink-0" />
                                        <div className="flex items-center truncate text-[10px] leading-tight">
                                            <span className="font-bold text-sage-800 mr-0.5">{calendarEvent.landName}</span>
                                            <span className="text-sage-400 mx-0.5">→</span>
                                            <span className="text-sage-600">{calendarEvent.destName}</span>
                                        </div>
                                    </div>
                                );
                            } else if (calendarEvent.eventType === 'loan') {
                                const loan = calendarEvent.resource as Loan;
                                const isPaid = loan?.paid;
                                return (
                                    <div className={`flex items-center gap-1 overflow-hidden w-full ${isPaid ? 'opacity-60' : ''}`}>
                                        <div className={`w-1 h-1 rounded-full shrink-0 ${isPaid ? 'bg-green-500' : 'bg-red-500'}`} />
                                        <div className={`flex items-center truncate text-[10px] leading-tight font-medium ${isPaid ? 'text-green-700' : 'text-red-700'}`}>
                                            <span className="truncate">{loan?.description} - {isPaid ? 'Paid' : 'Due'}</span>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        }
                    }}
                    eventPropGetter={(event) => {
                        const calendarEvent = event as CalendarEvent;
                        if (calendarEvent.eventType === 'loan') {
                            const loan = calendarEvent.resource as Loan;
                            return {
                                style: {
                                    backgroundColor: loan.paid ? '#f0fdf4' : '#fef2f2', // green-50 : red-50
                                    border: '1px solid',
                                    borderColor: loan.paid ? '#bbf7d0' : '#fecaca', // green-200 : red-200
                                    borderLeft: `3px solid ${loan.paid ? '#22c55e' : '#ef4444'}`, // green-500 : red-500
                                    color: loan.paid ? '#15803d' : '#b91c1c', // green-700 : red-700
                                }
                            }
                        }
                        return {};
                    }}
                />

                {/* Legends */}
                <div className="mt-4 flex items-center gap-6 px-4 py-3 bg-gray-50/50 rounded-xl border border-gray-100">
                    <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Legend:</div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-white border border-sage-200 border-l-[3px] border-l-sage-500 shadow-sm"></div>
                        <span className="text-xs font-medium text-gray-600">Travel</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-red-50 border border-red-200 border-l-[3px] border-l-red-500 shadow-sm"></div>
                        <span className="text-xs font-medium text-gray-600">Active Loan (Due)</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-green-50 border border-green-200 border-l-[3px] border-l-green-500 shadow-sm"></div>
                        <span className="text-xs font-medium text-gray-600">Paid Loan</span>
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
                onUpdate={() => {
                    // Logic to refresh data if needed, context usually handles this via subscriptions
                }}
                readOnly={true}
            />
        </div>
    );
};

export default CalendarPage;
