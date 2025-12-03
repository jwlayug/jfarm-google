import React from 'react';
import { Sprout } from 'lucide-react';

// --- UI COMPONENTS ---

export const SummaryCard = ({ label, value, colorClass, icon: Icon, subValue }: any) => (
    <div className={`p-3 rounded-xl shadow-sm border transition-all duration-200 ${colorClass}`}>
        <div className="flex justify-between items-start mb-1">
            <p className="text-[9px] font-bold uppercase tracking-wider opacity-70 truncate">{label}</p>
            {Icon && <div className="p-1 rounded-md bg-white/50"><Icon size={12} /></div>}
        </div>
        <p className="text-xl font-bold tracking-tight truncate">{value}</p>
        {subValue && <p className="text-[9px] mt-0.5 opacity-70 font-medium">{subValue}</p>}
    </div>
);

export const PaginationControls = ({ totalItems, totalPages, indexOfFirstItem, indexOfLastItem, currentPage, setCurrentPage }: any) => (
    <div className="p-4 border-t border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-sage-500">
        <div>Showing {totalItems > 0 ? indexOfFirstItem + 1 : 0} to {Math.min(indexOfLastItem, totalItems)} of {totalItems} entries</div>
        <div className="flex gap-1">
            <button
                onClick={() => setCurrentPage((p: number) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50"
            >
                Previous
            </button>
            <button
                onClick={() => setCurrentPage((p: number) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50"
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
