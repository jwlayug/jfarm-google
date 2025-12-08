import React, { useState } from 'react';
import {
    X,
    MapPin,
    Truck,
    Calendar as CalendarIcon,
    Hash,
    User,
    Ticket,
    Weight,
    Coins,
    Package,
    Droplets
} from 'lucide-react';
import { Travel } from '../../types';
import { useFarmData } from '../../context/FarmContext';

interface CalendarEventModalProps {
    isOpen: boolean;
    onClose: () => void;
    travel: Travel | null;
    landName?: string;
    driverName?: string;
    destinationName?: string;
    plateName?: string;
}

const CalendarEventModal: React.FC<CalendarEventModalProps> = ({
    isOpen,
    onClose,
    travel,
    landName = 'Unknown Land',
    driverName = 'Unknown Driver',
    destinationName = 'Unknown Destination',
    plateName = 'Unknown Plate'
}) => {
    const { employees } = useFarmData();
    const [activeTab, setActiveTab] = useState<'present' | 'absent'>('present');

    if (!isOpen || !travel) return null;

    const presentEmployees = travel.attendance?.filter(a => a.present) || [];
    const absentEmployees = travel.attendance?.filter(a => !a.present) || [];

    const StatCard = ({ icon: Icon, label, value, subValue, colorClass = "text-sage-600 bg-sage-50" }: { icon: any, label: string, value: string | number | undefined, subValue?: string, colorClass?: string }) => (
        <div className="flex flex-col p-3 rounded-2xl bg-gray-50/80 border border-gray-100 hover:border-sage-200 transition-colors group">
            <div className="flex items-center gap-2 mb-2">
                <div className={`w-6 h-6 rounded-lg ${colorClass} flex items-center justify-center`}>
                    <Icon size={14} strokeWidth={2.5} />
                </div>
                <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400 group-hover:text-sage-500 transition-colors">
                    {label}
                </span>
            </div>
            <div className="mt-auto">
                <p className="font-bold text-gray-800 text-sm truncate" title={String(value)}>
                    {value ?? 'N/A'}
                </p>
                {subValue && <p className="text-[10px] text-gray-400 mt-0.5">{subValue}</p>}
            </div>
        </div>
    );

    return (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] ring-1 ring-black/5">

                {/* Header Section */}
                <div className="px-6 py-5 bg-white border-b border-gray-100 flex justify-between items-start shrink-0">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="bg-sage-100 text-sage-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide">
                                Travel Event
                            </span>
                            <div className="flex items-center gap-1.5 text-gray-400 text-xs font-medium">
                                <CalendarIcon size={12} />
                                <span>{travel.date || 'No Date'}</span>
                            </div>
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                            Trip Details
                        </h2>
                    </div>

                    <button
                        onClick={onClose}
                        className="p-2 rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Scrollable Content */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">

                    {/* Route Visualization */}
                    <div className="relative flex items-center justify-between p-1">
                        {/* Connecting Line */}
                        <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-gradient-to-r from-sage-200 via-gray-200 to-sage-200 -z-10 mt-[-8px]"></div>

                        <div className="flex flex-col items-center gap-2 z-10">
                            <div className="w-8 h-8 rounded-full bg-white border-2 border-sage-500 shadow-sm flex items-center justify-center text-sage-600">
                                <MapPin size={14} strokeWidth={2.5} />
                            </div>
                            <div className="text-center">
                                <p className="text-[10px] font-bold text-sage-500 uppercase tracking-wide mb-0.5">Origin</p>
                                <p className="text-xs font-bold text-gray-800 max-w-[100px] truncate" title={landName}>
                                    {landName}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col items-center gap-1 -mt-4 bg-white px-2">
                            <div className="bg-sage-50 text-sage-600 p-1.5 rounded-lg">
                                <Truck size={16} />
                            </div>
                        </div>

                        <div className="flex flex-col items-center gap-2 z-10">
                            <div className="w-8 h-8 rounded-full bg-sage-500 shadow-sm flex items-center justify-center text-white">
                                <MapPin size={14} strokeWidth={2.5} />
                            </div>
                            <div className="text-center">
                                <p className="text-[10px] font-bold text-sage-500 uppercase tracking-wide mb-0.5">Destination</p>
                                <p className="text-xs font-bold text-gray-800 max-w-[100px] truncate" title={destinationName}>
                                    {destinationName}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Primary Stats */}
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2 after:h-px after:flex-1 after:bg-gray-100">
                            Core Info
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                            <StatCard
                                icon={User}
                                label="Driver"
                                value={driverName}
                                colorClass="bg-blue-50 text-blue-600"
                            />
                            <StatCard
                                icon={Hash}
                                label="Plate No."
                                value={plateName}
                                colorClass="bg-indigo-50 text-indigo-600"
                            />
                            <StatCard
                                icon={Ticket}
                                label="Ticket"
                                value={travel.ticket}
                                colorClass="bg-amber-50 text-amber-600"
                            />
                            <StatCard
                                icon={Weight}
                                label="Net Weight"
                                value={travel.tons ? `${travel.tons} tons` : '0'}
                                colorClass="bg-emerald-50 text-emerald-600"
                            />
                        </div>
                    </div>

                    {/* Production Data */}
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2 after:h-px after:flex-1 after:bg-gray-100">
                            Production Stats
                        </h3>
                        {(!travel.bags && !travel.sugarcane_price && !travel.molasses && !travel.molasses_price) ? (
                            <div className="p-4 rounded-xl border border-dashed border-gray-200 text-center">
                                <p className="text-xs text-gray-400 font-medium">No additional production data recorded.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-3">
                                {travel.bags && (
                                    <StatCard
                                        icon={Package}
                                        label="Bags"
                                        value={travel.bags}
                                        colorClass="bg-orange-50 text-orange-600"
                                    />
                                )}
                                {travel.sugarcane_price && (
                                    <StatCard
                                        icon={Coins}
                                        label="Sugarcane Price"
                                        value={travel.sugarcane_price}
                                        colorClass="bg-yellow-50 text-yellow-600"
                                    />
                                )}
                                {travel.molasses && (
                                    <StatCard
                                        icon={Droplets}
                                        label="Molasses"
                                        value={`${travel.molasses} kg`}
                                        colorClass="bg-purple-50 text-purple-600"
                                    />
                                )}
                                {travel.molasses_price && (
                                    <StatCard
                                        icon={Coins}
                                        label="Molasses Price"
                                        value={travel.molasses_price}
                                        colorClass="bg-pink-50 text-pink-600"
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    {/* Attendance */}
                    {travel.attendance && travel.attendance.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                                    Attendance
                                </h3>
                                {/* Pill Tabs */}
                                <div className="flex bg-gray-100/80 p-1 rounded-lg">
                                    <button
                                        onClick={() => setActiveTab('present')}
                                        className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${activeTab === 'present'
                                            ? 'bg-white text-sage-700 shadow-sm'
                                            : 'text-gray-400 hover:text-gray-600'
                                            }`}
                                    >
                                        Present ({presentEmployees.length})
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('absent')}
                                        className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all ${activeTab === 'absent'
                                            ? 'bg-white text-red-600 shadow-sm'
                                            : 'text-gray-400 hover:text-gray-600'
                                            }`}
                                    >
                                        Absent ({absentEmployees.length})
                                    </button>
                                </div>
                            </div>

                            <div className="bg-gray-50/50 rounded-2xl border border-gray-100 p-2 min-h-[120px] max-h-[200px] overflow-y-auto">
                                {activeTab === 'present' ? (
                                    presentEmployees.length > 0 ? (
                                        <div className="grid grid-cols-2 gap-2">
                                            {presentEmployees.map(record => {
                                                const emp = employees.find(e => e.id === record.employeeId);
                                                return (
                                                    <div key={record.employeeId} className="flex items-center gap-2 p-2 rounded-xl bg-white border border-gray-100 shadow-sm">
                                                        <div className="w-6 h-6 rounded-full bg-sage-100 text-sage-600 flex items-center justify-center text-[10px] font-bold shrink-0">
                                                            P
                                                        </div>
                                                        <span className="text-xs font-bold text-gray-700 truncate">
                                                            {emp?.name || 'Unknown'}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-gray-300 py-6">
                                            <User size={24} className="mb-2 opacity-50" />
                                            <p className="text-xs font-medium">No employees present</p>
                                        </div>
                                    )
                                ) : (
                                    absentEmployees.length > 0 ? (
                                        <div className="grid grid-cols-2 gap-2">
                                            {absentEmployees.map(record => {
                                                const emp = employees.find(e => e.id === record.employeeId);
                                                return (
                                                    <div key={record.employeeId} className="flex items-center gap-2 p-2 rounded-xl bg-white border border-red-100 shadow-sm">
                                                        <div className="w-6 h-6 rounded-full bg-red-50 text-red-500 flex items-center justify-center text-[10px] font-bold shrink-0">
                                                            A
                                                        </div>
                                                        <span className="text-xs font-bold text-gray-700 truncate">
                                                            {emp?.name || 'Unknown'}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-gray-300 py-6">
                                            <User size={24} className="mb-2 opacity-50" />
                                            <p className="text-xs font-medium">No employees absent</p>
                                        </div>
                                    )
                                )}
                            </div>
                        </div>
                    )}

                </div>

                {/* Footer */}
                <div className="p-4 bg-gray-50/50 border-t border-gray-100 shrink-0">
                    <button
                        onClick={onClose}
                        className="w-full py-3 rounded-xl bg-gray-900 text-white font-bold text-sm hover:bg-gray-800 transition-colors shadow-lg shadow-gray-200 active:scale-[0.98]"
                    >
                        Close Details
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CalendarEventModal;
