import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Check, ChevronRight, MinusSquare, Calendar, Briefcase } from 'lucide-react';
import { Work } from '../../types';

interface WorkPeriodFilterProps {
    works: Work[];
    selectedWorkIds: string[];
    onChange: (ids: string[]) => void;
    className?: string;
}

export const WorkPeriodFilter: React.FC<WorkPeriodFilterProps> = ({
    works,
    selectedWorkIds,
    onChange,
    className = ''
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [expandedPeriods, setExpandedPeriods] = useState<string[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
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

    // --- DATA PREPARATION ---

    // 1. Group works by Month Year
    const groupedData = useMemo(() => {
        const map: Record<string, Work[]> = {};

        works.forEach(w => {
            const d = new Date(w.date);
            const periodKey = d.toLocaleString('default', { month: 'long', year: 'numeric' });
            if (!map[periodKey]) map[periodKey] = [];
            map[periodKey].push(w);
        });

        // Sort periods: Newest date first
        const periodKeys = Object.keys(map);
        const sortedPeriodKeys = periodKeys.sort((a, b) => {
            const dateA = new Date(a);
            const dateB = new Date(b);
            return dateB.getTime() - dateA.getTime();
        });

        return sortedPeriodKeys.map(key => ({
            periodName: key,
            works: map[key].sort((a, b) => {
                // Sort works by date desc
                const dateA = new Date(a.date).getTime();
                const dateB = new Date(b.date).getTime();
                return dateB - dateA;
            })
        }));
    }, [works]);

    // Added: Filtered Data for Search
    const filteredData = useMemo(() => {
        if (!searchQuery.trim()) return groupedData;
        const lowerQ = searchQuery.toLowerCase();

        return groupedData.map(group => {
            // Check if Period matches
            const groupMatches = group.periodName.toLowerCase().includes(lowerQ);

            // Check if any Work matches (by type or date)
            const matchingWorks = group.works.filter(w =>
                w.type.toLowerCase().includes(lowerQ) ||
                w.date.includes(lowerQ)
            );
            const hasMatchingWorks = matchingWorks.length > 0;

            if (groupMatches) return group; // Return full group if name matches
            if (hasMatchingWorks) {
                // Return group with ONLY matching works
                return { ...group, works: matchingWorks };
            }
            return null;
        }).filter(Boolean) as typeof groupedData;
    }, [groupedData, searchQuery]);

    // Auto-Expand when searching
    useEffect(() => {
        if (searchQuery.trim()) {
            setExpandedPeriods(filteredData.map(g => g.periodName));
        }
    }, [searchQuery, filteredData]);

    // 2. Helper to check selection status
    // Empty selectedWorkIds means ALL are selected.
    const isAllSelected = selectedWorkIds.length === 0;

    const getWorkStatus = (workId: string) => {
        if (isAllSelected) return true;
        return selectedWorkIds.includes(workId);
    };

    const getPeriodStatus = (periodWorks: Work[]): 'all' | 'none' | 'partial' => {
        if (isAllSelected) return 'all';

        const selectedCount = periodWorks.filter(w => selectedWorkIds.includes(w.id)).length;
        if (selectedCount === 0) return 'none';
        if (selectedCount === periodWorks.length) return 'all';
        return 'partial';
    };

    // --- HANDLERS ---

    const handleSelectWork = (workId: string) => {
        let newIds: string[];

        if (isAllSelected) {
            // If transitioning from "All (Empty)" to "Specific", we populate with ALL minus the deselected one
            const allIds = works.map(w => w.id);
            newIds = allIds.filter(id => id !== workId);
        } else {
            if (selectedWorkIds.includes(workId)) {
                newIds = selectedWorkIds.filter(id => id !== workId);
            } else {
                newIds = [...selectedWorkIds, workId];
            }
        }

        // Optimization: If newIds contains ALL works, revert to Empty
        if (newIds.length === works.length) {
            onChange([]);
        } else {
            onChange(newIds);
        }
    };

    const handleSelectPeriod = (periodWorks: Work[]) => {
        const status = getPeriodStatus(periodWorks);
        const periodWorkIds = periodWorks.map(w => w.id);
        let newIds: string[];

        if (status === 'all') {
            // Deselect all in period
            if (isAllSelected) {
                const allIds = works.map(w => w.id);
                newIds = allIds.filter(id => !periodWorkIds.includes(id));
            } else {
                newIds = selectedWorkIds.filter(id => !periodWorkIds.includes(id));
            }
        } else {
            // Select all in period
            if (isAllSelected) {
                newIds = [];
            } else {
                const set = new Set(selectedWorkIds);
                periodWorkIds.forEach(id => set.add(id));
                newIds = Array.from(set);
            }
        }

        // Optimization: If newIds contains ALL works, revert to Empty
        if (newIds.length === works.length) {
            onChange([]);
        } else {
            onChange(newIds);
        }
    };

    const handleClear = () => {
        onChange([]); // Revert to All
    };

    const togglePeriodExpand = (periodName: string) => {
        if (expandedPeriods.includes(periodName)) {
            setExpandedPeriods(expandedPeriods.filter(id => id !== periodName));
        } else {
            setExpandedPeriods([...expandedPeriods, periodName]);
        }
    };

    // --- RENDER ---

    const getDisplayLabel = () => {
        if (isAllSelected) return `All Works Included`;
        if (selectedWorkIds.length === 1) return `1 Work Selected`;
        return `${selectedWorkIds.length} Works Selected`;
    };

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center justify-between gap-2 px-2 py-1 bg-sage-50 border border-sage-200 rounded-lg text-xs font-medium focus:outline-none min-w-[180px] w-full
            ${!isAllSelected ? 'text-sage-800 border-sage-400 bg-sage-100' : 'text-gray-600'}
        `}
            >
                <span className="truncate max-w-[180px]">{getDisplayLabel()}</span>
                <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 mt-1 w-72 xs:w-80 bg-white border border-sage-200 rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100 flex flex-col max-h-[500px]">
                    {/* Header */}
                    <div className="p-2 border-b border-sage-100 flex flex-col gap-2 bg-sage-50 flex-shrink-0">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-sage-600 uppercase">Select Works</span>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => {
                                        if (groupedData.length > 0) {
                                            const newestPeriod = groupedData[0];
                                            const newIds = newestPeriod.works.map(w => w.id);
                                            onChange(newIds);
                                        }
                                    }}
                                    className="text-[10px] text-sage-600 hover:text-sage-800 font-medium px-2 py-1 bg-sage-200 rounded hover:bg-sage-300 transition-colors"
                                >
                                    Select Newest Month
                                </button>
                                {!isAllSelected && (
                                    <button
                                        onClick={handleClear}
                                        className="text-[10px] text-sage-600 hover:text-sage-800 font-medium px-2 py-1 bg-sage-200 rounded hover:bg-sage-300 transition-colors"
                                    >
                                        Reset to All
                                    </button>
                                )}
                            </div>
                        </div>
                        <input
                            type="text"
                            placeholder="Search month or works..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full px-2 py-1.5 text-xs border border-sage-200 rounded bg-white focus:outline-none focus:border-sage-400"
                            autoFocus
                        />
                    </div>

                    {/* List */}
                    <div className="overflow-y-auto p-2 flex-1 space-y-1">
                        {filteredData.length === 0 ? (
                            <div className="text-center py-4 text-sm text-gray-500">No results found</div>
                        ) : (
                            filteredData.map(group => {
                                const status = getPeriodStatus(group.works);

                                return (
                                    <div key={group.periodName} className="border border-sage-100 rounded-lg overflow-hidden">
                                        {/* Group Header */}
                                        <div className="flex items-center bg-sage-50/50 hover:bg-sage-100 transition-colors py-1.5 px-2 select-none">
                                            {/* Checkbox for Group */}
                                            <div
                                                onClick={() => handleSelectPeriod(group.works)}
                                                className="cursor-pointer p-1 text-sage-600 hover:text-sage-800"
                                            >
                                                {status === 'all' && <div className="w-4 h-4 bg-sage-600 rounded flex items-center justify-center text-white"><Check size={12} strokeWidth={4} /></div>}
                                                {status === 'none' && <div className="w-4 h-4 border border-sage-300 rounded bg-white"></div>}
                                                {status === 'partial' && <div className="w-4 h-4 bg-sage-500 rounded flex items-center justify-center text-white"><MinusSquare size={12} className="w-full h-full p-[2px]" /></div>}
                                            </div>

                                            {/* Name and Expand */}
                                            <div
                                                className="flex-1 flex items-center cursor-pointer ml-2"
                                                onClick={() => togglePeriodExpand(group.periodName)}
                                            >
                                                <span className="text-sm font-bold text-sage-700 flex-1 truncate">{group.periodName}</span>
                                                <ChevronDown
                                                    size={14}
                                                    className={`text-sage-400 transform transition-transform ${expandedPeriods.includes(group.periodName) ? 'rotate-180' : ''}`}
                                                />
                                            </div>
                                        </div>

                                        {/* Works List (Collapsible) */}
                                        {expandedPeriods.includes(group.periodName) && (
                                            <div className="pl-8 pr-2 py-1 space-y-0.5 bg-white border-t border-sage-100">
                                                {group.works.map(work => {
                                                    const isSelected = getWorkStatus(work.id);
                                                    return (
                                                        <div
                                                            key={work.id}
                                                            onClick={() => handleSelectWork(work.id)}
                                                            className="flex items-center gap-2 py-1.5 cursor-pointer group"
                                                        >
                                                            <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors
                                                    ${isSelected ? 'bg-sage-600 border-sage-600 text-white' : 'border-sage-300 bg-white group-hover:border-sage-400'}
                                                `}>
                                                                {isSelected && <Check size={10} strokeWidth={4} />}
                                                            </div>
                                                            <div className="flex flex-col overflow-hidden">
                                                                <span className={`text-xs truncate ${isSelected ? 'text-sage-800 font-medium' : 'text-gray-500'}`}>
                                                                    {work.type} (₱{work.wage})
                                                                </span>
                                                                <span className="text-[10px] text-gray-400">{work.date} & bull; {work.attendance?.length || 0} Employees</span>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                                {group.works.length === 0 && (
                                                    <div className="text-xs text-gray-400 italic py-1">No works found.</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
