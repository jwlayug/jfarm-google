import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, PackagePlus } from 'lucide-react';
import { StoreItem } from '../../types';

interface AddStockModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (quantity: number) => Promise<void>;
    item: StoreItem | null;
    isLoading?: boolean;
}

const AddStockModal: React.FC<AddStockModalProps> = ({
    isOpen,
    onClose,
    onSave,
    item,
    isLoading
}) => {
    const [quantity, setQuantity] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setQuantity('');
            setError(null);
        }
    }, [isOpen]);

    if (!isOpen || !item) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const qty = parseInt(quantity);

        if (!quantity || isNaN(qty) || qty <= 0) {
            setError("Please enter a valid positive number.");
            return;
        }

        try {
            await onSave(qty);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Failed to add stock');
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                        <PackagePlus size={20} className="text-sage-600" />
                        Add Stock
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    <div className="bg-sage-50 p-4 rounded-lg">
                        <p className="text-sm text-sage-600 font-medium">Adding stock to:</p>
                        <p className="text-lg font-bold text-sage-900">{item.name}</p>
                        <div className="mt-2 text-sm text-sage-700">
                            Current Stock: <span className="font-bold">{item.stock || 0}</span>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center gap-2">
                                <AlertCircle size={16} />
                                {error}
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">Quantity to Add *</label>
                            <input
                                type="number"
                                value={quantity}
                                onChange={(e) => setQuantity(e.target.value)}
                                className="w-full px-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all font-medium text-lg"
                                placeholder="0"
                                autoFocus
                                min="1"
                            />
                        </div>

                        <div className="pt-2 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-50 rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="px-6 py-2 bg-sage-600 text-white font-medium rounded-lg hover:bg-sage-700 active:scale-95 transition-all flex items-center gap-2"
                            >
                                {isLoading ? 'Adding...' : (
                                    <>
                                        <Save size={18} />
                                        Add Stock
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default AddStockModal;
