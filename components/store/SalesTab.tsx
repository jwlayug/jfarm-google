import React, { useState, useMemo } from 'react';
import { Search, ShoppingCart, User, Plus, Trash2, CheckCircle2, Package, Minus, ChevronLeft, ChevronRight } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { StoreItem, Employee } from '../../types';

interface CartItem extends StoreItem {
    quantity: number;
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
        employees.filter(e => e.type !== 'resign'),
        [employees]);

    // Extract categories
    const categories = useMemo(() => {
        const cats = new Set(storeItems.map(i => i.category).filter(Boolean));
        return ['All', ...Array.from(cats)];
    }, [storeItems]);

    const filteredItems = useMemo(() =>
        storeItems.filter(item => {
            const matchesSearch = item.name.toLowerCase().includes(searchItem.toLowerCase());
            const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
            return matchesSearch && matchesCategory;
        }),
        [storeItems, searchItem, selectedCategory]);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 15;

    // Reset pagination on filter change
    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchItem, selectedCategory]);

    const addToCart = (item: StoreItem) => {
        setCart(prev => {
            const existing = prev.find(i => i.id === item.id);
            if (existing) {
                return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
            }
            return [...prev, { ...item, quantity: 1 }];
        });
    };

    const updateQuantity = (itemId: string, delta: number) => {
        setCart(prev => prev.map(item => {
            if (item.id === itemId) {
                const newQty = Math.max(1, item.quantity + delta);
                return { ...item, quantity: newQty };
            }
            return item;
        }));
    };

    const removeFromCart = (itemId: string) => {
        setCart(prev => prev.filter(i => i.id !== itemId));
    };

    const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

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

            await services.storePurchases.add({
                employeeId: selectedEmployeeId === 'OTHER' ? `OTHER_${Date.now()}` : selectedEmployeeId,
                employeeName: employeeName,
                buyerType: buyerType,
                items: cart.map(item => ({
                    itemId: item.id,
                    name: item.name,
                    quantity: item.quantity,
                    priceAtPurchase: item.price
                })),
                totalAmount: cartTotal,
                isPaid: isPaid,
                date: new Date().toISOString(),
                createdAt: new Date()
            });

            // Deduct Stock
            await Promise.all(cart.map(item => {
                const currentItem = storeItems.find(i => i.id === item.id);
                if (currentItem && typeof currentItem.stock === 'number') {
                    return services.storeItems.update(item.id, {
                        stock: currentItem.stock - item.quantity
                    });
                }
                return Promise.resolve();
            }));

            setCart([]);
            setSelectedEmployeeId('');
            setOtherName('');
            setSuccessMsg('Purchase recorded successfully!');
            setIsPaid(false);
            setTimeout(() => setSuccessMsg(''), 3000);
        } catch (error) {
            console.error("Checkout failed:", error);
            alert("Failed to record purchase.");
        } finally {
            setIsCheckingOut(false);
        }
    };

    return (
        <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-140px)]">
            {/* Left: Product Selection */}
            <div className="flex-1 flex flex-col gap-4 h-full min-w-0">
                {/* Header & Filter */}
                <div className="flex flex-col gap-4 bg-white p-4 rounded-xl shadow-sm border border-gray-100 shrink-0">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                        <input
                            type="text"
                            placeholder="Search products..."
                            value={searchItem}
                            onChange={(e) => setSearchItem(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 bg-gray-50 focus:bg-white transition-all"
                        />
                    </div>
                    {/* Category Pills */}
                    <div className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all border
                  ${selectedCategory === cat
                                        ? 'bg-sage-600 text-white border-sage-600 shadow-md shadow-sage-600/20'
                                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                                    }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Product Grid */}
                <div className="flex-1 overflow-y-auto pb-2 flex flex-col">
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredItems.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map(item => (
                            <button
                                key={item.id}
                                onClick={() => addToCart(item)}
                                className="group relative flex flex-col items-start p-4 rounded-xl bg-white border border-gray-100 hover:border-sage-300 hover:shadow-lg transition-all text-left h-full"
                            >
                                <div className="mb-3 w-10 h-10 rounded-full bg-sage-50 text-sage-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Package size={20} />
                                </div>
                                <h3 className="font-bold text-gray-800 line-clamp-2 mb-1">{item.name}</h3>
                                {item.stock !== undefined && (
                                    <span className={`text-xs font-medium px-2 py-0.5 rounded-md mb-3 ${item.stock > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                        {item.stock} in stock
                                    </span>
                                )}
                                <div className="mt-auto w-full flex items-center justify-between pt-2 border-t border-gray-50">
                                    <span className="text-lg font-bold text-sage-700">₱{item.price.toFixed(2)}</span>
                                    <div className="w-8 h-8 rounded-full bg-gray-900 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all shadow-md">
                                        <Plus size={16} />
                                    </div>
                                </div>
                            </button>
                        ))}
                        {filteredItems.length === 0 && (
                            <div className="col-span-full py-12 flex flex-col items-center justify-center text-gray-400">
                                <Package size={48} className="mb-3 opacity-20" />
                                <p>No products found matching your criteria.</p>
                            </div>
                        )}
                    </div>

                    {/* Pagination Controls */}
                    {filteredItems.length > ITEMS_PER_PAGE && (
                        <div className="flex items-center justify-between pt-4 mt-auto">
                            <div className="text-sm text-gray-400">
                                Showing <span className="font-medium text-gray-700">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium text-gray-700">{Math.min(currentPage * ITEMS_PER_PAGE, filteredItems.length)}</span> of <span className="font-medium text-gray-700">{filteredItems.length}</span> results
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    disabled={currentPage === 1}
                                    className="p-1.5 rounded-md hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                >
                                    <ChevronLeft size={20} className="text-gray-500" />
                                </button>
                                <span className="text-sm font-medium text-gray-600">
                                    {currentPage}/{Math.ceil(filteredItems.length / ITEMS_PER_PAGE)}
                                </span >
                                <button
                                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredItems.length / ITEMS_PER_PAGE), p + 1))}
                                    disabled={currentPage === Math.ceil(filteredItems.length / ITEMS_PER_PAGE)}
                                    className="p-1.5 rounded-md hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                >
                                    <ChevronRight size={20} className="text-gray-500" />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Right: Cart & Checkout */}
            <div className="w-full lg:w-96 shrink-0 flex flex-col h-full bg-white rounded-xl shadow-lg border border-gray-100 overflow-hidden">
                {/* Cart Header */}
                <div className="p-5 bg-gray-900 text-white flex items-center gap-3">
                    <ShoppingCart size={20} className="text-sage-400" />
                    <h2 className="font-bold text-lg">Current Order</h2>
                    <span className="ml-auto bg-gray-800 px-2 py-0.5 rounded text-xs font-mono text-gray-300">
                        {cart.reduce((a, b) => a + b.quantity, 0)} items
                    </span>
                </div>

                {/* Employee Selector */}
                <div className="p-4 border-b border-gray-100 bg-gray-50">
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block flex items-center gap-1">
                        <User size={12} /> Customer
                    </label>
                    <div className="space-y-3">
                        <select
                            value={selectedEmployeeId}
                            onChange={(e) => setSelectedEmployeeId(e.target.value)}
                            className="w-full p-2.5 rounded-lg border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 font-medium text-gray-800"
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
                                className="w-full p-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 animate-in fade-in slide-in-from-top-1"
                                autoFocus
                            />
                        )}
                    </div>
                </div>

                {/* Cart Items */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/50">
                    {cart.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-gray-400 text-center space-y-4 opacity-60">
                            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                                <ShoppingCart size={32} />
                            </div>
                            <p className="text-sm">Select items from the grid<br />to add them to the cart</p>
                        </div>
                    ) : (
                        cart.map(item => (
                            <div key={item.id} className="group flex flex-col gap-2 bg-white p-3 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                                <div className="flex justify-between items-start gap-2">
                                    <span className="font-semibold text-gray-800 leading-tight">{item.name}</span>
                                    <span className="font-bold text-gray-900">₱{(item.price * item.quantity).toFixed(2)}</span>
                                </div>

                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-gray-500 text-xs">₱{item.price.toFixed(2)} each</span>

                                    <div className="flex items-center gap-3 bg-gray-50 rounded-lg p-1">
                                        <button
                                            onClick={() => updateQuantity(item.id, -1)}
                                            className="w-6 h-6 flex items-center justify-center bg-white rounded shadow-sm text-gray-600 hover:text-sage-600 active:scale-95 transition-all"
                                        >
                                            <Minus size={14} />
                                        </button>
                                        <span className="font-mono font-medium w-4 text-center">{item.quantity}</span>
                                        <button
                                            onClick={() => updateQuantity(item.id, 1)}
                                            className="w-6 h-6 flex items-center justify-center bg-white rounded shadow-sm text-gray-600 hover:text-sage-600 active:scale-95 transition-all"
                                        >
                                            <Plus size={14} />
                                        </button>
                                    </div>

                                    <button
                                        onClick={() => removeFromCart(item.id)}
                                        className="text-gray-300 hover:text-red-500 transition-colors p-1 opacity-0 group-hover:opacity-100"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="p-6 bg-white border-t border-gray-100 shadow-[0_-4px_20px_-5px_rgba(0,0,0,0.05)] z-10">
                    <div className="space-y-3 mb-6">
                        <div className="flex justify-between text-gray-500 text-sm">
                            <span>Subtotal</span>
                            <span>₱{cartTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-xl font-black text-gray-900 pb-4 border-b border-gray-100">
                            <span>Total</span>
                            <span>₱{cartTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>

                        <div className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                            <span className="text-sm font-semibold text-gray-700">Payment Status</span>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setIsPaid(false)}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all border ${!isPaid ? 'bg-red-100 text-red-700 border-red-200' : 'bg-white text-gray-400 border-gray-200'}`}
                                >
                                    Charge (Debt)
                                </button>
                                <button
                                    onClick={() => setIsPaid(true)}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all border ${isPaid ? 'bg-green-100 text-green-700 border-green-200' : 'bg-white text-gray-400 border-gray-200'}`}
                                >
                                    Paid Now
                                </button>
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={handleCheckout}
                        disabled={!selectedEmployeeId || cart.length === 0 || isCheckingOut}
                        className={`w-full py-4 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 text-lg
                            ${(!selectedEmployeeId || cart.length === 0)
                                ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                                : 'bg-gray-900 hover:bg-black hover:shadow-xl active:scale-95 hover:translate-y-[-2px]'
                            }
                        `}
                    >
                        {isCheckingOut ? (
                            <span className="animate-pulse">Processing...</span>
                        ) : (
                            <>
                                <span>Checkout</span>
                                <CheckCircle2 size={24} className="opacity-80" />
                            </>
                        )}
                    </button>

                    {successMsg && (
                        <div className="mt-3 text-center p-2 bg-green-50 text-green-700 rounded-lg text-sm font-medium animate-in fade-in slide-in-from-bottom-2 border border-green-100 flex items-center justify-center gap-2">
                            <CheckCircle2 size={16} /> {successMsg}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SalesTab;
