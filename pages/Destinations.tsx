import React, { useState, useMemo } from 'react';
import {
  Navigation, Plus, Edit2, Trash2, Loader2, Search, Truck, ChevronUp, ChevronDown,
  LayoutGrid, Table as TableIcon, Weight, Award
} from 'lucide-react';
import { Destination } from '../types';
import { useFarmData } from '../context/FarmContext';
import DestinationModal from '../components/modals/DestinationModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'travels';
type SortDirection = 'asc' | 'desc';

const Destinations: React.FC = () => {
  const { destinations, travels, isLoading, services, permissions } = useFarmData();

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<Destination | null>(null);

  // Pagination, Search & Sort State
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(12);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { destStatsMap, totalDestTons } = useMemo(() => {
    const map: Record<string, { trips: number; tons: number }> = {};
    let totalTons = 0;
    travels.forEach(t => {
      if (t.destination) {
        if (!map[t.destination]) map[t.destination] = { trips: 0, tons: 0 };
        map[t.destination].trips += 1;
        map[t.destination].tons += t.tons || 0;
        totalTons += t.tons || 0;
      }
    });
    return { destStatsMap: map, totalDestTons: totalTons };
  }, [travels]);

  const getDestStats = (dest: Destination) =>
    destStatsMap[dest.id] || destStatsMap[dest.name] || { trips: 0, tons: 0 };

  const topDestination = useMemo(() => {
    let bestName = '—';
    let bestCount = 0;
    destinations.forEach(d => {
      const count = getDestStats(d).trips;
      if (count > bestCount) {
        bestCount = count;
        bestName = d.name;
      }
    });
    return bestName;
  }, [destinations, destStatsMap]);

  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingDest(null);
    setIsModalOpen(true);
  };

  const handleEdit = (dest: Destination) => {
    if (!permissions.canEdit) return;
    setEditingDest(dest);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    if (!permissions.canDelete) return;
    setItemToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await services.destinations.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      alert('Failed to delete destination');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async (data: Omit<Destination, 'id'>) => {
    if (editingDest) {
      await services.destinations.update(editingDest.id, data);
    } else {
      await services.destinations.add(data);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = destinations.filter(dest =>
      !q || dest.name.toLowerCase().includes(q)
    );

    if (!sortField) {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else {
        cmp = getDestStats(a).trips - getDestStats(b).trips;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [destinations, searchQuery, sortField, sortDirection, destStatsMap]);

  const totalPages = Math.max(1, Math.ceil(filteredDestinations.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredDestinations.slice(indexOfFirstItem, indexOfLastItem);

  const renderSortIcon = (field: SortField) => {
    const active = sortField === field;
    return (
      <span className={`inline-flex flex-col ml-1 transition-opacity ${active ? 'opacity-100 text-sage-800' : 'opacity-40 group-hover:opacity-80'}`}>
        <ChevronUp size={9} className={active && sortDirection === 'asc' ? 'text-sage-900' : 'opacity-50'} />
        <ChevronDown size={9} className={`-mt-1 ${active && sortDirection === 'desc' ? 'text-sage-900' : 'opacity-50'}`} />
      </span>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Destinations</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage delivery mills, destinations, and color tags.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center bg-sage-100/80 p-1 rounded-xl border border-sage-200/70">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                viewMode === 'cards'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <LayoutGrid size={14} /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <TableIcon size={14} /> Table
            </button>
          </div>

          {permissions.canCreate && (
            <button
              onClick={handleAdd}
              className="bg-sage-800 hover:bg-sage-900 text-sage-50 px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
            >
              <Plus size={15} /> Add Destination
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Destinations"
          value={destinations.length}
          icon={Navigation}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>Registered delivery mills</span>}
        />
        <SummaryCard
          label="Total Deliveries"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-slate-200/70 text-slate-700"
          subValue={<span>Logged trips</span>}
        />
        <SummaryCard
          label="Total Tonnage"
          value={`${totalDestTons.toFixed(1)} t`}
          icon={Weight}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>Delivered across mills</span>}
        />
        <SummaryCard
          label="Top Destination"
          value={topDestination}
          icon={Award}
          iconBgClass="bg-amber-100/70 text-amber-800"
          subValue={<span>Most frequent route</span>}
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-700 tabular-nums">
          {filteredDestinations.length} {filteredDestinations.length === 1 ? 'destination' : 'destinations'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search destinations..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* Cards OR Table */}
      {isLoading ? (
        <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 flex flex-col items-center justify-center h-64 text-sage-500">
          <Loader2 size={32} className="animate-spin mb-2" />
          <p className="text-sm">Loading destinations...</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {currentItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentItems.map((dest) => {
                const stats = getDestStats(dest);
                return (
                  <div
                    key={dest.id}
                    className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 hover:bg-[#EAF0E6] hover:border-sage-400 p-5 shadow-xs transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-sage-300/60"
                          style={{
                            backgroundColor: dest.color ? `${dest.color}22` : '#dce5d5',
                            color: dest.color || '#30372F',
                          }}
                        >
                          <Navigation size={17} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sage-900 text-sm truncate">{dest.name}</h3>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              className="w-3 h-3 rounded-full border border-sage-400/50 shrink-0"
                              style={{ backgroundColor: dest.color || '#778873' }}
                            />
                            <span className="text-[11px] font-mono text-sage-500">
                              {dest.color || 'Default'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                        <div className="text-[10px] text-sage-600 font-semibold flex items-center gap-1">
                          <Truck size={11} /> Deliveries
                        </div>
                        <div className="font-mono font-bold text-sage-900 tabular-nums mt-0.5">
                          {stats.trips}
                        </div>
                      </div>
                      <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                        <div className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1">
                          <Weight size={11} /> Tons Delivered
                        </div>
                        <div className="font-mono font-bold text-emerald-900 tabular-nums mt-0.5">
                          {stats.tons.toFixed(1)} t
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-sage-300/50">
                      <span className="text-[11px] font-mono text-sage-500 truncate max-w-[140px]">
                        ID: {dest.id}
                      </span>
                      {permissions.canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleEdit(dest)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sage-200/60 hover:bg-sage-800 hover:text-sage-50 text-sage-800 text-xs font-semibold transition-colors"
                            title="Edit Destination"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {permissions.canDelete && (
                            <button
                              onClick={() => handleDeleteClick(dest.id)}
                              className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-xl transition-colors"
                              title="Delete Destination"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 px-6 py-12 text-center text-sm text-sage-500">
              No destinations found. Add one to get started.
            </div>
          )}

          <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
            <PaginationControls
              totalItems={filteredDestinations.length}
              totalPages={filteredDestinations.length > 0 ? totalPages : 0}
              indexOfFirstItem={indexOfFirstItem}
              indexOfLastItem={indexOfLastItem}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
              entriesPerPage={entriesPerPage}
              setEntriesPerPage={setEntriesPerPage}
            />
          </div>
        </div>
      ) : (
        <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-[#E6ECE1] border-b border-sage-300/60 text-[11px] font-semibold text-sage-600 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Destination {renderSortIcon('name')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">Color Tag</th>
                  <th
                    onClick={() => handleSort('travels')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Travels {renderSortIcon('travels')}
                    </div>
                  </th>
                  {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-300/50">
                {currentItems.length > 0 ? currentItems.map((dest) => {
                  const stats = getDestStats(dest);
                  return (
                    <tr key={dest.id} className="hover:bg-[#EAEFE5] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: dest.color ? `${dest.color}22` : '#dce5d5',
                              color: dest.color || '#30372F',
                            }}
                          >
                            <Navigation size={16} />
                          </div>
                          <span className="font-semibold text-sm text-sage-900">{dest.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="inline-flex items-center gap-2 text-xs text-sage-700 font-mono">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-sage-400/50 shrink-0"
                            style={{ backgroundColor: dest.color || '#778873' }}
                          />
                          {dest.color || 'Default'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-200/60 text-sage-800 text-xs font-medium tabular-nums">
                          <Truck size={13} className="text-sage-600" />
                          {stats.trips} {stats.trips === 1 ? 'trip' : 'trips'}
                        </span>
                      </td>
                      {permissions.canEdit && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEdit(dest)}
                              className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-lg transition-colors"
                              title="Edit Destination"
                            >
                              <Edit2 size={15} />
                            </button>
                            {permissions.canDelete && (
                              <button
                                onClick={() => handleDeleteClick(dest.id)}
                                className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-lg transition-colors"
                                title="Delete Destination"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={permissions.canEdit ? 4 : 3} className="px-6 py-12 text-center text-sm text-sage-500">
                      No destinations found. Add one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            totalItems={filteredDestinations.length}
            totalPages={filteredDestinations.length > 0 ? totalPages : 0}
            indexOfFirstItem={indexOfFirstItem}
            indexOfLastItem={indexOfLastItem}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
            entriesPerPage={entriesPerPage}
            setEntriesPerPage={setEntriesPerPage}
          />
        </div>
      )}

      <DestinationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingDest}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Destination"
        message="Are you sure you want to delete this destination? This action cannot be undone."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Destinations;
