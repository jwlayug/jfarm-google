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

    return (
        <div ref={ref} className="bg-white p-8 w-[1500px] min-h-screen text-xs text-slate-900 font-sans">
            <div className="mb-6 border-b-2 border-slate-800 pb-4">
                <h1 className="text-3xl font-bold text-slate-900 uppercase tracking-wide">Attendance Summary</h1>
                <div className="flex justify-between items-end mt-2">
                    <p className="text-slate-500 font-medium">
                        Generated on: {format(new Date(), 'MMMM dd, yyyy HH:mm')}
                    </p>
                    <div className="text-right">
                        <p className="font-bold text-lg">{filteredTravels.length} Travels</p>
                        <p className="font-bold text-lg">{relevantEmployees.length} Employees</p>
                    </div>
                </div>
            </div>

            {/* GRID */}
            <div className="border-t border-l border-slate-300">
                {/* Header Row */}
                <div className="flex bg-slate-100 border-b border-slate-300">
                    {/* First Col: Employee Name */}
                    <div className="w-48 flex-shrink-0 p-2 border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-center">
                        Employee
                    </div>

                    {/* Travel Cols */}
                    {filteredTravels.map((travel, index) => (
                        <div key={travel.id} className="w-20 flex-shrink-0 border-r border-slate-300 flex flex-col h-14 bg-white/50">
                            {/* Date Header */}
                            <div className="flex-1 flex flex-col items-center justify-center p-1 font-bold text-slate-800">
                                <span className="text-[11px] leading-tight uppercase tracking-tight">
                                    {travel.date ? format(new Date(travel.date), 'MMM') : '-'}
                                </span>
                                <span className="text-sm">
                                    {travel.date ? format(new Date(travel.date), 'd') : '-'}
                                </span>
                            </div>
                        </div>
                    ))}

                    {/* Total Col */}
                    <div className="w-24 flex-shrink-0 p-2 border-r border-slate-300 font-bold bg-slate-200 flex items-center justify-center">
                        Earnings
                    </div>
                </div>

                {/* Employee Rows */}
                {relevantEmployees.map((emp, idx) => {
                    let totalEarnings = 0;
                    let presentCount = 0;

                    return (
                        <div key={emp.id} className={`flex border-b border-slate-300 ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                            {/* Employee Name */}
                            <div className="w-48 flex-shrink-0 p-2 border-r border-slate-300 font-bold text-slate-700 flex items-center">
                                {idx + 1}. {emp.name}
                            </div>

                            {/* Travel Cells */}
                            {filteredTravels.map(travel => {
                                // Calculate status for this cell
                                const attendanceRecord = travel.attendance?.find(a => a.employeeId === emp.id);
                                const isPresent = attendanceRecord?.present;
                                const isDriver = travel.driver === emp.id;

                                // Determine Wage (Share based logic)
                                let wage = 0;
                                const group = groups.find(g => g.id === travel.groupId);

                                if (isDriver) {
                                    // Driver logic could be added here if needed, but we filtered them out.
                                    // Just in case:
                                    // wage = driverBase;
                                } else if (isPresent && group) {
                                    // Calculate POT
                                    const pot = (travel.tons || 0) * group.wage;

                                    // Calculate Headcount for this travel (only Staff)
                                    // We need the full attendance list for this travel, not just filtered employees.
                                    // travel.attendance contains { employeeId, present }
                                    const presentStaffCount = travel.attendance?.filter(a => {
                                        const member = employees.find(e => e.id === a.employeeId);
                                        // Count if present AND is Staff (or Driver acting as generic member? Usually Staff)
                                        // AnalyticsEngine uses 'Staff' check. Here we can assume non-drivers are Staff or rely on member type.
                                        // Let's stick to AnalyticsEngine logic: member?.type === 'Staff'
                                        return a.present && member?.type === 'Staff';
                                    }).length || 0;

                                    if (presentStaffCount > 0) {
                                        wage = pot / presentStaffCount;
                                    }
                                }

                                // Visual Marker
                                let content;
                                if (isDriver) {
                                    content = <span className="text-blue-600 font-bold text-xs">DVR</span>;
                                } else if (isPresent) {
                                    // Show wage instead of check
                                    content = (
                                        <span className="text-green-700 font-bold text-[10px]">
                                            {wage > 0 ? wage.toFixed(0) : '-'}
                                        </span>
                                    );
                                    totalEarnings += wage;
                                } else {
                                    // Check if they were *supposed* to be there (part of the group?)
                                    const belongsToGroup = group?.employees.includes(emp.id);
                                    if (belongsToGroup) {
                                        content = <X size={14} className="text-red-300" />;
                                    } else {
                                        content = <Minus size={14} className="text-slate-200" />;
                                    }
                                }

                                return (
                                    <div key={travel.id} className="w-20 flex-shrink-0 p-1 border-r border-slate-300 flex items-center justify-center h-10">
                                        {content}
                                    </div>
                                );
                            })}

                            {/* Totals */}
                            <div className="w-24 flex-shrink-0 p-2 border-r border-slate-300 font-mono text-right flex items-center justify-end font-bold text-slate-800">
                                ₱{totalEarnings.toLocaleString()}*
                            </div>
                        </div>
                    );
                })}

                {/* Footer Row (Totals) */}
                <div className="flex bg-slate-100 border-b border-slate-300">
                    <div className="w-48 flex-shrink-0 p-2 border-r border-slate-300 font-bold text-right uppercase text-xs flex items-center justify-end">
                        Tons
                    </div>
                    {filteredTravels.map(travel => {
                        return (
                            <div key={travel.id} className="w-20 flex-shrink-0 p-1 border-r border-slate-300 flex flex-col items-center justify-center h-12">
                                <span className="font-bold text-[11px] text-slate-800">
                                    {travel.tons > 0 ? travel.tons.toFixed(2) : '-'}
                                </span>
                            </div>
                        );
                    })}
                    <div className="w-24 flex-shrink-0 p-2 border-r border-slate-300 font-mono text-right flex items-center justify-end font-bold text-slate-900 bg-slate-200">
                        {(() => {
                            // Calculate GRAND TOTAL
                            let grandTotal = 0;
                            relevantEmployees.forEach(emp => {
                                filteredTravels.forEach(t => {
                                    // Same logic as row
                                    if (emp.type === 'Driver' && t.driver === emp.id) {
                                        // Driver logic if reused
                                    } else {
                                        const att = t.attendance?.find(a => a.employeeId === emp.id);
                                        if (att?.present) {
                                            const group = groups.find(g => g.id === t.groupId);
                                            if (group) {
                                                const pot = (t.tons || 0) * group.wage;
                                                const staffCount = t.attendance?.filter(a => {
                                                    const m = employees.find(e => e.id === a.employeeId);
                                                    return a.present && m?.type === 'Staff';
                                                }).length || 0;
                                                if (staffCount > 0) grandTotal += (pot / staffCount);
                                            }
                                        }
                                    }
                                });
                            });
                            return '₱' + grandTotal.toLocaleString(undefined, { maximumFractionDigits: 0 });
                        })()}*
                    </div>
                </div>
            </div>

            <div className="mt-4 text-[10px] text-slate-400 italic">
                * Estimated earnings based on group base wage. Actual driver wages or bonuses may vary.
            </div>
        </div>
    );
});
