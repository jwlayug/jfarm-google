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
                                            checked={filteredSummary.length > 0 && filteredSummary.length === selectedEmployeeIds.length}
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
                            <div className="flex flex-col items-end gap-1">
                                <div className="text-right shrink-0">
                                    <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Total Debt</div>
                                    <div className={`text-2xl font-black ${selectedSummaryData?.totalDebt && selectedSummaryData.totalDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                        ₱{selectedSummaryData?.totalDebt.toLocaleString()}
                                    </div>
                                </div>
                                <button
                                    onClick={() => setIsReceiptHistoryOpen(true)}
                                    className="text-xs flex items-center gap-1 text-sage-600 hover:text-sage-700 font-medium"
                                >
                                    <History size={14} /> Receipt History
                                </button>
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

                            {/* Unpaid Tab Actions */}
                            {historyFilter === 'unpaid' && filteredTransactions.length > 0 && (
                                <div className="flex items-center gap-2">
                                    <label className="flex items-center gap-2 text-xs font-medium text-gray-600 px-3 py-1.5 bg-gray-50 rounded-md cursor-pointer hover:bg-gray-100 transition-colors">
                                        <input
                                            type="checkbox"
                                            checked={filteredTransactions.length > 0 && selectedTxIds.length === filteredTransactions.length}
                                            onChange={toggleAllTxSelection}
                                            className="rounded border-gray-300 text-sage-600 focus:ring-sage-500"
                                        />
                                        Select All
                                    </label>

                                    {selectedTxIds.length > 0 && (
                                        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-md px-1 shadow-sm">
                                            <select
                                                value={paperSize}
                                                onChange={(e) => setPaperSize(e.target.value as '80mm' | '58mm')}
                                                className="text-xs border-none focus:ring-0 text-gray-600 font-medium py-1 pl-1 pr-6 bg-transparent"
                                            >
                                                <option value="80mm">80mm</option>
                                                <option value="58mm">58mm</option>
                                            </select>
                                            <button
                                                onClick={generateReceipt}
                                                className="px-3 py-1 text-sm font-bold text-gray-700 hover:text-sage-600 hover:bg-gray-50 rounded-md transition-colors flex items-center gap-2"
                                            >
                                                <FileText size={16} />
                                                Receipt
                                            </button>
                                        </div>
                                    )}

                                    <button
                                        onClick={handlePayAllClick}
                                        disabled={isUpdating}
                                        className="px-4 py-1.5 text-sm font-bold text-white bg-sage-600 hover:bg-sage-700 rounded-md shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        <CheckCircle2 size={16} />
                                        {selectedTxIds.length > 0 ? `Pay Selected (${selectedTxIds.length})` : 'Pay All'}
                                    </button>
                                </div>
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
                                {filteredTransactions.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map(tx => (
                                    <div
                                        key={tx.id}
                                        className={`bg-white p-4 rounded-xl border shadow-sm transition-all flex flex-col sm:flex-row sm:items-center gap-4
                                            ${!tx.isPaid ? 'border-red-100 shadow-red-100/50' : 'border-gray-100 opacity-75 hover:opacity-100'}
                                            ${selectedTxIds.includes(tx.id) ? 'ring-2 ring-sage-400 bg-sage-50/30' : ''}
                                        `}
                                    >
                                        {historyFilter === 'unpaid' && (
                                            <div className="shrink-0">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedTxIds.includes(tx.id)}
                                                    onChange={() => toggleTxSelection(tx.id)}
                                                    className="w-4 h-4 rounded border-gray-300 text-sage-600 focus:ring-sage-500"
                                                />
                                            </div>
                                        )}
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

                                {/* Pagination Controls */}
                                {filteredTransactions.length > ITEMS_PER_PAGE && (
                                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                                        <div className="text-sm text-gray-400">
                                            Showing <span className="font-medium text-gray-700">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium text-gray-700">{Math.min(currentPage * ITEMS_PER_PAGE, filteredTransactions.length)}</span> of <span className="font-medium text-gray-700">{filteredTransactions.length}</span> results
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                                disabled={currentPage === 1}
                                                className="p-1 rounded-md hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                            >
                                                <ChevronLeft size={20} className="text-gray-500" />
                                            </button>
                                            <span className="text-sm font-medium text-gray-600">
                                                Page {currentPage} of {Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE)}
                                            </span>
                                            <button
                                                onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE), p + 1))}
                                                disabled={currentPage === Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE)}
                                                className="p-1 rounded-md hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                            >
                                                <ChevronRight size={20} className="text-gray-500" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div >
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
