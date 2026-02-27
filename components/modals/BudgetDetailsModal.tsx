import React, { useState, useMemo } from 'react';
import { useFarmData } from '../../context/FarmContext';
import { Budget, BudgetUsage } from '../../types';
import { X, Wallet2, Calendar, AlertCircle, Plus, CheckCircle2, ChevronDown, Trash2, ShieldAlert, Edit2, Save, Download, Loader2 } from 'lucide-react';
import { addBudgetUsage, deleteBudgetUsage, deleteBudget, updateBudgetUsage, updateBudget } from '../../services/budgetService';
import EditBudgetModal from './EditBudgetModal';
import ExcelJS from 'exceljs';

interface BudgetDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    budget: Budget;
}

export default function BudgetDetailsModal({ isOpen, onClose, budget }: BudgetDetailsModalProps) {
    const { activeFarmId, budgetUsages, permissions } = useFarmData();
    const [isAddingUsage, setIsAddingUsage] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeletingBudget, setIsDeletingBudget] = useState(false);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [isGeneratingExcel, setIsGeneratingExcel] = useState(false);
    const [isClosingBudget, setIsClosingBudget] = useState(false);
    const [showCloseConfirm, setShowCloseConfirm] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    // Edit states
    const [isEditBudgetOpen, setIsEditBudgetOpen] = useState(false);
    const [editingUsageId, setEditingUsageId] = useState<string | null>(null);
    const [editUsageData, setEditUsageData] = useState({
        description: '',
        amount: '',
        usageDate: ''
    });

    // Usage Form State
    const [formData, setFormData] = useState({
        description: '',
        amount: '',
        usageDate: new Date().toISOString().split('T')[0],
    });

    // Derived budget info
    const relatedUsages = useMemo(() => {
        return budgetUsages
            .filter((u) => u.budgetId === budget.id)
            .sort((a, b) => new Date(b.usageDate).getTime() - new Date(a.usageDate).getTime());
    }, [budgetUsages, budget.id]);

    const totalUsed = useMemo(() => {
        return relatedUsages.reduce((sum, usage) => sum + usage.amount, 0);
    }, [relatedUsages]);

    const remaining = budget.amount - totalUsed;
    const isExhausted = remaining <= 0;
    const usagePercentage = budget.amount > 0 ? (totalUsed / budget.amount) * 100 : 0;

    const handleAddUsage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeFarmId || !formData.amount || !formData.usageDate) return;

        // Optional: add a warning if amount > remaining, but we won't strictly block it
        if (Number(formData.amount) > remaining) {
            const confirmExceed = window.confirm("This usage will exceed the remaining budget balance. Proceed anyway?");
            if (!confirmExceed) return;
        }

        setIsSubmitting(true);
        try {
            await addBudgetUsage(activeFarmId, {
                budgetId: budget.id,
                description: formData.description || 'Budget Expense',
                amount: Number(formData.amount),
                usageDate: formData.usageDate,
                createdAt: new Date().toISOString(),
            });
            setIsAddingUsage(false);
            setFormData({
                description: '',
                amount: '',
                usageDate: new Date().toISOString().split('T')[0],
            });
        } catch (error) {
            console.error("Error adding usage:", error);
            alert("Failed to add usage.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteUsage = async (usageId: string) => {
        if (!activeFarmId || !permissions.canEdit) return;
        const confirm = window.confirm("Are you sure you want to delete this usage record?");
        if (!confirm) return;

        setDeleteId(usageId);
        try {
            await deleteBudgetUsage(activeFarmId, usageId);
        } catch (error) {
            console.error("Error deleting usage:", error);
            alert("Failed to delete usage.");
        } finally {
            setDeleteId(null);
        }
    };

    const handleUpdateUsage = async (usageId: string) => {
        if (!activeFarmId || !permissions.canEdit) return;
        if (!editUsageData.description || !editUsageData.amount || !editUsageData.usageDate) {
            alert("Please fill all fields.");
            return;
        }

        setIsSubmitting(true);
        try {
            await updateBudgetUsage(activeFarmId, usageId, {
                description: editUsageData.description,
                amount: Number(editUsageData.amount),
                usageDate: editUsageData.usageDate
            });
            setEditingUsageId(null);
        } catch (error) {
            console.error("Error updating usage:", error);
            alert("Failed to update usage.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDownloadExcel = async () => {
        setIsGeneratingExcel(true);
        try {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Usages', {
                views: [{ showGridLines: false }]
            });

            const headerFill: ExcelJS.Fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF556B2F' } // Sage-like
            };
            const headerFont: Partial<ExcelJS.Font> = {
                name: 'Calibri',
                size: 11,
                bold: true,
                color: { argb: 'FFFFFFFF' }
            };
            const dataFont: Partial<ExcelJS.Font> = {
                name: 'Calibri',
                size: 11
            };
            const borderStyle: Partial<ExcelJS.Borders> = {
                top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
                right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
            };

            worksheet.columns = [
                { header: 'Date', key: 'date', width: 15 },
                { header: 'Description', key: 'description', width: 40 },
                { header: 'Amount', key: 'amount', width: 20 },
            ];

            const headerRow = worksheet.getRow(1);
            headerRow.eachCell((cell) => {
                cell.fill = headerFill;
                cell.font = headerFont;
                cell.border = borderStyle;
            });

            relatedUsages.forEach((usage, index) => {
                const row = worksheet.addRow({
                    date: new Date(usage.usageDate).toLocaleDateString(),
                    description: usage.description,
                    amount: usage.amount
                });

                row.eachCell((cell, colNumber) => {
                    cell.font = dataFont;
                    cell.border = borderStyle;
                    if (colNumber === 3) {
                        cell.numFmt = '₱#,##0.00';
                    }
                    if (index % 2 === 1) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                    }
                });
            });

            const totalRow = worksheet.addRow({
                date: '',
                description: 'Total Used',
                amount: totalUsed
            });
            totalRow.eachCell((cell, colNumber) => {
                cell.font = { ...dataFont, bold: true };
                cell.border = borderStyle;
                if (colNumber === 3) {
                    cell.numFmt = '₱#,##0.00';
                }
            });
            totalRow.getCell(2).alignment = { horizontal: 'right' };

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `Budget_Usages_${budget.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;
            anchor.click();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Failed to generate Excel list", error);
            alert("Failed to generate Excel file.");
        } finally {
            setIsGeneratingExcel(false);
        }
    };

    const handleDeleteBudget = () => {
        if (!activeFarmId || !permissions.canDelete) return;
        setShowDeleteConfirm(true);
    };

    const confirmDeleteBudget = async () => {
        if (!activeFarmId || !permissions.canDelete) return;

        setIsDeletingBudget(true);
        try {
            // Delete all associated usages first
            for (const usage of relatedUsages) {
                await deleteBudgetUsage(activeFarmId, usage.id);
            }
            // Delete the budget itself
            await deleteBudget(activeFarmId, budget.id);
            setShowDeleteConfirm(false);
            onClose(); // Close modal immediately
        } catch (error) {
            console.error("Error deleting budget:", error);
            alert("Failed to delete the complete budget.");
        } finally {
            setIsDeletingBudget(false);
        }
    };

    const handleCloseBudget = () => {
        setShowCloseConfirm(true);
    };

    const confirmCloseBudget = async () => {
        if (!activeFarmId || !permissions.canEdit) return;

        setIsClosingBudget(true);
        try {
            await updateBudget(activeFarmId, budget.id, {
                isClosed: true,
                surplus: remaining
            });
            setShowCloseConfirm(false);
        } catch (error) {
            console.error("Error closing budget:", error);
            alert("Failed to close budget.");
        } finally {
            setIsClosingBudget(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl w-full max-w-2xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-6 border-b border-sage-100 bg-sage-50/50 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between shrink-0">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <h2 className="text-2xl font-bold text-sage-900 tracking-tight">
                                {budget.name || 'Unnamed Budget'}
                            </h2>
                            {budget.isClosed ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                                    <CheckCircle2 size={12} />
                                    Closed
                                </span>
                            ) : isExhausted ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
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
                        <div className="flex items-center gap-2 text-sm text-sage-500">
                            <Calendar size={14} />
                            {new Date(budget.startDate).toLocaleDateString()} to {new Date(budget.endDate).toLocaleDateString()}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 self-end md:self-auto max-w-full">
                        {!budget.isClosed && permissions.canEdit && (
                            <button
                                onClick={handleCloseBudget}
                                disabled={isClosingBudget}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-600 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                                title="Close Budget"
                            >
                                <CheckCircle2 size={14} />
                                {isClosingBudget ? 'Closing...' : 'Close'}
                            </button>
                        )}
                        {permissions.canEdit && (
                            <button
                                onClick={() => setIsEditBudgetOpen(true)}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sage-600 bg-sage-50 hover:bg-sage-100 border border-sage-200 rounded-lg transition-colors whitespace-nowrap"
                                title="Edit Budget Details"
                            >
                                <Edit2 size={14} />
                                Edit Config
                            </button>
                        )}
                        {permissions.canDelete && (
                            <button
                                onClick={handleDeleteBudget}
                                disabled={isDeletingBudget}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                                title="Delete Entire Budget"
                            >
                                <ShieldAlert size={14} />
                                {isDeletingBudget ? 'Deleting...' : 'Delete Budget'}
                            </button>
                        )}
                        <button
                            onClick={onClose}
                            className="text-sage-400 hover:text-sage-600 hover:bg-sage-100 p-2 rounded-full transition-colors shrink-0 ml-1"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Financial Summary */}
                <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-4 border-b border-sage-100 shrink-0">
                    <div className="col-span-2 md:col-span-1 border-r border-sage-100 pr-4">
                        <p className="text-xs font-semibold text-sage-500 uppercase tracking-widest mb-1">Total Limit</p>
                        <p className="text-2xl font-bold text-sage-900">
                            ₱{budget.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="border-r md:border-r-0 border-sage-100 pr-4 md:pr-0 md:pl-4">
                        <p className="text-xs font-semibold text-sage-500 uppercase tracking-widest mb-1">Used</p>
                        <p className="text-xl font-bold text-orange-600">
                            ₱{totalUsed.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="md:border-l border-sage-100 md:pl-4">
                        <p className="text-xs font-semibold text-sage-500 uppercase tracking-widest mb-1">
                            {budget.isClosed ? 'Saved Surplus' : 'Remaining'}
                        </p>
                        <p className={`text-xl font-bold ${budget.isClosed ? 'text-amber-600' : isExhausted ? 'text-red-600' : 'text-emerald-600'}`}>
                            ₱{(budget.isClosed && budget.surplus !== undefined ? budget.surplus : remaining).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                    </div>

                    <div className="col-span-2 md:col-span-3 mt-4">
                        <div className="flex items-center justify-between text-xs text-sage-500 mb-2">
                            <span>{Math.min(100, Math.round(usagePercentage))}% Used</span>
                            {!isExhausted && <span>{Math.max(0, Math.round(100 - usagePercentage))}% Remaining</span>}
                        </div>
                        <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden border border-gray-200/50 shadow-inner">
                            <div
                                className={`h-full transition-all duration-500 ${isExhausted ? 'bg-red-500' : usagePercentage > 85 ? 'bg-orange-500' : usagePercentage > 60 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                                style={{ width: `${Math.min(100, usagePercentage)}%` }}
                            />
                        </div>
                    </div>
                </div>

                {/* Usages Section */}
                <div className="flex-1 overflow-y-auto w-full">
                    {/* Add Usage Form (Expandable) */}
                    {permissions.canEdit && !budget.isClosed && (
                        <div className="p-6 border-b border-sage-100 bg-sage-50/30">
                            {!isAddingUsage ? (
                                <button
                                    onClick={() => setIsAddingUsage(true)}
                                    className="w-full py-3 px-4 border-2 border-dashed border-sage-300 rounded-xl text-sage-600 font-medium hover:bg-sage-50 hover:border-sage-400 transition-all flex items-center justify-center gap-2"
                                >
                                    <Plus size={18} />
                                    Record New Usage
                                </button>
                            ) : (
                                <form onSubmit={handleAddUsage} className="bg-white p-5 rounded-xl border border-sage-200 shadow-sm animate-in slide-in-from-top-4 duration-300">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="font-bold text-sage-800">New Record</h3>
                                        <button type="button" onClick={() => setIsAddingUsage(false)} className="text-sage-400 hover:text-sage-600 p-1">
                                            <X size={16} />
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-sage-700 mb-1">Description</label>
                                            <input
                                                type="text"
                                                required
                                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-sage-500 focus:border-transparent text-sm"
                                                placeholder="What was this for?"
                                                value={formData.description}
                                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-sage-700 mb-1">Amount (₱)</label>
                                            <input
                                                type="number"
                                                required
                                                min="1"
                                                step="0.01"
                                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-sage-500 focus:border-transparent text-sm"
                                                placeholder="0.00"
                                                value={formData.amount}
                                                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-sage-700 mb-1">Date</label>
                                            <input
                                                type="date"
                                                required
                                                className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:ring-2 focus:ring-sage-500 focus:border-transparent text-sm"
                                                value={formData.usageDate}
                                                onChange={(e) => setFormData({ ...formData, usageDate: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setIsAddingUsage(false)}
                                            className="px-4 py-2 text-sm text-sage-600 bg-sage-50 hover:bg-sage-100 rounded-lg font-medium transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="px-4 py-2 text-sm bg-sage-600 text-white rounded-lg hover:bg-sage-700 font-medium transition-all shadow-sm disabled:opacity-50 min-w-[100px]"
                                        >
                                            {isSubmitting ? 'Saving...' : 'Save Usage'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}

                    {/* Usages List */}
                    <div className="p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-sage-900 flex items-center gap-2">
                                Usage History
                                <span className="text-xs px-2 py-0.5 bg-sage-100 text-sage-600 rounded-full font-medium">
                                    {relatedUsages.length}
                                </span>
                            </h3>
                            {relatedUsages.length > 0 && (
                                <button
                                    onClick={handleDownloadExcel}
                                    disabled={isGeneratingExcel}
                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-sage-600 bg-sage-50 hover:bg-sage-100 border border-sage-200 rounded-lg transition-colors disabled:opacity-50"
                                    title="Download Excel"
                                >
                                    {isGeneratingExcel ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                                    Excel
                                </button>
                            )}
                        </div>

                        {relatedUsages.length > 0 ? (
                            <div className="space-y-3">
                                {relatedUsages.map((usage) => (
                                    <div key={usage.id} className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl bg-white border border-sage-100 shadow-sm hover:shadow-md transition-shadow group gap-3 md:gap-0">
                                        {editingUsageId === usage.id ? (
                                            <div className="w-full flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                                                <div className="w-full md:flex-1">
                                                    <label className="text-[10px] font-medium text-sage-500 uppercase tracking-wider md:hidden mb-1 block">Description</label>
                                                    <input
                                                        type="text"
                                                        className="w-full px-3 py-2 md:py-1.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-sage-500 text-sm"
                                                        value={editUsageData.description}
                                                        onChange={e => setEditUsageData({ ...editUsageData, description: e.target.value })}
                                                        placeholder="Description"
                                                    />
                                                </div>
                                                <div className="flex gap-3 w-full md:w-auto flex-col sm:flex-row">
                                                    <div className="flex-1 sm:w-1/2 md:w-32">
                                                        <label className="text-[10px] font-medium text-sage-500 uppercase tracking-wider md:hidden mb-1 block">Amount</label>
                                                        <input
                                                            type="number"
                                                            className="w-full px-3 py-2 md:py-1.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-sage-500 text-sm"
                                                            value={editUsageData.amount}
                                                            onChange={e => setEditUsageData({ ...editUsageData, amount: e.target.value })}
                                                            placeholder="Amount"
                                                        />
                                                    </div>
                                                    <div className="flex-1 sm:w-1/2 md:w-40">
                                                        <label className="text-[10px] font-medium text-sage-500 uppercase tracking-wider md:hidden mb-1 block">Date</label>
                                                        <input
                                                            type="date"
                                                            className="w-full px-3 py-2 md:py-1.5 rounded-lg border border-gray-200 focus:ring-2 focus:ring-sage-500 text-sm"
                                                            value={editUsageData.usageDate}
                                                            onChange={e => setEditUsageData({ ...editUsageData, usageDate: e.target.value })}
                                                        />
                                                    </div>
                                                </div>
                                                <div className="flex gap-2 w-full md:w-auto pt-2 md:pt-0 mt-1 md:mt-0">
                                                    <button onClick={() => setEditingUsageId(null)} className="flex-1 md:flex-none px-3 py-2 md:py-1.5 text-sm text-sage-600 bg-sage-50 hover:bg-sage-100 rounded-lg whitespace-nowrap justify-center flex items-center transition-colors">Cancel</button>
                                                    <button onClick={() => handleUpdateUsage(usage.id)} disabled={isSubmitting} className="flex-1 md:flex-none px-3 py-2 md:py-1.5 text-sm bg-sage-600 text-white rounded-lg hover:bg-sage-700 whitespace-nowrap flex items-center justify-center gap-1 transition-colors"><Save size={14} /> Save</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div>
                                                    <h4 className="font-semibold text-sage-900 text-sm md:text-base">
                                                        {usage.description}
                                                    </h4>
                                                    <div className="text-xs text-sage-500 mt-1 flex items-center gap-1.5 flex-wrap">
                                                        <Calendar size={12} />
                                                        {new Date(usage.usageDate).toLocaleDateString()}
                                                    </div>
                                                </div>
                                                <div className="flex justify-between md:justify-end items-center gap-4 w-full md:w-auto">
                                                    <span className="font-bold text-sage-900">
                                                        - ₱{usage.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </span>
                                                    {!budget.isClosed && permissions.canEdit && (
                                                        <div className="flex gap-1 md:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity">
                                                            <button
                                                                onClick={() => {
                                                                    setEditingUsageId(usage.id);
                                                                    setEditUsageData({
                                                                        description: usage.description,
                                                                        amount: usage.amount.toString(),
                                                                        usageDate: usage.usageDate
                                                                    });
                                                                }}
                                                                className="p-1.5 text-sage-400 hover:text-sage-600 hover:bg-sage-50 rounded-md transition-colors"
                                                                title="Edit Record"
                                                            >
                                                                <Edit2 size={16} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteUsage(usage.id)}
                                                                disabled={deleteId === usage.id}
                                                                className="p-1.5 text-sage-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                                                title="Delete Record"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-12 px-4 bg-gray-50/50 rounded-2xl border border-dashed border-sage-200">
                                <Wallet2 className="mx-auto text-sage-300 mb-3" size={32} />
                                <p className="text-sage-600 font-medium">No usages recorded yet</p>
                                <p className="text-sage-500 text-sm mt-1">Add a record to start tracking.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            {isEditBudgetOpen && (
                <EditBudgetModal
                    isOpen={isEditBudgetOpen}
                    onClose={() => setIsEditBudgetOpen(false)}
                    budget={budget}
                />
            )}

            {/* Custom Close Confirmation Modal */}
            {showCloseConfirm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="flex gap-4">
                            <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                                <CheckCircle2 className="text-amber-600" size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 mb-1">Close Budget?</h3>
                                <p className="text-sm text-gray-500 leading-relaxed">
                                    The remaining balance of <span className="font-bold text-gray-900">₱{remaining.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span> will be saved exactly as it is as your surplus.
                                </p>
                                <p className="text-sm text-gray-500 leading-relaxed mt-2 p-2 bg-amber-50 rounded-lg border border-amber-100 italic">
                                    Note: Once closed, you won't be able to log or edit any more usage records for this budget.
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100">
                            <button
                                onClick={() => setShowCloseConfirm(false)}
                                disabled={isClosingBudget}
                                className="px-4 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmCloseBudget}
                                disabled={isClosingBudget}
                                className="px-5 py-2.5 text-sm font-bold text-white bg-amber-500 hover:bg-amber-600 rounded-xl transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
                            >
                                {isClosingBudget ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Closing...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={16} />
                                        Confirm Close
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom Delete Confirmation Modal */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
                    <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="flex gap-4">
                            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                                <ShieldAlert className="text-red-600" size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-gray-900 mb-1">Delete Budget?</h3>
                                <p className="text-sm text-gray-500 leading-relaxed">
                                    Are you EXTREMELY sure you want to delete <span className="font-bold text-gray-900">'{budget.name}'</span>?
                                </p>
                                <p className="text-sm text-gray-500 leading-relaxed mt-2 p-3 bg-red-50 rounded-lg border border-red-100 text-red-800 font-medium">
                                    This will instantly delete this budget AND all {relatedUsages.length} usage records permanently. This action CANNOT be undone.
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-100">
                            <button
                                onClick={() => setShowDeleteConfirm(false)}
                                disabled={isDeletingBudget}
                                className="px-4 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDeleteBudget}
                                disabled={isDeletingBudget}
                                className="px-5 py-2.5 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
                            >
                                {isDeletingBudget ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Deleting...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={16} />
                                        Delete Permanently
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
