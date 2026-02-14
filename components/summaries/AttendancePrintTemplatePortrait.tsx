import React, { forwardRef } from 'react';
import { Employee, Travel, Group, Land, Destination } from '../../types';
import { format } from 'date-fns';
import { X, Minus } from 'lucide-react';

interface AttendancePrintTemplateProps {
    filteredTravels: Travel[];
    employees: Employee[];
    groups: Group[];
    lands: Land[];
    destinations: Destination[];
}

export const AttendancePrintTemplatePortrait = forwardRef<HTMLDivElement, AttendancePrintTemplateProps>(({
    filteredTravels,
    employees,
    groups,
    lands,
    destinations
}, ref) => {

    // --- FILTERS (Logic matched with Landscape) ---
    const relevantGroupIds = Array.from(new Set(filteredTravels.map(t => t.groupId)));

    const relevantEmployees = employees.filter(emp => {
        if (emp.type === 'Driver') return false;
        const inGroup = groups.some(g => relevantGroupIds.includes(g.id) && g.employees?.includes(emp.id));
        return inGroup;
    }).sort((a, b) => a.name.localeCompare(b.name));

    const sortedTravels = [...filteredTravels].sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateA - dateB;
    });

    // --- RESPONSIVE CONFIG ---
    const getConfig = (count: number) => {
        // Grid Template Logic:
        // We have a fixed width container (794px).
        // Earnings column is fixed width.
        // Employee column gets more weight than Date columns.

        if (count <= 4) {
            return {
                fontSize: 'text-sm',
                destinationFontSize: '9px',
                headerSize: 'text-base',
                padding: 'p-2',
                iconSize: 18,
                // Employee (2fr), Dates (1fr each), Earnings (128px) -> fills 794px
                gridTemplate: `2fr repeat(${count}, 1fr) 128px`
            };
        } else if (count <= 7) {
            return {
                fontSize: 'text-xs',
                destinationFontSize: '8px',
                headerSize: 'text-sm',
                padding: 'p-1.5',
                iconSize: 16,
                // Employee (1.8fr), Dates (1fr each), Earnings (96px)
                gridTemplate: `1.8fr repeat(${count}, 1fr) 96px`
            };
        } else if (count <= 10) {
            return {
                fontSize: 'text-[10px]',
                destinationFontSize: '7px',
                headerSize: 'text-xs',
                padding: 'p-1',
                iconSize: 14,
                // Employee (1.5fr), Dates (1fr each), Earnings (80px)
                gridTemplate: `1.5fr repeat(${count}, 1fr) 80px`
            };
        } else {
            return {
                fontSize: 'text-[9px]',
                destinationFontSize: '6px',
                headerSize: 'text-[10px]',
                padding: 'p-0.5',
                iconSize: 12,
                // Employee (1.2fr), Dates (1fr each), Earnings (64px)
                gridTemplate: `1.2fr repeat(${count}, 1fr) 64px`
            };
        }
    };

    const config = getConfig(sortedTravels.length);

    const reminders = Array.from(new Set(sortedTravels.map(t => t.reminder).filter(r => r && r.trim() !== '')));

    return (
        <div ref={ref} className={`bg-white p-8 w-[794px] ${config.fontSize} text-slate-900 font-sans`}>
            <div className="mb-6 border-b-2 border-slate-800 pb-4">
                <div className="flex justify-between items-end">
                    <div>
                        {reminders.length > 0 && (
                            <div className="mb-2 flex flex-col gap-1">
                                {reminders.map((note, noteIdx) => (
                                    <div key={noteIdx} className="text-red-600 font-bold italic text-[10px]">
                                        Note: {note}
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="text-slate-500 font-medium">
                            Generated on: {format(new Date(), 'MMMM dd, yyyy HH:mm')}
                        </div>
                    </div>
                    <div className="text-right">
                        <p className="font-bold text-lg">{sortedTravels.length} Travels - {sortedTravels.reduce((acc, travel) => acc + (travel.tons || 0), 0).toFixed(2)} Tons</p>
                        <p className="font-bold text-lg">{relevantEmployees.length} Employees</p>
                    </div>
                </div>
            </div>

            {/* GRID CONTAINER used for Border */}
            <div className="border border-slate-300">
                {/* Header Row */}
                <div className="grid bg-slate-100 border-b border-slate-300" style={{ gridTemplateColumns: config.gridTemplate }}>
                    {/* First Col: Employee */}
                    <div className={`${config.padding} border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-center ${config.headerSize}`}>
                        Employee
                    </div>

                    {/* Date Columns */}
                    {sortedTravels.map((travel) => (
                        <div key={travel.id} className={`${config.padding} border-r border-slate-300 font-bold bg-white flex flex-col items-center justify-center text-center`}>
                            <span className={`uppercase leading-tight text-slate-700 font-bold ${config.fontSize} whitespace-pre-wrap`}>
                                {travel.date ? format(new Date(travel.date), 'MMM d').replace(' ', '\n') : '-'}
                            </span>
                        </div>
                    ))}

                    {/* Last Col: Earnings */}
                    <div className={`${config.padding} font-bold bg-slate-200 flex items-center justify-center ${config.headerSize}`}>
                        Earnings
                    </div>
                </div>

                {/* Employee Rows */}
                {relevantEmployees.map((emp, idx) => {
                    let totalEmpEarnings = 0;

                    return (
                        <div key={emp.id} className={`grid border-b border-slate-300 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`} style={{ gridTemplateColumns: config.gridTemplate }}>
                            {/* Employee Name */}
                            <div className={`${config.padding} border-r border-slate-300 font-bold text-slate-800 flex items-center ${config.headerSize}`}>
                                <span className={`mr-2 text-slate-500 ${config.fontSize}`}>{idx + 1}.</span>
                                {emp.name}
                            </div>

                            {/* Travel Cells */}
                            {sortedTravels.map(travel => {
                                const attendanceRecord = travel.attendance?.find(a => a.employeeId === emp.id);
                                const isPresent = attendanceRecord?.present;
                                const group = groups.find(g => g.id === travel.groupId);

                                let wage = 0;
                                if (isPresent && group) {
                                    const basePot = (travel.tons || 0) * group.wage;
                                    const pot = basePot + (travel.additionalPotMoney || 0);

                                    const presentStaffCount = travel.attendance?.filter(a => {
                                        const member = employees.find(e => e.id === a.employeeId);
                                        return a.present && member?.type === 'Staff';
                                    }).length || 0;

                                    if (presentStaffCount > 0) {
                                        wage = pot / presentStaffCount;
                                    }
                                }

                                if (isPresent) {
                                    totalEmpEarnings += wage;
                                }

                                let content;
                                if (isPresent) {
                                    content = (
                                        <span className={`text-green-700 font-bold ${config.fontSize}`}>
                                            {wage > 0 ? wage.toFixed(0) : '-'}
                                        </span>
                                    );
                                } else {
                                    const belongsToGroup = group?.employees.includes(emp.id);
                                    if (belongsToGroup) {
                                        content = <X size={config.iconSize} className="text-red-300" />;
                                    } else {
                                        content = <Minus size={config.iconSize} className="text-slate-200" />;
                                    }
                                }

                                return (
                                    <div key={travel.id} className={`flex-shrink-0 border-r border-slate-300 flex items-center justify-center bg-white/50`}>
                                        {content}
                                    </div>
                                );
                            })}

                            {/* Total Earnings Cell */}
                            <div className={`${config.padding} font-bold text-slate-900 flex items-center justify-end ${config.headerSize} bg-slate-50/50`}>
                                ₱{totalEmpEarnings.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </div>
                        </div>
                    );
                })}

                {/* Footer Row (TONS) */}
                <div className="grid bg-slate-100" style={{ gridTemplateColumns: config.gridTemplate }}>
                    <div className={`${config.padding} border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-end uppercase pr-4 ${config.headerSize}`}>
                        TONS
                    </div>

                    {sortedTravels.map((travel) => (
                        <div key={travel.id} className={`${config.padding} border-r border-slate-300 font-bold bg-slate-100 flex items-center justify-center text-slate-800 ${config.fontSize}`}>
                            {travel.tons > 0 ? travel.tons.toFixed(2) : '-'}
                        </div>
                    ))}

                    {/* Grand Total Earnings */}
                    <div className={`${config.padding} font-bold bg-slate-200 flex items-center justify-end text-slate-900 ${config.headerSize}`}>
                        {(() => {
                            let grandTotal = 0;
                            relevantEmployees.forEach(emp => {
                                sortedTravels.forEach(t => {
                                    const att = t.attendance?.find(a => a.employeeId === emp.id);
                                    if (att?.present) {
                                        const group = groups.find(g => g.id === t.groupId);
                                        if (group) {
                                            const basePot = (t.tons || 0) * group.wage;
                                            const pot = basePot + (t.additionalPotMoney || 0);
                                            const staffCount = t.attendance?.filter(a => {
                                                const m = employees.find(e => e.id === a.employeeId);
                                                return a.present && m?.type === 'Staff';
                                            }).length || 0;
                                            if (staffCount > 0) grandTotal += (pot / staffCount);
                                        }
                                    }
                                });
                            });
                            return `₱${grandTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
                        })()}
                    </div>
                </div>

                {/* Destination Row */}
                <div className="grid bg-slate-50" style={{ gridTemplateColumns: config.gridTemplate }}>
                    <div className={`${config.padding} border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-end uppercase pr-4 ${config.headerSize}`}>
                        DEST
                    </div>
                    {sortedTravels.map((travel) => {
                        const destinationObj = destinations.find(d => d.id === travel.destination);
                        const hasColor = !!destinationObj?.color;

                        return (
                            <div
                                key={travel.id}
                                style={{
                                    backgroundColor: hasColor ? destinationObj.color : undefined,
                                    fontSize: config.destinationFontSize
                                }}
                                className={`${config.padding} border-r border-slate-300 ${!hasColor ? 'bg-slate-50' : ''} flex items-center justify-center text-center ${hasColor ? 'text-white shadow-sm' : 'text-slate-800'} whitespace-pre-wrap font-bold transition-colors`}
                            >
                                {destinationObj?.name || travel.destination || '-'}
                            </div>
                        );
                    })}
                    <div className={`bg-slate-200 border-l border-slate-300`} />
                </div>

                {/* Land Name Row */}
                <div className="grid bg-white" style={{ gridTemplateColumns: config.gridTemplate }}>
                    <div className={`${config.padding} border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-end uppercase pr-4 ${config.headerSize}`}>
                        LAND
                    </div>
                    {sortedTravels.map((travel) => (
                        <div key={travel.id} className={`${config.padding} border-r border-slate-300 bg-white flex items-center justify-center text-center text-slate-800 ${config.fontSize} whitespace-pre-wrap`}>
                            {lands.find(l => l.id === travel.land)?.name || travel.land || '-'}
                        </div>
                    ))}
                    <div className={`bg-slate-200 border-l border-slate-300`} />
                </div>

                {/* Driver Row */}
                <div className="grid bg-slate-50" style={{ gridTemplateColumns: config.gridTemplate }}>
                    <div className={`${config.padding} border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-end uppercase pr-4 ${config.headerSize}`}>
                        DRIVER
                    </div>
                    {sortedTravels.map((travel) => {
                        const driver = employees.find(e => e.id === travel.driver);
                        return (
                            <div key={travel.id} className={`${config.padding} border-r border-slate-300 bg-slate-50 flex items-center justify-center text-center text-slate-800 ${config.fontSize} whitespace-pre-wrap`}>
                                {driver ? driver.name : '-'}
                            </div>
                        );
                    })}
                    <div className={`bg-slate-200 border-l border-slate-300`} />
                </div>

                {/* Ticket Owner Row */}
                <div className="grid bg-white" style={{ gridTemplateColumns: config.gridTemplate }}>
                    <div className={`${config.padding} border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-end uppercase pr-4 ${config.headerSize}`}>
                        TO
                    </div>
                    {sortedTravels.map((travel) => (
                        <div key={travel.id} className={`${config.padding} border-r border-slate-300 bg-white flex items-center justify-center text-center text-slate-800 ${config.fontSize} whitespace-pre-wrap`}>
                            {travel.ticketOwner || '-'}
                        </div>
                    ))}
                    <div className={`bg-slate-200 border-l border-slate-300`} />
                </div>
            </div>
        </div>
    );
});

