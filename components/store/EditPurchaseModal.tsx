import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle } from 'lucide-react';
import { StorePurchase, Employee } from '../../types';

interface EditPurchaseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (id: string, updates: Partial<StorePurchase>) => Promise<void>;
    purchase: StorePurchase | null;
    employees: Employee[];
    isLoading?: boolean;
}

const EditPurchaseModal: React.FC<EditPurchaseModalProps> = ({
    isOpen,
    onClose,
    onSave,
    purchase,
    employees,
    isLoading
}) => {
    const [date, setDate] = useState('');
    const [employeeId, setEmployeeId] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (purchase) {
            // Format date for datetime-local input
            const d = new Date(purchase.date);
            d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
            setDate(d.toISOString().slice(0, 16));
            setEmployeeId(purchase.employeeId);
        }
    }, [purchase, isOpen]);

    if (!isOpen || !purchase) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const selectedEmp = employees.find(e => e.id === employeeId);
            if (!selectedEmp) throw new Error("Invalid Employee");

            await onSave(purchase.id, {
                date: new Date(date).toISOString(),
                employeeId: selectedEmp.id,
                employeeName: selectedEmp.name
            });
            onClose();
        } catch (err: any) {
            setError(err.message || 'Failed to update purchase');
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <h2 className="text-lg font-bold text-gray-800">Edit Purchase</h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {error && (
                        <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center gap-2">
                            <AlertCircle size={16} />
                            {error}
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Date & Time</label>
                        <input
                            type="datetime-local"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">Customer</label>
                        <select
                            value={employeeId}
                            onChange={(e) => setEmployeeId(e.target.value)}
                            className="w-full px-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-sage-500/20 focus:border-sage-500"
                        >
                            <option value="">Select Employee</option>
                            {employees.filter(e => e.type !== 'resign' || e.id === purchase.employeeId).map(emp => (
                                <option key={emp.id} value={emp.id}>{emp.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="pt-4 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-gray-600 font-medium hover:bg-gray-50 rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="px-6 py-2 bg-sage-600 text-white font-medium rounded-lg hover:bg-sage-700 active:scale-95 transition-all flex items-center gap-2"
                        >
                            {isLoading ? 'Saving...' : (
                                <>
                                    <Save size={18} />
                                    Save Changes
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditPurchaseModal;
