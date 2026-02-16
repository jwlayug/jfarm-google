import React, { forwardRef } from 'react';
import { Calendar, DollarSign, CreditCard } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Cell, LabelList } from 'recharts';
import { PrintHeader, EmployeePrintCard, PrintStatCard } from './SummaryComponents';

interface GeneralPrintTemplateProps {
    activeTab: 'employee' | 'group' | 'land';
    filteredTravels: any[];
    printEmpAggregates: any;
    printEmployeeData: any[];
    travelAggregates: any;
    travelSummaryData: any[];
    printChartData: any[];
    helpers: {
        formatCurrency: (amount: number) => string;
        getBagsColor: (tons: number, bags: number) => string;
        getLandName: (id: string) => string;
        getPlateName: (id: string) => string;
        getDestName: (id: string) => string;
        getEmployeeName: (id: string) => string;
        getDayOfWeek: (dateStr?: string, nameStr?: string) => string;
    };
}

export const GeneralPrintTemplate = forwardRef<HTMLDivElement, GeneralPrintTemplateProps>(({
    activeTab,
    filteredTravels,
    printEmpAggregates,
    printEmployeeData,
    travelAggregates,
    travelSummaryData,
    printChartData,
    helpers
}, ref) => {
    const { formatCurrency, getBagsColor, getLandName, getPlateName, getDestName, getEmployeeName, getDayOfWeek } = helpers;

    return (
        <div
            ref={ref}
            style={{ position: 'fixed', top: 0, left: -9999, width: '794px', minHeight: '1123px', backgroundColor: 'white' }}
            className="text-slate-800 font-sans"
        >
            <PrintHeader title={`${activeTab === 'employee' ? 'Employee' : activeTab === 'group' ? 'Group' : 'Land'} Summary Report`} />

            <div className="px-6 pb-8 space-y-6">
                {/* --- Employee Summary Specific Layout --- */}
                {activeTab === 'employee' && (
                    <div className="grid grid-cols-3 gap-4 mb-6">
                        <EmployeePrintCard
                            label="Total Trips"
                            value={filteredTravels.length}
                            colorBg="bg-blue-50"
                            colorText="text-blue-600"
                            icon={Calendar}
                        />
                        <EmployeePrintCard
                            label="Total Wages Paid"
                            value={formatCurrency(printEmpAggregates.totalWages)}
                            colorBg="bg-emerald-50"
                            colorText="text-emerald-700"
                            icon={DollarSign}
                        />
                        <EmployeePrintCard
                            label="Unpaid Debt"
                            value={formatCurrency(printEmpAggregates.totalDebts)}
                            colorBg="bg-amber-50"
                            colorText="text-amber-700"
                            icon={CreditCard}
                        />
                    </div>
                )}

                {/* --- Financial Summary Cards (For Group/Land) --- ....*/}
                {(activeTab === 'group' || activeTab === 'land') && (
                    <>
                        <div className="grid grid-cols-4 gap-2 items-stretch">
                            <PrintStatCard label="Trips" value={travelAggregates.count} accentColor="border-blue-200" />
                            <PrintStatCard label="Tons - Bags | Mol" value={`${travelAggregates.tons.toFixed(2)}➝${travelAggregates.bags.toFixed(2)} | ${travelAggregates.molasses.toFixed(2)}`} accentColor="border-yellow-200" />
                            <PrintStatCard label="Income" value={formatCurrency(travelAggregates.income)} accentColor="border-emerald-200" />
                            <PrintStatCard label="Expenses" value={formatCurrency(travelAggregates.expenses)} accentColor="border-red-200" />
                            <PrintStatCard label="Gain/Loss (tons-bags)*sugarprice" value={formatCurrency(travelAggregates.totalGainLoss)} accentColor={travelAggregates.totalGainLoss >= 0 ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'} />
                            <PrintStatCard label="Net" value={formatCurrency(travelAggregates.net)} accentColor={travelAggregates.net >= 0 ? 'border-sage-400 bg-sage-50' : 'border-red-400 bg-red-50'} />
                        </div>

                        {/* --- Charts Section --- */}
                        <div className="grid grid-cols-3 gap-4 h-56">
                            <div className="col-span-2 bg-white border border-slate-200 rounded-xl p-3">
                                <h4 className="text-[10px] font-bold text-slate-500 uppercase mb-2 text-center">Financial Overview</h4>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={printChartData} layout="horizontal" margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#64748b' }} />
                                        <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40} isAnimationActive={false}>
                                            {printChartData.map((entry: any, index: number) => (
                                                <Cell key={`cell-${index}`} fill={entry.fill} />
                                            ))}
                                            <LabelList dataKey="value" position="inside" formatter={(val: number) => formatCurrency(val)} style={{ fill: 'white', fontWeight: 'normal', fontSize: '7px' }} />
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="col-span-1 bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-center items-center text-center">
                                <div className="mb-3">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Profit Margin</p>
                                    <p className="text-2xl font-bold text-sage-700">
                                        {travelAggregates.income > 0
                                            ? `${((travelAggregates.net / travelAggregates.income) * 100).toFixed(1)}%`
                                            : '0%'}
                                    </p>
                                </div>
                                <div className="w-full h-px bg-slate-200 my-2"></div>
                                <div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Avg Net / Trip</p>
                                    <p className="text-lg font-bold text-slate-600">
                                        {travelAggregates.count > 0
                                            ? formatCurrency(travelAggregates.net / travelAggregates.count)
                                            : '₱0'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {/* Table Data */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs">
                        <thead className={activeTab === 'employee' ? 'bg-[#F1F3E0] text-sage-700 uppercase font-bold tracking-wider' : 'bg-slate-100 text-slate-600 uppercase font-bold'}>
                            <tr>
                                {activeTab === 'employee' ? (
                                    <>
                                        <th className="px-4 py-3 text-center">Days Worked</th>
                                        <th className="px-4 py-3 text-right">Employee</th>
                                        <th className="px-4 py-3 text-left">Total Earnings</th>
                                        <th className="px-4 py-3 text-right">Unpaid Debt</th>
                                    </>
                                ) : (
                                    <>
                                        {activeTab === 'land' && <th className="px-3 py-2">Land</th>}
                                        <th className="px-3 py-2">Travel / Route</th>
                                        <th className="px-3 py-2 text-right">Ton-Bag</th>
                                        <th className="px-3 py-2 text-right">Mol</th>
                                        <th className="px-3 py-2 text-right">Income</th>
                                        <th className="px-3 py-2 text-right">Expense</th>
                                        <th className="px-3 py-2 text-right">Net</th>
                                        <th className="px-3 py-2 text-right">Gain/Loss</th>
                                    </>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {activeTab === 'employee' ? printEmployeeData.map((emp, i) => (
                                <tr key={emp.id} className="bg-white">
                                    <td className="px-6 py-4 text-center">
                                        <span className=" text-blue-700 px-2.5 py-1 rounded-lg  text-xs whitespace-nowrap">
                                            {emp.daysWorked}
                                        </span>
                                        <span>-</span>
                                        <span className="text-red-700 px-2.5 py-1 rounded-lg  text-xs whitespace-nowrap">
                                            {emp.daysAbsent}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-sage-800  text-right">{emp.name}</td>
                                    <td className="px-4 py-3 text-emerald-600  font-mono text-left">{formatCurrency(emp.totalWage)}</td>
                                    <td className="px-4 py-3 text-right text-red-500  font-mono">{emp.unpaidDebt > 0 ? formatCurrency(emp.unpaidDebt) : '-'}</td>
                                </tr>
                            )) : travelSummaryData.map((t, i) => (
                                <tr key={t.id} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                                    {activeTab === 'land' && (
                                        <td className="px-3 py-1.5 text-slate-700 font-medium">
                                            {getLandName(t.land)}
                                        </td>
                                    )}
                                    <td className="px-3 py-1.5">
                                        <div className="text-slate-800 ">{t.name}</div>
                                        <div className="text-[9px] text-slate-500">{getDayOfWeek(t.date, t.name)} ➝ {getPlateName(t.plateNumber)} ➝ {getDestName(t.destination)}</div>
                                        {t.sugarcane_price !== undefined && <div className="text-[9px] text-slate-400">Sugarcane Price: {formatCurrency(t.sugarcane_price)}</div>}
                                    </td>
                                    <td className="px-3 py-1.5 text-right text-slate-700">
                                        {t.tons.toFixed(2)} ➝ <span className={`font-bold ${getBagsColor(t.tons, t.bags)}`}>{t.bags.toFixed(2)}</span>
                                    </td>
                                    <td className="px-3 py-1.5 text-right text-slate-700">
                                        {t.molasses ? t.molasses.toFixed(2) : '-'}
                                    </td>
                                    <td className="px-3 py-1.5 text-right text-emerald-600 font-mono">{formatCurrency(t.totalIncome)}</td>
                                    <td className="px-3 py-1.5 text-right text-red-500 font-mono">{formatCurrency(t.totalExpenses)}</td>
                                    <td className="px-3 py-1.5 text-right text-slate-700 font-mono ">{formatCurrency(Math.abs(t.netIncome))}</td>
                                    <td className="px-3 py-1.5 text-right font-mono text-xs">
                                        {(() => {
                                            const diff = (t.bags || 0) - (t.tons || 0);
                                            const value = diff * (t.sugarcane_price || 0);
                                            if (value === 0) return <span className="text-slate-400">-</span>;
                                            return (
                                                <span className={value > 0 ? 'text-emerald-600' : 'text-red-600'}>
                                                    {formatCurrency(Math.abs(value))}
                                                </span>
                                            );
                                        })()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
});
