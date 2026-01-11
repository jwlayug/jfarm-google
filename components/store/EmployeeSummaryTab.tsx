import React, { useMemo, useState } from 'react';
import { Search, User, CheckCircle2, AlertCircle, ChevronRight, Clock, DollarSign, Briefcase, Star, Users } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StorePurchase } from '../../types';
import ConfirmationModal from '../modals/ConfirmationModal';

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
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
    const [isUpdating, setIsUpdating] = useState(false);
    const [historyFilter, setHistoryFilter] = useState<'unpaid' | 'paid'>('unpaid');
    const [isPayAllModalOpen, setIsPayAllModalOpen] = useState(false);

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
    // Derived state for the modal/details view
    const selectedSummaryData = useMemo(() => {
        if (selectedEmployeeIds.length === 0) return null;

        const selectedItems = summary.filter(s => selectedEmployeeIds.includes(s.employeeId));

        return {
            count: selectedItems.length,
            names: selectedItems.map(s => s.employeeName).join(', '),
            totalDebt: selectedItems.reduce((sum, s) => sum + s.totalDebt, 0),
            totalPaid: selectedItems.reduce((sum, s) => sum + s.totalPaid, 0),
            items: selectedItems
        };
    }, [summary, selectedEmployeeIds]);

    const employeeTransactions = useMemo(() => {
        if (selectedEmployeeIds.length === 0) return [];
        return storePurchases
            .filter(p => selectedEmployeeIds.includes(p.employeeId))
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [storePurchases, selectedEmployeeIds]);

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

    const handlePayAllClick = () => {
        setIsPayAllModalOpen(true);
    };

    const confirmPayAll = async () => {
        setIsUpdating(true);
        try {
            // Execute all updates in parallel
            await Promise.all(filteredTransactions.map(tx =>
                services.storePurchases.update(tx.id, { isPaid: true })
            ));
            setIsPayAllModalOpen(false);
        } catch (error) {
            console.error("Failed to batch update", error);
            alert("Failed to pay all transactions");
        } finally {
            setIsUpdating(false);
        }
    };

    const filteredTransactions = useMemo(() => {
        return employeeTransactions.filter(tx => historyFilter === 'unpaid' ? !tx.isPaid : tx.isPaid);
    }, [employeeTransactions, historyFilter]);

    const toggleSelection = (id: string) => {
        setSelectedEmployeeIds(prev =>
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
    };

    const selectAllFiltered = () => {
        setSelectedEmployeeIds(filteredSummary.map(s => s.employeeId));
    };

    const clearSelection = () => {
        setSelectedEmployeeIds([]);
    };

    return (
        <div className="flex h-[calc(100vh-140px)] gap-6">
            {/* Left: Summary List */}
            <div className={`${selectedEmployeeIds.length > 0 ? 'hidden lg:flex' : 'flex'} flex-col gap-4 flex-1 min-w-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden`}>
                <div className="p-4 border-b border-gray-100 bg-gray-50 flex flex-col gap-4 sticky top-0 z-10">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-gray-800">Employee Accounts</h2>
                        {selectedEmployeeIds.length > 0 && (
                            <button
                                onClick={clearSelection}
                                className="text-xs text-red-600 hover:text-red-700 font-medium"
                            >
                                Clear Selection ({selectedEmployeeIds.length})
                            </button>
                        )}
                    </div>
                    <div className="relative w-full">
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
                                    <th className="px-4 py-3 w-10">
                                        <input
                                            type="checkbox"
                                            className="rounded border-gray-300 text-sage-600 focus:ring-sage-500"
                                            checked={filteredSummary.length > 0 && filteredSummary.length === selectedEmployeeIds.length} // Simplified check, assumes filtered list is selected
                                            onChange={(e) => e.target.checked ? selectAllFiltered() : clearSelection()}
                                        />
                                    </th>
                                    <th className="px-4 py-3">Employee</th>
                                    <th className="px-4 py-3 text-right text-red-600">Unpaid Debt</th>
                                    <th className="px-4 py-3 text-right text-gray-400 hidden sm:table-cell">Total Paid</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredSummary.map(emp => {
                                    const isSelected = selectedEmployeeIds.includes(emp.employeeId);
                                    return (
                                        <tr
                                            key={emp.employeeId}
                                            onClick={() => toggleSelection(emp.employeeId)}
                                            className={`cursor-pointer transition-colors group
                                                ${isSelected ? 'bg-sage-50' : 'hover:bg-gray-50'}
                                            `}
                                        >
                                            <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleSelection(emp.employeeId)}
                                                    className="rounded border-gray-300 text-sage-600 focus:ring-sage-500"
                                                />
                                            </td>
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
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Right: Details Panel */}
            {selectedEmployeeIds.length > 0 ? (
                <div className="flex-1 bg-white rounded-xl shadow-lg border border-gray-100 flex flex-col min-w-0 animate-in slide-in-from-right-4 duration-300">
                    <div className="p-6 border-b border-gray-100 bg-gray-50 flex flex-col gap-4">
                        <div className="flex items-start justify-between w-full gap-4">
                            <div className="min-w-0">
                                <button
                                    onClick={clearSelection}
                                    className="lg:hidden text-xs text-sage-600 font-bold uppercase mb-2 flex items-center gap-1"
                                >
                                    ← Back to List
                                </button>
                                <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2 truncate">
                                    {selectedSummaryData?.count === 1 ? (
                                        <>
                                            {selectedSummaryData.items[0].type === 'work' ? <Briefcase size={24} className="text-sage-500 shrink-0" /> :
                                                selectedSummaryData.items[0].type === 'owner' ? <Star size={24} className="text-sage-500 shrink-0" /> :
                                                    selectedSummaryData.items[0].type === 'other' ? <Users size={24} className="text-sage-500 shrink-0" /> :
                                                        <User size={24} className="text-sage-500 shrink-0" />}
                                            <span className="truncate">{selectedSummaryData.items[0].employeeName}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Users size={24} className="text-sage-500 shrink-0" />
                                            <span>{selectedSummaryData?.count} Employees Selected</span>
                                        </>
                                    )}
                                </h2>
                                <p className="text-sm text-gray-500 mt-1 truncate">
                                    {selectedSummaryData?.count === 1
                                        ? 'Transaction History'
                                        : `Combined History: ${selectedSummaryData?.names}`}
                                </p>
                            </div>
                            <div className="text-right shrink-0">
                                <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Total Debt</div>
                                <div className={`text-2xl font-black ${selectedSummaryData?.totalDebt && selectedSummaryData.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                    ₱{selectedSummaryData?.totalDebt.toLocaleString()}
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-lg border border-gray-200 p-1">
                            <div className="flex gap-1">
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

                            {historyFilter === 'unpaid' && filteredTransactions.length > 0 && (
                                <button
                                    onClick={handlePayAllClick}
                                    disabled={isUpdating}
                                    className="px-4 py-1.5 text-sm font-bold text-white bg-sage-600 hover:bg-sage-700 rounded-md shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <CheckCircle2 size={16} />
                                    Pay All
                                </button>
                            )}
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
                                                {selectedEmployeeIds.length > 1 && (
                                                    <span className="font-bold text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">
                                                        {tx.employeeName}
                                                    </span>
                                                )}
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
                    <p>Select employees to view details</p>
                </div>
            )}

            <ConfirmationModal
                isOpen={isPayAllModalOpen}
                onClose={() => setIsPayAllModalOpen(false)}
                onConfirm={confirmPayAll}
                title="Confirm Pay All"
                message={`Are you sure you want to mark ${filteredTransactions.length} transactions as PAID? Total: ₱${filteredTransactions.reduce((acc, curr) => acc + curr.totalAmount, 0).toLocaleString()}`}
                confirmLabel="Pay All"
                confirmStyle="success"
                isLoading={isUpdating}
            />
        </div>
    );
};

export default EmployeeSummaryTab;
