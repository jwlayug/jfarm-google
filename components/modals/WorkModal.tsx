import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, Calendar, User, Briefcase, DollarSign } from 'lucide-react';
import { Work, WorkEmployee } from '../../types';
import { getLocalDateISOString } from '../../utils/dateUtils';

interface WorkModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (work: Omit<Work, 'id'>) => Promise<void>;
    initialData?: Work | null;
    employees: WorkEmployee[];
}

const WorkModal: React.FC<WorkModalProps> = ({ isOpen, onClose, onSave, initialData, employees }) => {
    const [date, setDate] = useState(getLocalDateISOString());
    const [type, setType] = useState('');
    const [wage, setWage] = useState<string>('0');
    const [attendance, setAttendance] = useState<Set<string>>(new Set());
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setDate(initialData.date);
                setType(initialData.type);
                setWage(initialData.wage.toString());
                setAttendance(new Set(initialData.attendance.map(a => a.employeeId)));
            } else {
                setDate(getLocalDateISOString());
                setType('');
                setWage('0');
                setAttendance(new Set());
            }
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleToggleAttendance = (empId: string) => {
        const newAttendance = new Set(attendance);
        if (newAttendance.has(empId)) {
            newAttendance.delete(empId);
        } else {
            newAttendance.add(empId);
        }
        setAttendance(newAttendance);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!type.trim()) {
            alert("Please enter a work type.");
            return;
        }

        setIsLoading(true);
        try {
            const workData: Omit<Work, 'id'> = {
                date,
                type,
                wage: parseFloat(wage) || 0,
                attendance: Array.from(attendance).map(id => ({ employeeId: id })),
                createdAt: new Date().toISOString()
            };
            await onSave(workData);
            onClose();
        } catch (error) {
            console.error("Failed to save work", error);
        } finally {
            setIsLoading(false);
        }
    };

    // Filter employees: Show active ones (Regular/Irregular) first. 
    // Resigned ones only if they are already in the attendance (historical data)
    // or maybe just separate them.
    // User didn't specify logic, so I'll list all, but maybe sort by type.
    const activeEmployees = employees.filter(e => e.type !== 'resign');
    const resignedEmployees = employees.filter(e => e.type === 'resign');

    // Combine: Active ones, plus any resigned ones that are currently selected in this work record
    const displayResigned = resignedEmployees.filter(e => attendance.has(e.id));

    // Or just show all? "resign" status implies they might not be available. 
    // But if I want to edit an old record, I need them. 
    // Safest is to show active ones for new selection, and include resigned if they are already selected.
    // Actually, let's just show all active, plus selected resigned.

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
                <div className="bg-sage-600 px-6 py-4 flex justify-between items-center shrink-0">
                    <h2 className="text-white font-bold text-lg">
                        {initialData ? 'Edit Work' : 'New Work Entry'}
                    </h2>
                    <button onClick={onClose} className="text-sage-200 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex-1 overflow-hidden flex flex-col">
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">

                        {/* Details */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-sage-600 mb-1">Date</label>
                                <div className="relative">
                                    <input
                                        type="date"
                                        required
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                        className="w-full px-3 py-2 border border-sage-200 rounded-lg focus:ring-2 focus:ring-sage-400 focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-sage-600 mb-1">Work Type</label>
                                <div className="relative">
                                    <Briefcase size={16} className="absolute left-3 top-2.5 text-sage-400" />
                                    <input
                                        type="text"
                                        required
                                        value={type}
                                        onChange={(e) => setType(e.target.value)}
                                        placeholder="e.g. Harvesting"
                                        className="w-full pl-9 pr-3 py-2 border border-sage-200 rounded-lg focus:ring-2 focus:ring-sage-400 focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-sage-600 mb-1">Wage (₱)</label>
                                <div className="relative">
                                    <DollarSign size={16} className="absolute left-3 top-2.5 text-sage-400" />
                                    <input
                                        type="number"
                                        required
                                        value={wage}
                                        onChange={(e) => setWage(e.target.value)}
                                        className="w-full pl-9 pr-3 py-2 border border-sage-200 rounded-lg focus:ring-2 focus:ring-sage-400 focus:outline-none"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Attendance */}
                        <div>
                            <h3 className="text-sage-800 font-bold border-b border-sage-200 pb-2 mb-4 flex items-center gap-2">
                                <User size={18} /> Attendance
                            </h3>

                            <div className="bg-sage-50 p-4 rounded-lg border border-sage-100">
                                <div className="flex justify-between items-center mb-2">
                                    <div className="text-xs font-bold text-sage-500 uppercase">Active Employees</div>
                                    <label className="flex items-center gap-2 cursor-pointer group">
                                        <input
                                            type="checkbox"
                                            checked={activeEmployees.length > 0 && activeEmployees.every(e => attendance.has(e.id))}
                                            onChange={() => {
                                                const allSelected = activeEmployees.length > 0 && activeEmployees.every(e => attendance.has(e.id));
                                                const newAttendance = new Set(attendance);
                                                if (allSelected) {
                                                    activeEmployees.forEach(e => newAttendance.delete(e.id));
                                                } else {
                                                    activeEmployees.forEach(e => newAttendance.add(e.id));
                                                }
                                                setAttendance(newAttendance);
                                            }}
                                            className="w-3.5 h-3.5 text-sage-600 rounded focus:ring-sage-500 border-sage-300 group-hover:border-sage-400 transition-colors"
                                        />
                                        <span className="text-xs text-sage-600 font-medium group-hover:text-sage-800 transition-colors">Select All</span>
                                    </label>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {activeEmployees.length > 0 ? activeEmployees.map(emp => (
                                        <label key={emp.id} className={`flex items-center gap-3 p-3 bg-white rounded border cursor-pointer transition-colors ${attendance.has(emp.id) ? 'border-sage-500 bg-sage-50' : 'border-sage-200 hover:border-sage-400'}`}>
                                            <input
                                                type="checkbox"
                                                checked={attendance.has(emp.id)}
                                                onChange={() => handleToggleAttendance(emp.id)}
                                                className="w-4 h-4 text-sage-600 rounded focus:ring-sage-500"
                                            />
                                            <div>
                                                <div className={`text-sm font-medium ${attendance.has(emp.id) ? 'text-sage-800' : 'text-gray-600'}`}>{emp.name}</div>
                                                <div className="text-[10px] text-sage-400 capitalize">{emp.type}</div>
                                            </div>
                                        </label>
                                    )) : <div className="text-sm text-sage-400 italic">No active employees found.</div>}
                                </div>

                                {displayResigned.length > 0 && (
                                    <>
                                        <div className="text-xs font-bold text-sage-500 uppercase mb-2 mt-4">Resigned (Selected)</div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                            {displayResigned.map(emp => (
                                                <label key={emp.id} className={`flex items-center gap-3 p-3 bg-white rounded border cursor-pointer transition-colors ${attendance.has(emp.id) ? 'border-sage-500 bg-sage-50' : 'border-sage-200 hover:border-sage-400'}`}>
                                                    <input
                                                        type="checkbox"
                                                        checked={attendance.has(emp.id)}
                                                        onChange={() => handleToggleAttendance(emp.id)}
                                                        className="w-4 h-4 text-sage-600 rounded focus:ring-sage-500"
                                                    />
                                                    <div>
                                                        <div className={`text-sm font-medium ${attendance.has(emp.id) ? 'text-sage-800' : 'text-gray-600'}`}>{emp.name}</div>
                                                        <div className="text-[10px] text-red-400 capitalize">{emp.type}</div>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                    </div>

                    <div className="bg-gray-50 px-6 py-4 border-t border-sage-100 flex justify-end gap-3 shrink-0">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sage-600 hover:bg-sage-100 rounded-lg font-medium"
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="px-4 py-2 bg-sage-600 text-white rounded-lg font-medium hover:bg-sage-700 flex items-center gap-2"
                        >
                            {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                            {initialData ? 'Save Changes' : 'Create Work'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default WorkModal;
