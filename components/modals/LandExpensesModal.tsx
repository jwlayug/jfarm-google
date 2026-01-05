import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Calendar, DollarSign, FileText, Loader2 } from 'lucide-react';
import { Land, LandExpense } from '../../types';
import { addLandExpense, getLandExpenses, deleteLandExpense } from '../../services/landService';
import DeleteConfirmationModal from './DeleteConfirmationModal';

interface LandExpensesModalProps {
    isOpen: boolean;
    onClose: () => void;
    land: Land | null;
}

const LandExpensesModal: React.FC<LandExpensesModalProps> = ({ isOpen, onClose, land }) => {
    const [expenses, setExpenses] = useState<LandExpense[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isAdding, setIsAdding] = useState(false);

    // Delete State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Form State
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');

    useEffect(() => {
        if (isOpen && land) {
            loadExpenses();
        }
    }, [isOpen, land]);

    const loadExpenses = async () => {
        if (!land) return;
        setIsLoading(true);
        try {
            const data = await getLandExpenses(land.id);
            setExpenses(data);
        } catch (error) {
            console.error("Failed to load expenses", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!land || !description || !amount) return;

        setIsAdding(true);
        try {
            const newExpense = {
                date,
                description,
                amount: parseFloat(amount),
            };
            await addLandExpense(land.id, newExpense);

            // Reset form
            setDescription('');
            setAmount('');
            setDate(new Date().toISOString().split('T')[0]);

            // Reload list
            loadExpenses();
        } catch (error) {
            alert("Failed to add expense");
        } finally {
            setIsAdding(false);
        }
    };

    const handleDeleteClick = (expenseId: string) => {
        setExpenseToDelete(expenseId);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (!land || !expenseToDelete) return;

        setIsDeleting(true);
        try {
            await deleteLandExpense(land.id, expenseToDelete);
            setExpenses(prev => prev.filter(e => e.id !== expenseToDelete));
            setIsDeleteModalOpen(false);
        } catch (error) {
            alert("Failed to delete expense");
        } finally {
            setIsDeleting(false);
            setExpenseToDelete(null);
        }
    };

    if (!isOpen || !land) return null;

    const totalExpenses = expenses.reduce((sum, item) => sum + item.amount, 0);

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in duration-200">

                {/* Header */}
                <div className="p-6 border-b border-sage-100 flex justify-between items-center bg-sage-50 rounded-t-xl">
                    <div>
                        <h2 className="text-xl font-bold text-sage-800">Land Expenses</h2>
                        <p className="text-sm text-sage-500 mt-1">Manage expenses for <span className="font-semibold text-sage-700">{land.name}</span></p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white rounded-full transition-colors text-gray-400 hover:text-gray-600 shadow-sm"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="flex-1 overflow-hidden flex flex-col md:flex-row">

                    {/* List Section */}
                    <div className="flex-1 overflow-y-auto p-6 border-r border-sage-100">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-sage-700 text-sm uppercase tracking-wide">Expense History</h3>
                            <div className="text-sm font-semibold text-sage-600">
                                Total: <span className="text-red-500">₱{totalExpenses.toLocaleString()}</span>
                            </div>
                        </div>

                        {isLoading ? (
                            <div className="flex justify-center py-8"><Loader2 className="animate-spin text-sage-400" /></div>
                        ) : (
                            <div className="space-y-3">
                                {expenses.length > 0 ? expenses.map(expense => (
                                    <div key={expense.id} className="bg-white border border-sage-100 p-4 rounded-lg shadow-sm flex justify-between items-start group hover:border-sage-300 transition-colors">
                                        <div>
                                            <div className="font-semibold text-sage-800 text-sm mb-1">{expense.description}</div>
                                            <div className="flex items-center gap-2 text-xs text-gray-400">
                                                <Calendar size={12} /> {expense.date}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="font-bold text-red-500 text-sm">₱{expense.amount.toLocaleString()}</div>
                                            <button
                                                onClick={() => handleDeleteClick(expense.id)}
                                                className="text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </div>
                                )) : (
                                    <p className="text-center text-gray-400 text-sm py-8 italic">No expenses recorded yet.</p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Add Form Section */}
                    <div className="w-full md:w-80 bg-sage-50/50 p-6 flex flex-col">
                        <h3 className="font-bold text-sage-700 text-sm uppercase tracking-wide mb-4">Add New Expense</h3>

                        <form onSubmit={handleAdd} className="space-y-4">
                            <div>
                                <label className="block text-xs font-medium text-sage-600 mb-1">Date</label>
                                <div className="relative">
                                    <Calendar className="absolute left-3 top-2.5 text-sage-400" size={16} />
                                    <input
                                        type="date"
                                        required
                                        value={date}
                                        onChange={e => setDate(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2 bg-white border border-sage-200 rounded-lg text-sm focus:outline-none focus:border-sage-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-sage-600 mb-1">Description</label>
                                <div className="relative">
                                    <FileText className="absolute left-3 top-2.5 text-sage-400" size={16} />
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Fertilizer, Labor"
                                        value={description}
                                        onChange={e => setDescription(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2 bg-white border border-sage-200 rounded-lg text-sm focus:outline-none focus:border-sage-400"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-sage-600 mb-1">Amount</label>
                                <div className="relative">
                                    <DollarSign className="absolute left-3 top-2.5 text-sage-400" size={16} />
                                    <input
                                        type="number"
                                        required
                                        step="0.01"
                                        placeholder="0.00"
                                        value={amount}
                                        onChange={e => setAmount(e.target.value)}
                                        className="w-full pl-10 pr-4 py-2 bg-white border border-sage-200 rounded-lg text-sm focus:outline-none focus:border-sage-400"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isAdding}
                                className="w-full mt-2 bg-sage-600 hover:bg-sage-700 text-white py-2 rounded-lg text-sm font-medium shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
                            >
                                {isAdding ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                                Add Expense
                            </button>
                        </form>
                    </div>

                </div>
            </div>

            <DeleteConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => setIsDeleteModalOpen(false)}
                onConfirm={handleConfirmDelete}
                title="Delete Expense"
                message="Are you sure you want to delete this expense record? This action cannot be undone."
                isLoading={isDeleting}
            />
        </div>
    );
};

export default LandExpensesModal;
