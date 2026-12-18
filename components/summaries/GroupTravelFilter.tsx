import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Check, ChevronRight, Square, MinusSquare } from 'lucide-react';
import { Travel, Group } from '../../types';

interface GroupTravelFilterProps {
    travels: Travel[];
    groups: Group[];
    selectedTravelIds: string[];
    onChange: (ids: string[]) => void;
    className?: string;
    label?: string; // e.g. "Values"
}

export const GroupTravelFilter: React.FC<GroupTravelFilterProps> = ({
    travels,
    groups,
    selectedTravelIds,
    onChange,
    className = '',
    label = 'Travels'
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState<string[]>([]);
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

    // 1. Group travels by groupId
    const groupedData = useMemo(() => {
        const map: Record<string, Travel[]> = {};
        travels.forEach(t => {
            const gid = t.groupId || 'ungrouped';
            if (!map[gid]) map[gid] = [];
            map[gid].push(t);
        });

        // Sort groups: Newest Created At first, then Ungrouped last
        const groupIds = Object.keys(map);
        const sortedGroupIds = groupIds.sort((a, b) => {
            if (a === 'ungrouped') return 1;
            if (b === 'ungrouped') return -1;

            const groupA = groups.find(g => g.id === a);
            const groupB = groups.find(g => g.id === b);

            if (!groupA) return 1;
            if (!groupB) return -1;

            const dateA = new Date(groupA.created_at).getTime();
            const dateB = new Date(groupB.created_at).getTime();

            return (isNaN(dateB) ? 0 : dateB) - (isNaN(dateA) ? 0 : dateA);
        });

        return sortedGroupIds.map(gid => ({
            groupId: gid,
            groupName: groups.find(g => g.id === gid)?.name || (gid === 'ungrouped' ? 'Ungrouped' : 'Unknown Group'),
            travels: map[gid].sort((a, b) => {
                // Sort travels by date desc, then name
                const dateA = new Date(a.date || 0).getTime();
                const dateB = new Date(b.date || 0).getTime();
                return dateB - dateA || a.name.localeCompare(b.name);
            })
        }));
    }, [travels, groups]);

    // Added: Filtered Data for Search
    const filteredData = useMemo(() => {
        if (!searchQuery.trim()) return groupedData;
        const lowerQ = searchQuery.toLowerCase();

        return groupedData.map(group => {
            // Check if Group matches
            const groupMatches = group.groupName.toLowerCase().includes(lowerQ);

            // Check if any Travel matches
            const matchingTravels = group.travels.filter(t => t.name.toLowerCase().includes(lowerQ));
            const hasMatchingTravels = matchingTravels.length > 0;

            if (groupMatches) return group; // Return full group if name matches
            if (hasMatchingTravels) {
                // Return group with ONLY matching travels
                return { ...group, travels: matchingTravels };
            }
            return null;
        }).filter(Boolean) as typeof groupedData;
    }, [groupedData, searchQuery]);

    // Auto-Expand when searching
    useEffect(() => {
        if (searchQuery.trim()) {
            // Expand all visible groups in search results
            setExpandedGroups(filteredData.map(g => g.groupId));
        } else {
            setExpandedGroups([]); // Collapse all when search cleared (optional, maybe keep?)
        }
    }, [searchQuery, filteredData]);

    // 2. Helper to check selection status
    // Empty selectedTravelIds means ALL are selected.
    const isAllSelected = selectedTravelIds.length === 0;

    const getTravelStatus = (travelId: string) => {
        if (isAllSelected) return true;
        return selectedTravelIds.includes(travelId);
    };

    const getGroupStatus = (groupTravels: Travel[]): 'all' | 'none' | 'partial' => {
        if (isAllSelected) return 'all';

        const selectedCount = groupTravels.filter(t => selectedTravelIds.includes(t.id)).length;
        if (selectedCount === 0) return 'none';
        if (selectedCount === groupTravels.length) return 'all';
        return 'partial';
    };

    // --- HANDLERS ---

    const handleSelectTravel = (travelId: string) => {
        let newIds: string[];

        if (isAllSelected) {
            // If transitioning from "All (Empty)" to "Specific", we populate with ALL minus the deselected one
            const allIds = travels.map(t => t.id);
            newIds = allIds.filter(id => id !== travelId);
        } else {
            if (selectedTravelIds.includes(travelId)) {
                newIds = selectedTravelIds.filter(id => id !== travelId);
            } else {
                newIds = [...selectedTravelIds, travelId];
            }
        }

        // Optimization: If newIds contains ALL travels, revert to Empty
        if (newIds.length === travels.length) {
            onChange([]);
        } else {
            onChange(newIds);
        }
    };

    const handleSelectGroup = (groupTravels: Travel[]) => {
        const status = getGroupStatus(groupTravels);
        const groupTravelIds = groupTravels.map(t => t.id);
        let newIds: string[];

        if (status === 'all') {
            // Deselect all in group
            if (isAllSelected) {
                const allIds = travels.map(t => t.id);
                newIds = allIds.filter(id => !groupTravelIds.includes(id));
            } else {
                newIds = selectedTravelIds.filter(id => !groupTravelIds.includes(id));
            }
        } else {
            // Select all in group
            // Note: status is 'none' or 'partial', so we add missing IDs
            if (isAllSelected) {
                // Should not happen if status is not 'all', but safe fallback
                newIds = [];
            } else {
                // Add unique IDs
                const set = new Set(selectedTravelIds);
                groupTravelIds.forEach(id => set.add(id));
                newIds = Array.from(set);
            }
        }

        // Optimization: If newIds contains ALL travels, revert to Empty
        if (newIds.length === travels.length) {
            onChange([]);
        } else {
            onChange(newIds);
        }
    };

    const handleClear = () => {
        onChange([]); // Revert to All
    };

    const handleSelectNone = () => {
        // There is no "Select None" in the "Empty=All" paradigm easily, 
        // unless we pick a sentinel value or rely on the UI not needing purely empty set.
        // For now, let's assume "Clear" means "Select All" (Reset).
        // If user REALLY wants to select nothing, they'd have to manually uncheck everything, 
        // which results in empty list. Wait, empty list = All.
        // So "Select None" is technically impossible with "Empty=All" logic.
        // But for this use case (Summaries), seeing NOTHING is rarely the goal.
        handleClear();
    };

    const toggleGroupExpand = (groupId: string) => {
        if (expandedGroups.includes(groupId)) {
            setExpandedGroups(expandedGroups.filter(id => id !== groupId));
        } else {
            setExpandedGroups([...expandedGroups, groupId]);
        }
    };

    // --- RENDER ---

    const getDisplayLabel = () => {
        if (isAllSelected) return `All ${label} Included`;
        if (selectedTravelIds.length === 0) return `All ${label} Included`; // Redundant check
        if (selectedTravelIds.length === 1) return `1 ${label} Selected`;
        return `${selectedTravelIds.length} ${label} Selected`;
    };

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 border rounded-xl text-xs font-medium focus:outline-none min-w-[170px] w-full transition-colors
            ${!isAllSelected ? 'text-sage-900 border-sage-400 bg-sage-50' : 'text-sage-700 border-sage-200/80 bg-white hover:border-sage-300'}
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
                            <span className="text-xs font-bold text-sage-600 uppercase">Select Travels</span>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => {
                                        // Find newest group (first in filteredData/groupedData because it's already sorted by newest)
                                        // But careful, filteredData respects search. We probably want the ABSOLUTE newest regardless of search?
                                        // The requirement implies selecting the newest group.
                                        // Let's use groupedData which contains ALL groups sorted.
                                        if (groupedData.length > 0) {
                                            const newestGroup = groupedData[0];
                                            const newIds = newestGroup.travels.map(t => t.id);
                                            onChange(newIds);
                                        }
                                    }}
                                    className="text-[10px] text-sage-600 hover:text-sage-800 font-medium px-2 py-1 bg-sage-200 rounded hover:bg-sage-300 transition-colors"
                                >
                                    Select Newest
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
                            placeholder="Search groups or travels..."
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
                                const status = getGroupStatus(group.travels);

                                return (
                                    <div key={group.groupId} className="border border-sage-100 rounded-lg overflow-hidden">
                                        {/* Group Header */}
                                        <div className="flex items-center bg-sage-50/50 hover:bg-sage-100 transition-colors py-1.5 px-2 select-none">
                                            {/* Checkbox for Group */}
                                            <div
                                                onClick={() => handleSelectGroup(group.travels)}
                                                className="cursor-pointer p-1 text-sage-600 hover:text-sage-800"
                                            >
                                                {status === 'all' && <div className="w-4 h-4 bg-sage-600 rounded flex items-center justify-center text-white"><Check size={12} strokeWidth={4} /></div>}
                                                {status === 'none' && <div className="w-4 h-4 border border-sage-300 rounded bg-white"></div>}
                                                {status === 'partial' && <div className="w-4 h-4 bg-sage-500 rounded flex items-center justify-center text-white"><MinusSquare size={12} className="w-full h-full p-[2px]" /></div>}
                                            </div>

                                            {/* Name and Expand */}
                                            <div
                                                className="flex-1 flex items-center cursor-pointer ml-2"
                                                onClick={() => toggleGroupExpand(group.groupId)}
                                            >
                                                <span className="text-sm font-bold text-sage-700 flex-1 truncate">{group.groupName}</span>
                                                <ChevronDown
                                                    size={14}
                                                    className={`text-sage-400 transform transition-transform ${expandedGroups.includes(group.groupId) ? 'rotate-180' : ''}`}
                                                />
                                            </div>
                                        </div>

                                        {/* Travels List (Collapsible) */}
                                        {expandedGroups.includes(group.groupId) && (
                                            <div className="pl-8 pr-2 py-1 space-y-0.5 bg-white border-t border-sage-100">
                                                {group.travels.map(travel => {
                                                    const isSelected = getTravelStatus(travel.id);
                                                    return (
                                                        <div
                                                            key={travel.id}
                                                            onClick={() => handleSelectTravel(travel.id)}
                                                            className="flex items-center gap-2 py-1.5 cursor-pointer group"
                                                        >
                                                            <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors
                                                    ${isSelected ? 'bg-sage-600 border-sage-600 text-white' : 'border-sage-300 bg-white group-hover:border-sage-400'}
                                                `}>
                                                                {isSelected && <Check size={10} strokeWidth={4} />}
                                                            </div>
                                                            <div className="flex flex-col overflow-hidden">
                                                                <span className={`text-xs truncate ${isSelected ? 'text-sage-800 font-medium' : 'text-gray-500'}`}>
                                                                    {travel.name}
                                                                </span>
                                                                {travel.date && (
                                                                    <span className="text-[10px] text-gray-400">{travel.date}</span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                                {group.travels.length === 0 && (
                                                    <div className="text-xs text-gray-400 italic py-1">No travels found.</div>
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
