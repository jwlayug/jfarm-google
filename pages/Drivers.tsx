import React, { useState, useMemo } from 'react';
import {
  Car, Plus, Edit2, Trash2, Loader2, Eye, ChevronUp, ChevronDown,
  Search, DollarSign, Truck, LayoutGrid, Table as TableIcon, Weight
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

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(12);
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

  const { driverStatsMap, totalDriverTons } = useMemo(() => {
    const map: Record<string, { trips: number; tons: number }> = {};
    let totalTons = 0;
    travels.forEach(t => {
      if (t.driver) {
        if (!map[t.driver]) map[t.driver] = { trips: 0, tons: 0 };
        map[t.driver].trips += 1;
        map[t.driver].tons += t.tons || 0;
        totalTons += t.tons || 0;
      }
    });
    return { driverStatsMap: map, totalDriverTons: totalTons };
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

    const isDriverResigned = (d: Driver) =>
      employees.find(e => e.id === d.employeeId)?.type === 'Resigned' ? 1 : 0;

    if (!sortField) {
      return [...list].sort((a, b) => {
        const ra = isDriverResigned(a);
        const rb = isDriverResigned(b);
        if (ra !== rb) return ra - rb;
        return getDriverName(a.employeeId, employees).localeCompare(getDriverName(b.employeeId, employees));
      });
    }

    return [...list].sort((a, b) => {
      if (sortField === 'name') {
        const ra = isDriverResigned(a);
        const rb = isDriverResigned(b);
        if (ra !== rb) return ra - rb;
        const cmp = getDriverName(a.employeeId, employees).localeCompare(getDriverName(b.employeeId, employees));
        return sortDirection === 'asc' ? cmp : -cmp;
      }
      const cmp = (a.wage || 0) - (b.wage || 0);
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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Drivers</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage driver-specific details, base wages, and trip logs.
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
              <Plus size={15} /> Add Driver
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Drivers"
          value={drivers.length}
          icon={Car}
          iconBgClass="bg-slate-200/70 text-slate-700"
          subValue={<span>Registered truck drivers</span>}
        />
        <SummaryCard
          label="Total Travels"
          value={travels.length}
          icon={Truck}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>Logged trips</span>}
        />
        <SummaryCard
          label="Total Tonnage"
          value={`${totalDriverTons.toFixed(1)} t`}
          icon={Weight}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>Hauled across trips</span>}
        />
        <SummaryCard
          label="Avg Base Wage"
          value={`₱${avgBaseWage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconBgClass="bg-amber-100/70 text-amber-800"
          subValue={<span>Per-trip base rate</span>}
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-700 tabular-nums">
          {filteredDrivers.length} {filteredDrivers.length === 1 ? 'driver' : 'drivers'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search drivers..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* Cards OR Table */}
      {isLoading ? (
        <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 flex flex-col items-center justify-center h-64 text-sage-500">
          <Loader2 size={32} className="animate-spin mb-2" />
          <p className="text-sm">Loading drivers...</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {currentItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentItems.map((driver) => {
                const name = getDriverName(driver.employeeId, employees);
                const stats = driverStatsMap[driver.employeeId] || { trips: 0, tons: 0 };
                return (
                  <div
                    key={driver.id}
                    className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 hover:bg-[#EAF0E6] hover:border-sage-400 p-5 shadow-xs transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-sage-200/90 text-sage-800 font-bold text-sm flex items-center justify-center shrink-0">
                          {name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sage-900 text-sm truncate">{name}</h3>
                          <p className="text-[11px] font-mono text-sage-500 truncate mt-0.5">
                            ID: {driver.employeeId}
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 px-2.5 py-1 rounded-xl bg-emerald-100/70 text-emerald-900 border border-emerald-300/60 text-xs font-bold tabular-nums">
                        ₱{(driver.wage ?? 0).toLocaleString()}
                      </span>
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

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-sage-300/50">
                      <button
                        onClick={() => handleViewHistory(driver)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-800 hover:bg-sage-900 text-sage-50 text-xs font-semibold transition-colors shadow-xs"
                        title="View History & Computation"
                      >
                        <Eye size={13} /> History
                      </button>
                      {permissions.canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleEdit(driver)}
                            className="p-2 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-xl transition-colors"
                            title="Edit Driver"
                          >
                            <Edit2 size={14} />
                          </button>
                          {permissions.canDelete && (
                            <button
                              onClick={() => handleDeleteClick(driver.id)}
                              className="p-2 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-xl transition-colors"
                              title="Delete Driver"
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
              No drivers found. Link an employee to start.
            </div>
          )}

          <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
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
        </div>
      ) : (
        <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[650px]">
              <thead>
                <tr className="bg-[#E6ECE1] border-b border-sage-300/60 text-[11px] font-semibold text-sage-600 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Driver Name {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('wage')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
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
              <tbody className="divide-y divide-sage-300/50">
                {currentItems.length > 0 ? currentItems.map((driver) => {
                  const stats = driverStatsMap[driver.employeeId] || { trips: 0, tons: 0 };
                  return (
                    <tr key={driver.id} className="hover:bg-[#EAEFE5] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sage-200/90 text-sage-800 flex items-center justify-center shrink-0">
                            <Car size={15} />
                          </div>
                          <span className="font-semibold text-sm text-sage-900">
                            {getDriverName(driver.employeeId, employees)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-sage-900 font-semibold tabular-nums">
                        ₱{(driver.wage ?? 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleViewHistory(driver)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-200/60 hover:bg-sage-300/70 text-sage-800 text-xs font-medium transition-colors tabular-nums"
                          title="View History & Computation"
                        >
                          <Truck size={13} className="text-sage-600" />
                          <span>{stats.trips} {stats.trips === 1 ? 'trip' : 'trips'}</span>
                        </button>
                      </td>
                      <td className="px-6 py-4 text-sage-500 text-xs font-mono">{driver.employeeId}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleViewHistory(driver)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F4F7F1] border border-sage-300/70 hover:bg-sage-200/70 text-sage-800 text-xs font-medium transition-colors"
                            title="View History & Computation"
                          >
                            <Eye size={13} />
                            <span className="hidden xl:inline">History</span>
                          </button>
                          {permissions.canEdit && (
                            <div className="flex items-center gap-0.5 pl-1.5 ml-1 border-l border-sage-300/50">
                              <button
                                onClick={() => handleEdit(driver)}
                                className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-lg transition-colors"
                                title="Edit Driver"
                              >
                                <Edit2 size={15} />
                              </button>
                              {permissions.canDelete && (
                                <button
                                  onClick={() => handleDeleteClick(driver.id)}
                                  className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-lg transition-colors"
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
                    <td colSpan={5} className="px-6 py-12 text-center text-sm text-sage-500">
                      No drivers found. Link an employee to start.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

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
      )}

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
        employee={employees.find(e => e.id === viewingDriver?.employeeId)}
        travels={travels}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Driver"
        message="Are you sure you want to delete this driver profile? Associated travel records will remain."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Drivers;
