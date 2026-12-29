import React, { useState, useMemo } from 'react';
import {
  Navigation, Plus, Edit2, Trash2, Loader2, Search, Truck, ChevronUp, ChevronDown, Palette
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<Destination | null>(null);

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

  const destTravelCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    travels.forEach(t => {
      if (t.destination) {
        map[t.destination] = (map[t.destination] || 0) + 1;
      }
    });
    return map;
  }, [travels]);

  const topDestination = useMemo(() => {
    let bestName = '—';
    let bestCount = 0;
    destinations.forEach(d => {
      const count = destTravelCountMap[d.id] || destTravelCountMap[d.name] || 0;
      if (count > bestCount) {
        bestCount = count;
        bestName = d.name;
      }
    });
    return bestName;
  }, [destinations, destTravelCountMap]);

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

    if (!sortField) return list;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else {
        const countA = destTravelCountMap[a.id] || destTravelCountMap[a.name] || 0;
        const countB = destTravelCountMap[b.id] || destTravelCountMap[b.name] || 0;
        cmp = countA - countB;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [destinations, searchQuery, sortField, sortDirection, destTravelCountMap]);

  const totalPages = Math.max(1, Math.ceil(filteredDestinations.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredDestinations.slice(indexOfFirstItem, indexOfLastItem);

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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Destinations</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage delivery mills, destinations, and color tags.
          </p>
        </div>

        {permissions.canCreate && (
          <button
            onClick={handleAdd}
            className="self-start sm:self-auto bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
          >
            <Plus size={15} /> Add Destination
          </button>
        )}
      </div>

      {/* Minimalist Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Total Destinations"
          value={destinations.length}
          icon={Navigation}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Total Travels"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Top Destination"
          value={topDestination}
          icon={Palette}
          iconBgClass="bg-emerald-50 text-emerald-600"
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-500 tabular-nums">
          {filteredDestinations.length} {filteredDestinations.length === 1 ? 'destination' : 'destinations'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search destinations..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-400">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading destinations...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Destination {renderSortIcon('name')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">Color Tag</th>
                  <th
                    onClick={() => handleSort('travels')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Travels {renderSortIcon('travels')}
                    </div>
                  </th>
                  {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((dest) => {
                  const tripCount = destTravelCountMap[dest.id] || destTravelCountMap[dest.name] || 0;
                  return (
                    <tr key={dest.id} className="hover:bg-sage-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm shrink-0"
                            style={{ backgroundColor: dest.color || '#778873' }}
                          >
                            <Navigation size={16} />
                          </div>
                          <span className="font-semibold text-sm text-sage-900">{dest.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-sage-50 border border-sage-200/70">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dest.color || '#778873' }}
                          />
                          <span className="text-xs font-mono text-sage-600">{dest.color}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-50 text-sage-700 text-xs font-medium tabular-nums">
                          <Truck size={13} className="text-sage-500" />
                          <span>{tripCount} {tripCount === 1 ? 'travel' : 'travels'}</span>
                        </span>
                      </td>
                      {permissions.canEdit && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEdit(dest)}
                              className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                              title="Edit Destination"
                            >
                              <Edit2 size={15} />
                            </button>
                            {permissions.canDelete && (
                              <button
                                onClick={() => handleDeleteClick(dest.id)}
                                className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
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
                    <td colSpan={permissions.canEdit ? 4 : 3} className="px-6 py-12 text-center text-sm text-sage-400">
                      No destinations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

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
