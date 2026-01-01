import React, { useState, useEffect } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { WorkEmployee } from '../../types';

interface WorkEmployeeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (employee: Omit<WorkEmployee, 'id'>) => Promise<void>;
    initialData?: WorkEmployee | null;
}

const WorkEmployeeModal: React.FC<WorkEmployeeModalProps> = ({ isOpen, onClose, onSave, initialData }) => {
    const [name, setName] = useState('');
    const [type, setType] = useState<'regular' | 'irregular' | 'resign'>('regular');
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isOpen && initialData) {
            setName(initialData.name);
            setType(initialData.type);
        } else if (isOpen) {
            setName('');
            setType('regular');
        }
    }, [isOpen, initialData]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        setIsLoading(true);
        try {
            await onSave({ name, type });
            onClose();
        } catch (error) {
            console.error("Failed to save work employee", error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="bg-sage-600 px-6 py-4 flex justify-between items-center">
                    <h2 className="text-white font-bold text-lg">
                        {initialData ? 'Edit Work Employee' : 'Add Work Employee'}
                    </h2>
                    <button onClick={onClose} className="text-sage-200 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-sage-700 mb-1">Full Name</label>
                        <input
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. John Doe"
                            className="w-full px-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-400"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-sage-700 mb-1">Type</label>
                        <select
                            value={type}
                            onChange={(e) => setType(e.target.value as 'regular' | 'irregular' | 'resign')}
                            className="w-full px-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-400 bg-white"
                        >
                            <option value="regular">Regular</option>
                            <option value="irregular">Irregular</option>
                            <option value="resign">Resign</option>
                        </select>
                    </div>

                    <div className="pt-4 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-sage-600 hover:bg-sage-50 rounded-lg font-medium"
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="px-4 py-2 bg-sage-600 text-white rounded-lg font-medium hover:bg-sage-700 flex items-center gap-2"
                        >
                            {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                            {initialData ? 'Save Changes' : 'Add Employee'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default WorkEmployeeModal;
