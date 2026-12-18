import React from 'react';
import { Sprout } from 'lucide-react';

// --- UI COMPONENTS ---

export const SummaryCard = ({ label, value, colorClass = 'text-sage-900', icon: Icon, iconBgClass = 'bg-sage-50 text-sage-600', subValue }: any) => (
    <div className="bg-white p-4 rounded-2xl border border-sage-200/70 transition-colors hover:border-sage-300/80 flex flex-col justify-between">
        <div className="flex justify-between items-start gap-2 mb-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 truncate">{label}</p>
            {Icon && (
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconBgClass}`}>
                    <Icon size={14} />
                </div>
            )}
        </div>
        <div>
            <p className={`text-xl font-bold tracking-tight tabular-nums truncate ${colorClass}`}>{value}</p>
            {subValue && <div className="text-[11px] mt-1 text-sage-500 font-medium">{subValue}</div>}
        </div>
    </div>
);

export const PaginationControls = ({ totalItems, totalPages, indexOfFirstItem, indexOfLastItem, currentPage, setCurrentPage, entriesPerPage, setEntriesPerPage }: any) => (
    <div className="px-5 py-3.5 border-t border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-sage-500 bg-sage-50/30">
        <div className="flex items-center gap-3">
            <span className="tabular-nums">
                Showing {totalItems > 0 ? indexOfFirstItem + 1 : 0}–{Math.min(indexOfLastItem, totalItems)} of {totalItems}
            </span>
            {setEntriesPerPage && (
                <select
                    value={entriesPerPage}
                    onChange={(e) => { setEntriesPerPage(Number(e.target.value)); setCurrentPage(1); }}
                    className="bg-white border border-sage-200/80 rounded-lg px-2 py-1 text-xs text-sage-700 focus:outline-none focus:border-sage-400"
                    aria-label="Rows per page"
                >
                    <option value={10}>10 / page</option>
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                </select>
            )}
        </div>
        <div className="flex items-center gap-1.5">
            <button
                onClick={() => setCurrentPage((p: number) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="px-3 py-1.5 bg-white border border-sage-200/80 rounded-lg hover:bg-sage-50 text-xs font-medium text-sage-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
                Previous
            </button>
            <span className="px-2 tabular-nums text-sage-400">
                {totalPages > 0 ? `${currentPage} / ${totalPages}` : '0 / 0'}
            </span>
            <button
                onClick={() => setCurrentPage((p: number) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || totalPages === 0}
                className="px-3 py-1.5 bg-white border border-sage-200/80 rounded-lg hover:bg-sage-50 text-xs font-medium text-sage-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
                Next
            </button>
        </div>
    </div>
);

// --- PRINT COMPONENTS ---

export const PrintStatCard = ({ label, value, subText, accentColor = 'border-sage-200' }: any) => (
    <div className={`bg-white px-2 py-2 rounded-lg border ${accentColor} shadow-sm flex flex-col justify-center h-full`}>
        <div>
            <p className="text-[7px] uppercase font-bold text-gray-500 mb-0.5 tracking-wider">{label}</p>
            <p className="text-[10px] font-bold text-gray-800 leading-normal">{value}</p>
        </div>
        {subText && <p className="text-[7px] text-gray-400 mt-0.5 leading-none">{subText}</p>}
    </div>
);

export const EmployeePrintCard = ({ label, value, colorBg, colorText, icon: Icon }: any) => (
    <div className={`${colorBg} p-5 rounded-xl flex flex-col justify-between h-28`}>
        <div className="flex justify-between items-start">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${colorText} opacity-70`}>{label}</span>
            {Icon && <Icon size={18} className={`${colorText} opacity-80`} />}
        </div>
        <div className={`text-3xl font-bold ${colorText} mt-auto`}>{value}</div>
    </div>
);

export const PrintHeader = ({ title }: { title: string }) => (
    <div className="bg-sage-600 p-6 flex justify-between items-center text-white mb-4">
        <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-sage-600 shadow-lg">
                <Sprout size={20} />
            </div>
            <div>
                <h1 className="text-2xl font-bold tracking-tight">JFarm</h1>
                <p className="text-sage-200 text-[10px] tracking-widest uppercase">SUGARCANE MANAGEMENT SYSTEM</p>
            </div>
        </div>
        <div className="text-right">
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="text-sage-200 mt-0.5 text-xs">Generated: {new Date().toLocaleDateString()}</p>
        </div>
    </div>
);
