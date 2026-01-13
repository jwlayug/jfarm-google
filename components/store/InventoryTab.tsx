import React, { useState } from 'react';
import { Search, Plus, Edit2, Trash2, Package, ChevronLeft, ChevronRight, PackagePlus } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StoreItem } from '../../types';
import StoreItemModal from './StoreItemModal';
import AddStockModal from './AddStockModal';
import DeleteConfirmationModal from '@/components/modals/DeleteConfirmationModal';

const InventoryTab: React.FC = () => {
    const { storeItems, services, permissions } = useFarmData();
    const [search, setSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<StoreItem | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Add Stock Modal State
    const [isAddStockModalOpen, setIsAddStockModalOpen] = useState(false);
    const [itemToAddStock, setItemToAddStock] = useState<StoreItem | null>(null);
    const [isAddingStock, setIsAddingStock] = useState(false);

    // Delete Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<StoreItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    // Reset pagination on search
    React.useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    const filteredItems = storeItems.filter(item =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.category?.toLowerCase().includes(search.toLowerCase())
    );

    const handleSave = async (itemData: Omit<StoreItem, 'id'>) => {
        setIsSaving(true);
        try {
            if (editingItem) {
                await services.storeItems.update(editingItem.id, itemData);
            } else {
                await services.storeItems.add(itemData);
            }
            setIsModalOpen(false);
            setEditingItem(null);
        } catch (error) {
            console.error("Error saving item:", error);
            alert("Failed to save item.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddStockSave = async (quantity: number) => {
        if (!itemToAddStock) return;
        setIsAddingStock(true);
        try {
            await services.storeItems.update(itemToAddStock.id, {
                stock: (itemToAddStock.stock || 0) + quantity
            });
            setIsAddStockModalOpen(false);
            setItemToAddStock(null);
        } catch (error) {
            console.error("Error adding stock:", error);
            alert("Failed to add stock.");
        } finally {
            setIsAddingStock(false);
        }
    };

    const confirmDelete = (item: StoreItem) => {
        setItemToDelete(item);
        setDeleteModalOpen(true);
    };

    const handleDelete = async () => {
        if (!itemToDelete) return;
        setIsDeleting(true);
        try {
            await services.storeItems.delete(itemToDelete.id);
            setDeleteModalOpen(false);
            setItemToDelete(null);
        } catch (error) {
            console.error("Error deleting item:", error);
            alert("Failed to delete item.");
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Search items..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
                    />
                </div>
                {(permissions.canEdit || permissions.role === 'store_owner') && (
                    <button
                        onClick={() => { setEditingItem(null); setIsModalOpen(true); }}
                        className="flex items-center gap-2 bg-sage-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-sage-700 transition-all active:scale-95 shadow-sm hover:shadow"
                    >
                        <Plus size={20} />
                        Add Item
                    </button>
                )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Item Name</th>
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm">Category</th>
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Stock</th>
                                <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Price</th>
                                {(permissions.canEdit || permissions.role === 'store_owner') && <th className="px-6 py-4 font-semibold text-gray-600 text-sm text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                                        <div className="flex flex-col items-center gap-2">
                                            <Package size={48} className="text-gray-200" />
                                            <p>No items found.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map(item => (
                                    <tr key={item.id} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="px-6 py-4 font-medium text-gray-900">{item.name}</td>
                                        <td className="px-6 py-4 text-gray-500 text-sm">
                                            {item.category ? (
                                                <span className="px-2 py-1 bg-gray-100 rounded-md text-xs font-medium text-gray-600">
                                                    {item.category}
                                                </span>
                                            ) : '-'}
                                        </td>
                                        <td className="px-6 py-4 text-right font-medium text-gray-700">
                                            {item.stock ?? 0}
                                        </td>
                                        <td className="px-6 py-4 text-right font-medium text-sage-700">
                                            ₱{item.price.toFixed(2)}
                                        </td>
                                        {(permissions.canEdit || permissions.role === 'store_owner') && (
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={() => { setEditingItem(item); setIsModalOpen(true); }}
                                                        className="p-1.5 text-gray-400 hover:text-sage-600 hover:bg-sage-50 rounded transition-colors"
                                                        title="Edit Item"
                                                    >
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => { setItemToAddStock(item); setIsAddStockModalOpen(true); }}
                                                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                                        title="Add Stock"
                                                    >
                                                        <PackagePlus size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => confirmDelete(item)}
                                                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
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
                    {filteredItems.length > ITEMS_PER_PAGE && (
                        <div className="flex items-center justify-between p-4 border-t border-gray-100 bg-gray-50/50">
                            <div className="text-sm text-gray-400">
                                Showing <span className="font-medium text-gray-700">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium text-gray-700">{Math.min(currentPage * ITEMS_PER_PAGE, filteredItems.length)}</span> of <span className="font-medium text-gray-700">{filteredItems.length}</span> results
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
                                    Page {currentPage} of {Math.ceil(filteredItems.length / ITEMS_PER_PAGE)}
                                </span >
                                <button
                                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredItems.length / ITEMS_PER_PAGE), p + 1))}
                                    disabled={currentPage === Math.ceil(filteredItems.length / ITEMS_PER_PAGE)}
                                    className="p-1 rounded-md hover:bg-gray-200 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                >
                                    <ChevronRight size={20} className="text-gray-500" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <StoreItemModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSave={handleSave}
                editingItem={editingItem}
                isLoading={isSaving}
            />

            <AddStockModal
                isOpen={isAddStockModalOpen}
                onClose={() => setIsAddStockModalOpen(false)}
                onSave={handleAddStockSave}
                item={itemToAddStock}
                isLoading={isAddingStock}
            />

            <DeleteConfirmationModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                onConfirm={handleDelete}
                title="Delete Item"
                message={`Are you sure you want to delete "${itemToDelete?.name}"? This action cannot be undone.`}
                isLoading={isDeleting}
            />
        </div>
    );
};

export default InventoryTab;
