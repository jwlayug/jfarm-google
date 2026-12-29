import React, { useState, useMemo } from 'react';
import {
  Plus, Users, Calendar, Loader2, Edit2, Trash2, History,
  ChevronUp, ChevronDown, Truck, Search, Layers, DollarSign
} from 'lucide-react';
import { Group, Travel } from '../types';
import { useFarmData } from '../context/FarmContext';
import GroupModal from '../components/modals/GroupModal';
import TravelModal from '../components/modals/TravelModal';
import TravelListModal from '../components/modals/TravelListModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'wage' | 'travels' | 'members';
type SortDirection = 'asc' | 'desc';

const Groups: React.FC = () => {
  // Use Context Data instead of local fetch
  const { groups, employees, lands, plates, destinations, isLoading, services, permissions, travels } = useFarmData();

  // Table State
  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Group Modal State
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);

  // Travel Modal State
  const [isTravelModalOpen, setIsTravelModalOpen] = useState(false);
  const [activeGroupForTravel, setActiveGroupForTravel] = useState<Group | null>(null);
  const [editingTravel, setEditingTravel] = useState<Travel | null>(null);

  // Travel List Modal State
  const [isTravelListOpen, setIsTravelListOpen] = useState(false);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [groupToDelete, setGroupToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Keep active group synced with live context updates
  const liveActiveGroup = useMemo(() => {
    if (!activeGroupForTravel) return null;
    return groups.find(g => g.id === activeGroupForTravel.id) || activeGroupForTravel;
  }, [groups, activeGroupForTravel]);

  // Most recent travel for the active group (used for "Copy Last Trip")
  const latestGroupTravel = useMemo(() => {
    if (!liveActiveGroup) return null;
    const groupTravels = travels
      .filter(t => t.groupId === liveActiveGroup.id)
      .sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateB - dateA;
      });
    return groupTravels[0] || null;
  }, [travels, liveActiveGroup]);

  // Pre-compute travel counts per group
  const travelCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    travels.forEach(t => {
      if (t.groupId) {
        map[t.groupId] = (map[t.groupId] || 0) + 1;
      }
    });
    return map;
  }, [travels]);

  const avgWageRate = useMemo(() => {
    if (groups.length === 0) return 0;
    const sum = groups.reduce((acc, g) => acc + (g.wage || 0), 0);
    return sum / groups.length;
  }, [groups]);

  // --- Group Handlers ---
  const handleAddGroup = () => {
    if (!permissions.canCreate) return;
    setEditingGroup(null);
    setIsGroupModalOpen(true);
  };

  const handleEditGroup = (group: Group) => {
    if (!permissions.canEdit) return;
    setEditingGroup(group);
    setIsGroupModalOpen(true);
  };

  const handleDeleteGroup = (id: string) => {
    if (!permissions.canDelete) return;
    setGroupToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!groupToDelete) return;
    setIsDeleting(true);
    try {
      await services.groups.delete(groupToDelete);
      setIsDeleteModalOpen(false);
      setGroupToDelete(null);
    } catch (error) {
      console.error("Delete failed", error);
      alert("Failed to delete group");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveGroup = async (groupData: Omit<Group, 'id'>) => {
    if (editingGroup) {
      await services.groups.update(editingGroup.id, groupData);
    } else {
      await services.groups.add(groupData);
    }
  };

  // --- Travel Handlers ---
  const handleAddTravel = (group: Group) => {
    if (!permissions.canCreate) return;
    setActiveGroupForTravel(group);
    setEditingTravel(null);
    setIsTravelModalOpen(true);
  };

  const handleViewHistory = (group: Group) => {
    setActiveGroupForTravel(group);
    setIsTravelListOpen(true);
  };

  const handleEditTravelFromList = (travel: Travel) => {
    if (!permissions.canEdit) return;
    setEditingTravel(travel);
    setIsTravelModalOpen(true);
  };

  const handleSaveTravel = async (travelData: Omit<Travel, 'id'>) => {
    if (editingTravel) {
      await services.travels.update(editingTravel.id, travelData);
    } else {
      await services.travels.add(travelData);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = groups.filter(group =>
      !q ||
      group.name.toLowerCase().includes(q) ||
      (group.created_at && group.created_at.toLowerCase().includes(q))
    );

    if (!sortField) return list;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else if (sortField === 'wage') {
        cmp = (a.wage || 0) - (b.wage || 0);
      } else if (sortField === 'travels') {
        cmp = (travelCountMap[a.id] || 0) - (travelCountMap[b.id] || 0);
      } else if (sortField === 'members') {
        cmp = (a.employees?.length || 0) - (b.employees?.length || 0);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [groups, searchQuery, sortField, sortDirection, travelCountMap]);

  // Pagination Logic
  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredGroups.slice(indexOfFirstItem, indexOfLastItem);

  const renderSortIcon = (field: SortField) => {
    const active = sortField === field;
    return (
      <span className={`inline-flex flex-col ml-1 transition-opacity ${active ? 'opacity-100 text-sage-700' : 'opacity-40 group-hover:opacity-80'}`}>
        <ChevronUp size={9} className={active && sortDirection === 'asc' ? 'text-sage-800' : 'opacity-50'} />
        <ChevronDown size={9} className={`-mt-1 ${active && sortDirection === 'desc' ? 'text-sage-800' : 'opacity-50'}`} />
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Groups</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage work groups, assigned members, and travel logs.
          </p>
        </div>

        {permissions.canCreate && (
          <button
            onClick={handleAddGroup}
            className="self-start sm:self-auto bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
          >
            <Plus size={15} /> Create Group
          </button>
        )}
      </div>

      {/* Minimalist Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Total Groups"
          value={groups.length}
          icon={Layers}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Total Travels"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Avg Wage Rate"
          value={`₱${avgWageRate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconBgClass="bg-emerald-50 text-emerald-600"
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-500 tabular-nums">
          {filteredGroups.length} {filteredGroups.length === 1 ? 'group' : 'groups'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search groups..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-400">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading groups...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Group {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('wage')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Wage Rate {renderSortIcon('wage')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('travels')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Travels {renderSortIcon('travels')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('members')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Members {renderSortIcon('members')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((group) => {
                  const travelCount = travelCountMap[group.id] || 0;
                  const memberCount = group.employees?.length || 0;

                  return (
                    <tr key={group.id} className="hover:bg-sage-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-sm text-sage-900">{group.name}</div>
                        <div className="text-[11px] text-sage-400 flex items-center gap-1 mt-0.5">
                          <Calendar size={11} /> {group.created_at}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-sage-800 font-semibold tabular-nums">
                        ₱{group.wage.toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleViewHistory(group)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-50 hover:bg-sage-100 text-sage-700 text-xs font-medium transition-colors tabular-nums"
                          title="Open travel history"
                        >
                          <Truck size={13} className="text-sage-500" />
                          <span>{travelCount} {travelCount === 1 ? 'travel' : 'travels'}</span>
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sage-600 tabular-nums">
                          <Users size={14} className="text-sage-400" />
                          {memberCount} {memberCount === 1 ? 'member' : 'members'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {permissions.canCreate && (
                            <button
                              onClick={() => handleAddTravel(group)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sage-700 hover:bg-sage-800 text-white text-xs font-medium transition-colors"
                              title="Add Travel Record"
                            >
                              <Plus size={13} />
                              <span className="hidden xl:inline">Add Travel</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleViewHistory(group)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-50 text-sage-700 text-xs font-medium transition-colors"
                            title="View History"
                          >
                            <History size={13} />
                            <span className="hidden xl:inline">History</span>
                          </button>

                          {permissions.canEdit && (
                            <div className="flex items-center gap-0.5 pl-1.5 ml-1 border-l border-sage-100">
                              <button
                                onClick={() => handleEditGroup(group)}
                                className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                                title="Edit Group"
                              >
                                <Edit2 size={15} />
                              </button>
                              {permissions.canDelete && (
                                <button
                                  onClick={() => handleDeleteGroup(group.id)}
                                  className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                  title="Delete Group"
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-sm text-sage-400">
                      No groups found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <PaginationControls
          totalItems={filteredGroups.length}
          totalPages={filteredGroups.length > 0 ? totalPages : 0}
          indexOfFirstItem={indexOfFirstItem}
          indexOfLastItem={indexOfLastItem}
          currentPage={safePage}
          setCurrentPage={setCurrentPage}
          entriesPerPage={entriesPerPage}
          setEntriesPerPage={setEntriesPerPage}
        />
      </div>

      <GroupModal
        isOpen={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        onSave={handleSaveGroup}
        initialData={editingGroup}
        availableEmployees={employees}
      />

      <TravelModal
        isOpen={isTravelModalOpen}
        onClose={() => setIsTravelModalOpen(false)}
        onSave={handleSaveTravel}
        initialData={editingTravel}
        latestGroupTravel={latestGroupTravel}
        group={liveActiveGroup}
        employees={employees}
        lands={lands}
        plates={plates}
        destinations={destinations}
      />

      <TravelListModal
        isOpen={isTravelListOpen}
        onClose={() => setIsTravelListOpen(false)}
        group={liveActiveGroup}
        onEditTravel={handleEditTravelFromList}
        onAddTravel={handleAddTravel}
        isChildModalOpen={isTravelModalOpen}
        lands={lands}
        plates={plates}
        destinations={destinations}
        employees={employees}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Group"
        message="Are you sure you want to delete this group? All associated travels will still exist, but they will lose their group reference."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Groups;