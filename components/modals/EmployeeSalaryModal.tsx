import React, { useMemo, useState, useEffect } from 'react';
import { X, DollarSign, User, ChevronLeft, ChevronRight } from 'lucide-react';
import { Employee, Travel, Group, Debt } from '../../types';

interface EmployeeSalaryModalProps {
    isOpen: boolean;
    onClose: () => void;
    employee: Employee | null;
    travels: Travel[];
    groups: Group[];
    employees: Employee[];
    debts: Debt[];
}

const ITEMS_PER_PAGE = 10;

const EmployeeSalaryModal: React.FC<EmployeeSalaryModalProps> = ({
    isOpen,
    onClose,
    employee,
    travels,
    groups,
    employees,
    debts
}) => {
    const [activeTab, setActiveTab] = useState<'salary' | 'debts' | 'payments'>('salary');
    const [currentPage, setCurrentPage] = useState(1);

    // Reset pagination when tab changes
    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, employee]);

    // --- Helpers ---
    const formatCurrency = (val: number) => '₱' + val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // --- Calculations ---
    const salaryData = useMemo(() => {
        if (!employee) return { breakdown: [], totalWage: 0 };

        const employeeTravels = travels.filter(t => {
            // Check if employee was present in this travel
            return t.attendance.some(a => a.employeeId === employee.id && a.present);
        });

        const breakdown = employeeTravels.map(t => {
            const group = groups.find(g => g.id === t.groupId);
            const wageRate = group?.wage || 0;

            // Calculate Total Group Wage
            const totalGroupWage = (t.tons || 0) * wageRate;

            // Count Present Staff
            const presentStaffCount = t.attendance.filter(a => {
                const emp = employees.find(e => e.id === a.employeeId);
                return a.present && emp?.type === 'Staff';
            }).length;

            // Calculate Individual Share
            // If staff count is 0 (shouldn't happen if current emp is Staff and present), avoid division by zero
            const wage = presentStaffCount > 0 ? totalGroupWage / presentStaffCount : 0;

            return {
                travel: t,
                groupName: group?.name || 'Unknown',
                wageRate,
                wage
            };
        }).sort((a, b) => new Date(b.travel.date).getTime() - new Date(a.travel.date).getTime());

        const totalWage = breakdown.reduce((sum, item) => sum + item.wage, 0);

        return { breakdown, totalWage };
    }, [travels, employee, groups, employees]);

    const { employeeDebts, employeePayments } = useMemo(() => {
        if (!employee || !debts) return { employeeDebts: [], employeePayments: [] };

        const allItems = debts.filter(d => d.employeeId === employee.id);

        // Sort by date descending safely
        const sortedItems = [...allItems].sort((a, b) => {
            const dateA = new Date(a.date || 0).getTime();
            const dateB = new Date(b.date || 0).getTime();
            return (isNaN(dateB) ? 0 : dateB) - (isNaN(dateA) ? 0 : dateA);
        });

        const debtsList = sortedItems.filter(d => d.type !== 'payment' && !d.paid);
        const paymentsList = sortedItems.filter(d => d.type === 'payment');

        return { employeeDebts: debtsList, employeePayments: paymentsList };
    }, [debts, employee]);

    const totalDebt = employeeDebts.reduce((sum, d) => sum + d.amount, 0);
    const totalPayments = employeePayments.reduce((sum, d) => sum + d.amount, 0);

    // --- Pagination Helper ---
    const getPaginatedData = <T,>(data: T[]) => {
        const totalPages = Math.ceil(data.length / ITEMS_PER_PAGE);
        const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
        const endIndex = startIndex + ITEMS_PER_PAGE;
        const currentData = data.slice(startIndex, endIndex);
        return { currentData, totalPages };
    };

    const PaginationControls = ({ totalPages }: { totalPages: number }) => {
        if (totalPages <= 1) return null;

        return (
            <div className="flex items-center justify-between px-2 py-3 border-t border-gray-100">
                <div className="text-xs text-gray-500">
                    Showing page {currentPage} of {totalPages}
                </div>
                <div className="flex gap-2">
                    <button
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className="p-1 rounded-md hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronLeft size={16} className="text-gray-600" />
                    </button>
                    <button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        className="p-1 rounded-md hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        <ChevronRight size={16} className="text-gray-600" />
                    </button>
                </div>
            </div>
        );
    };

    if (!isOpen || !employee) return null;

    // Get paginated data for current view
    const salaryPagination = getPaginatedData(salaryData.breakdown);
    const debtsPagination = getPaginatedData(employeeDebts);
    const paymentsPagination = getPaginatedData(employeePayments);

    return (
        <div className="fixed inset-0 bg-sage-950/45 z-[60] flex items-center justify-center p-4 backdrop-blur-xs">
            <div className="bg-white rounded-2xl shadow-2xl border border-sage-200/80 w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col h-[85vh]">

                {/* Header */}
                <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
                            <User size={18} />
                        </div>
                        <div>
                            <h2 className="text-white font-bold text-lg tracking-tight">
                                {employee.name}
                            </h2>
                            <p className="text-sage-200 text-xs">
                                Financial Summary
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="px-6 pt-4 pb-2 bg-white shrink-0">
                    <div className="flex p-1 bg-sage-100/50 rounded-xl">
                        {(['salary', 'debts', 'payments'] as const).map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all duration-200 capitalize
                                    ${activeTab === tab
                                        ? 'bg-white text-sage-800 shadow-sm ring-1 ring-black/5'
                                        : 'text-sage-500 hover:text-sage-700 hover:bg-sage-200/50'
                                    }`}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    <div className="grid grid-cols-1">
                        {/* SALARY TAB */}
                        <div className={`${activeTab === 'salary' ? 'visible opacity-100 z-10' : 'invisible opacity-0 z-0'} col-start-1 row-start-1 transition-all duration-300 space-y-6`}>
                            {/* Total Summary Card */}
                            <div className="p-5 rounded-xl border border-green-100 bg-green-50 shadow-sm flex justify-between items-center">
                                <div>
                                    <p className="text-xs font-bold uppercase mb-1 text-green-600">
                                        Total Earnings (Selected View)
                                    </p>
                                    <p className="text-3xl font-bold text-green-700">
                                        {formatCurrency(salaryData.totalWage)}
                                    </p>
                                </div>
                                <div className="p-3 rounded-full bg-green-100 text-green-600">
                                    <DollarSign size={24} />
                                </div>
                            </div>

                            {/* Breakdown Table */}
                            <div className="bg-white rounded-xl shadow-sm border border-sage-100 overflow-hidden flex flex-col">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse min-w-[600px]">
                                        <thead className="bg-sage-50 text-sage-700 text-xs uppercase font-bold tracking-wider border-b border-sage-200">
                                            <tr>
                                                <th className="px-6 py-4">Date</th>
                                                <th className="px-6 py-4">Travel</th>

                                                <th className="px-6 py-4 text-right">Tons</th>
                                                <th className="px-6 py-4 text-right">Rate</th>
                                                <th className="px-6 py-4 text-right text-green-700">Wage</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-sage-100">
                                            {salaryPagination.currentData.length > 0 ? (
                                                salaryPagination.currentData.map((item, index) => (
                                                    <tr key={item.travel.id} className="hover:bg-sage-50 transition-colors">
                                                        <td className="px-6 py-4 text-xs text-sage-600 font-medium whitespace-nowrap">
                                                            {item.travel.date}
                                                        </td>
                                                        <td className="px-6 py-4 text-xs text-sage-800 font-medium">
                                                            {item.travel.name}
                                                        </td>

                                                        <td className="px-6 py-4 text-right text-xs text-sage-600">
                                                            {item.travel.tons.toFixed(2)}
                                                        </td>
                                                        <td className="px-6 py-4 text-right text-xs text-sage-600 font-mono">
                                                            {formatCurrency(item.wageRate)}
                                                        </td>
                                                        <td className="px-6 py-4 text-right text-xs font-bold text-green-700 font-mono">
                                                            {formatCurrency(item.wage)}
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={6} className="px-6 py-8 text-center text-sage-400 text-sm italic">
                                                        No travels found for this employee in the current selection.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                                <PaginationControls totalPages={salaryPagination.totalPages} />
                            </div>
                        </div>

                        {/* DEBTS TAB */}
                        <div className={`${activeTab === 'debts' ? 'visible opacity-100 z-10' : 'invisible opacity-0 z-0'} col-start-1 row-start-1 transition-all duration-300 space-y-6`}>
                            <div className="flex justify-between items-end">
                                <h3 className="text-xs font-bold text-sage-700 uppercase tracking-wider">Unpaid Debts</h3>
                                <span className="text-xs font-bold text-red-600">Total: {formatCurrency(totalDebt)}</span>
                            </div>
                            <div className="bg-white rounded-xl shadow-sm border border-red-100 overflow-hidden flex flex-col">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-red-50 text-red-800 text-xs uppercase font-bold tracking-wider border-b border-red-100">
                                        <tr>
                                            <th className="px-6 py-3">Date</th>
                                            <th className="px-6 py-3">Description</th>
                                            <th className="px-6 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-red-50">
                                        {debtsPagination.currentData.length > 0 ? (
                                            debtsPagination.currentData.map(debt => (
                                                <tr key={debt.id} className="hover:bg-red-50/50 transition-colors">
                                                    <td className="px-6 py-3 text-xs text-sage-600 font-medium whitespace-nowrap">
                                                        {debt.date}
                                                    </td>
                                                    <td className="px-6 py-3 text-xs text-sage-800">
                                                        {debt.description}
                                                    </td>
                                                    <td className="px-6 py-3 text-right text-xs font-bold text-red-600 font-mono">
                                                        {formatCurrency(debt.amount)}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={3} className="px-6 py-8 text-center text-sage-400 text-sm italic">
                                                    No unpaid debts found.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                                <PaginationControls totalPages={debtsPagination.totalPages} />
                            </div>
                        </div>

                        {/* PAYMENTS TAB */}
                        <div className={`${activeTab === 'payments' ? 'visible opacity-100 z-10' : 'invisible opacity-0 z-0'} col-start-1 row-start-1 transition-all duration-300 space-y-6`}>
                            <div className="flex justify-between items-end">
                                <h3 className="text-xs font-bold text-sage-700 uppercase tracking-wider">Payment History</h3>
                                <span className="text-xs font-bold text-blue-600">Total: {formatCurrency(totalPayments)}</span>
                            </div>
                            <div className="bg-white rounded-xl shadow-sm border border-blue-100 overflow-hidden flex flex-col">
                                <table className="w-full text-left border-collapse">
                                    <thead className="bg-blue-50 text-blue-800 text-xs uppercase font-bold tracking-wider border-b border-blue-100">
                                        <tr>
                                            <th className="px-6 py-3">Date</th>
                                            <th className="px-6 py-3">Description</th>
                                            <th className="px-6 py-3 text-right">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-blue-50">
                                        {paymentsPagination.currentData.length > 0 ? (
                                            paymentsPagination.currentData.map(payment => (
                                                <tr key={payment.id} className="hover:bg-blue-50/50 transition-colors">
                                                    <td className="px-6 py-3 text-xs text-sage-600 font-medium whitespace-nowrap">
                                                        {payment.date}
                                                    </td>
                                                    <td className="px-6 py-3 text-xs text-sage-800">
                                                        {payment.description}
                                                    </td>
                                                    <td className="px-6 py-3 text-right text-xs font-bold text-blue-600 font-mono">
                                                        {formatCurrency(payment.amount)}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={3} className="px-6 py-8 text-center text-sage-400 text-sm italic">
                                                    No payments found.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                                <PaginationControls totalPages={paymentsPagination.totalPages} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="bg-sage-50/80 px-6 py-4 border-t border-sage-100 flex justify-end shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-semibold text-sage-700 bg-white border border-sage-200 rounded-xl hover:bg-sage-100 transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default EmployeeSalaryModal;
