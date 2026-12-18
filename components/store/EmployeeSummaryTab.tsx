import React, { useMemo, useState, useEffect } from 'react';
import { Search, User, CheckCircle2, AlertCircle, ChevronRight, Clock, DollarSign, Briefcase, Star, Users, FileText, History, ChevronLeft } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StorePurchase, StoreReceipt } from '../../types';
import ConfirmationModal from '../modals/ConfirmationModal';
import ReceiptHistoryModal from '../modals/ReceiptHistoryModal';
import { jsPDF } from 'jspdf';

interface EmployeeSummary {
    employeeId: string;
    employeeName: string;
    totalSpent: number;
    totalDebt: number; // Only unpaid
    totalPaid: number; // Only paid
    type: 'employee' | 'owner' | 'work' | 'other';
}

const EmployeeSummaryTab: React.FC = () => {
    const { storePurchases, employees, services, storeReceipts } = useFarmData();
    const [search, setSearch] = useState('');
    const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);

    // Selection for Unpaid Transactions (Debts)
    const [selectedTxIds, setSelectedTxIds] = useState<string[]>([]);

    const [isUpdating, setIsUpdating] = useState(false);
    const [historyFilter, setHistoryFilter] = useState<'unpaid' | 'paid'>('unpaid');
    const [isPayAllModalOpen, setIsPayAllModalOpen] = useState(false);
    const [isReceiptHistoryOpen, setIsReceiptHistoryOpen] = useState(false);
    const [receiptToDelete, setReceiptToDelete] = useState<string | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [paperSize, setPaperSize] = useState<'80mm' | '58mm'>('58mm');
    const ITEMS_PER_PAGE = 6;

    // Reset pagination when filter or selection changes
    useEffect(() => {
        setCurrentPage(1);
    }, [historyFilter, selectedEmployeeIds, search]);

    // Clear tx selection when filter changes
    useEffect(() => {
        setSelectedTxIds([]);
    }, [historyFilter, selectedEmployeeIds]);

    // Filter active employees
    const activeEmployees = useMemo(() => employees.filter(e => e.type !== 'resign'), [employees]);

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

        return Array.from(acc.values()).sort((a, b) => b.totalDebt - a.totalDebt || a.employeeName.localeCompare(b.employeeName));
    }, [storePurchases, activeEmployees]);

    const filteredSummary = useMemo(() =>
        summary.filter(s => s.employeeName.toLowerCase().includes(search.toLowerCase())),
        [summary, search]);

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

    const filteredTransactions = useMemo(() => {
        return employeeTransactions.filter(tx => historyFilter === 'unpaid' ? !tx.isPaid : tx.isPaid);
    }, [employeeTransactions, historyFilter]);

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

    // Pay All / Pay Selected Logic
    const handlePayAllClick = () => {
        setIsPayAllModalOpen(true);
    };

    const confirmPayAll = async () => {
        setIsUpdating(true);
        try {
            // If selection exists, pay ONLY selected. Else, pay ALL filtered (unpaid).
            const txsToPay = selectedTxIds.length > 0
                ? filteredTransactions.filter(tx => selectedTxIds.includes(tx.id))
                : filteredTransactions;

            await Promise.all(txsToPay.map(tx =>
                services.storePurchases.update(tx.id, { isPaid: true })
            ));

            // Clear selection after payment
            setSelectedTxIds([]);
            setIsPayAllModalOpen(false);
        } catch (error) {
            console.error("Failed to batch update", error);
            alert("Failed to pay transactions");
        } finally {
            setIsUpdating(false);
        }
    };

    // Receipt Generation Logic (For Unpaid/Selected Items)
    const generateReceipt = async () => {
        if (selectedTxIds.length === 0) return;

        const selectedTx = filteredTransactions.filter(tx => selectedTxIds.includes(tx.id));

        // Calculate estimated height
        let estimatedHeight = 50;
        selectedTx.forEach(tx => {
            estimatedHeight += 15;
            estimatedHeight += tx.items.length * 6;
        });

        // Initialize for Thermal Printer
        // 58mm: 58mm width, 3mm margin (Safe ~52mm)
        // 80mm: 80mm width. Standard printable is ~72mm.
        // User reports content too far left at 2mm. Moving Right.
        // Try: Left 6mm, Right limit 70mm, Center 38mm.

        const isSmall = paperSize === '58mm';
        const docWidth = isSmall ? 58 : 80;

        const startX = isSmall ? 3 : 6;
        const endX = isSmall ? (58 - 3) : 70;
        const centerX = isSmall ? (58 / 2) : 38;

        const doc = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: [docWidth, estimatedHeight]
        });

        let y = 10;

        // Helper for centered text
        const centerText = (text: string, yPos: number, size = 10, bold = false) => {
            doc.setFontSize(size);
            doc.setFont("helvetica", bold ? "bold" : "normal");
            doc.text(text, centerX, yPos, { align: 'center' });
        };

        // Header
        centerText("JFARM STORE", y, 14, true);
        y += 6;
        centerText("Payment Receipt", y, 10);
        y += 6;

        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text(`Date: ${new Date().toLocaleDateString()}`, startX, y);
        doc.text(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), endX, y, { align: 'right' });
        y += 4;

        // Divider
        doc.setLineWidth(0.1);
        doc.line(startX, y, endX, y);
        y += 5;

        // Content
        selectedTx.forEach((tx) => {
            doc.setFontSize(9);
            doc.setFont("helvetica", "bold");
            doc.text(tx.employeeName, startX, y);

            const dateStr = new Date(tx.date).toLocaleDateString();
            doc.setFontSize(8);
            doc.setFont("helvetica", "normal");
            doc.text(dateStr, endX, y, { align: 'right' });
            y += 4;

            doc.setFontSize(9);
            tx.items.forEach(item => {
                const itemTotal = item.priceAtPurchase * item.quantity;
                doc.setFont("helvetica", "normal");

                let itemText = `${item.quantity}x ${item.name}`;
                if (item.quantity > 1) {
                    itemText += ` (${item.priceAtPurchase})`;
                }

                doc.text(itemText, startX, y);
                doc.text(`P${itemTotal.toLocaleString()}`, endX, y, { align: 'right' });
                y += 4;
            });

            // Subtotal for this transaction
            if (selectedTx.length > 1) {
                y += 1;
                doc.setFontSize(8);
                doc.setFont("helvetica", "bold");
                doc.text(`Sub: P${tx.totalAmount.toLocaleString()}`, endX, y, { align: 'right' });
                y += 4;
            } else {
                y += 2;
            }

            // Dashed separator
            (doc as any).setLineDash([1, 1], 0);
            doc.line(startX, y + 2, endX, y + 2);
            (doc as any).setLineDash([], 0);
            y += 6;
        });

        // Total
        y += 2;
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.text("GRAND TOTAL", startX, y);
        const total = selectedTx.reduce((sum, tx) => sum + tx.totalAmount, 0);
        doc.text(`P${total.toLocaleString()}`, endX, y, { align: 'right' });
        y += 8;

        centerText("Thank you!", y, 9, false);

        // Save PDF
        const dateISO = new Date().toISOString();
        doc.save(`Receipt-${dateISO.split('T')[0]}.pdf`);

        // Record Receipt History
        try {
            const receipt: Omit<StoreReceipt, 'id'> = {
                receiptNumber: `RCPT-${Date.now()}`,
                date: dateISO,
                employeeIds: [...new Set(selectedTx.map(tx => tx.employeeId))],
                employeeNames: [...new Set(selectedTx.map(tx => tx.employeeName))],
                totalAmount: total,
                transactionIds: selectedTx.map(tx => tx.id),
                itemsSnapshot: selectedTx.flatMap(tx => tx.items.map(i => ({
                    name: i.name,
                    quantity: i.quantity,
                    amount: i.priceAtPurchase * i.quantity // Approximating amount per line item
                }))),
                createdAt: dateISO
            };
            await services.storeReceipts.add(receipt);
        } catch (error) {
            console.error("Failed to save receipt history", error);
        }
    };


    const handleDeleteReceipt = (id: string) => {
        setReceiptToDelete(id);
    };

    const confirmDeleteReceipt = async () => {
        if (!receiptToDelete) return;
        setIsUpdating(true);
        try {
            await services.storeReceipts.delete(receiptToDelete);
            setReceiptToDelete(null);
        } catch (error) {
            console.error("Failed to delete receipt", error);
            alert("Failed to delete receipt");
        } finally {
            setIsUpdating(false);
        }
    };

    const toggleTxSelection = (id: string) => {
        setSelectedTxIds(prev =>
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
    };

    const toggleAllTxSelection = () => {
        if (selectedTxIds.length === filteredTransactions.length) {
            setSelectedTxIds([]);
        } else {
            setSelectedTxIds(filteredTransactions.map(tx => tx.id));
        }
    };

    // Employee Selection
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
        <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-200px)] min-h-[540px] gap-5">
            {/* Left: Summary List */}
            <div className={`${selectedEmployeeIds.length > 0 ? 'hidden lg:flex' : 'flex'} flex-col flex-1 min-w-0 bg-white rounded-2xl border border-sage-200/70 overflow-hidden`}>
                <div className="p-4 border-b border-sage-100 bg-sage-50/40 flex flex-col gap-3 sticky top-0 z-10">
                    <div className="flex items-center justify-between">
                        <h2 className="font-bold text-sm text-sage-900">Employee Accounts</h2>
                        {selectedEmployeeIds.length > 0 && (
                            <button
                                onClick={clearSelection}
                                className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                            >
                                Clear ({selectedEmployeeIds.length})
                            </button>
                        )}
                    </div>
                    <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" size={15} />
                        <input
                            type="text"
                            placeholder="Filter employees..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-sage-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {filteredSummary.length === 0 ? (
                        <div className="p-10 text-center text-sm text-sage-400">No employees found.</div>
                    ) : (
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-sage-50/70 text-[11px] uppercase tracking-wider text-sage-500 font-semibold sticky top-0 border-b border-sage-100">
                                <tr>
                                    <th className="px-4 py-3 w-10">
                                        <input
                                            type="checkbox"
                                            className="rounded border-sage-300 text-sage-700 focus:ring-sage-500"
                                            checked={filteredSummary.length > 0 && filteredSummary.length === selectedEmployeeIds.length}
                                            onChange={(e) => e.target.checked ? selectAllFiltered() : clearSelection()}
                                        />
                                    </th>
                                    <th className="px-4 py-3">Account</th>
                                    <th className="px-4 py-3 text-right">Unpaid</th>
                                    <th className="px-4 py-3 text-right hidden sm:table-cell">Paid</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-sage-100/80">
                                {filteredSummary.map(emp => {
                                    const isSelected = selectedEmployeeIds.includes(emp.employeeId);
                                    return (
                                        <tr
                                            key={emp.employeeId}
                                            onClick={() => toggleSelection(emp.employeeId)}
                                            className={`cursor-pointer transition-colors ${
                                                isSelected ? 'bg-sage-50' : 'hover:bg-sage-50/40'
                                            }`}
                                        >
                                            <td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleSelection(emp.employeeId)}
                                                    className="rounded border-sage-300 text-sage-700 focus:ring-sage-500"
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                                        emp.totalDebt > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'
                                                    }`}>
                                                        {emp.type === 'work' ? <Briefcase size={14} /> :
                                                            emp.type === 'owner' ? <Star size={14} /> :
                                                                emp.type === 'other' ? <Users size={14} /> :
                                                                    emp.employeeName.charAt(0)}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-semibold text-sm text-sage-900 truncate">{emp.employeeName}</div>
                                                        <div className="text-[11px] text-sage-400 sm:hidden tabular-nums">
                                                            Paid: ₱{emp.totalPaid.toLocaleString()}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right tabular-nums">
                                                {emp.totalDebt > 0 ? (
                                                    <span className="inline-flex font-mono font-semibold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full text-xs">
                                                        ₱{emp.totalDebt.toLocaleString()}
                                                    </span>
                                                ) : (
                                                    <span className="text-sage-300 text-xs">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-sage-500 font-medium hidden sm:table-cell tabular-nums">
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
                <div className="flex-1 bg-white rounded-2xl border border-sage-200/70 flex flex-col min-w-0 overflow-hidden">
                    <div className="p-5 border-b border-sage-100 bg-sage-50/40 flex flex-col gap-4">
                        <div className="flex items-start justify-between w-full gap-4">
                            <div className="min-w-0">
                                <button
                                    onClick={clearSelection}
                                    className="lg:hidden text-xs text-sage-600 font-semibold mb-2 flex items-center gap-1"
                                >
                                    ← Back to List
                                </button>
                                <h2 className="text-lg font-bold text-sage-900 flex items-center gap-2 truncate">
                                    {selectedSummaryData?.count === 1 ? (
                                        <>
                                            {selectedSummaryData.items[0].type === 'work' ? <Briefcase size={18} className="text-sage-500 shrink-0" /> :
                                                selectedSummaryData.items[0].type === 'owner' ? <Star size={18} className="text-sage-500 shrink-0" /> :
                                                    selectedSummaryData.items[0].type === 'other' ? <Users size={18} className="text-sage-500 shrink-0" /> :
                                                        <User size={18} className="text-sage-500 shrink-0" />}
                                            <span className="truncate">{selectedSummaryData.items[0].employeeName}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Users size={18} className="text-sage-500 shrink-0" />
                                            <span>{selectedSummaryData?.count} Employees Selected</span>
                                        </>
                                    )}
                                </h2>
                                <p className="text-xs text-sage-500 mt-0.5 truncate">
                                    {selectedSummaryData?.count === 1
                                        ? 'Transaction History'
                                        : `Combined: ${selectedSummaryData?.names}`}
                                </p>
                            </div>
                            <div className="flex flex-col items-end gap-1 shrink-0">
                                <div className="text-right">
                                    <div className="text-[10px] text-sage-400 uppercase font-semibold tracking-wider">Total Debt</div>
                                    <div className={`text-xl font-bold tabular-nums ${selectedSummaryData?.totalDebt && selectedSummaryData.totalDebt > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                                        ₱{selectedSummaryData?.totalDebt.toLocaleString()}
                                    </div>
                                </div>
                                <button
                                    onClick={() => setIsReceiptHistoryOpen(true)}
                                    className="text-xs inline-flex items-center gap-1 text-sage-600 hover:text-sage-800 font-medium"
                                >
                                    <History size={13} /> Receipt History
                                </button>
                            </div>
                        </div>

                        {/* Tabs & Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <div className="inline-flex bg-sage-100/70 p-1 rounded-xl border border-sage-200/50">
                                <button
                                    onClick={() => setHistoryFilter('unpaid')}
                                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                                        historyFilter === 'unpaid'
                                            ? 'bg-white text-rose-700 shadow-sm'
                                            : 'text-sage-500 hover:text-sage-800'
                                    }`}
                                >
                                    <AlertCircle size={13} />
                                    Unpaid
                                </button>
                                <button
                                    onClick={() => setHistoryFilter('paid')}
                                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                                        historyFilter === 'paid'
                                            ? 'bg-white text-emerald-700 shadow-sm'
                                            : 'text-sage-500 hover:text-sage-800'
                                    }`}
                                >
                                    <CheckCircle2 size={13} />
                                    Paid
                                </button>
                            </div>

                            {historyFilter === 'unpaid' && filteredTransactions.length > 0 && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <label className="flex items-center gap-1.5 text-xs font-medium text-sage-600 px-2.5 py-1.5 bg-white border border-sage-200/80 rounded-xl cursor-pointer hover:bg-sage-50 transition-colors">
                                        <input
                                            type="checkbox"
                                            checked={filteredTransactions.length > 0 && selectedTxIds.length === filteredTransactions.length}
                                            onChange={toggleAllTxSelection}
                                            className="rounded border-sage-300 text-sage-700 focus:ring-sage-500"
                                        />
                                        Select All
                                    </label>

                                    {selectedTxIds.length > 0 && (
                                        <div className="flex items-center gap-1 bg-white border border-sage-200/80 rounded-xl px-1.5 py-0.5">
                                            <select
                                                value={paperSize}
                                                onChange={(e) => setPaperSize(e.target.value as '80mm' | '58mm')}
                                                className="text-xs border-none focus:ring-0 text-sage-700 font-medium py-1 pl-1 pr-4 bg-transparent"
                                            >
                                                <option value="80mm">80mm</option>
                                                <option value="58mm">58mm</option>
                                            </select>
                                            <button
                                                onClick={generateReceipt}
                                                className="px-2.5 py-1 text-xs font-semibold text-sage-700 hover:bg-sage-50 rounded-lg transition-colors flex items-center gap-1.5"
                                            >
                                                <FileText size={13} />
                                                Receipt
                                            </button>
                                        </div>
                                    )}

                                    <button
                                        onClick={handlePayAllClick}
                                        disabled={isUpdating}
                                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-sage-700 hover:bg-sage-800 rounded-xl transition-colors flex items-center gap-1.5 disabled:opacity-50"
                                    >
                                        <CheckCircle2 size={14} />
                                        {selectedTxIds.length > 0 ? `Pay Selected (${selectedTxIds.length})` : 'Pay All'}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 bg-sage-50/30">
                        {filteredTransactions.length === 0 ? (
                            <div className="text-center text-sage-400 py-12 flex flex-col items-center gap-2">
                                {historyFilter === 'unpaid' ? (
                                    <>
                                        <CheckCircle2 size={28} className="text-emerald-500 opacity-50" />
                                        <p className="text-sm">No unpaid debts.</p>
                                    </>
                                ) : (
                                    <>
                                        <Clock size={28} className="opacity-30" />
                                        <p className="text-sm">No paid transactions yet.</p>
                                    </>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {filteredTransactions.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map(tx => (
                                    <div
                                        key={tx.id}
                                        className={`bg-white p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center gap-3 ${
                                            !tx.isPaid ? 'border-rose-100' : 'border-sage-200/60 opacity-80 hover:opacity-100'
                                        } ${selectedTxIds.includes(tx.id) ? 'ring-2 ring-sage-400' : ''}`}
                                    >
                                        {historyFilter === 'unpaid' && (
                                            <div className="shrink-0">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedTxIds.includes(tx.id)}
                                                    onChange={() => toggleTxSelection(tx.id)}
                                                    className="w-4 h-4 rounded border-sage-300 text-sage-700 focus:ring-sage-500"
                                                />
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 text-[11px] text-sage-400 mb-1">
                                                {selectedEmployeeIds.length > 1 && (
                                                    <span className="font-semibold text-sage-700 bg-sage-100 px-1.5 py-0.5 rounded">
                                                        {tx.employeeName}
                                                    </span>
                                                )}
                                                <Clock size={11} />
                                                <span className="tabular-nums">
                                                    {new Date(tx.date).toLocaleDateString()} · {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            <div className="font-medium text-xs text-sage-800 line-clamp-2">
                                                {tx.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                                            </div>
                                            <div className="text-sm font-bold text-sage-900 mt-1 font-mono tabular-nums">
                                                ₱{tx.totalAmount.toFixed(2)}
                                            </div>
                                        </div>

                                        <div className="shrink-0 flex items-center justify-end sm:flex-col gap-2">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                tx.isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                                            }`}>
                                                {tx.isPaid ? 'Paid' : 'Unpaid'}
                                            </span>

                                            <label className="flex items-center gap-1.5 cursor-pointer select-none text-xs font-medium text-sage-500 hover:text-sage-800">
                                                <input
                                                    type="checkbox"
                                                    checked={tx.isPaid || false}
                                                    onChange={() => togglePaymentStatus(tx)}
                                                    disabled={isUpdating}
                                                    className="w-3.5 h-3.5 text-sage-700 rounded focus:ring-sage-500 border-sage-300"
                                                />
                                                {tx.isPaid ? 'Mark Unpaid' : 'Mark Paid'}
                                            </label>
                                        </div>
                                    </div>
                                ))}

                                {filteredTransactions.length > ITEMS_PER_PAGE && (
                                    <div className="flex items-center justify-between pt-3 text-xs text-sage-500">
                                        <span className="tabular-nums">
                                            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredTransactions.length)} of {filteredTransactions.length}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                                disabled={currentPage === 1}
                                                className="p-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-50 disabled:opacity-40 transition-colors"
                                            >
                                                <ChevronLeft size={15} />
                                            </button>
                                            <span className="px-2 tabular-nums">
                                                {currentPage} / {Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE)}
                                            </span>
                                            <button
                                                onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE), p + 1))}
                                                disabled={currentPage >= Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE)}
                                                className="p-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-50 disabled:opacity-40 transition-colors"
                                            >
                                                <ChevronRight size={15} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="hidden lg:flex flex-1 items-center justify-center bg-white rounded-2xl border border-dashed border-sage-200 text-sage-400 flex-col gap-2">
                    <User size={36} className="opacity-30" />
                    <p className="text-sm">Select an account to view details</p>
                </div>
            )}

            <ConfirmationModal
                isOpen={isPayAllModalOpen}
                onClose={() => setIsPayAllModalOpen(false)}
                onConfirm={confirmPayAll}
                title={selectedTxIds.length > 0 ? "Confirm Pay Selected" : "Confirm Pay All"}
                message={selectedTxIds.length > 0
                    ? `Mark ${selectedTxIds.length} selected transactions as PAID? Total: ₱${filteredTransactions.filter(tx => selectedTxIds.includes(tx.id)).reduce((acc, curr) => acc + curr.totalAmount, 0).toLocaleString()}`
                    : `Are you sure you want to mark ${filteredTransactions.length} transactions as PAID? Total: ₱${filteredTransactions.reduce((acc, curr) => acc + curr.totalAmount, 0).toLocaleString()}`
                }
                confirmLabel={selectedTxIds.length > 0 ? "Pay Selected" : "Pay All"}
                confirmStyle="success"
                isLoading={isUpdating}
            />

            <ConfirmationModal
                isOpen={!!receiptToDelete}
                onClose={() => setReceiptToDelete(null)}
                onConfirm={confirmDeleteReceipt}
                title="Delete Receipt History"
                message="Are you sure you want to delete this receipt record? This action cannot be undone."
                confirmLabel="Delete"
                confirmStyle="danger"
                isLoading={isUpdating}
            />

            <ReceiptHistoryModal
                isOpen={isReceiptHistoryOpen}
                onClose={() => setIsReceiptHistoryOpen(false)}
                receipts={storeReceipts || []}
                onDelete={handleDeleteReceipt}
            />
        </div >
    );
};


export default EmployeeSummaryTab;
