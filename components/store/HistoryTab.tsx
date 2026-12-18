import React, { useState, useMemo } from 'react';
import { Search, Calendar, Edit2, Trash2 } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StorePurchase } from '../../types';
import EditPurchaseModal from './EditPurchaseModal';
import DeleteConfirmationModal from '@/components/modals/DeleteConfirmationModal';
import { PaginationControls } from '../summaries/SummaryComponents';

const HistoryTab: React.FC = () => {
    const { storePurchases, services, storeItems, permissions, employees } = useFarmData();
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
    const [editingPurchase, setEditingPurchase] = useState<StorePurchase | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Delete Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [purchaseToDelete, setPurchaseToDelete] = useState<StorePurchase | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [entriesPerPage, setEntriesPerPage] = useState(10);

    React.useEffect(() => {
        setCurrentPage(1);
    }, [search, statusFilter]);

    const canManage = permissions.canEdit || permissions.role === 'store_owner';

    const filteredPurchases = useMemo(() => {
        const q = search.trim().toLowerCase();
        return storePurchases.filter(p => {
            if (statusFilter === 'unpaid' && p.isPaid) return false;
            if (statusFilter === 'paid' && !p.isPaid) return false;
            if (!q) return true;
            return (
                p.employeeName.toLowerCase().includes(q) ||
                p.items.some(i => i.name.toLowerCase().includes(q))
            );
        });
    }, [storePurchases, search, statusFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredPurchases.length / entriesPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const indexOfFirstItem = (safePage - 1) * entriesPerPage;
    const indexOfLastItem = safePage * entriesPerPage;
    const currentItems = filteredPurchases.slice(indexOfFirstItem, indexOfLastItem);

    const confirmDelete = (purchase: StorePurchase) => {
        setPurchaseToDelete(purchase);
        setDeleteModalOpen(true);
    };

    const handleDelete = async () => {
        if (!purchaseToDelete) return;
        setIsDeleting(true);

        try {
            // 1. Restore Stock (grouped by itemId so box + piece lines combine accurately)
            const restoreMap = new Map<string, number>();
            purchaseToDelete.items.forEach(item => {
                const amount = item.stockDeducted ?? item.quantity;
                restoreMap.set(item.itemId, (restoreMap.get(item.itemId) || 0) + amount);
            });

            await Promise.all(
                Array.from(restoreMap.entries()).map(([itemId, restoreAmount]) => {
                    const currentItem = storeItems.find(i => i.id === itemId);
                    if (currentItem && typeof currentItem.stock === 'number') {
                        const updatedStock = Number((currentItem.stock + restoreAmount).toFixed(4));
                        return services.storeItems.update(itemId, { stock: updatedStock });
                    }
                    return Promise.resolve();
                })
            );

            // 2. Delete Purchase Record
            await services.storePurchases.delete(purchaseToDelete.id);
            setDeleteModalOpen(false);
            setPurchaseToDelete(null);
        } catch (error) {
            console.error("Failed to delete purchase", error);
            alert("Failed to delete purchase.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleSaveEdit = async (id: string, updates: Partial<StorePurchase>) => {
        setIsSaving(true);
        try {
            await services.storePurchases.update(id, updates);
            setEditingPurchase(null);
        } catch (error) {
            console.error("Failed to update purchase", error);
            alert("Failed to update purchase.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* Search & Status Filter Strip */}
            <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="inline-flex bg-sage-100/70 p-1 rounded-xl border border-sage-200/50 self-start">
                    {(
                        [
                            { id: 'all', label: 'All' },
                            { id: 'unpaid', label: 'Unpaid' },
                            { id: 'paid', label: 'Paid' },
                        ] as const
                    ).map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setStatusFilter(tab.id)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                                statusFilter === tab.id
                                    ? 'bg-white text-sage-900 shadow-sm'
                                    : 'text-sage-500 hover:text-sage-800'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" size={15} />
                    <input
                        type="text"
                        placeholder="Search customer or item..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-sage-200/80 bg-sage-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all text-sage-800 placeholder-sage-400"
                    />
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[680px]">
                        <thead>
                            <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold uppercase tracking-wider text-sage-500">
                                <th className="px-6 py-3.5">Date</th>
                                <th className="px-6 py-3.5">Customer</th>
                                <th className="px-6 py-3.5">Items</th>
                                <th className="px-6 py-3.5 text-center">Status</th>
                                <th className="px-6 py-3.5 text-right">Total</th>
                                {canManage && <th className="px-6 py-3.5 text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-sage-100/80">
                            {currentItems.length === 0 ? (
                                <tr>
                                    <td colSpan={canManage ? 6 : 5} className="px-6 py-12 text-center text-sm text-sage-400">
                                        No purchase history found.
                                    </td>
                                </tr>
                            ) : (
                                currentItems.map(purchase => (
                                    <tr key={purchase.id} className="hover:bg-sage-50/50 transition-colors">
                                        <td className="px-6 py-3.5 text-xs text-sage-600 whitespace-nowrap tabular-nums">
                                            <div className="flex items-center gap-1.5">
                                                <Calendar size={13} className="text-sage-400" />
                                                <span>{new Date(purchase.date).toLocaleDateString()}</span>
                                                <span className="text-sage-400">
                                                    {new Date(purchase.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-3.5 text-sm font-semibold text-sage-900">
                                            {purchase.employeeName}
                                        </td>
                                        <td className="px-6 py-3.5 text-xs text-sage-600">
                                            <div className="flex flex-col gap-0.5">
                                                {purchase.items.map((item, idx) => (
                                                    <span key={idx}>
                                                        <span className="font-semibold text-sage-800">{item.quantity}x</span> {item.name}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="px-6 py-3.5 text-center">
                                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                purchase.isPaid
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : 'bg-rose-50 text-rose-600'
                                            }`}>
                                                {purchase.isPaid ? 'Paid' : 'Unpaid'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3.5 text-right font-mono text-sm font-semibold text-sage-900 tabular-nums">
                                            ₱{purchase.totalAmount.toFixed(2)}
                                        </td>
                                        {canManage && (
                                            <td className="px-6 py-3.5 text-right">
                                                <div className="inline-flex items-center justify-end gap-1">
                                                    <button
                                                        onClick={() => setEditingPurchase(purchase)}
                                                        className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                                                        title="Edit Purchase"
                                                    >
                                                        <Edit2 size={15} />
                                                    </button>
                                                    <button
                                                        onClick={() => confirmDelete(purchase)}
                                                        className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                        title="Delete Purchase (Restores Stock)"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <PaginationControls
                    totalItems={filteredPurchases.length}
                    totalPages={filteredPurchases.length > 0 ? totalPages : 0}
                    indexOfFirstItem={indexOfFirstItem}
                    indexOfLastItem={indexOfLastItem}
                    currentPage={safePage}
                    setCurrentPage={setCurrentPage}
                    entriesPerPage={entriesPerPage}
                    setEntriesPerPage={setEntriesPerPage}
                />
            </div>

            <EditPurchaseModal
                isOpen={!!editingPurchase}
                onClose={() => setEditingPurchase(null)}
                purchase={editingPurchase}
                onSave={handleSaveEdit}
                employees={employees}
                isLoading={isSaving}
            />

            <DeleteConfirmationModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                onConfirm={handleDelete}
                title="Delete Purchase Record"
                message={`Are you sure you want to delete this purchase by ${purchaseToDelete?.employeeName}? This will automatically restore the item stock.`}
                isLoading={isDeleting}
            />
        </div>
    );
};

export default HistoryTab;
