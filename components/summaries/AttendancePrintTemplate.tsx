import React, { forwardRef } from 'react';
import { Employee, Travel, Group } from '../../types';
import { format } from 'date-fns';
import { Check, X, Minus } from 'lucide-react';

interface AttendancePrintTemplateProps {
    filteredTravels: Travel[];
    employees: Employee[];
    groups: Group[];
}

export const AttendancePrintTemplate = forwardRef<HTMLDivElement, AttendancePrintTemplateProps>(({
    filteredTravels,
    employees,
    groups
}, ref) => {

    // --- FILTERS ---
    // Only show employees who are part of the groups involved in the filtered travels
    // OR show all employees? Usually Attendance is per group.
    // Let's filter employees to those who have at least one interaction or belong to the relevant groups.
    // Actually, standard practice: listed employees should be consistent.
    // Let's stick to the "filteredEmployees" logic from Summaries if passed, but here we just have all employees.
    // We'll filter rows to employees who are active or have attendance records.

    // 1. Identify relevant groups from travels
    const relevantGroupIds = Array.from(new Set(filteredTravels.map(t => t.groupId)));

    // 2. Filter employees: Must belong to one of these groups and NOT be a driver type.
    const relevantEmployees = employees.filter(emp => {
        // Filter out explicit Driver types
        if (emp.type === 'Driver') return false;

        // Check if employee is in any of the relevant groups
        const inGroup = groups.some(g => relevantGroupIds.includes(g.id) && g.employees?.includes(emp.id));

        return inGroup;
    }).sort((a, b) => a.name.localeCompare(b.name));

    // 3. Sort travels by date (oldest first)
    const sortedTravels = [...filteredTravels].sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateA - dateB;
    });

    const reminders = Array.from(new Set(sortedTravels.map(t => t.reminder).filter(r => r && r.trim() !== '')));

    return (
        <div ref={ref} className="bg-white p-8 w-[1500px] min-h-screen text-xs text-slate-900 font-sans">
            <div className="mb-6 border-b-2 border-slate-800 pb-4">
                <h1 className="text-3xl font-bold text-slate-900 uppercase tracking-wide">Attendance Summary</h1>
                <div className="flex justify-between items-end mt-2">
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
                        <p className="text-slate-500 font-medium">
                            Generated on: {format(new Date(), 'MMMM dd, yyyy HH:mm')}
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="font-bold text-lg">{sortedTravels.length} Travels</p>
                        <p className="font-bold text-lg">{relevantEmployees.length} Employees</p>
                    </div>
                </div>
            </div>

            {/* GRID */}
            <div className="border-t border-l border-slate-300">
                {/* Header Row */}
                <div className="flex bg-slate-100 border-b border-slate-300">
                    {/* First Col: Date */}
                    <div className="w-32 flex-shrink-0 p-2 border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-center">
                        Date
                    </div>

                    {/* Employee Cols */}
                    {relevantEmployees.map((emp, index) => (
                        <div key={emp.id} className="w-16 flex-shrink-0 border-r border-slate-300 flex flex-col h-28 bg-white/50">
                            {/* Employee Name Header */}
                            <div className="flex-1 flex flex-col items-center justify-center p-1 font-bold text-slate-800">
                                <span className="text-[10px] text-center leading-tight tracking-tight break-words">
                                    {emp.name.split(' ')[0]}
                                </span>
                            </div>
                        </div>
                    ))}

                    {/* Last Col: Tons */}
                    <div className="w-24 flex-shrink-0 p-2 border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-center">
                        Tons
                    </div>
                </div>

                {/* Travel Rows */}
                {sortedTravels.map((travel, idx) => {
                    return (
                        <div key={travel.id} className={`flex border-b border-slate-300 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                            {/* Date Cell */}
                            <div className="w-32 flex-shrink-0 p-2 border-r border-slate-300 font-bold text-slate-700 flex flex-col items-center justify-center">
                                <span className="text-xs uppercase">
                                    {travel.date ? format(new Date(travel.date), 'MMM d, yyyy') : '-'}
                                </span>
                            </div>

                            {/* Employee Cells */}
                            {relevantEmployees.map(emp => {
                                // Calculate status for this cell
                                const attendanceRecord = travel.attendance?.find(a => a.employeeId === emp.id);
                                const isPresent = attendanceRecord?.present;
                                const isDriver = travel.driver === emp.id;

                                // Determine Wage (Share based logic)
                                let wage = 0;
                                const group = groups.find(g => g.id === travel.groupId);

                                if (isDriver) {
                                    // Driver logic
                                } else if (isPresent && group) {
                                    // Calculate POT
                                    const basePot = (travel.tons || 0) * group.wage;
                                    const pot = basePot + (travel.additionalPotMoney || 0);

                                    // Calculate Headcount for this travel (only Staff)
                                    const presentStaffCount = travel.attendance?.filter(a => {
                                        const member = employees.find(e => e.id === a.employeeId);
                                        return a.present && member?.type === 'Staff';
                                    }).length || 0;

                                    if (presentStaffCount > 0) {
                                        wage = pot / presentStaffCount;
                                    }
                                }

                                // Visual Marker
                                let content;
                                if (isDriver) {
                                    content = <span className="text-blue-600 font-bold text-[10px]">DVR</span>;
                                } else if (isPresent) {
                                    content = (
                                        <span className="text-green-700 font-bold text-[10px]">
                                            {wage > 0 ? wage.toFixed(0) : '-'}
                                        </span>
                                    );
                                } else {
                                    const belongsToGroup = group?.employees.includes(emp.id);
                                    if (belongsToGroup) {
                                        content = <X size={14} className="text-red-300" />;
                                    } else {
                                        content = <Minus size={14} className="text-slate-200" />;
                                    }
                                }

                                return (
                                    <div key={emp.id} className="w-16 flex-shrink-0 p-1 border-r border-slate-300 flex items-center justify-center h-10">
                                        {content}
                                    </div>
                                );
                            })}

                            {/* Tons Cell */}
                            <div className="w-24 flex-shrink-0 p-2 border-r border-slate-300 font-mono text-right flex items-center justify-end font-bold text-slate-800">
                                {travel.tons > 0 ? travel.tons.toFixed(2) : '-'}
                            </div>
                        </div>
                    );
                })}

                {/* Footer Row (Totals) */}
                <div className="flex bg-slate-100 border-b border-slate-300">
                    <div className="w-32 flex-shrink-0 p-2 border-r border-slate-300 font-bold text-right uppercase text-xs flex items-center justify-end">
                        Total
                    </div>
                    {relevantEmployees.map(emp => {
                        // Calculate Total Earnings for Emp
                        let totalEarnings = 0;
                        filteredTravels.forEach(t => {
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
                                    if (staffCount > 0) totalEarnings += (pot / staffCount);
                                }
                            }
                        });

                        return (
                            <div key={emp.id} className="w-16 flex-shrink-0 p-1 border-r border-slate-300 flex flex-col items-center justify-center h-12">
                                <span className="font-bold text-[10px] text-slate-800">
                                    ₱{totalEarnings > 0 ? totalEarnings.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '-'}
                                </span>
                            </div>
                        );
                    })}
                    <div className="w-24 flex-shrink-0 p-2 border-r border-slate-300 font-mono text-right flex items-center justify-end font-bold text-slate-900 bg-slate-200">
                        {(() => {
                            // Calculate GRAND TOTAL TONS
                            const totalTons = filteredTravels.reduce((sum, t) => sum + (t.tons || 0), 0);
                            return totalTons.toFixed(2);
                        })()}
                    </div>
                </div>
            </div>
        </div>
    );
});
