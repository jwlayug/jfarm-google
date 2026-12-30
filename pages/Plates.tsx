import React, { useState, useMemo } from 'react';
import {
  Hash, Plus, Trash2, Edit2, Loader2, Search, Truck, ChevronUp, ChevronDown,
  LayoutGrid, Table as TableIcon, Weight, CheckCircle2
} from 'lucide-react';
import { Plate } from '../types';
import { useFarmData } from '../context/FarmContext';
import PlateModal from '../components/modals/PlateModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'travels';
type SortDirection = 'asc' | 'desc';

const Plates: React.FC = () => {
  const { plates, travels, isLoading, services, permissions } = useFarmData();

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlate, setEditingPlate] = useState<Plate | null>(null);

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

  const { plateStatsMap, totalPlateTons } = useMemo(() => {
    const map: Record<string, { trips: number; tons: number }> = {};
    let totalTons = 0;
    travels.forEach(t => {
      if (t.plateNumber) {
        if (!map[t.plateNumber]) map[t.plateNumber] = { trips: 0, tons: 0 };
        map[t.plateNumber].trips += 1;
        map[t.plateNumber].tons += t.tons || 0;
        totalTons += t.tons || 0;
      }
    });
    return { plateStatsMap: map, totalPlateTons: totalTons };
  }, [travels]);

  const getPlateStats = (plate: Plate) =>
    plateStatsMap[plate.id] || plateStatsMap[plate.name] || { trips: 0, tons: 0 };

  const activePlatesCount = useMemo(
    () => plates.filter(p => getPlateStats(p).trips > 0).length,
    [plates, plateStatsMap]
  );

  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingPlate(null);
    setIsModalOpen(true);
  };

  const handleEdit = (plate: Plate) => {
    if (!permissions.canEdit) return;
    setEditingPlate(plate);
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
      await services.plates.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      alert('Failed to delete plate');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async (data: Omit<Plate, 'id'>) => {
    if (editingPlate) {
      await services.plates.update(editingPlate.id, data);
    } else {
      await services.plates.add(data);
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

  const filteredPlates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = plates.filter(plate =>
      !q || plate.name.toLowerCase().includes(q)
    );

    if (!sortField) {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else {
        cmp = getPlateStats(a).trips - getPlateStats(b).trips;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [plates, searchQuery, sortField, sortDirection, plateStatsMap]);

  const totalPages = Math.max(1, Math.ceil(filteredPlates.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredPlates.slice(indexOfFirstItem, indexOfLastItem);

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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Plates</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage truck plate numbers and fleet activity.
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
              <Plus size={15} /> Add Plate
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Plates"
          value={plates.length}
          icon={Hash}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>Registered vehicles</span>}
        />
        <SummaryCard
          label="Active Plates"
          value={activePlatesCount}
          icon={CheckCircle2}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>With logged trips</span>}
        />
        <SummaryCard
          label="Total Trips"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-slate-200/70 text-slate-700"
          subValue={<span>Across fleet</span>}
        />
        <SummaryCard
          label="Total Tonnage"
          value={`${totalPlateTons.toFixed(1)} t`}
          icon={Weight}
          iconBgClass="bg-amber-100/70 text-amber-800"
          subValue={<span>Hauled by fleet</span>}
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-700 tabular-nums">
          {filteredPlates.length} {filteredPlates.length === 1 ? 'plate' : 'plates'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search plate numbers..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* Cards OR Table */}
      {isLoading ? (
        <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 flex flex-col items-center justify-center h-64 text-sage-500">
          <Loader2 size={32} className="animate-spin mb-2" />
          <p className="text-sm">Loading plates...</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {currentItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentItems.map((plate) => {
                const stats = getPlateStats(plate);
                return (
                  <div
                    key={plate.id}
                    className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 hover:bg-[#EAF0E6] hover:border-sage-400 p-5 shadow-xs transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-sage-200/90 text-sage-800 flex items-center justify-center shrink-0">
                          <Hash size={17} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold font-mono text-sage-900 text-base tracking-wide truncate">
                            {plate.name}
                          </h3>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border mt-1 ${
                              stats.trips > 0
                                ? 'bg-emerald-100/70 text-emerald-800 border-emerald-300/60'
                                : 'bg-stone-200/70 text-stone-600 border-stone-300/60'
                            }`}
                          >
                            {stats.trips > 0 ? 'Active' : 'Idle'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                        <div className="text-[10px] text-sage-600 font-semibold flex items-center gap-1">
                          <Truck size={11} /> Trips
                        </div>
                        <div className="font-mono font-bold text-sage-900 tabular-nums mt-0.5">
                          {stats.trips}
                        </div>
                      </div>
                      <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                        <div className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1">
                          <Weight size={11} /> Tons Hauled
                        </div>
                        <div className="font-mono font-bold text-emerald-900 tabular-nums mt-0.5">
                          {stats.tons.toFixed(1)} t
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-sage-300/50">
                      <span className="text-[11px] font-mono text-sage-500 truncate max-w-[140px]">
                        ID: {plate.id}
                      </span>
                      {permissions.canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleEdit(plate)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sage-200/60 hover:bg-sage-800 hover:text-sage-50 text-sage-800 text-xs font-semibold transition-colors"
                            title="Edit Plate"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {permissions.canDelete && (
                            <button
                              onClick={() => handleDeleteClick(plate.id)}
                              className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-xl transition-colors"
                              title="Delete Plate"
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
              No plates found. Add one to get started.
            </div>
          )}

          <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
            <PaginationControls
              totalItems={filteredPlates.length}
              totalPages={filteredPlates.length > 0 ? totalPages : 0}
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
            <table className="w-full text-left border-collapse min-w-[550px]">
              <thead>
                <tr className="bg-[#E6ECE1] border-b border-sage-300/60 text-[11px] font-semibold text-sage-600 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Plate Number {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('travels')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Travels {renderSortIcon('travels')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">ID</th>
                  {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-300/50">
                {currentItems.length > 0 ? currentItems.map((plate) => {
                  const stats = getPlateStats(plate);
                  return (
                    <tr key={plate.id} className="hover:bg-[#EAEFE5] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-sage-200/90 text-sage-800 flex items-center justify-center shrink-0">
                            <Hash size={16} />
                          </div>
                          <span className="font-semibold font-mono text-sm text-sage-900 tracking-wide">
                            {plate.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-200/60 text-sage-800 text-xs font-medium tabular-nums">
                          <Truck size={13} className="text-sage-600" />
                          {stats.trips} {stats.trips === 1 ? 'trip' : 'trips'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sage-500 text-xs font-mono">{plate.id}</td>
                      {permissions.canEdit && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEdit(plate)}
                              className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-lg transition-colors"
                              title="Edit Plate"
                            >
                              <Edit2 size={15} />
                            </button>
                            {permissions.canDelete && (
                              <button
                                onClick={() => handleDeleteClick(plate.id)}
                                className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-lg transition-colors"
                                title="Delete Plate"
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
                      No plates found. Add one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            totalItems={filteredPlates.length}
            totalPages={filteredPlates.length > 0 ? totalPages : 0}
            indexOfFirstItem={indexOfFirstItem}
            indexOfLastItem={indexOfLastItem}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
            entriesPerPage={entriesPerPage}
            setEntriesPerPage={setEntriesPerPage}
          />
        </div>
      )}

      <PlateModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingPlate}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Plate"
        message="Are you sure you want to delete this plate? This action cannot be undone."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Plates;
