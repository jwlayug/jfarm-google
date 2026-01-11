import React from 'react';
import { AlertTriangle, HelpCircle, CheckCircle, Loader2 } from 'lucide-react';

interface ConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => Promise<void> | void;
    title?: string;
    message?: string;
    isLoading?: boolean;
    confirmLabel?: string;
    confirmStyle?: 'danger' | 'primary' | 'success';
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    title = "Confirm Action",
    message = "Are you sure you want to proceed?",
    isLoading = false,
    confirmLabel = "Confirm",
    confirmStyle = 'primary'
}) => {
    if (!isOpen) return null;

    const getIcon = () => {
        switch (confirmStyle) {
            case 'danger': return <AlertTriangle size={24} />;
            case 'success': return <CheckCircle size={24} />;
            default: return <HelpCircle size={24} />;
        }
    };

    const getIconStyles = () => {
        switch (confirmStyle) {
            case 'danger': return 'bg-red-50 text-red-500';
            case 'success': return 'bg-green-50 text-green-500';
            default: return 'bg-sage-50 text-sage-500';
        }
    };

    const getButtonStyles = () => {
        switch (confirmStyle) {
            case 'danger': return 'bg-red-600 hover:bg-red-700 focus:ring-red-500';
            case 'success': return 'bg-green-600 hover:bg-green-700 focus:ring-green-500';
            default: return 'bg-sage-600 hover:bg-sage-700 focus:ring-sage-500';
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-[70] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden transform transition-all scale-100">
                <div className="p-6 text-center">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 ${getIconStyles()}`}>
                        {getIcon()}
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
                    <p className="text-sm text-gray-500 mb-6">
                        {message}
                    </p>

                    <div className="flex gap-3 justify-center">
                        <button
                            onClick={onClose}
                            disabled={isLoading}
                            className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={isLoading}
                            className={`px-4 py-2 text-white rounded-lg font-medium transition-colors flex items-center gap-2 shadow-sm disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-offset-1 ${getButtonStyles()}`}
                        >
                            {isLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                            {confirmLabel}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConfirmationModal;
