import React, { useState } from 'react';
import { X, MapPin, Truck, Calendar as CalendarIcon, Hash, Users, Navigation, Scale, Coins, Package, StickyNote } from 'lucide-react';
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

    const DetailRow = ({ icon: Icon, label, value, subValue }: { icon: any, label: string, value: string | number | undefined, subValue?: string }) => (
        <div className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors">
            <div className="mt-1 w-8 h-8 rounded-full bg-sage-50 text-sage-600 flex items-center justify-center shrink-0">
                <Icon size={16} />
            </div>
            <div>
                <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">{label}</p>
                <p className="text-sm font-bold text-gray-800">{value ?? 'N/A'}</p>
                {subValue && <p className="text-xs text-gray-400">{subValue}</p>}
            </div>
        </div>
    );

    const presentEmployees = travel.attendance?.filter(a => a.present) || [];
    const absentEmployees = travel.attendance?.filter(a => !a.present) || [];

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 border border-gray-100 flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="bg-gradient-to-r from-sage-600 to-sage-700 px-6 py-5 flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-white font-bold text-xl flex items-center gap-2">
                            Travel Details
                        </h2>
                        <div className="flex items-center gap-2 mt-1 text-sage-100/90 text-sm font-medium">
                            <CalendarIcon size={14} />
                            <span>{travel.date || 'No Date'}</span>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-white/80 hover:text-white transition-colors bg-white/10 hover:bg-white/20 rounded-full p-2 backdrop-blur-md"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content - Scrollable */}
                <div className="p-6 overflow-y-auto space-y-6">

                    {/* Route Visual */}
                    <div className="flex items-center justify-between bg-sage-50/50 p-5 rounded-2xl border border-sage-100/50">
                        <div className="text-center flex-1 min-w-0">
                            <p className="text-[10px] uppercase font-bold text-sage-400 mb-1">Origin</p>
                            <p className="font-bold text-sage-800 text-sm truncate px-1" title={landName}>{landName}</p>
                        </div>

                        <div className="flex flex-col items-center px-4 text-sage-300">
                            <div className="border-t-2 border-dashed border-sage-300 w-16 mb-1"></div>
                            <Truck size={20} />
                        </div>

                        <div className="text-center flex-1 min-w-0">
                            <p className="text-[10px] uppercase font-bold text-sage-400 mb-1">Destination</p>
                            <p className="font-bold text-sage-800 text-sm truncate px-1" title={destinationName}>{destinationName}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                        <DetailRow icon={Users} label="Driver" value={driverName} />
                        <DetailRow icon={Hash} label="Plate Number" value={plateName} />
                        <DetailRow icon={Navigation} label="Ticket Number" value={travel.ticket} />
                        <DetailRow icon={Scale} label="Tons" value={travel.tons ? `${travel.tons} tons` : '0'} />
                    </div>

                    {/* Divider */}
                    <div className="border-t border-gray-100 my-2"></div>

                    {/* Additional Production Data if available */}
                    <div className="space-y-3">
                        <h3 className="text-sm font-bold text-gray-700">Production Data</h3>
                        <div className="grid grid-cols-2 gap-4">
                            {travel.bags ? <DetailRow icon={Package} label="Bags" value={travel.bags} /> : null}
                            {travel.sugarcane_price ? <DetailRow icon={Coins} label="Sugarcane Price" value={travel.sugarcane_price} /> : null}
                            {travel.molasses ? <DetailRow icon={Scale} label="Molasses" value={`${travel.molasses} kg`} /> : null}
                            {travel.molasses_price ? <DetailRow icon={Coins} label="Molasses Price" value={travel.molasses_price} /> : null}
                        </div>
                        {(!travel.molasses && !travel.molasses_price && !travel.bags && !travel.sugarcane_price) && (
                            <p className="text-sm text-gray-400 italic text-center py-2">No additional production data.</p>
                        )}
                    </div>

                    {/* Attendance Tabs Section */}
                    {travel.attendance && travel.attendance.length > 0 && (
                        <div className="bg-gray-50 rounded-xl border border-gray-100 overflow-hidden">
                            {/* Tabs Header */}
                            <div className="flex border-b border-gray-100">
                                <button
                                    onClick={() => setActiveTab('present')}
                                    className={`flex-1 py-3 text-sm font-bold transition-colors flex items-center justify-center gap-2 ${activeTab === 'present'
                                        ? 'bg-sage-50 text-sage-700 border-b-2 border-sage-500'
                                        : 'bg-white text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                                        }`}
                                >
                                    <span className="w-2 h-2 rounded-full bg-sage-500"></span>
                                    Present ({presentEmployees.length})
                                </button>
                                <button
                                    onClick={() => setActiveTab('absent')}
                                    className={`flex-1 py-3 text-sm font-bold transition-colors flex items-center justify-center gap-2 ${activeTab === 'absent'
                                        ? 'bg-red-50 text-red-700 border-b-2 border-red-500'
                                        : 'bg-white text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                                        }`}
                                >
                                    <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                    Absent ({absentEmployees.length})
                                </button>
                            </div>

                            {/* Tab Content */}
                            <div className="p-2 max-h-40 overflow-y-auto min-h-[100px]">
                                {activeTab === 'present' ? (
                                    presentEmployees.length > 0 ? (
                                        <div className="space-y-1">
                                            {presentEmployees.map(record => {
                                                const emp = employees.find(e => e.id === record.employeeId);
                                                return (
                                                    <div key={record.employeeId} className="flex items-center gap-2 p-2 rounded hover:bg-sage-50/50 transition-colors">
                                                        <div className="w-6 h-6 rounded-full bg-sage-100 text-sage-600 flex items-center justify-center text-[10px] font-bold">
                                                            P
                                                        </div>
                                                        <span className="text-sm font-medium text-sage-800">{emp?.name || 'Unknown'}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-center text-sm text-gray-400 py-4 italic">No employees present.</p>
                                    )
                                ) : (
                                    absentEmployees.length > 0 ? (
                                        <div className="space-y-1">
                                            {absentEmployees.map(record => {
                                                const emp = employees.find(e => e.id === record.employeeId);
                                                return (
                                                    <div key={record.employeeId} className="flex items-center gap-2 p-2 rounded hover:bg-red-50/50 transition-colors">
                                                        <div className="w-6 h-6 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-[10px] font-bold">
                                                            A
                                                        </div>
                                                        <span className="text-sm font-medium text-red-800">{emp?.name || 'Unknown'}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-center text-sm text-gray-400 py-4 italic">No employees absent.</p>
                                    )
                                )}
                            </div>
                        </div>
                    )}

                    <div className="pt-2">
                        <button
                            onClick={onClose}
                            className="w-full py-3.5 rounded-xl bg-sage-100 text-sage-700 font-bold text-sm hover:bg-sage-200 transition-colors shadow-sm hover:shadow-md"
                        >
                            Close Details
                        </button>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default CalendarEventModal;
