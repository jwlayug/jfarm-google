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
    const [addMode, setAddMode] = useState<'unit' | 'piece'>('unit');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setQuantity('');
            setAddMode('unit');
            setError(null);
        }
    }, [isOpen]);

    if (!isOpen || !item) return null;

    const supportsPiece = Boolean(item.allowPieceSale && item.piecesPerUnit && item.piecesPerUnit > 1);
    const unitLabel = item.unitName || 'box';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const qty = parseFloat(quantity);

        if (!quantity || isNaN(qty) || qty <= 0) {
            setError("Please enter a valid positive number.");
            return;
        }

        const amountToAdd =
            addMode === 'piece' && supportsPiece && item.piecesPerUnit
                ? Number((qty / item.piecesPerUnit).toFixed(4))
                : qty;

        try {
            await onSave(amountToAdd);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Failed to add stock');
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-sage-100 flex items-center justify-between bg-sage-50/50">
                    <h2 className="text-lg font-bold text-sage-900 flex items-center gap-2">
                        <PackagePlus size={18} className="text-sage-600" />
                        Add Stock
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-sage-400 hover:text-sage-600 hover:bg-sage-100 rounded-lg transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    <div className="bg-sage-50/80 border border-sage-100 p-4 rounded-xl">
                        <p className="text-xs text-sage-500 font-medium">Adding stock to</p>
                        <p className="text-base font-bold text-sage-900 mt-0.5">{item.name}</p>
                        <div className="mt-1.5 text-xs text-sage-600 tabular-nums">
                            Current Stock: <span className="font-bold">{Number((item.stock || 0).toFixed(2))}</span>
                            {supportsPiece && ` ${unitLabel}es (${Math.round((item.stock || 0) * (item.piecesPerUnit || 1))} pcs)`}
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 bg-rose-50 text-rose-600 text-xs font-medium rounded-xl border border-rose-100 flex items-center gap-2">
                                <AlertCircle size={15} className="shrink-0" />
                                {error}
                            </div>
                        )}

                        {supportsPiece && (
                            <div className="inline-flex w-full bg-sage-100/70 p-1 rounded-xl border border-sage-200/50">
                                <button
                                    type="button"
                                    onClick={() => setAddMode('unit')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${addMode === 'unit' ? 'bg-white text-sage-900 shadow-sm' : 'text-sage-500'}`}
                                >
                                    Add {unitLabel}es
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAddMode('piece')}
                                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${addMode === 'piece' ? 'bg-white text-sage-900 shadow-sm' : 'text-sage-500'}`}
                                >
                                    Add pieces
                                </button>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-sage-500">
                                Quantity ({addMode === 'piece' && supportsPiece ? 'pieces' : supportsPiece ? `${unitLabel}es` : 'units'}) *
                            </label>
                            <input
                                type="number"
                                step="any"
                                value={quantity}
                                onChange={(e) => setQuantity(e.target.value)}
                                className="w-full px-3.5 py-2 rounded-xl border border-sage-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all font-semibold text-base tabular-nums"
                                placeholder="0"
                                autoFocus
                                min="0.01"
                            />
                        </div>

                        <div className="pt-2 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 text-xs font-semibold text-sage-600 hover:bg-sage-50 rounded-xl transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="px-5 py-2 bg-sage-700 text-white text-xs font-semibold rounded-xl hover:bg-sage-800 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-60"
                            >
                                {isLoading ? 'Adding...' : (
                                    <>
                                        <Save size={15} />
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
