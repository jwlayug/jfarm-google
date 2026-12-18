import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { StoreItem } from '../../types';

interface StoreItemModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (item: Omit<StoreItem, 'id'>) => Promise<void>;
    editingItem?: StoreItem | null;
    isLoading?: boolean;
}

const StoreItemModal: React.FC<StoreItemModalProps> = ({
    isOpen,
    onClose,
    onSave,
    editingItem,
    isLoading
}) => {
    const [name, setName] = useState('');
    const [price, setPrice] = useState('');
    const [stock, setStock] = useState('');
    const [category, setCategory] = useState('');
    const [allowPieceSale, setAllowPieceSale] = useState(false);
    const [unitName, setUnitName] = useState('box');
    const [piecesPerUnit, setPiecesPerUnit] = useState('20');
    const [piecePrice, setPiecePrice] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (editingItem) {
            setName(editingItem.name);
            setPrice(editingItem.price.toString());
            setCategory(editingItem.category || '');
            setStock(editingItem.stock !== undefined ? editingItem.stock.toString() : '0');
            setAllowPieceSale(Boolean(editingItem.allowPieceSale));
            setUnitName(editingItem.unitName || 'box');
            setPiecesPerUnit(editingItem.piecesPerUnit ? editingItem.piecesPerUnit.toString() : '20');
            setPiecePrice(editingItem.piecePrice !== undefined ? editingItem.piecePrice.toString() : '');
        } else {
            setName('');
            setPrice('');
            setCategory('');
            setStock('');
            setAllowPieceSale(false);
            setUnitName('box');
            setPiecesPerUnit('20');
            setPiecePrice('');
        }
        setError(null);
    }, [editingItem, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const parsedPrice = parseFloat(price);
        if (!name.trim() || isNaN(parsedPrice) || parsedPrice < 0) {
            setError("Please enter a valid item name and price.");
            return;
        }

        const parsedPieces = parseInt(piecesPerUnit, 10);
        const parsedPiecePrice = parseFloat(piecePrice);

        if (allowPieceSale) {
            if (isNaN(parsedPieces) || parsedPieces < 2) {
                setError("Pieces per box must be at least 2.");
                return;
            }
            if (isNaN(parsedPiecePrice) || parsedPiecePrice <= 0) {
                setError("Please enter a valid price per piece.");
                return;
            }
        }

        try {
            const payload: Omit<StoreItem, 'id'> = {
                name: name.trim(),
                price: parsedPrice,
                stock: stock !== '' && !isNaN(parseFloat(stock)) ? parseFloat(stock) : 0,
                allowPieceSale,
            };

            if (category.trim()) {
                payload.category = category.trim();
            }

            if (allowPieceSale) {
                payload.unitName = unitName.trim() || 'box';
                payload.piecesPerUnit = parsedPieces;
                payload.piecePrice = parsedPiecePrice;
            }

            await onSave(payload);
            onClose();
        } catch (err: any) {
            setError(err.message || 'Failed to save item');
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
                <div className="px-6 py-4 border-b border-sage-100 flex items-center justify-between bg-sage-50/50 shrink-0">
                    <h2 className="text-lg font-bold text-sage-900">
                        {editingItem ? 'Edit Item' : 'New Item'}
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-sage-400 hover:text-sage-600 hover:bg-sage-100 rounded-lg transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
                    {error && (
                        <div className="p-3 bg-rose-50 text-rose-600 text-xs font-medium rounded-xl border border-rose-100 flex items-center gap-2">
                            <AlertCircle size={16} className="shrink-0" />
                            {error}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-sage-500">Item Name *</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-sage-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
                            placeholder="e.g. Marlboro Red"
                            autoFocus
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-sage-500">
                                {allowPieceSale ? `Price / ${unitName || 'box'} *` : 'Price *'}
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400 text-sm">₱</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    className="w-full pl-7 pr-3 py-2 text-sm rounded-xl border border-sage-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
                                    placeholder="0.00"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-sage-500">
                                {allowPieceSale ? `Stock (${unitName || 'box'}es)` : 'Stock'}
                            </label>
                            <input
                                type="number"
                                step="any"
                                value={stock}
                                onChange={(e) => setStock(e.target.value)}
                                className="w-full px-3.5 py-2 text-sm rounded-xl border border-sage-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
                                placeholder="0"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-sage-500">Category</label>
                        <input
                            type="text"
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full px-3.5 py-2 text-sm rounded-xl border border-sage-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
                            placeholder="Optional e.g. Cigarettes, Hygiene"
                        />
                    </div>

                    {/* Per-Piece Selling Option */}
                    <div className="pt-2 border-t border-sage-100 space-y-3">
                        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-sage-50/70 border border-sage-200/70 cursor-pointer">
                            <div>
                                <p className="text-xs font-semibold text-sage-800">Allow selling per piece</p>
                                <p className="text-[11px] text-sage-500">e.g. sell cigarettes per stick or per box</p>
                            </div>
                            <input
                                type="checkbox"
                                checked={allowPieceSale}
                                onChange={(e) => setAllowPieceSale(e.target.checked)}
                                className="w-4 h-4 rounded border-sage-300 text-sage-700 focus:ring-sage-500"
                            />
                        </label>

                        {allowPieceSale && (
                            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-sage-50/40 border border-sage-100 animate-in fade-in duration-150">
                                <div className="space-y-1">
                                    <label className="text-[11px] font-semibold text-sage-600">Pack Label</label>
                                    <input
                                        type="text"
                                        value={unitName}
                                        onChange={(e) => setUnitName(e.target.value)}
                                        placeholder="box"
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-sage-200 bg-white focus:outline-none focus:border-sage-400"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-semibold text-sage-600">Pcs / {unitName || 'box'}</label>
                                    <input
                                        type="number"
                                        min="2"
                                        value={piecesPerUnit}
                                        onChange={(e) => setPiecesPerUnit(e.target.value)}
                                        placeholder="20"
                                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-sage-200 bg-white focus:outline-none focus:border-sage-400"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] font-semibold text-sage-600">Piece Price *</label>
                                    <div className="relative">
                                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-sage-400 text-xs">₱</span>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={piecePrice}
                                            onChange={(e) => setPiecePrice(e.target.value)}
                                            placeholder="0.00"
                                            className="w-full pl-5 pr-2 py-1.5 text-xs rounded-lg border border-sage-200 bg-white focus:outline-none focus:border-sage-400"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="pt-3 flex justify-end gap-2">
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
                            {isLoading ? 'Saving...' : (
                                <>
                                    <Save size={15} />
                                    Save Item
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default StoreItemModal;
