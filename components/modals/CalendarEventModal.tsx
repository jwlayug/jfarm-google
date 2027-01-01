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
    const { employees, permissions, services, travels, ticketOwners } = useFarmData();
    const [activeTab, setActiveTab] = useState<'present' | 'absent'>('present');

    // --- Edit Mode State ---
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [formData, setFormData] = useState({
        bags: 0,
        sugarcane_price: 0,
        molasses: 0,
        molasses_price: 0,
        ticket: '',
        ticketOwner: '',
        tons: 0
    });

    // Use live data from context if available, fallback to prop
    const latestTravel = React.useMemo(() => {
        return travels.find(t => t.id === travel?.id) || travel;
    }, [travels, travel]);

    // Reset state when modal opens/changes travel
    React.useEffect(() => {
        if (latestTravel && !isEditing) {
            setFormData({
                bags: latestTravel.bags || 0,
                sugarcane_price: latestTravel.sugarcane_price || 0,
                molasses: latestTravel.molasses || 0,
                molasses_price: latestTravel.molasses_price || 0,
                ticket: latestTravel.ticket || '',
                ticketOwner: latestTravel.ticketOwner || '',
                tons: latestTravel.tons || 0
            });
        }
    }, [latestTravel, isOpen, isEditing]);

    if (!isOpen || !latestTravel) return null;

    const presentEmployees = latestTravel.attendance?.filter(a => a.present) || [];
    const absentEmployees = latestTravel.attendance?.filter(a => !a.present) || [];

    const handleSave = async () => {
        if (!latestTravel.id) return;

        try {
            setIsSaving(true);
            await services.travels.update(latestTravel.id, {
                bags: Number(formData.bags),
                sugarcane_price: Number(formData.sugarcane_price),
                molasses: Number(formData.molasses),
                molasses_price: Number(formData.molasses_price),
                ticket: formData.ticket,
                ticketOwner: formData.ticketOwner,
                tons: Number(formData.tons)
            });
            setIsEditing(false);
        } catch (error) {
            console.error("Failed to update travel:", error);
            alert("Failed to save changes. Please try again.");
        } finally {
            setIsSaving(false);
        }
    };

    const StatCard = ({ icon: Icon, label, value, subValue, colorClass = "text-sage-600 bg-sage-50" }: { icon: any, label: string, value: string | number | undefined, subValue?: string, colorClass?: string }) => (
        <div className="flex flex-col p-3 rounded-2xl bg-gray-50/80 border border-gray-100 hover:border-sage-200 transition-colors group h-full">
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
                                <span>{latestTravel.date || 'No Date'}</span>
                            </div>
                        </div>
                        <h2 className="text-xl font-bold text-gray-900 tracking-tight">
                            Trip Details
                        </h2>
                    </div>

                    <div className="flex items-center gap-2">
                        {permissions.isAdmin && !isEditing && (
                            <button
                                onClick={() => setIsEditing(true)}
                                className="px-3 py-1.5 rounded-lg bg-sage-50 text-sage-600 text-xs font-bold hover:bg-sage-100 transition-colors"
                            >
                                Edit Data
                            </button>
                        )}
                        {isEditing && (
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => setIsEditing(false)}
                                    className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-600 text-xs font-bold hover:bg-gray-200 transition-colors"
                                    disabled={isSaving}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className="px-3 py-1.5 rounded-lg bg-sage-600 text-white text-xs font-bold hover:bg-sage-700 transition-colors flex items-center gap-1"
                                >
                                    {isSaving ? 'Saving...' : 'Save'}
                                </button>
                            </div>
                        )}
                        <button
                            onClick={onClose}
                            className="p-2 rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95"
                        >
                            <X size={20} />
                        </button>
                    </div>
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
                            {isEditing ? (
                                <>
                                    <EditTextInput
                                        icon={Ticket}
                                        label="Ticket"
                                        value={formData.ticket}
                                        onChange={(v) => setFormData(p => ({ ...p, ticket: v }))}
                                        colorClass="bg-amber-50 text-amber-600"
                                    />
                                    <EditSelectInput
                                        icon={User}
                                        label="Ticket Owner"
                                        value={formData.ticketOwner}
                                        onChange={(v) => setFormData(p => ({ ...p, ticketOwner: v }))}
                                        options={Array.from(new Set([
                                            ...ticketOwners.map(o => o.name),
                                            ...(formData.ticketOwner ? [formData.ticketOwner] : [])
                                        ])).sort((a, b) => a.localeCompare(b))}
                                        colorClass="bg-amber-50 text-amber-600"
                                    />
                                </>
                            ) : (
                                <StatCard
                                    icon={Ticket}
                                    label="Ticket"
                                    value={latestTravel.ticket}
                                    subValue={latestTravel.ticketOwner ? `Owner: ${latestTravel.ticketOwner}` : undefined}
                                    colorClass="bg-amber-50 text-amber-600"
                                />
                            )}
                            {isEditing ? (
                                <EditInput
                                    icon={Weight}
                                    label="Net Weight"
                                    value={formData.tons}
                                    onChange={(v) => setFormData(p => ({ ...p, tons: v }))}
                                    colorClass="bg-emerald-50 text-emerald-600"
                                />
                            ) : (
                                <StatCard
                                    icon={Weight}
                                    label="Net Weight"
                                    value={latestTravel.tons ? `${latestTravel.tons} tons` : '0'}
                                    colorClass="bg-emerald-50 text-emerald-600"
                                />
                            )}
                        </div>
                    </div>

                    {/* Production Data */}
                    <div className="space-y-4">
                        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2 after:h-px after:flex-1 after:bg-gray-100">
                            Production Stats {isEditing && <span className="text-sage-600 bg-sage-50 px-2 py-0.5 rounded-full text-[10px] ml-2">Editing</span>}
                        </h3>

                        {isEditing ? (
                            <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-bottom-2">
                                <EditInput
                                    icon={Package}
                                    label="Bags"
                                    value={formData.bags}
                                    onChange={(v) => setFormData(p => ({ ...p, bags: v }))}
                                    colorClass="bg-orange-50 text-orange-600"
                                />
                                <EditInput
                                    icon={Coins}
                                    label="Sugarcane Price"
                                    value={formData.sugarcane_price}
                                    onChange={(v) => setFormData(p => ({ ...p, sugarcane_price: v }))}
                                    colorClass="bg-yellow-50 text-yellow-600"
                                />
                                <EditInput
                                    icon={Droplets}
                                    label="Molasses (kg)"
                                    value={formData.molasses}
                                    onChange={(v) => setFormData(p => ({ ...p, molasses: v }))}
                                    colorClass="bg-purple-50 text-purple-600"
                                />
                                <EditInput
                                    icon={Coins}
                                    label="Molasses Price"
                                    value={formData.molasses_price}
                                    onChange={(v) => setFormData(p => ({ ...p, molasses_price: v }))}
                                    colorClass="bg-pink-50 text-pink-600"
                                />
                            </div>
                        ) : (
                            (!latestTravel.bags && !latestTravel.sugarcane_price && !latestTravel.molasses && !latestTravel.molasses_price) ? (
                                <div className="p-4 rounded-xl border border-dashed border-gray-200 text-center">
                                    <p className="text-xs text-gray-400 font-medium">No additional production data recorded.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 gap-3">
                                    {latestTravel.bags != null && (
                                        <StatCard
                                            icon={Package}
                                            label="Bags"
                                            value={latestTravel.bags}
                                            colorClass="bg-orange-50 text-orange-600"
                                        />
                                    )}
                                    {latestTravel.sugarcane_price != null && (
                                        <StatCard
                                            icon={Coins}
                                            label="Sugarcane Price"
                                            value={latestTravel.sugarcane_price}
                                            colorClass="bg-yellow-50 text-yellow-600"
                                        />
                                    )}
                                    {latestTravel.molasses != null && (
                                        <StatCard
                                            icon={Droplets}
                                            label="Molasses"
                                            value={`${latestTravel.molasses} kg`}
                                            colorClass="bg-purple-50 text-purple-600"
                                        />
                                    )}
                                    {latestTravel.molasses_price != null && (
                                        <StatCard
                                            icon={Coins}
                                            label="Molasses Price"
                                            value={latestTravel.molasses_price}
                                            colorClass="bg-pink-50 text-pink-600"
                                        />
                                    )}
                                </div>
                            )
                        )}
                    </div>

                    {/* Attendance */}
                    {latestTravel.attendance && latestTravel.attendance.length > 0 && (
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

const EditInput = ({
    label,
    value,
    onChange,
    icon: Icon,
    colorClass = "text-sage-600 bg-sage-50"
}: {
    label: string,
    value: number,
    onChange: (val: number) => void,
    icon: any,
    colorClass?: string
}) => (
    <div className="flex flex-col p-3 rounded-2xl bg-white border border-sage-200 shadow-sm ring-2 ring-sage-50 transition-all">
        <div className="flex items-center gap-2 mb-2">
            <div className={`w-6 h-6 rounded-lg ${colorClass} flex items-center justify-center`}>
                <Icon size={14} strokeWidth={2.5} />
            </div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-sage-600">
                {label}
            </span>
        </div>
        <input
            type="number"
            value={value}
            onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
            placeholder="0"
            step="0.01"
        />
    </div>
);

const EditTextInput = ({
    label,
    value,
    onChange,
    icon: Icon,
    colorClass = "text-sage-600 bg-sage-50"
}: {
    label: string,
    value: string,
    onChange: (val: string) => void,
    icon: any,
    colorClass?: string
}) => (
    <div className="flex flex-col p-3 rounded-2xl bg-white border border-sage-200 shadow-sm ring-2 ring-sage-50 transition-all">
        <div className="flex items-center gap-2 mb-2">
            <div className={`w-6 h-6 rounded-lg ${colorClass} flex items-center justify-center`}>
                <Icon size={14} strokeWidth={2.5} />
            </div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-sage-600">
                {label}
            </span>
        </div>
        <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
            placeholder="Enter ticket..."
        />
    </div>
);

const EditSelectInput = ({
    label,
    value,
    onChange,
    options,
    icon: Icon,
    colorClass = "text-sage-600 bg-sage-50"
}: {
    label: string,
    value: string,
    onChange: (val: string) => void,
    options: string[],
    icon: any,
    colorClass?: string
}) => (
    <div className="flex flex-col p-3 rounded-2xl bg-white border border-sage-200 shadow-sm ring-2 ring-sage-50 transition-all">
        <div className="flex items-center gap-2 mb-2">
            <div className={`w-6 h-6 rounded-lg ${colorClass} flex items-center justify-center`}>
                <Icon size={14} strokeWidth={2.5} />
            </div>
            <span className="text-[10px] uppercase tracking-wider font-bold text-sage-600">
                {label}
            </span>
        </div>
        <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 text-sm font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500 transition-all"
        >
            <option value="">Select...</option>
            {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
        </select>
    </div>
);


export default CalendarEventModal;
