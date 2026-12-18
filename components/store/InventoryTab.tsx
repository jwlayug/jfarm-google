import React, { useState } from 'react';
import { Search, Plus, Edit2, Trash2, Package, PackagePlus } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StoreItem } from '../../types';
import StoreItemModal from './StoreItemModal';
import AddStockModal from './AddStockModal';
import DeleteConfirmationModal from '@/components/modals/DeleteConfirmationModal';
import { PaginationControls } from '../summaries/SummaryComponents';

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
    const [entriesPerPage, setEntriesPerPage] = useState(10);

    React.useEffect(() => {
        setCurrentPage(1);
    }, [search]);

    const canManage = permissions.canEdit || permissions.role === 'store_owner';

    const filteredItems = storeItems.filter(item =>
        item.name.toLowerCase().includes(search.toLowerCase()) ||
        item.category?.toLowerCase().includes(search.toLowerCase())
    );

    const totalPages = Math.max(1, Math.ceil(filteredItems.length / entriesPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const indexOfFirstItem = (safePage - 1) * entriesPerPage;
    const indexOfLastItem = safePage * entriesPerPage;
    const currentItems = filteredItems.slice(indexOfFirstItem, indexOfLastItem);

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
            const nextStock = Number(((itemToAddStock.stock || 0) + quantity).toFixed(4));
            await services.storeItems.update(itemToAddStock.id, {
                stock: nextStock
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
        <div className="space-y-4">
            {/* Search & Add Strip */}
            <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" size={15} />
                    <input
                        type="text"
                        placeholder="Search items or category..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-sage-200/80 bg-sage-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all text-sage-800 placeholder-sage-400"
                    />
                </div>

                {canManage && (
                    <button
                        onClick={() => { setEditingItem(null); setIsModalOpen(true); }}
                        className="self-start sm:self-auto inline-flex items-center gap-1.5 bg-sage-700 hover:bg-sage-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors shadow-sm"
                    >
                        <Plus size={15} /> Add Item
                    </button>
                )}
            </div>

            {/* Table Card */}
            <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead>
                            <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold uppercase tracking-wider text-sage-500">
                                <th className="px-6 py-3.5">Item</th>
                                <th className="px-6 py-3.5">Category</th>
                                <th className="px-6 py-3.5 text-right">Stock</th>
                                <th className="px-6 py-3.5 text-right">Price</th>
                                {canManage && <th className="px-6 py-3.5 text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-sage-100/80">
                            {currentItems.length === 0 ? (
                                <tr>
                                    <td colSpan={canManage ? 5 : 4} className="px-6 py-12 text-center text-sage-400">
                                        <div className="flex flex-col items-center gap-2">
                                            <Package size={32} className="opacity-30" />
                                            <p className="text-sm">No items found.</p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                currentItems.map(item => {
                                    const supportsPiece = Boolean(
                                        item.allowPieceSale &&
                                        item.piecesPerUnit &&
                                        item.piecesPerUnit > 1 &&
                                        item.piecePrice !== undefined
                                    );
                                    const unitLabel = item.unitName || 'box';
                                    const stockVal = item.stock ?? 0;

                                    return (
                                        <tr key={item.id} className="hover:bg-sage-50/50 transition-colors">
                                            <td className="px-6 py-3.5">
                                                <div className="font-semibold text-sm text-sage-900">{item.name}</div>
                                                {supportsPiece && (
                                                    <div className="text-[11px] text-sage-400 mt-0.5">
                                                        Per piece enabled ({item.piecesPerUnit} pcs / {unitLabel})
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-3.5 text-xs">
                                                {item.category ? (
                                                    <span className="px-2.5 py-0.5 bg-sage-50 border border-sage-100 rounded-full text-[11px] font-medium text-sage-600">
                                                        {item.category}
                                                    </span>
                                                ) : (
                                                    <span className="text-sage-300">—</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-3.5 text-right tabular-nums">
                                                <div className={`text-sm font-semibold ${stockVal <= 0 ? 'text-rose-600' : 'text-sage-800'}`}>
                                                    {Number(stockVal.toFixed(2))}
                                                    {supportsPiece ? ` ${unitLabel}` : ''}
                                                </div>
                                                {supportsPiece && item.piecesPerUnit && (
                                                    <div className="text-[11px] text-sage-400">
                                                        {Math.round(stockVal * item.piecesPerUnit)} pcs
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-3.5 text-right tabular-nums">
                                                <div className="font-mono text-sm font-semibold text-sage-800">
                                                    ₱{item.price.toFixed(2)}
                                                    {supportsPiece && <span className="text-xs font-normal text-sage-400">/{unitLabel}</span>}
                                                </div>
                                                {supportsPiece && item.piecePrice !== undefined && (
                                                    <div className="font-mono text-[11px] text-sage-500">
                                                        ₱{item.piecePrice.toFixed(2)}/pc
                                                    </div>
                                                )}
                                            </td>
                                            {canManage && (
                                                <td className="px-6 py-3.5 text-right">
                                                    <div className="inline-flex items-center justify-end gap-1">
                                                        <button
                                                            onClick={() => { setEditingItem(item); setIsModalOpen(true); }}
                                                            className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                                                            title="Edit Item"
                                                        >
                                                            <Edit2 size={15} />
                                                        </button>
                                                        <button
                                                            onClick={() => { setItemToAddStock(item); setIsAddStockModalOpen(true); }}
                                                            className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                                                            title="Add Stock"
                                                        >
                                                            <PackagePlus size={15} />
                                                        </button>
                                                        <button
                                                            onClick={() => confirmDelete(item)}
                                                            className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                            title="Delete Item"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                <PaginationControls
                    totalItems={filteredItems.length}
                    totalPages={filteredItems.length > 0 ? totalPages : 0}
                    indexOfFirstItem={indexOfFirstItem}
                    indexOfLastItem={indexOfLastItem}
                    currentPage={safePage}
                    setCurrentPage={setCurrentPage}
                    entriesPerPage={entriesPerPage}
                    setEntriesPerPage={setEntriesPerPage}
                />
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
