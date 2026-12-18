import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface MultiSelectProps {
    options: { id: string; label: string }[];
    selectedIds: string[];
    onChange: (ids: string[]) => void;
    label: string;
}

export const MultiSelectDropdown: React.FC<MultiSelectProps> = ({ options, selectedIds, onChange, label }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const toggleOption = (id: string) => {
        if (selectedIds.includes(id)) {
            onChange(selectedIds.filter(item => item !== id));
        } else {
            onChange([...selectedIds, id]);
        }
    };

    const getDisplayLabel = () => {
        if (selectedIds.length === 0) return `All ${label}s`;
        if (selectedIds.length === options.length) return `All ${label}s`;
        if (selectedIds.length === 1) {
            return options.find(o => o.id === selectedIds[0])?.label || '1 Selected';
        }
        return `${selectedIds.length} ${label}s Selected`;
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 border rounded-xl text-xs font-medium focus:outline-none min-w-[120px] w-full sm:w-auto transition-colors
            ${selectedIds.length > 0 ? 'text-sage-900 border-sage-400 bg-sage-50' : 'text-sage-700 border-sage-200/80 bg-white hover:border-sage-300'}
        `}
            >
                <span className="truncate max-w-[140px]">{getDisplayLabel()}</span>
                <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-sage-200 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                    <div className="p-2 border-b border-sage-100 flex justify-between items-center bg-sage-50">
                        <span className="text-xs font-bold text-sage-600 uppercase">Select {label}s</span>
                        {selectedIds.length > 0 && (
                            <button
                                onClick={() => onChange([])}
                                className="text-[10px] text-red-500 hover:underline"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                    <div className="max-h-60 overflow-y-auto p-1">
                        {options.map(option => (
                            <div
                                key={option.id}
                                onClick={() => toggleOption(option.id)}
                                className="flex items-center gap-3 px-3 py-1.5 hover:bg-sage-50 rounded-lg cursor-pointer transition-colors"
                            >
                                <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors
                        ${selectedIds.includes(option.id) ? 'bg-sage-600 border-sage-600 text-white' : 'border-sage-300 bg-white'}
                    `}>
                                    {selectedIds.includes(option.id) && <Check size={10} strokeWidth={4} />}
                                </div>
                                <span className={`text-xs ${selectedIds.includes(option.id) ? 'font-medium text-sage-800' : 'text-gray-600'}`}>
                                    {option.label}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};
