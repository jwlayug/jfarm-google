import React, { forwardRef } from 'react';
import { PrintHeader } from './SummaryComponents';
import { Land } from '../../types';

interface LandPrintTemplateProps {
    lands: Land[];
    filteredTravels: any[];
    selectedLandId: string;
    helpers: {
        formatCurrency: (amount: number) => string;
        getPlateName: (id: string) => string;
        getDestName: (id: string) => string;
    };
}

export const LandPrintTemplate = forwardRef<HTMLDivElement, LandPrintTemplateProps>(({
    lands,
    filteredTravels,
    selectedLandId,
    helpers
}, ref) => {
    const { formatCurrency, getPlateName, getDestName } = helpers;

    return (
        <div
            ref={ref}
            style={{ position: 'fixed', top: 0, left: -9999, width: '794px', minHeight: '1123px', backgroundColor: 'white' }}
            className="text-slate-800 font-sans"
        >
            <div className="print-header">
                <PrintHeader title="Land Travel Summary Report" />
            </div>
            <div className="px-8 pb-10 space-y-8">
                {(() => {
                    if (!lands || !filteredTravels) return null;

                    // 1. Get Relevant Lands
                    // Always create a copy to avoid mutating state
                    let landsToPrint: Land[] = [];

                    if (selectedLandId !== 'all') {
                        landsToPrint = lands.filter(l => l.id === selectedLandId);
                    } else {
                        // Optional: Only show lands that actually have travels in the current filtered view
                        const activeLandIds = new Set(filteredTravels.map(t => t.land));
                        landsToPrint = lands.filter(l => activeLandIds.has(l.id));
                    }

                    // Sort Lands A-Z (Safe sort)
                    landsToPrint.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

                    return landsToPrint.map(land => {
                        if (!land) return null;

                        // 2. Get Travels for this Land
                        const landTravels = filteredTravels
                            .filter(t => t.land === land.id)
                            .sort((a, b) => {
                                // Sort Oldest First
                                const dateA = new Date(a.date || a.name || '').getTime();
                                const dateB = new Date(b.date || b.name || '').getTime();
                                return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB);
                            });

                        if (landTravels.length === 0) return null;

                        // Calculate Land Totals
                        const landTotals = landTravels.reduce((acc: any, curr: any) => ({
                            tons: acc.tons + (curr.tons || 0),
                            bags: acc.bags + (curr.bags || 0),
                            molasses: acc.molasses + (curr.molasses || 0),
                            income: acc.income + (curr.totalIncome || 0),
                            expenses: acc.expenses + (curr.totalExpenses || 0),
                            net: acc.net + (curr.netIncome || 0),
                            gainLoss: acc.gainLoss + ((curr.bags || 0) - (curr.tons || 0)) * (curr.sugarcane_price || 0)
                        }), { tons: 0, bags: 0, molasses: 0, income: 0, expenses: 0, net: 0, gainLoss: 0 });

                        return (
                            <div key={land.id} className="break-inside-avoid mb-8">
                                {/* Land Header */}
                                <div className="border-b-2 border-sage-600 pb-2 mb-4 flex justify-between items-end">
                                    <h1 className="text-2xl font-bold text-sage-800 uppercase tracking-tight">{land.name || 'Unnamed Land'}</h1>
                                    <div className="text-right">
                                        <div className="text-[10px] uppercase font-bold text-sage-500">Total Net Income</div>
                                        <div className={`text-xl font-bold font-mono ${landTotals.net >= 0 ? 'text-sage-700' : 'text-red-600'}`}>
                                            {formatCurrency(Math.abs(landTotals.net))}
                                        </div>
                                    </div>
                                </div>

                                {/* Travels Table */}
                                <table className="w-full text-left text-xs mb-2">
                                    <thead className="bg-sage-50 text-sage-600 uppercase font-bold border-b border-sage-200">
                                        <tr>
                                            <th className="px-2 py-2">Date</th>
                                            <th className="px-2 py-2">Route</th>
                                            <th className="px-2 py-2 text-right">Tons→Bags</th>
                                            <th className="px-2 py-2 text-right">Mol</th>
                                            <th className="px-2 py-2 text-right">Income</th>
                                            <th className="px-2 py-2 text-right">Expenses</th>
                                            <th className="px-2 py-2 text-right">Net</th>
                                            <th className="px-2 py-2 text-right">Gain/Loss</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {landTravels.map((t: any, idx: number) => (
                                            <tr key={t.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                                                <td className="px-2 py-1.5 font-medium text-slate-700 whitespace-nowrap">
                                                    {new Date(t.date || t.name || '').toLocaleDateString() !== 'Invalid Date' ? new Date(t.date || t.name || '').toLocaleDateString() : '-'}
                                                </td>

                                                <td className="px-2 py-1.5 text-slate-500 text-[10px]">
                                                    <div>{getPlateName(t.plateNumber)} ➝ {getDestName(t.destination)}</div>
                                                    {t.ticketOwner && <div className="text-slate-400 italic">Owner: {t.ticketOwner}</div>}
                                                </td>
                                                <td className="px-2 py-1.5 text-right text-slate-700">{t.tons?.toFixed(2) || '0.00'}→{t.bags?.toFixed(2) || '0.00'}</td>
                                                <td className="px-2 py-1.5 text-right text-slate-600">{t.molasses?.toFixed(2) || '-'}</td>
                                                <td className="px-2 py-1.5 text-right text-emerald-600 font-mono">{formatCurrency(t.totalIncome || 0)}</td>
                                                <td className="px-2 py-1.5 text-right text-red-500 font-mono">{formatCurrency(t.totalExpenses || 0)}</td>
                                                <td className={`px-2 py-1.5 text-right font-mono font-bold ${t.netIncome >= 0 ? 'text-blue-700' : 'text-red-600'}`}>
                                                    {formatCurrency(Math.abs(t.netIncome || 0))}
                                                </td>
                                                <td className="px-2 py-1.5 text-right font-mono text-xs">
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
                                    {/* Land Footer/Summary Row */}
                                    <tfoot className="bg-sage-100/50 font-bold text-sage-800 border-t border-sage-300">
                                        <tr>
                                            <td></td>
                                            <td className="px-2 py-2 text-right uppercase text-[10px] tracking-wider">Total</td>
                                            <td className="px-2 py-2 text-right">{landTotals.tons.toFixed(2)}→{landTotals.bags.toFixed(2)}</td>
                                            <td className="px-2 py-2 text-right">{landTotals.molasses.toFixed(2)}</td>
                                            <td className="px-2 py-2 text-right text-emerald-700">{formatCurrency(landTotals.income)}</td>
                                            <td className="px-2 py-2 text-right text-red-600 font-mono">{formatCurrency(landTotals.expenses)}</td>
                                            <td className={`px-2 py-2 text-right ${landTotals.net >= 0 ? 'text-blue-800' : 'text-red-600'}`}>
                                                {formatCurrency(Math.abs(landTotals.net))}
                                            </td>
                                            <td className={`px-2 py-2 text-right ${landTotals.gainLoss >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                                                {formatCurrency(Math.abs(landTotals.gainLoss))}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        );
                    });
                })()}
            </div>
        </div>
    );
});
