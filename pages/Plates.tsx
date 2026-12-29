import React, { useState, useMemo } from 'react';
import {
  Hash, Plus, Trash2, Edit2, Loader2, Search, Truck, ChevronUp, ChevronDown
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlate, setEditingPlate] = useState<Plate | null>(null);

  // Pagination, Search & Sort State
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const plateTravelCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    travels.forEach(t => {
      if (t.plateNumber) {
        map[t.plateNumber] = (map[t.plateNumber] || 0) + 1;
      }
    });
    return map;
  }, [travels]);

  const activePlatesCount = useMemo(
    () => plates.filter(p => (plateTravelCountMap[p.id] || plateTravelCountMap[p.name] || 0) > 0).length,
    [plates, plateTravelCountMap]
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

    if (!sortField) return list;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else {
        const countA = plateTravelCountMap[a.id] || plateTravelCountMap[a.name] || 0;
        const countB = plateTravelCountMap[b.id] || plateTravelCountMap[b.name] || 0;
        cmp = countA - countB;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [plates, searchQuery, sortField, sortDirection, plateTravelCountMap]);

  const totalPages = Math.max(1, Math.ceil(filteredPlates.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredPlates.slice(indexOfFirstItem, indexOfLastItem);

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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Plates</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage truck plate numbers and fleet activity.
          </p>
        </div>

        {permissions.canCreate && (
          <button
            onClick={handleAdd}
            className="self-start sm:self-auto bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
          >
            <Plus size={15} /> Add Plate
          </button>
        )}
      </div>

      {/* Minimalist Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Total Plates"
          value={plates.length}
          icon={Hash}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Active Trucks"
          value={activePlatesCount}
          icon={Truck}
          iconBgClass="bg-emerald-50 text-emerald-600"
        />
        <SummaryCard
          label="Total Travels"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-sage-50 text-sage-600"
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-500 tabular-nums">
          {filteredPlates.length} {filteredPlates.length === 1 ? 'plate' : 'plates'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search plate numbers..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-400">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading plates...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[550px]">
              <thead>
                <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Plate Number {renderSortIcon('name')}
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
                  <th className="px-6 py-3.5">ID</th>
                  {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((plate) => {
                  const tripCount = plateTravelCountMap[plate.id] || plateTravelCountMap[plate.name] || 0;
                  return (
                    <tr key={plate.id} className="hover:bg-sage-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center shrink-0">
                            <Hash size={15} />
                          </div>
                          <span className="font-mono font-bold text-sm text-sage-900">{plate.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-50 text-sage-700 text-xs font-medium tabular-nums">
                          <Truck size={13} className="text-sage-500" />
                          <span>{tripCount} {tripCount === 1 ? 'travel' : 'travels'}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sage-400 text-xs font-mono">{plate.id}</td>
                      {permissions.canEdit && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEdit(plate)}
                              className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                              title="Edit Plate"
                            >
                              <Edit2 size={15} />
                            </button>
                            {permissions.canDelete && (
                              <button
                                onClick={() => handleDeleteClick(plate.id)}
                                className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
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
                    <td colSpan={permissions.canEdit ? 4 : 3} className="px-6 py-12 text-center text-sm text-sage-400">
                      No plates found. Add one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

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
        message="Are you sure you want to delete this plate number? This action cannot be undone."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Plates;
