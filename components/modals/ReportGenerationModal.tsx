import React, { useState } from 'react';
import { X, FileText, Check } from 'lucide-react';

interface ReportGenerationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onProceed: (truckingAmount: number, wageAmount: number) => void;
    isLoading?: boolean;
}

const ReportGenerationModal: React.FC<ReportGenerationModalProps> = ({
    isOpen,
    onClose,
    onProceed,
    isLoading = false,
}) => {
    const [truckingAmount, setTruckingAmount] = useState<string>('150');
    const [wageAmount, setWageAmount] = useState<string>('');

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trucking = parseFloat(truckingAmount);
        const wage = parseFloat(wageAmount);

        if (isNaN(wage)) {
            alert("Please enter a valid wage amount.");
            return;
        }

        onProceed(isNaN(trucking) ? 0 : trucking, wage);
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-sage-50">
                    <div className="flex items-center gap-2 text-sage-800">
                        <div className="p-2 bg-sage-100 rounded-lg">
                            <FileText size={20} className="text-sage-600" />
                        </div>
                        <h2 className="text-lg font-bold">Generate Report</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 transition-colors p-1 hover:bg-gray-100 rounded-full"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Trucking Amount
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₱</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={truckingAmount}
                                    onChange={(e) => setTruckingAmount(e.target.value)}
                                    className="w-full pl-8 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sage-500 focus:border-transparent outline-none transition-all"
                                    placeholder="0.00"
                                />
                            </div>
                            <p className="text-xs text-gray-500 mt-1">Default is 150. Used for specific calculations.</p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Wage Amount <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold">₱</span>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={wageAmount}
                                    onChange={(e) => setWageAmount(e.target.value)}
                                    className="w-full pl-8 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-sage-500 focus:border-transparent outline-none transition-all"
                                    placeholder="Enter wage amount"
                                    required
                                />
                            </div>
                            <p className="text-xs text-gray-500 mt-1">This will override the group wage for this report.</p>
                        </div>
                    </div>

                    <div className="flex gap-3 pt-4 border-t border-gray-50 mt-6">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-4 py-2 text-gray-600 font-medium hover:bg-gray-50 rounded-lg transition-colors border border-gray-200"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="flex-1 px-4 py-2 bg-sage-600 hover:bg-sage-700 text-white font-bold rounded-lg shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Check size={18} />
                            {isLoading ? 'Generating...' : 'Proceed'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ReportGenerationModal;
