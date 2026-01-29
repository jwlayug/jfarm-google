import React, { useMemo, useState } from 'react';
import { X, FileText, TrendingUp, TrendingDown } from 'lucide-react';
import { Land } from '../../types';
import { useFarmData } from '../../context/FarmContext';

interface LandSummaryModalProps {
    isOpen: boolean;
    onClose: () => void;
    land: Land;
}

interface SummaryRow {
    date: string; // Used as ID and display name
    netIncome: number;
    landExpense: number;
    newIncome: number;
}

const LandSummaryModal: React.FC<LandSummaryModalProps> = ({ isOpen, onClose, land }) => {
    const { travels, landExpenses, groups, drivers } = useFarmData();
    const [activeTab, setActiveTab] = useState<'income' | 'expenses'>('income');

    if (!isOpen) return null;

    // 1. Get Travels for this Land
    const landTravels = travels.filter(t => t.land === land.id);

    // 2. Get Expenses for this Land
    const curLandExpenses = landExpenses.filter(e => e.landId === land.id);

    // 3. Combine by Date (Only for Header Totals)
    const summaryData = useMemo(() => {
        const dataMap = new Map<string, SummaryRow>();

        // Process Travels
        landTravels.forEach(t => {
            const date = t.date || 'Unknown Date';
            const existing = dataMap.get(date) || { date, netIncome: 0, landExpense: 0, newIncome: 0 };

            // --- Calculate Net Income ---
            const sugarIncome = (t.sugarcane_price || 0) * (t.bags || 0);
            const molassesIncome = (t.molasses_price || 0) * (t.molasses || 0);
            const totalIncome = sugarIncome + molassesIncome;

            const group = groups.find(g => g.id === t.groupId);
            const groupWage = group?.wage || 0;
            const totalWagePot = (t.tons || 0) * groupWage;

            const driverTip = t.driverTip || 0;
            const driverRec = drivers.find(d => d.employeeId === t.driver);
            const driverBaseWage = driverRec?.wage || 0;
            const driverWageLeft = Math.max(0, driverBaseWage - driverTip);

            const otherExp = t.expenses?.reduce((sum, exp) => sum + exp.amount, 0) || 0;

            const totalTravelExpenses = totalWagePot + driverTip + driverWageLeft + otherExp;
            const netIncome = totalIncome - totalTravelExpenses;

            existing.netIncome += netIncome;
            dataMap.set(date, existing);
        });

        // Process Land Expenses
        curLandExpenses.forEach(e => {
            const date = e.date;
            const existing = dataMap.get(date) || { date, netIncome: 0, landExpense: 0, newIncome: 0 };
            existing.landExpense += e.amount;
            dataMap.set(date, existing);
        });

        const rows = Array.from(dataMap.values()).map(row => ({
            ...row,
            newIncome: row.netIncome - row.landExpense
        }));

        return rows;
    }, [landTravels, curLandExpenses, groups, drivers]);

    // Totals
    const totalNetIncome = summaryData.reduce((sum, r) => sum + r.netIncome, 0);
    const totalLandExpenses = summaryData.reduce((sum, r) => sum + r.landExpense, 0);
    const totalNewIncome = totalNetIncome - totalLandExpenses;

    // Process List Data for Tabs
    const incomeList = useMemo(() => {
        return landTravels.map(t => {
            const sugarIncome = (t.sugarcane_price || 0) * (t.bags || 0);
            const molassesIncome = (t.molasses_price || 0) * (t.molasses || 0);
            const totalIncome = sugarIncome + molassesIncome;

            const group = groups.find(g => g.id === t.groupId);
            const groupWage = group?.wage || 0;
            const totalWagePot = (t.tons || 0) * groupWage;

            const driverTip = t.driverTip || 0;
            const driverRec = drivers.find(d => d.employeeId === t.driver);
            const driverBaseWage = driverRec?.wage || 0;
            const driverWageLeft = Math.max(0, driverBaseWage - driverTip);

            const otherExp = t.expenses?.reduce((sum, exp) => sum + exp.amount, 0) || 0;
            const totalTravelExpenses = totalWagePot + driverTip + driverWageLeft + otherExp;
            const netIncome = totalIncome - totalTravelExpenses;

            return { ...t, netIncome };
        }).sort((a, b) => new Date(b.date || '').getTime() - new Date(a.date || '').getTime());
    }, [landTravels, groups, drivers]);

    const expenseList = useMemo(() => {
        return [...curLandExpenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [curLandExpenses]);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col h-[85vh]">
                <div className="bg-sage-600 px-6 py-4 flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-white font-bold text-lg flex items-center gap-2">
                            <FileText size={20} />
                            Summary - {land.name}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sage-100 text-sm">
                            {(land.size && land.size > 0) && (
                                <span className="flex items-center gap-1 bg-sage-700/50 px-2 py-0.5 rounded text-xs border border-sage-500/30">
                                    Size: {land.size}
                                </span>
                            )}
                            {land.isRent && (
                                <>
                                    <span className="flex items-center gap-1 bg-amber-500/20 text-amber-100 px-2 py-0.5 rounded text-xs border border-amber-500/30">
                                        Rented: {land.rentDuration} Yrs ({land.rentYears})
                                    </span>
                                    <span className="flex items-center gap-1 bg-amber-500/20 text-amber-100 px-2 py-0.5 rounded text-xs border border-amber-500/30">
                                        Rent Cost: ₱{((land.rentDuration || 0) * (land.rentCost || 0)).toLocaleString()}
                                    </span>
                                </>
                            )}
                            {!land.size && !land.isRent && (
                                <span>Financial Overview</span>
                            )}
                        </div>
                    </div>
                    <button onClick={onClose} className="text-sage-200 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-4 bg-sage-50 border-b border-sage-100 grid grid-cols-3 gap-4 shrink-0">
                    <div className="bg-white p-3 rounded-lg border border-sage-100 shadow-sm">
                        <div className="text-xs text-sage-500 font-medium uppercase mb-1">Total Income</div>
                        <div className="text-xl font-bold text-emerald-600">₱{totalNetIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-sage-100 shadow-sm">
                        <div className="text-xs text-sage-500 font-medium uppercase mb-1">Total Land Expenses</div>
                        <div className="text-xl font-bold text-red-500">₱{totalLandExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-sage-100 shadow-sm">
                        <div className="text-xs text-sage-500 font-medium uppercase mb-1">Net Income</div>
                        <div className={`text-xl font-bold ${totalNewIncome >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                            ₱{totalNewIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-sage-100 shrink-0">
                    <button
                        onClick={() => setActiveTab('income')}
                        className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors
                            ${activeTab === 'income' ? 'text-emerald-600 border-b-2 border-emerald-500 bg-emerald-50/50' : 'text-gray-500 hover:text-emerald-600'}
                        `}
                    >
                        <TrendingUp size={16} /> Income (Travels)
                    </button>
                    <button
                        onClick={() => setActiveTab('expenses')}
                        className={`flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 transition-colors
                            ${activeTab === 'expenses' ? 'text-red-600 border-b-2 border-red-500 bg-red-50/50' : 'text-gray-500 hover:text-red-600'}
                        `}
                    >
                        <TrendingDown size={16} /> Expenses
                    </button>
                </div>

                <div className="overflow-y-auto p-0 flex-1 bg-white">
                    {activeTab === 'income' && (
                        <div className="p-4">
                            {incomeList.length > 0 ? (
                                <div className="space-y-2">
                                    {incomeList.map((travel) => (
                                        <div key={travel.id} className="flex items-center justify-between p-3 bg-white border border-sage-100 rounded-lg hover:shadow-sm transition-shadow">
                                            <div>
                                                <div className="font-bold text-sage-800">
                                                    {travel.date ? new Date(travel.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : travel.name}
                                                </div>
                                                <div className="text-xs text-sage-500">
                                                    Sugarcane Price: ₱{(travel.sugarcane_price || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </div>
                                            </div>
                                            <div className={`font-mono font-bold ${travel.netIncome >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                                ₱{travel.netIncome.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-sage-400">No travels recorded.</div>
                            )}
                        </div>
                    )}

                    {activeTab === 'expenses' && (
                        <div className="p-4">
                            {expenseList.length > 0 ? (
                                <div className="space-y-2">
                                    {expenseList.map((expense) => (
                                        <div key={expense.id} className="flex items-center justify-between p-3 bg-white border border-sage-100 rounded-lg hover:shadow-sm transition-shadow">
                                            <div>
                                                <div className="font-bold text-sage-800">{expense.name}</div>
                                                <div className="text-xs text-sage-400">
                                                    {expense.date ? new Date(expense.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'No Date'}
                                                    {expense.description && ` • ${expense.description}`}
                                                </div>
                                            </div>
                                            <div className="font-mono font-bold text-red-500">
                                                ₱{expense.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-sage-400">No land expenses recorded.</div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default LandSummaryModal;
