import React, { useState, useMemo } from 'react';
import { Search, Calendar, User, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StorePurchase } from '../../types';
import EditPurchaseModal from './EditPurchaseModal';
import DeleteConfirmationModal from '@/components/modals/DeleteConfirmationModal';

const HistoryTab: React.FC = () => {
    const { storePurchases, services, storeItems, permissions, employees } = useFarmData();
    const [search, setSearch] = useState('');
    const [editingPurchase, setEditingPurchase] = useState<StorePurchase | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Delete Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [purchaseToDelete, setPurchaseToDelete] = useState<StorePurchase | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    // Reset pagination on search
    React.useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    const filteredPurchases = useMemo(() =>
        storePurchases.filter(p =>
            p.employeeName.toLowerCase().includes(search.toLowerCase())
        ),
        [storePurchases, search]);

    const confirmDelete = (purchase: StorePurchase) => {
        setPurchaseToDelete(purchase);
        setDeleteModalOpen(true);
    };

    const handleDelete = async () => {
        if (!purchaseToDelete) return;
        setIsDeleting(true);

        try {
            // 1. Restore Stock
            await Promise.all(purchaseToDelete.items.map(item => {
                const currentItem = storeItems.find(i => i.id === item.itemId);
                if (currentItem && typeof currentItem.stock === 'number') {
                    return services.storeItems.update(item.itemId, {
                        stock: currentItem.stock + item.quantity
                    });
                }
                return Promise.resolve();
            }));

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
        <div className="space-y-6">
            <div className="flex items-center gap-4 max-w-sm">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Search by employee..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
                    />
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Date</th>
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Employee</th>
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Items</th>
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Total Amount</th>
                                {(permissions.canEdit || permissions.role === 'store_owner') && <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredPurchases.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                                        No purchase history found.
                                    </td>
                                </tr>
                            ) : (
                                filteredPurchases.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map(purchase => (
                                    <tr key={purchase.id} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="px-6 py-4 text-gray-600 text-sm whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <Calendar size={14} className="text-gray-400" />
                                                {new Date(purchase.date).toLocaleDateString()}
                                                <span className="text-gray-400 text-xs">
                                                    {new Date(purchase.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-800">
                                            <div className="flex items-center gap-2">
                                                <User size={14} className="text-sage-500" />
                                                {purchase.employeeName}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 text-sm">
                                            <div className="flex flex-col gap-1">
                                                {purchase.items.map((item, idx) => (
                                                    <span key={idx} className="text-xs">
                                                        <span className="font-semibold">{item.quantity}x</span> {item.name}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-sage-700">
                                            ₱{purchase.totalAmount.toFixed(2)}
                                        </td>
                                        {(permissions.canEdit || permissions.role === 'store_owner') && (
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={() => setEditingPurchase(purchase)}
                                                        className="p-1.5 text-gray-400 hover:text-sage-600 hover:bg-sage-50 rounded transition-colors"
                                                    >
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => confirmDelete(purchase)}
                                                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                                        title="Delete Purchase (Restores Stock)"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>

                    {/* Pagination Controls */}
                    {filteredPurchases.length > ITEMS_PER_PAGE && (
                        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50/50">
                            <div className="text-sm text-gray-400">
                                Showing <span className="font-medium text-gray-700">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium text-gray-700">{Math.min(currentPage * ITEMS_PER_PAGE, filteredPurchases.length)}</span> of <span className="font-medium text-gray-700">{filteredPurchases.length}</span> results
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    className="p-1 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                >
                                    <ChevronLeft size={20} className="text-gray-500" />
                                </button>
                                <span className="text-sm font-medium text-gray-600">
                                    Page {currentPage} of {Math.ceil(filteredPurchases.length / ITEMS_PER_PAGE)}
                                </span >
                                <button
                                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredPurchases.length / ITEMS_PER_PAGE), p + 1))}
                                    disabled={currentPage === Math.ceil(filteredPurchases.length / ITEMS_PER_PAGE)}
                                    className="p-1 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                >
                                    <ChevronRight size={20} className="text-gray-500" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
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
