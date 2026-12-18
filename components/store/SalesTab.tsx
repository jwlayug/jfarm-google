import React, { useState, useMemo } from 'react';
import {
    Search, ShoppingCart, User, Plus, Trash2, CheckCircle2,
    Package, Minus, ChevronLeft, ChevronRight
} from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StoreItem } from '../../types';

interface CartItem {
    cartKey: string;
    item: StoreItem;
    unitType: 'unit' | 'piece';
    unitLabel: string;
    unitPrice: number;
    quantity: number;
}

function formatStockDisplay(item: StoreItem): string {
    const stock = item.stock ?? 0;
    const rounded = Number(stock.toFixed(2));
    if (item.allowPieceSale && item.piecesPerUnit && item.piecesPerUnit > 1) {
        const unitLabel = item.unitName || 'box';
        const totalPcs = Math.round(stock * item.piecesPerUnit);
        return `${rounded} ${unitLabel} (${totalPcs} pcs)`;
    }
    return `${rounded} in stock`;
}

const SalesTab: React.FC = () => {
    const { employees, storeItems, services } = useFarmData();

    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');
    const [otherName, setOtherName] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [searchItem, setSearchItem] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('All');
    const [isPaid, setIsPaid] = useState(false);
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [successMsg, setSuccessMsg] = useState('');

    const activeEmployees = useMemo(() =>
        employees
            .filter(e => e.type !== 'resign' && e.type !== 'Resigned')
            .sort((a, b) => a.name.localeCompare(b.name)),
        [employees]
    );

    const categories = useMemo(() => {
        const cats = new Set(storeItems.map(i => i.category).filter(Boolean) as string[]);
        return ['All', ...Array.from(cats)];
    }, [storeItems]);

    const filteredItems = useMemo(() =>
        storeItems.filter(item => {
            const matchesSearch = item.name.toLowerCase().includes(searchItem.toLowerCase());
            const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
            return matchesSearch && matchesCategory;
        }),
        [storeItems, searchItem, selectedCategory]
    );

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 15;

    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchItem, selectedCategory]);

    const addToCart = (item: StoreItem, unitType: 'unit' | 'piece' = 'unit') => {
        const supportsPiece = Boolean(
            item.allowPieceSale &&
            item.piecesPerUnit &&
            item.piecesPerUnit > 1 &&
            item.piecePrice !== undefined
        );
        const resolvedUnitType = unitType === 'piece' && supportsPiece ? 'piece' : 'unit';
        const cartKey = `${item.id}_${resolvedUnitType}`;
        const unitLabel = resolvedUnitType === 'piece'
            ? 'pc'
            : (supportsPiece ? (item.unitName || 'box') : 'unit');
        const unitPrice = resolvedUnitType === 'piece'
            ? (item.piecePrice ?? item.price)
            : item.price;

        setCart(prev => {
            const existing = prev.find(i => i.cartKey === cartKey);
            if (existing) {
                return prev.map(i =>
                    i.cartKey === cartKey ? { ...i, quantity: i.quantity + 1 } : i
                );
            }
            return [
                ...prev,
                { cartKey, item, unitType: resolvedUnitType, unitLabel, unitPrice, quantity: 1 }
            ];
        });
    };

    const setCartQuantity = (cartKey: string, nextQty: number) => {
        const safeQty = Math.max(1, Math.floor(nextQty) || 1);
        setCart(prev =>
            prev.map(entry =>
                entry.cartKey === cartKey ? { ...entry, quantity: safeQty } : entry
            )
        );
    };

    const updateQuantity = (cartKey: string, delta: number) => {
        setCart(prev =>
            prev.map(entry =>
                entry.cartKey === cartKey
                    ? { ...entry, quantity: Math.max(1, entry.quantity + delta) }
                    : entry
            )
        );
    };

    const removeFromCart = (cartKey: string) => {
        setCart(prev => prev.filter(i => i.cartKey !== cartKey));
    };

    const cartTotal = cart.reduce((sum, entry) => sum + entry.unitPrice * entry.quantity, 0);
    const totalCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

    const handleCheckout = async () => {
        if (!selectedEmployeeId || cart.length === 0) return;
        if (selectedEmployeeId === 'OTHER' && !otherName.trim()) {
            alert("Please enter a name for the customer.");
            return;
        }

        setIsCheckingOut(true);
        try {
            let employeeName = '';
            let buyerType: 'employee' | 'owner' | 'work' | 'other' = 'employee';

            if (selectedEmployeeId === 'OWNER') {
                employeeName = 'Owner (Me)';
                buyerType = 'owner';
            } else if (selectedEmployeeId === 'WORK') {
                employeeName = 'Work Purpose / Expense';
                buyerType = 'work';
            } else if (selectedEmployeeId === 'OTHER') {
                employeeName = otherName.trim() || 'Guest';
                buyerType = 'other';
            } else {
                const employee = employees.find(e => e.id === selectedEmployeeId);
                if (!employee) throw new Error("Employee not found");
                employeeName = employee.name;
                buyerType = 'employee';
            }

            // Build purchase items with accurate stock deduction per unit/piece
            const purchaseItems = cart.map(entry => {
                const supportsPiece = Boolean(entry.item.allowPieceSale && entry.item.piecesPerUnit && entry.item.piecesPerUnit > 1);
                const stockDeducted =
                    entry.unitType === 'piece' && entry.item.piecesPerUnit
                        ? Number((entry.quantity / entry.item.piecesPerUnit).toFixed(4))
                        : entry.quantity;

                const displayName = supportsPiece
                    ? `${entry.item.name} (${entry.unitType === 'piece' ? 'pc' : entry.unitLabel})`
                    : entry.item.name;

                return {
                    itemId: entry.item.id,
                    name: displayName,
                    quantity: entry.quantity,
                    priceAtPurchase: entry.unitPrice,
                    unitType: entry.unitType,
                    unitLabel: entry.unitLabel,
                    stockDeducted,
                };
            });

            await services.storePurchases.add({
                employeeId: selectedEmployeeId === 'OTHER' ? `OTHER_${Date.now()}` : selectedEmployeeId,
                employeeName,
                buyerType,
                items: purchaseItems,
                totalAmount: cartTotal,
                isPaid,
                date: new Date().toISOString(),
                createdAt: new Date()
            });

            // Aggregate deductions per itemId so box + piece lines for the same product combine cleanly
            const deductionsByItem = new Map<string, number>();
            purchaseItems.forEach(pi => {
                deductionsByItem.set(
                    pi.itemId,
                    (deductionsByItem.get(pi.itemId) || 0) + (pi.stockDeducted ?? pi.quantity)
                );
            });

            await Promise.all(
                Array.from(deductionsByItem.entries()).map(([itemId, deductAmount]) => {
                    const currentItem = storeItems.find(i => i.id === itemId);
                    if (currentItem && typeof currentItem.stock === 'number') {
                        const updatedStock = Number((currentItem.stock - deductAmount).toFixed(4));
                        return services.storeItems.update(itemId, { stock: updatedStock });
                    }
                    return Promise.resolve();
                })
            );

            setCart([]);
            setSelectedEmployeeId('');
            setOtherName('');
            setSuccessMsg('Purchase recorded!');
            setIsPaid(false);
            setTimeout(() => setSuccessMsg(''), 3000);
        } catch (error) {
            console.error("Checkout failed:", error);
            alert("Failed to record purchase.");
        } finally {
            setIsCheckingOut(false);
        }
    };

    const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));

    return (
        <div className="flex flex-col lg:flex-row gap-5 lg:h-[calc(100vh-200px)] min-h-[540px]">
            {/* Left: Product Grid */}
            <div className="flex-1 flex flex-col gap-4 min-w-0">
                {/* Search & Category Strip */}
                <div className="bg-white p-3.5 rounded-2xl border border-sage-200/70 space-y-3 shrink-0">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sage-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search products..."
                            value={searchItem}
                            onChange={(e) => setSearchItem(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 text-sm rounded-xl border border-sage-200/80 bg-sage-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all text-sage-900 placeholder-sage-400"
                        />
                    </div>
                    {categories.length > 1 && (
                        <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                            {categories.map(cat => (
                                <button
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
                                        selectedCategory === cat
                                            ? 'bg-sage-700 text-white border-sage-700'
                                            : 'bg-white text-sage-600 border-sage-200/80 hover:bg-sage-50'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Product Cards */}
                <div className="flex-1 overflow-y-auto pr-0.5 flex flex-col">
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                        {filteredItems
                            .slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE)
                            .map(item => {
                                const supportsPiece = Boolean(
                                    item.allowPieceSale &&
                                    item.piecesPerUnit &&
                                    item.piecesPerUnit > 1 &&
                                    item.piecePrice !== undefined
                                );
                                const unitLabel = item.unitName || 'box';
                                const stock = item.stock ?? 0;

                                if (supportsPiece) {
                                    return (
                                        <div
                                            key={item.id}
                                            className="flex flex-col p-3.5 rounded-2xl bg-white border border-sage-200/70 hover:border-sage-300 transition-all h-full"
                                        >
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <div className="w-8 h-8 rounded-xl bg-sage-50 text-sage-600 flex items-center justify-center shrink-0">
                                                    <Package size={16} />
                                                </div>
                                                {item.stock !== undefined && (
                                                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                                                        stock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                                                    }`}>
                                                        {formatStockDisplay(item)}
                                                    </span>
                                                )}
                                            </div>

                                            <h3 className="font-semibold text-sm text-sage-900 line-clamp-2 mb-1">{item.name}</h3>
                                            <p className="text-[11px] text-sage-400 mb-3 tabular-nums">
                                                ₱{item.price.toFixed(2)}/{unitLabel} · ₱{(item.piecePrice || 0).toFixed(2)}/pc
                                            </p>

                                            <div className="mt-auto grid grid-cols-2 gap-1.5 pt-2 border-t border-sage-100">
                                                <button
                                                    type="button"
                                                    onClick={() => addToCart(item, 'unit')}
                                                    className="py-1.5 px-2 rounded-lg bg-sage-50 hover:bg-sage-100 text-sage-800 text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 capitalize"
                                                >
                                                    <Plus size={12} /> {unitLabel}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => addToCart(item, 'piece')}
                                                    className="py-1.5 px-2 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-[11px] font-semibold transition-colors flex items-center justify-center gap-1"
                                                >
                                                    <Plus size={12} /> Piece
                                                </button>
                                            </div>
                                        </div>
                                    );
                                }

                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => addToCart(item, 'unit')}
                                        className="group flex flex-col items-start p-3.5 rounded-2xl bg-white border border-sage-200/70 hover:border-sage-400 transition-all text-left h-full"
                                    >
                                        <div className="w-full flex items-start justify-between gap-2 mb-2">
                                            <div className="w-8 h-8 rounded-xl bg-sage-50 text-sage-600 flex items-center justify-center group-hover:bg-sage-100 transition-colors shrink-0">
                                                <Package size={16} />
                                            </div>
                                            {item.stock !== undefined && (
                                                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full tabular-nums ${
                                                    stock > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                                                }`}>
                                                    {Number(stock.toFixed(2))} left
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="font-semibold text-sm text-sage-900 line-clamp-2 mb-2">{item.name}</h3>
                                        <div className="mt-auto w-full flex items-center justify-between pt-2 border-t border-sage-100">
                                            <span className="text-sm font-bold text-sage-800 tabular-nums">₱{item.price.toFixed(2)}</span>
                                            <span className="w-6 h-6 rounded-lg bg-sage-100 text-sage-700 group-hover:bg-sage-700 group-hover:text-white flex items-center justify-center transition-colors">
                                                <Plus size={13} />
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}

                        {filteredItems.length === 0 && (
                            <div className="col-span-full py-12 flex flex-col items-center justify-center text-sage-400 bg-white rounded-2xl border border-sage-100">
                                <Package size={32} className="mb-2 opacity-40" />
                                <p className="text-sm">No products found.</p>
                            </div>
                        )}
                    </div>

                    {filteredItems.length > ITEMS_PER_PAGE && (
                        <div className="flex items-center justify-between pt-4 mt-auto text-xs text-sage-500">
                            <span className="tabular-nums">
                                Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredItems.length)} of {filteredItems.length}
                            </span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    className="p-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-50 disabled:opacity-40 transition-colors"
                                >
                                    <ChevronLeft size={15} />
                                </button>
                                <span className="px-2 tabular-nums">
                                    {currentPage} / {totalPages}
                                </span>
                                <button
                                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                    disabled={currentPage >= totalPages}
                                    className="p-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-50 disabled:opacity-40 transition-colors"
                                >
                                    <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Right: Order Cart */}
            <div className="w-full lg:w-96 shrink-0 flex flex-col bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
                <div className="px-5 py-4 border-b border-sage-100 flex items-center justify-between bg-sage-50/40">
                    <div className="flex items-center gap-2.5">
                        <ShoppingCart size={18} className="text-sage-700" />
                        <h2 className="font-bold text-sm text-sage-900">Current Order</h2>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-sage-100 text-sage-700 text-xs font-semibold tabular-nums">
                        {totalCount} {totalCount === 1 ? 'item' : 'items'}
                    </span>
                </div>

                {/* Customer Selector */}
                <div className="p-4 border-b border-sage-100 space-y-2.5">
                    <label className="text-[11px] font-semibold text-sage-400 uppercase tracking-wider flex items-center gap-1.5">
                        <User size={12} /> Customer
                    </label>
                    <select
                        value={selectedEmployeeId}
                        onChange={(e) => setSelectedEmployeeId(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-xl border border-sage-200/80 bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 font-medium text-sage-800"
                    >
                        <option value="">Select Customer...</option>
                        <optgroup label="Me & Farm">
                            <option value="OWNER">Me (Owner)</option>
                            <option value="WORK">Work Purpose / Farm Expense</option>
                        </optgroup>
                        <optgroup label="Others">
                            <option value="OTHER">Other / Guest</option>
                        </optgroup>
                        <optgroup label="Employees">
                            {activeEmployees.map(emp => (
                                <option key={emp.id} value={emp.id}>{emp.name}</option>
                            ))}
                        </optgroup>
                    </select>

                    {selectedEmployeeId === 'OTHER' && (
                        <input
                            type="text"
                            placeholder="Enter customer name..."
                            value={otherName}
                            onChange={(e) => setOtherName(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-sage-200/80 focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400"
                            autoFocus
                        />
                    )}
                </div>

                {/* Cart Items */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-sage-50/30 min-h-[180px]">
                    {cart.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-sage-400 text-center py-8">
                            <ShoppingCart size={28} className="mb-2 opacity-30" />
                            <p className="text-xs">Select items from the left to build an order.</p>
                        </div>
                    ) : (
                        cart.map(entry => (
                            <div
                                key={entry.cartKey}
                                className="flex flex-col gap-2 bg-white p-3 rounded-xl border border-sage-200/60"
                            >
                                <div className="flex justify-between items-start gap-2">
                                    <div className="min-w-0">
                                        <span className="font-semibold text-sm text-sage-900 leading-tight block truncate">
                                            {entry.item.name}
                                        </span>
                                        <span className="text-[11px] text-sage-400 tabular-nums">
                                            ₱{entry.unitPrice.toFixed(2)} / {entry.unitLabel}
                                        </span>
                                    </div>
                                    <span className="font-bold text-sm text-sage-900 tabular-nums shrink-0">
                                        ₱{(entry.unitPrice * entry.quantity).toFixed(2)}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    <div className="inline-flex items-center gap-1 bg-sage-50 rounded-lg p-0.5 border border-sage-100">
                                        <button
                                            type="button"
                                            onClick={() => updateQuantity(entry.cartKey, -1)}
                                            className="w-6 h-6 flex items-center justify-center bg-white rounded-md text-sage-600 hover:text-sage-900 transition-colors"
                                        >
                                            <Minus size={12} />
                                        </button>
                                        <input
                                            type="number"
                                            min="1"
                                            value={entry.quantity}
                                            onChange={(e) => setCartQuantity(entry.cartKey, parseInt(e.target.value, 10))}
                                            className="w-10 text-center font-mono text-xs font-semibold text-sage-900 bg-transparent focus:outline-none tabular-nums"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => updateQuantity(entry.cartKey, 1)}
                                            className="w-6 h-6 flex items-center justify-center bg-white rounded-md text-sage-600 hover:text-sage-900 transition-colors"
                                        >
                                            <Plus size={12} />
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => removeFromCart(entry.cartKey)}
                                        className="text-sage-300 hover:text-rose-500 transition-colors p-1"
                                        title="Remove item"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Checkout Footer */}
                <div className="p-4 bg-white border-t border-sage-100 space-y-3">
                    <div className="flex justify-between items-baseline">
                        <span className="text-xs font-semibold uppercase tracking-wider text-sage-400">Total</span>
                        <span className="text-xl font-bold text-sage-900 tabular-nums">
                            ₱{cartTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                    </div>

                    <div className="flex items-center justify-between bg-sage-50/70 p-2 rounded-xl border border-sage-100">
                        <span className="text-xs font-medium text-sage-600 pl-1.5">Payment</span>
                        <div className="inline-flex bg-white p-0.5 rounded-lg border border-sage-200/70">
                            <button
                                type="button"
                                onClick={() => setIsPaid(false)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                                    !isPaid ? 'bg-rose-50 text-rose-700' : 'text-sage-400 hover:text-sage-700'
                                }`}
                            >
                                Charge (Debt)
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsPaid(true)}
                                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                                    isPaid ? 'bg-emerald-50 text-emerald-700' : 'text-sage-400 hover:text-sage-700'
                                }`}
                            >
                                Paid Now
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleCheckout}
                        disabled={!selectedEmployeeId || cart.length === 0 || isCheckingOut}
                        className="w-full py-3 rounded-xl font-semibold text-sm text-white bg-sage-700 hover:bg-sage-800 disabled:bg-sage-200 disabled:text-sage-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                    >
                        {isCheckingOut ? (
                            <span>Processing...</span>
                        ) : (
                            <>
                                <CheckCircle2 size={16} />
                                <span>Checkout</span>
                            </>
                        )}
                    </button>

                    {successMsg && (
                        <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl text-xs font-medium border border-emerald-100 flex items-center justify-center gap-1.5">
                            <CheckCircle2 size={14} /> {successMsg}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SalesTab;
