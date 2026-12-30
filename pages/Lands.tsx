import React, { useState, useMemo } from 'react';
import {
  Map, Plus, Trash2, Edit2, Loader2, FileText, DollarSign,
  Search, ChevronUp, ChevronDown, Sprout, Home
} from 'lucide-react';
import { Land } from '../types';
import { useFarmData } from '../context/FarmContext';
import LandModal from '../components/modals/LandModal';
import LandExpensesManagerModal from '../components/modals/LandExpensesManagerModal';
import LandSummaryModal from '../components/modals/LandSummaryModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'type';
type SortDirection = 'asc' | 'desc';

const Lands: React.FC = () => {
  const { lands, isLoading, services, permissions } = useFarmData();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLand, setEditingLand] = useState<Land | null>(null);

  // Modals State
  const [activeExpensesLand, setActiveExpensesLand] = useState<Land | null>(null);
  const [activeSummaryLand, setActiveSummaryLand] = useState<Land | null>(null);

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

  const rentedCount = useMemo(() => lands.filter(l => l.isRent).length, [lands]);
  const ownedCount = lands.length - rentedCount;

  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingLand(null);
    setIsModalOpen(true);
  };

  const handleEdit = (land: Land) => {
    if (!permissions.canEdit) return;
    setEditingLand(land);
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
      await services.lands.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      alert('Failed to delete land');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async (data: Omit<Land, 'id'>) => {
    if (editingLand) {
      await services.lands.update(editingLand.id, data);
    } else {
      await services.lands.add(data);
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

  const filteredLands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = lands.filter(land =>
      !q ||
      land.name.toLowerCase().includes(q) ||
      land.id.toLowerCase().includes(q)
    );

    if (!sortField) {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name);
      } else {
        cmp = Number(!!a.isRent) - Number(!!b.isRent);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [lands, searchQuery, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredLands.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredLands.slice(indexOfFirstItem, indexOfLastItem);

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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Lands</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Register source lands, track rent terms, and manage land expenses.
          </p>
        </div>

        {permissions.canCreate && (
          <button
            onClick={handleAdd}
            className="self-start sm:self-auto bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
          >
            <Plus size={15} /> Add Land
          </button>
        )}
      </div>

      {/* Minimalist Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Total Lands"
          value={lands.length}
          icon={Map}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Rented Lands"
          value={rentedCount}
          icon={Sprout}
          iconBgClass="bg-amber-50 text-amber-600"
        />
        <SummaryCard
          label="Owned / Standard"
          value={ownedCount}
          icon={Home}
          iconBgClass="bg-emerald-50 text-emerald-600"
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-700 tabular-nums">
          {filteredLands.length} {filteredLands.length === 1 ? 'land' : 'lands'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search lands..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-500">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading lands...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="bg-[#E6ECE1] border-b border-sage-300/60 text-[11px] font-semibold text-sage-600 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Land {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('type')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Tenure {renderSortIcon('type')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">Size & Terms</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-300/50">
                {currentItems.length > 0 ? currentItems.map((land) => (
                  <tr key={land.id} className="hover:bg-[#EAEFE5] transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center shrink-0">
                          <Map size={17} />
                        </div>
                        <span className="font-semibold text-sm text-sage-900">{land.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {land.isRent ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-100">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          RENTED
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-sage-50 text-sage-600 border border-sage-200/70">
                          Standard
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-sage-600">
                      <div className="space-y-0.5">
                        {land.size && (
                          <div>
                            Size: <span className="font-semibold text-sage-800">{land.size}</span>
                          </div>
                        )}
                        {land.isRent && (
                          <div className="text-sage-500 tabular-nums">
                            {land.rentDuration} Yrs ({land.rentYears}) ·{' '}
                            <span className="font-semibold text-sage-800">
                              ₱{((land.rentDuration || 0) * (land.rentCost || 0)).toLocaleString()}
                            </span>
                          </div>
                        )}
                        {!land.size && !land.isRent && <span className="text-sage-400">—</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setActiveSummaryLand(land)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 text-blue-600 text-xs font-medium transition-colors"
                          title="View Summary"
                        >
                          <FileText size={13} />
                          <span className="hidden xl:inline">Summary</span>
                        </button>
                        {permissions.canEdit && (
                          <button
                            onClick={() => setActiveExpensesLand(land)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-emerald-600 text-xs font-medium transition-colors"
                            title="Manage Expenses"
                          >
                            <DollarSign size={13} />
                            <span className="hidden xl:inline">Expenses</span>
                          </button>
                        )}
                        {permissions.canEdit && (
                          <div className="flex items-center gap-0.5 pl-1.5 ml-1 border-l border-sage-100">
                            <button
                              onClick={() => handleEdit(land)}
                              className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                              title="Edit Land"
                            >
                              <Edit2 size={15} />
                            </button>
                            {permissions.canDelete && (
                              <button
                                onClick={() => handleDeleteClick(land.id)}
                                className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                title="Delete Land"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-sm text-sage-400">
                      No lands found. Add one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <PaginationControls
          totalItems={filteredLands.length}
          totalPages={filteredLands.length > 0 ? totalPages : 0}
          indexOfFirstItem={indexOfFirstItem}
          indexOfLastItem={indexOfLastItem}
          currentPage={safePage}
          setCurrentPage={setCurrentPage}
          entriesPerPage={entriesPerPage}
          setEntriesPerPage={setEntriesPerPage}
        />
      </div>

      <LandModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingLand}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Land"
        message="Are you sure you want to delete this land? This action cannot be undone."
        isLoading={isDeleting}
      />

      {activeExpensesLand && (
        <LandExpensesManagerModal
          isOpen={!!activeExpensesLand}
          onClose={() => setActiveExpensesLand(null)}
          land={activeExpensesLand}
        />
      )}

      {activeSummaryLand && (
        <LandSummaryModal
          isOpen={!!activeSummaryLand}
          onClose={() => setActiveSummaryLand(null)}
          land={activeSummaryLand}
        />
      )}
    </div>
  );
};

export default Lands;
