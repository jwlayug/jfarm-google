import React, { useMemo, useState } from 'react';
import { Search, User, CheckCircle2, AlertCircle, ChevronRight, Clock, DollarSign, Briefcase, Star, Users } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StorePurchase } from '../../types';

interface EmployeeSummary {
    employeeId: string;
    employeeName: string;
    totalSpent: number;
    totalDebt: number; // Only unpaid
    totalPaid: number; // Only paid
    type: 'employee' | 'owner' | 'work' | 'other';
}

const EmployeeSummaryTab: React.FC = () => {
    const { storePurchases, employees, services } = useFarmData();
    const [search, setSearch] = useState('');
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
    const [isUpdating, setIsUpdating] = useState(false);
    const [historyFilter, setHistoryFilter] = useState<'unpaid' | 'paid'>('unpaid');

    // Filter active employees
    const activeEmployees = useMemo(() => employees.filter(e => e.type !== 'resign'), [employees]);

    // ... (summary memo remains the same, skipping for now) ...
    // To avoid replacing the huge summary block, I will target a smaller area.
    // Wait, I can just insert the filteredTransactions logic before the return.


    // Aggregate Data
    const summary = useMemo(() => {
        const acc = new Map<string, EmployeeSummary>();

        // Init with active employees
        activeEmployees.forEach(emp => {
            acc.set(emp.id, {
                employeeId: emp.id,
                employeeName: emp.name,
                totalSpent: 0,
                totalDebt: 0,
                totalPaid: 0,
                type: 'employee'
            });
        });

        storePurchases.forEach(purchase => {
            let record = acc.get(purchase.employeeId);
            if (!record) {
                // Handling historical employees OR new special types
                record = {
                    employeeId: purchase.employeeId,
                    employeeName: purchase.employeeName || 'Unknown',
                    totalSpent: 0,
                    totalDebt: 0,
                    totalPaid: 0,
                    type: purchase.buyerType || 'employee'
                };
                acc.set(purchase.employeeId, record);
            }

            record.totalSpent += purchase.totalAmount;
            if (purchase.isPaid) {
                record.totalPaid += purchase.totalAmount;
            } else {
                record.totalDebt += purchase.totalAmount;
            }
        });

        // Sort: Debt > Name. 
        // Maybe prioritize Owner/Work at bottom or top?
        // Let's stick to debt sort first.
        return Array.from(acc.values()).sort((a, b) => b.totalDebt - a.totalDebt || a.employeeName.localeCompare(b.employeeName));
    }, [storePurchases, activeEmployees]);

    const filteredSummary = useMemo(() =>
        summary.filter(s => s.employeeName.toLowerCase().includes(search.toLowerCase())),
        [summary, search]);

    // Derived state for the modal/details view
    const selectedEmployeeSummary = useMemo(() =>
        summary.find(s => s.employeeId === selectedEmployeeId),
        [summary, selectedEmployeeId]);

    const employeeTransactions = useMemo(() => {
        if (!selectedEmployeeId) return [];
        return storePurchases
            .filter(p => p.employeeId === selectedEmployeeId)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [storePurchases, selectedEmployeeId]);

    const togglePaymentStatus = async (purchase: StorePurchase) => {
        setIsUpdating(true);
        try {
            await services.storePurchases.update(purchase.id, {
                isPaid: !purchase.isPaid
            });
        } catch (error) {
            console.error("Failed to update status", error);
            alert("Failed to update status");
        } finally {
            setIsUpdating(false);
        }
    };

    const filteredTransactions = useMemo(() => {
        return employeeTransactions.filter(tx => historyFilter === 'unpaid' ? !tx.isPaid : tx.isPaid);
    }, [employeeTransactions, historyFilter]);

    return (
        <div className="flex h-[calc(100vh-140px)] gap-6">
            {/* Left: Summary List */}
            <div className={`${selectedEmployeeId ? 'hidden lg:flex' : 'flex'} flex-col gap-4 flex-1 min-w-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden`}>
                <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between sticky top-0 z-10">
                    <h2 className="font-bold text-gray-800">Employee Accounts</h2>
                    <div className="relative w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="text"
                            placeholder="Filter employees..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {filteredSummary.length === 0 ? (
                        <div className="p-8 text-center text-gray-400">No employees found.</div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-gray-50 text-xs uppercase text-gray-500 font-semibold sticky top-0">
                                <tr>
                                    <th className="px-4 py-3">Employee</th>
                                    <th className="px-4 py-3 text-right text-red-600">Unpaid Debt</th>
                                    <th className="px-4 py-3 text-right text-gray-400 hidden sm:table-cell">Total Paid</th>
                                    <th className="px-4 py-3 w-10"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredSummary.map(emp => (
                                    <tr
                                        key={emp.employeeId}
                                        onClick={() => setSelectedEmployeeId(emp.employeeId)}
                                        className={`cursor-pointer transition-colors group
                                            ${selectedEmployeeId === emp.employeeId ? 'bg-sage-50' : 'hover:bg-gray-50'}
                                        `}
                                    >
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold
                                                    ${emp.totalDebt > 0 ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                                                    {emp.type === 'work' ? <Briefcase size={16} /> :
                                                        emp.type === 'owner' ? <Star size={16} /> :
                                                            emp.type === 'other' ? <Users size={16} /> :
                                                                emp.employeeName.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-gray-800">{emp.employeeName}</div>
                                                    <div className="text-xs text-gray-400 sm:hidden">
                                                        Paid: ₱{emp.totalPaid.toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            {emp.totalDebt > 0 ? (
                                                <span className="inline-flex items-center gap-1 font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-full text-sm">
                                                    ₱{emp.totalDebt.toLocaleString()}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 text-sm">-</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-right text-gray-500 font-medium hidden sm:table-cell">
                                            ₱{emp.totalPaid.toLocaleString()}
                                        </td>
                                        <td className="px-4 py-3.5 text-center text-gray-300">
                                            <ChevronRight size={18} className="transition-transform group-hover:translate-x-1" />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Right: Details Panel */}
            {selectedEmployeeId ? (
                <div className="flex-1 bg-white rounded-xl shadow-lg border border-gray-100 flex flex-col min-w-0 animate-in slide-in-from-right-4 duration-300">
                    <div className="p-6 border-b border-gray-100 bg-gray-50 flex flex-col gap-4">
                        <div className="flex items-start justify-between w-full">
                            <div>
                                <button
                                    onClick={() => setSelectedEmployeeId(null)}
                                    className="lg:hidden text-xs text-sage-600 font-bold uppercase mb-2 flex items-center gap-1"
                                >
                                    ← Back to List
                                </button>
                                <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                    {selectedEmployeeSummary?.type === 'work' ? <Briefcase size={24} className="text-sage-500" /> :
                                        selectedEmployeeSummary?.type === 'owner' ? <Star size={24} className="text-sage-500" /> :
                                            selectedEmployeeSummary?.type === 'other' ? <Users size={24} className="text-sage-500" /> :
                                                <User size={24} className="text-sage-500" />}
                                    {selectedEmployeeSummary?.employeeName}
                                </h2>
                                <p className="text-sm text-gray-500 mt-1">Transaction History</p>
                            </div>
                            <div className="text-right">
                                <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Current Debt</div>
                                <div className={`text-2xl font-black ${selectedEmployeeSummary?.totalDebt && selectedEmployeeSummary.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    ₱{selectedEmployeeSummary?.totalDebt.toLocaleString()}
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex p-1 bg-white rounded-lg border border-gray-200 self-start">
                            <button
                                onClick={() => setHistoryFilter('unpaid')}
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all flex items-center gap-2
                                    ${historyFilter === 'unpaid'
                                        ? 'bg-red-50 text-red-700 shadow-sm'
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}
                                `}
                            >
                                <AlertCircle size={14} />
                                Unpaid (Debt)
                            </button>
                            <button
                                onClick={() => setHistoryFilter('paid')}
                                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all flex items-center gap-2
                                    ${historyFilter === 'paid'
                                        ? 'bg-green-50 text-green-700 shadow-sm'
                                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}
                                `}
                            >
                                <CheckCircle2 size={14} />
                                Paid History
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 bg-gray-50/50">
                        {filteredTransactions.length === 0 ? (
                            <div className="text-center text-gray-400 py-12 flex flex-col items-center gap-2">
                                {historyFilter === 'unpaid' ? (
                                    <>
                                        <CheckCircle2 size={32} className="text-green-500 opacity-50" />
                                        <p>No unpaid debts! Good job.</p>
                                    </>
                                ) : (
                                    <>
                                        <Clock size={32} className="opacity-20" />
                                        <p>No paid transactions yet.</p>
                                    </>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {filteredTransactions.map(tx => (
                                    <div
                                        key={tx.id}
                                        className={`bg-white p-4 rounded-xl border shadow-sm transition-all flex flex-col sm:flex-row sm:items-center gap-4
                                            ${!tx.isPaid ? 'border-red-100 shadow-red-100/50' : 'border-gray-100 opacity-75 hover:opacity-100'}
                                        `}
                                    >
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                                                <Clock size={12} />
                                                {new Date(tx.date).toLocaleDateString()} at {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                            <div className="font-medium text-gray-800 line-clamp-2">
                                                {tx.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                                            </div>
                                            <div className="text-sm font-bold text-gray-900 mt-1">
                                                ₱{tx.totalAmount.toFixed(2)}
                                            </div>
                                        </div>

                                        <div className="shrink-0 flex items-center justify-end sm:flex-col gap-2">
                                            {tx.isPaid ? (
                                                <div className="flex items-center gap-1.5 px-3 py-1 bg-green-50 text-green-700 rounded-full text-xs font-bold border border-green-100">
                                                    <CheckCircle2 size={12} /> Paid
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-700 rounded-full text-xs font-bold border border-red-100">
                                                    <AlertCircle size={12} /> Unpaid
                                                </div>
                                            )}

                                            <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-gray-500 hover:text-gray-700">
                                                <input
                                                    type="checkbox"
                                                    checked={tx.isPaid || false}
                                                    onChange={() => togglePaymentStatus(tx)}
                                                    disabled={isUpdating}
                                                    className="w-4 h-4 text-sage-600 rounded focus:ring-sage-500 border-gray-300"
                                                />
                                                {tx.isPaid ? 'Mark Unpaid' : 'Mark Paid'}
                                            </label>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="hidden lg:flex flex-1 items-center justify-center bg-gray-50 rounded-xl border border-dashed border-gray-200 text-gray-400 flex-col gap-3">
                    <User size={48} className="opacity-20" />
                    <p>Select an employee to view details</p>
                </div>
            )}
        </div>
    );
};

export default EmployeeSummaryTab;
