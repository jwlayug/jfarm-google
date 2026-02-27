import React, { useState, useMemo } from 'react';
import { useFarmData } from '../context/FarmContext';
import { Plus, Search, Calendar, DollarSign, Wallet2, ChevronLeft, ChevronRight, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, PiggyBank } from 'lucide-react';
import CreateBudgetModal from '../components/modals/CreateBudgetModal';
import BudgetDetailsModal from '../components/modals/BudgetDetailsModal';
import { Budget } from '../types';

const ITEMS_PER_PAGE = 10;

export default function Budgeting() {
    const { budgets, budgetUsages, permissions } = useFarmData();
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

    // Modals
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [selectedBudget, setSelectedBudget] = useState<Budget | null>(null);

    // Computed state for budgets
    const enhancedBudgets = useMemo(() => {
        return budgets.map(budget => {
            const usages = budgetUsages.filter(u => u.budgetId === budget.id);
            const totalUsed = usages.reduce((sum, u) => sum + u.amount, 0);
            const remaining = budget.amount - totalUsed;
            const isExhausted = remaining <= 0;
            const usagePercentage = budget.amount > 0 ? (totalUsed / budget.amount) * 100 : 0;

            return {
                ...budget,
                totalUsed,
                remaining,
                isExhausted,
                usagePercentage,
                usagesCount: usages.length
            };
        }).sort((a, b) => {
            // Newest first by default
            const dateA = new Date(a.createdAt || a.startDate).getTime();
            const dateB = new Date(b.createdAt || b.startDate).getTime();
            return dateB - dateA;
        });
    }, [budgets, budgetUsages]);

    // Filtering
    const filteredBudgets = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase();
        return enhancedBudgets.filter(b =>
            (b.name && b.name.toLowerCase().includes(lowerSearch)) ||
            b.amount.toString().includes(lowerSearch)
        );
    }, [enhancedBudgets, searchTerm]);

    // Pagination
    const totalPages = Math.ceil(filteredBudgets.length / ITEMS_PER_PAGE);
    const currentBudgets = filteredBudgets.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    // Total summary
    const summary = useMemo(() => {
        return enhancedBudgets.reduce((acc, curr) => {
            acc.totalBudgeted += curr.amount;
            acc.totalUsed += curr.totalUsed;
            if (curr.isClosed && curr.surplus !== undefined) {
                acc.totalSurplus += curr.surplus;
            } else {
                acc.totalRemaining += curr.remaining;
            }
            return acc;
        }, { totalBudgeted: 0, totalUsed: 0, totalRemaining: 0, totalSurplus: 0 });
    }, [enhancedBudgets]);

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setCurrentPage(newPage);
        }
    };

    return (
        <div className="space-y-6 lg:space-y-8 animate-in fade-in duration-500 max-w-7xl mx-auto">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-sage-900 tracking-tight flex items-center gap-2">
                        <Wallet2 className="text-sage-600" size={32} />
                        Budgeting
                    </h1>
                    <p className="text-sm lg:text-base text-sage-600 mt-1.5 flex items-center gap-2">
                        Track allocations and monitor expenses.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                    <div className="relative w-full sm:w-64">
                        <input
                            type="text"
                            placeholder="Search budgets..."
                            className="w-full pl-10 pr-4 py-2 rounded-xl border-gray-200 bg-white focus:bg-white focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all duration-200 text-sm shadow-sm"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setCurrentPage(1);
                            }}
                        />
                        <Search className="absolute left-3 top-2.5 text-sage-400" size={18} />
                    </div>
                    {permissions.canCreate && (
                        <button
                            onClick={() => setIsCreateModalOpen(true)}
                            className="bg-sage-600 text-white px-5 py-2 rounded-xl flex items-center justify-center gap-2 hover:bg-sage-700 transition-all duration-200 shadow-sm hover:shadow active:scale-95 font-medium whitespace-nowrap"
                        >
                            <Plus size={18} />
                            <span className="hidden sm:inline">Create Budget</span>
                            <span className="sm:hidden">Create</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                <div className="bg-white p-5 lg:p-6 rounded-2xl shadow-sm border border-sage-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 lg:p-4 bg-sage-50 text-sage-600 rounded-xl">
                        <DollarSign size={24} className="lg:w-7 lg:h-7" />
                    </div>
                    <div>
                        <p className="text-xs lg:text-sm font-medium text-sage-500 uppercase tracking-wider">Total Allocated</p>
                        <h3 className="text-xl lg:text-2xl font-bold text-sage-900 mt-1">
                            ₱{summary.totalBudgeted.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h3>
                    </div>
                </div>
                <div className="bg-white p-5 lg:p-6 rounded-2xl shadow-sm border border-sage-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 lg:p-4 bg-red-50 text-red-600 rounded-xl">
                        <AlertCircle size={24} className="lg:w-7 lg:h-7" />
                    </div>
                    <div>
                        <p className="text-xs lg:text-sm font-medium text-sage-500 uppercase tracking-wider">Total Used</p>
                        <h3 className="text-xl lg:text-2xl font-bold text-sage-900 mt-1">
                            ₱{summary.totalUsed.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h3>
                    </div>
                </div>
                <div className="bg-white p-5 lg:p-6 rounded-2xl shadow-sm border border-sage-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 lg:p-4 bg-emerald-50 text-emerald-600 rounded-xl">
                        <Wallet2 size={24} className="lg:w-7 lg:h-7" />
                    </div>
                    <div>
                        <p className="text-xs lg:text-sm font-medium text-sage-500 uppercase tracking-wider">Total Remaining</p>
                        <h3 className="text-xl lg:text-2xl font-bold text-sage-900 mt-1">
                            ₱{Math.max(0, summary.totalRemaining).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h3>
                    </div>
                </div>
                <div className="bg-white p-5 lg:p-6 rounded-2xl shadow-sm border border-sage-100 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 lg:p-4 bg-amber-50 text-amber-600 rounded-xl">
                        <PiggyBank size={24} className="lg:w-7 lg:h-7" />
                    </div>
                    <div>
                        <p className="text-xs lg:text-sm font-medium text-sage-500 uppercase tracking-wider">Total Surplus</p>
                        <h3 className="text-xl lg:text-2xl font-bold text-amber-600 mt-1">
                            ₱{summary.totalSurplus.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h3>
                    </div>
                </div>
            </div>

            {/* Budget List */}
            <div className="bg-white rounded-2xl shadow-sm border border-sage-100 overflow-hidden">
                <div className="p-4 lg:p-5 border-b border-sage-100 bg-gray-50/50">
                    <h2 className="text-lg font-bold text-sage-800">Budget Records</h2>
                </div>

                {currentBudgets.length > 0 ? (
                    <div className="divide-y divide-sage-100">
                        {currentBudgets.map((budget) => (
                            <div
                                key={budget.id}
                                onClick={() => setSelectedBudget(budget)}
                                className="p-4 lg:p-5 hover:bg-sage-50/50 transition-colors cursor-pointer group flex flex-col md:flex-row gap-4 items-start md:items-center justify-between"
                            >
                                <div className="flex-1 space-y-1 w-full">
                                    <div className="flex items-center justify-between md:justify-start gap-3">
                                        <h3 className="font-bold text-sage-900 text-base lg:text-lg">
                                            {budget.name || 'Unnamed Budget'}
                                        </h3>
                                        {budget.isClosed ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                                                <CheckCircle2 size={12} />
                                                Closed
                                            </span>
                                        ) : budget.isExhausted ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200 shadow-sm">
                                                <AlertCircle size={12} />
                                                Zero Balance
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 size={12} />
                                                Active
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-4 text-xs text-sage-500 flex-wrap">
                                        <div className="flex items-center gap-1.5">
                                            <Calendar size={14} />
                                            {new Date(budget.startDate).toLocaleDateString()} - {new Date(budget.endDate).toLocaleDateString()}
                                        </div>
                                        <div className="hidden sm:block w-1 h-1 rounded-full bg-sage-300"></div>
                                        <div className="font-medium text-sage-600">
                                            {budget.usagesCount} {budget.usagesCount === 1 ? 'usage' : 'usages'}
                                        </div>
                                    </div>
                                </div>

                                <div className="w-full md:w-auto flex flex-row md:flex-col items-center md:items-end justify-between gap-1 pl-0 md:pl-4 border-t md:border-t-0 border-sage-100 pt-3 md:pt-0">
                                    <div className="text-sm text-sage-500">
                                        <span className="md:hidden">Total: </span>
                                        ₱{budget.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                    <div className={`font-bold text-lg md:text-xl ${budget.isClosed ? 'text-amber-600' : budget.isExhausted ? 'text-red-600' : 'text-emerald-600'}`}>
                                        <span className="md:hidden text-sm font-normal text-sage-500 mr-2">{budget.isClosed ? 'Surplus:' : 'Remaining:'}</span>
                                        <span className="hidden md:inline text-sm font-normal text-sage-500 mr-2">{budget.isClosed ? 'Surplus:' : 'Remaining:'}</span>
                                        ₱{(budget.isClosed && budget.surplus !== undefined ? budget.surplus : budget.remaining).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="hidden md:flex w-32 h-1.5 bg-gray-100 rounded-full mt-2 overflow-hidden">
                                        <div
                                            className={`h-full rounded-full ${budget.isClosed ? 'bg-amber-400' : budget.isExhausted ? 'bg-red-500' : budget.usagePercentage > 75 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                            style={{ width: `${Math.min(100, budget.usagePercentage)}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="p-8 text-center bg-gray-50/50">
                        <div className="mx-auto w-16 h-16 bg-sage-100 rounded-full flex items-center justify-center mb-4 border-4 border-white shadow-sm">
                            <Wallet2 className="text-sage-400" size={32} />
                        </div>
                        <h3 className="text-lg font-bold text-sage-900 mb-1">No Budgets Found</h3>
                        <p className="text-sage-500 max-w-sm mx-auto text-sm">
                            {searchTerm ? 'Try adjusting your search terms.' : 'Create your first budget to start tracking your allocations and expenses.'}
                        </p>
                        {permissions.canCreate && !searchTerm && (
                            <button
                                onClick={() => setIsCreateModalOpen(true)}
                                className="mt-6 bg-sage-600 text-white px-6 py-2.5 rounded-xl hover:bg-sage-700 transition duration-200 inline-flex items-center gap-2 font-medium shadow-md hover:shadow-lg active:scale-95"
                            >
                                <Plus size={18} />
                                Create Budget
                            </button>
                        )}
                    </div>
                )}

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="p-4 lg:p-5 border-t border-sage-100 bg-gray-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <p className="text-sm text-sage-600 font-medium">
                            Showing <span className="font-bold text-sage-900">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-bold text-sage-900">{Math.min(currentPage * ITEMS_PER_PAGE, filteredBudgets.length)}</span> of <span className="font-bold text-sage-900">{filteredBudgets.length}</span> results
                        </p>
                        <div className="flex items-center gap-1.5">
                            <button
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                                className="p-2 rounded-lg border border-sage-200 text-sage-600 hover:bg-white hover:text-sage-900 disabled:opacity-50 disabled:cursor-not-allowed bg-transparent transition-all"
                            >
                                <ChevronLeft size={18} />
                            </button>

                            <div className="flex gap-1">
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                                    <button
                                        key={page}
                                        onClick={() => handlePageChange(page)}
                                        className={`w-9 h-9 rounded-lg text-sm font-bold transition-all ${currentPage === page
                                            ? 'bg-sage-600 text-white shadow-md shadow-sage-600/20'
                                            : 'text-sage-600 hover:bg-sage-100 border border-transparent'
                                            }`}
                                    >
                                        {page}
                                    </button>
                                ))}
                            </div>

                            <button
                                onClick={() => handlePageChange(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                className="p-2 rounded-lg border border-sage-200 text-sage-600 hover:bg-white hover:text-sage-900 disabled:opacity-50 disabled:cursor-not-allowed bg-transparent transition-all"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <CreateBudgetModal
                isOpen={isCreateModalOpen}
                onClose={() => setIsCreateModalOpen(false)}
            />

            {selectedBudget && (
                <BudgetDetailsModal
                    isOpen={true}
                    onClose={() => setSelectedBudget(null)}
                    budget={selectedBudget}
                />
            )}
        </div>
    );
}
