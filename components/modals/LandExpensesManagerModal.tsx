import React, { useState } from 'react';
import { Plus, Trash2, Edit2, X, DollarSign, Loader2 } from 'lucide-react';
import { Land, LandExpense } from '../../types';
import { useFarmData } from '../../context/FarmContext';
import LandExpenseModal from './LandExpenseModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';

interface LandExpensesManagerModalProps {
    isOpen: boolean;
    onClose: () => void;
    land: Land;
}

const LandExpensesManagerModal: React.FC<LandExpensesManagerModalProps> = ({ isOpen, onClose, land }) => {
    const { landExpenses, services, permissions } = useFarmData();
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState<LandExpense | null>(null);

    // Delete State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    if (!isOpen) return null;

    // Filter expenses for this land
    const expenses = landExpenses.filter(e => e.landId === land.id);
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

    const handleSave = async (data: Omit<LandExpense, 'id'>) => {
        try {
            if (editingExpense) {
                await services.landExpenses.update(editingExpense.id, data);
            } else {
                await services.landExpenses.add({ ...data, landId: land.id });
            }
            setIsAddModalOpen(false);
            setEditingExpense(null);
        } catch (error) {
            console.error("Failed to save expense", error);
            alert("Failed to save expense");
        }
    };

    const handleDeleteClick = (id: string) => {
        if (!permissions.canDelete) return;
        setItemToDelete(id);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!itemToDelete) return;
        setIsDeleting(true);
        try {
            await services.landExpenses.delete(itemToDelete);
            setIsDeleteModalOpen(false);
            setItemToDelete(null);
        } catch (error) {
            console.error("Failed to delete expense", error);
            alert("Failed to delete expense");
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                <div className="bg-sage-600 px-6 py-4 flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-white font-bold text-lg flex items-center gap-2">
                            <DollarSign size={20} />
                            Manage Expenses - {land.name}
                        </h2>
                        <p className="text-sage-100 text-sm mt-1">Total Expenses: ₱{totalExpenses.toLocaleString()}</p>
                    </div>
                    <button onClick={onClose} className="text-sage-200 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-4 border-b border-sage-100 bg-sage-50 flex justify-end shrink-0">
                    {permissions.canCreate && (
                        <button
                            onClick={() => { setEditingExpense(null); setIsAddModalOpen(true); }}
                            className="bg-sage-600 text-white px-3 py-1.5 rounded-lg flex items-center gap-2 hover:bg-sage-700 transition-colors text-sm shadow-sm"
                        >
                            <Plus size={16} /> Add Expense
                        </button>
                    )}
                </div>

                <div className="overflow-y-auto p-4 flex-1">
                    {expenses.length > 0 ? (
                        <ul className="space-y-2">
                            {expenses.map((expense) => (
                                <li key={expense.id} className="bg-white border border-sage-100 rounded-lg p-3 hover:shadow-sm transition-shadow flex items-center justify-between group">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-sage-800">{expense.name}</span>
                                            <span className="text-xs px-2 py-0.5 bg-sage-100 text-sage-600 rounded-full">{expense.date}</span>
                                        </div>
                                        {expense.description && <p className="text-xs text-sage-500 mt-0.5">{expense.description}</p>}
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="font-bold text-sage-700">₱{expense.amount.toLocaleString()}</span>
                                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {permissions.canEdit && (
                                                <button
                                                    onClick={() => { setEditingExpense(expense); setIsAddModalOpen(true); }}
                                                    className="p-1.5 text-sage-400 hover:text-sage-600 hover:bg-sage-100 rounded"
                                                >
                                                    <Edit2 size={14} />
                                                </button>
                                            )}
                                            {permissions.canDelete && (
                                                <button
                                                    onClick={() => handleDeleteClick(expense.id)}
                                                    className="p-1.5 text-red-300 hover:text-red-500 hover:bg-red-50 rounded"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="text-center py-12 text-sage-400">
                            <DollarSign size={48} className="mx-auto mb-2 opacity-20" />
                            <p>No expenses recorded for this land.</p>
                        </div>
                    )}
                </div>

                {/* Add/Edit Modal */}
                <LandExpenseModal
                    isOpen={isAddModalOpen}
                    onClose={() => { setIsAddModalOpen(false); setEditingExpense(null); }}
                    onSave={handleSave}
                    initialData={editingExpense}
                    landId={land.id}
                />

                <DeleteConfirmationModal
                    isOpen={isDeleteModalOpen}
                    onClose={() => setIsDeleteModalOpen(false)}
                    onConfirm={handleConfirmDelete}
                    title="Delete Expense"
                    message="Are you sure you want to delete this expense? This action cannot be undone."
                    isLoading={isDeleting}
                />
            </div>
        </div>
    );
};

export default LandExpensesManagerModal;
