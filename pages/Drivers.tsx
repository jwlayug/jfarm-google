import React, { useState, useMemo } from 'react';
import {
  Car, Plus, Edit2, Trash2, Loader2, Eye, ChevronUp, ChevronDown,
  Search, DollarSign, Truck
} from 'lucide-react';
import { Driver } from '../types';
import { useFarmData } from '../context/FarmContext';
import { getDriverName } from '../utils/calculations';
import DriverModal from '../components/modals/DriverModal';
import DriverHistoryModal from '../components/modals/DriverHistoryModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'wage';
type SortDirection = 'asc' | 'desc';

const Drivers: React.FC = () => {
  const { drivers, employees, travels, isLoading, services, permissions } = useFarmData();

  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);

  // History Modal
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [viewingDriver, setViewingDriver] = useState<Driver | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const avgBaseWage = useMemo(() => {
    if (drivers.length === 0) return 0;
    const sum = drivers.reduce((acc, d) => acc + (d.wage || 0), 0);
    return sum / drivers.length;
  }, [drivers]);

  const driverTripCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    travels.forEach(t => {
      if (t.driver) {
        map[t.driver] = (map[t.driver] || 0) + 1;
      }
    });
    return map;
  }, [travels]);

  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingDriver(null);
    setIsModalOpen(true);
  };

  const handleEdit = (driver: Driver) => {
    if (!permissions.canEdit) return;
    setEditingDriver(driver);
    setIsModalOpen(true);
  };

  const handleViewHistory = (driver: Driver) => {
    setViewingDriver(driver);
    setIsHistoryOpen(true);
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
      await services.drivers.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      console.error('Failed to delete driver', error);
      alert('Failed to delete driver');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async (data: Omit<Driver, 'id'>) => {
    if (editingDriver) {
      await services.drivers.update(editingDriver.id, data);
    } else {
      await services.drivers.add(data);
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

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = drivers.filter(driver => {
      if (!q) return true;
      const name = getDriverName(driver.employeeId, employees);
      return name.toLowerCase().includes(q);
    });

    if (!sortField) return list;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = getDriverName(a.employeeId, employees).localeCompare(getDriverName(b.employeeId, employees));
      } else {
        cmp = (a.wage || 0) - (b.wage || 0);
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [drivers, employees, searchQuery, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredDrivers.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredDrivers.slice(indexOfFirstItem, indexOfLastItem);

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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Drivers</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage driver-specific details, base wages, and trip logs.
          </p>
        </div>

        {permissions.canCreate && (
          <button
            onClick={handleAdd}
            className="self-start sm:self-auto bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
          >
            <Plus size={15} /> Add Driver
          </button>
        )}
      </div>

      {/* Minimalist Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Total Drivers"
          value={drivers.length}
          icon={Car}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Total Travels"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-sage-50 text-sage-600"
        />
        <SummaryCard
          label="Avg Base Wage"
          value={`₱${avgBaseWage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconBgClass="bg-emerald-50 text-emerald-600"
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-500 tabular-nums">
          {filteredDrivers.length} {filteredDrivers.length === 1 ? 'driver' : 'drivers'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search drivers..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
          />
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-400">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading drivers...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Driver Name {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('wage')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Base Wage {renderSortIcon('wage')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">Trips</th>
                  <th className="px-6 py-3.5">Employee ID</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((driver) => {
                  const tripCount = driverTripCountMap[driver.employeeId] || 0;
                  return (
                    <tr key={driver.id} className="hover:bg-sage-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sage-100 text-sage-700 flex items-center justify-center shrink-0">
                            <Car size={15} />
                          </div>
                          <span className="font-semibold text-sm text-sage-900">
                            {getDriverName(driver.employeeId, employees)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-sage-800 font-semibold tabular-nums">
                        ₱{(driver.wage ?? 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleViewHistory(driver)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-50 hover:bg-sage-100 text-sage-700 text-xs font-medium transition-colors tabular-nums"
                          title="View History & Computation"
                        >
                          <Truck size={13} className="text-sage-500" />
                          <span>{tripCount} {tripCount === 1 ? 'trip' : 'trips'}</span>
                        </button>
                      </td>
                      <td className="px-6 py-4 text-sage-400 text-xs font-mono">{driver.employeeId}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleViewHistory(driver)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-50 text-sage-700 text-xs font-medium transition-colors"
                            title="View History & Computation"
                          >
                            <Eye size={13} />
                            <span className="hidden xl:inline">History</span>
                          </button>
                          {permissions.canEdit && (
                            <div className="flex items-center gap-0.5 pl-1.5 ml-1 border-l border-sage-100">
                              <button
                                onClick={() => handleEdit(driver)}
                                className="p-1.5 text-sage-400 hover:text-sage-700 hover:bg-sage-100 rounded-lg transition-colors"
                                title="Edit Driver"
                              >
                                <Edit2 size={15} />
                              </button>
                              {permissions.canDelete && (
                                <button
                                  onClick={() => handleDeleteClick(driver.id)}
                                  className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                  title="Delete Driver"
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
                      No drivers found. Link an employee to start.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <PaginationControls
          totalItems={filteredDrivers.length}
          totalPages={filteredDrivers.length > 0 ? totalPages : 0}
          indexOfFirstItem={indexOfFirstItem}
          indexOfLastItem={indexOfLastItem}
          currentPage={safePage}
          setCurrentPage={setCurrentPage}
          entriesPerPage={entriesPerPage}
          setEntriesPerPage={setEntriesPerPage}
        />
      </div>

      <DriverModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingDriver}
        employees={employees}
      />

      <DriverHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        driver={viewingDriver}
        employee={viewingDriver ? employees.find(e => e.id === viewingDriver.employeeId) || null : null}
        travels={travels}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Driver"
        message="Are you sure you want to delete this driver? This action cannot be undone."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Drivers;
