import React, { useState } from 'react';
import { useFarmData } from '../../context/FarmContext';
import { addBudget } from '../../services/budgetService';
import { X, Calendar, Wallet2 } from 'lucide-react';

interface CreateBudgetModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const getGMT8Parts = () => {
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', second: 'numeric',
        hour12: false
    });
    const parts = formatter.formatToParts(new Date());
    const data: Record<string, string> = {};
    for (const part of parts) {
        if (part.type !== 'literal') {
            data[part.type] = part.value;
        }
    }
    return data;
};

const getTodayGMT8 = () => {
    const data = getGMT8Parts();
    return `${data.year}-${data.month.padStart(2, '0')}-${data.day.padStart(2, '0')}`;
};

const getGMT8ISOString = () => {
    const data = getGMT8Parts();
    const hr = data.hour === '24' ? '00' : data.hour.padStart(2, '0');
    return `${data.year}-${data.month.padStart(2, '0')}-${data.day.padStart(2, '0')}T${hr}:${data.minute.padStart(2, '0')}:${data.second.padStart(2, '0')}+08:00`;
};

const getEndOfWeekGMT8 = () => {
    const data = getGMT8Parts();
    const d = new Date(Date.UTC(Number(data.year), Number(data.month) - 1, Number(data.day)));
    const day = d.getUTCDay();
    const daysToSunday = day === 0 ? 0 : 7 - day;
    d.setUTCDate(d.getUTCDate() + daysToSunday);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const date = String(d.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${date}`;
};

export default function CreateBudgetModal({ isOpen, onClose }: CreateBudgetModalProps) {
    const { activeFarmId } = useFarmData();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        amount: '',
        startDate: getTodayGMT8(),
        endDate: getEndOfWeekGMT8(),
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeFarmId || !formData.amount || !formData.startDate || !formData.endDate) return;

        setIsSubmitting(true);
        try {
            await addBudget(activeFarmId, {
                name: formData.name,
                amount: Number(formData.amount),
                startDate: formData.startDate,
                endDate: formData.endDate,
                createdAt: getGMT8ISOString(),
            });
            onClose();
            // Reset form
            setFormData({
                name: '',
                amount: '',
                startDate: getTodayGMT8(),
                endDate: getEndOfWeekGMT8(),
            });
        } catch (error) {
            console.error("Error creating budget:", error);
            alert("Failed to create budget. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-sage-100 bg-sage-50/50">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-sage-100 text-sage-600 rounded-lg">
                            <Wallet2 size={20} />
                        </div>
                        <h2 className="text-xl font-bold text-sage-900">Create New Budget</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-sage-400 hover:text-sage-600 hover:bg-sage-100 p-2 rounded-full transition-colors"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div>
                        <label className="block text-sm font-medium text-sage-700 mb-1">
                            Budget Name
                        </label>
                        <input
                            type="text"
                            required
                            className="w-full px-4 py-2.5 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all duration-200 shadow-sm"
                            placeholder="e.g., Q1 Operational Budget"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-sage-700 mb-1">
                            Amount (₱)
                        </label>
                        <div className="relative">
                            <span className="absolute left-4 top-2.5 text-sage-400 font-medium">₱</span>
                            <input
                                type="number"
                                required
                                min="1"
                                step="0.01"
                                className="w-full pl-8 pr-4 py-2.5 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all duration-200 shadow-sm"
                                placeholder="0.00"
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-sage-700 mb-1">
                                Start Date
                            </label>
                            <div className="relative">
                                <input
                                    type="date"
                                    required
                                    className="w-full px-4 py-2.5 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all duration-200 shadow-sm text-sm"
                                    value={formData.startDate}
                                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-sage-700 mb-1">
                                End Date
                            </label>
                            <div className="relative">
                                <input
                                    type="date"
                                    required
                                    className="w-full px-4 py-2.5 rounded-xl border-gray-200 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all duration-200 shadow-sm text-sm"
                                    value={formData.endDate}
                                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2.5 text-sage-600 bg-sage-50 hover:bg-sage-100 rounded-xl font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex-1 px-4 py-2.5 bg-sage-600 text-white rounded-xl hover:bg-sage-700 font-medium transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 flex justify-center items-center"
                        >
                            {isSubmitting ? (
                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                                'Create Budget'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
