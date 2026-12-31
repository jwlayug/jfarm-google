import React, { useState, useMemo } from 'react';
import {
  Plus, Trash2, Edit2, Loader2, ChevronUp, ChevronDown,
  Search, Users, Car, Briefcase, UserX, LayoutGrid, Table as TableIcon
} from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { Employee } from '../types';
import EmployeeModal from '../components/modals/EmployeeModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'type';
type SortDirection = 'asc' | 'desc';
type RoleFilter = 'all' | 'Staff' | 'Driver' | 'Resigned';

const Employees: React.FC = () => {
  const { employees, isLoading, services, permissions } = useFarmData();

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(12);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const staffCount = useMemo(() => employees.filter(e => e.type === 'Staff').length, [employees]);
  const driverCount = useMemo(() => employees.filter(e => e.type === 'Driver').length, [employees]);
  const resignedCount = useMemo(() => employees.filter(e => e.type === 'Resigned').length, [employees]);

  const handleAdd = () => {
    if (!permissions.canCreate) return;
    setEditingEmployee(null);
    setIsModalOpen(true);
  };

  const handleEdit = (employee: Employee) => {
    if (!permissions.canEdit) return;
    setEditingEmployee(employee);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    if (!permissions.canDelete) return;
    setItemToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsActionLoading(true);
    try {
      await services.employees.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      console.error('Delete failed', error);
      alert('Failed to delete employee');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSave = async (employeeData: Omit<Employee, 'id'>) => {
    setIsActionLoading(true);
    try {
      if (editingEmployee) {
        await services.employees.update(editingEmployee.id, employeeData);
      } else {
        await services.employees.add(employeeData);
      }
    } catch (error) {
      console.error('Save failed', error);
      alert('Failed to save employee');
    } finally {
      setIsActionLoading(false);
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

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = employees.filter(emp => {
      if (roleFilter !== 'all' && emp.type !== roleFilter) return false;
      return (
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.type.toLowerCase().includes(q)
      );
    });

    const sortAlphaResignedLast = (a: Employee, b: Employee) => {
      const aResigned = a.type === 'Resigned' ? 1 : 0;
      const bResigned = b.type === 'Resigned' ? 1 : 0;
      if (aResigned !== bResigned) return aResigned - bResigned;
      return a.name.localeCompare(b.name);
    };

    if (!sortField) {
      return [...list].sort(sortAlphaResignedLast);
    }

    return [...list].sort((a, b) => {
      if (sortField === 'name') {
        const aResigned = a.type === 'Resigned' ? 1 : 0;
        const bResigned = b.type === 'Resigned' ? 1 : 0;
        if (aResigned !== bResigned) return aResigned - bResigned;
        const cmp = a.name.localeCompare(b.name);
        return sortDirection === 'asc' ? cmp : -cmp;
      }
      const cmp = a.type.localeCompare(b.type);
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [employees, roleFilter, searchQuery, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredEmployees.slice(indexOfFirstItem, indexOfLastItem);

  const renderSortIcon = (field: SortField) => {
    const active = sortField === field;
    return (
      <span className={`inline-flex flex-col ml-1 transition-opacity ${active ? 'opacity-100 text-sage-800' : 'opacity-40 group-hover:opacity-80'}`}>
        <ChevronUp size={9} className={active && sortDirection === 'asc' ? 'text-sage-900' : 'opacity-50'} />
        <ChevronDown size={9} className={`-mt-1 ${active && sortDirection === 'desc' ? 'text-sage-900' : 'opacity-50'}`} />
      </span>
    );
  };

  const getTypeBadgeClass = (type: string) => {
    if (type === 'Driver') return 'bg-sky-50 text-sky-700 border-sky-200/80';
    if (type === 'Staff') return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    if (type === 'Resigned') return 'bg-rose-50 text-rose-700 border-rose-200/80';
    return 'bg-amber-50 text-amber-700 border-amber-200/80';
  };

  const getAvatarClass = (type: string) => {
    if (type === 'Driver') return 'bg-sky-50 text-sky-700';
    if (type === 'Staff') return 'bg-sage-100 text-sage-700';
    if (type === 'Resigned') return 'bg-rose-50 text-rose-600';
    return 'bg-amber-50 text-amber-700';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Employees</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage your drivers, staff, and crew roles.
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
              className="bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
            >
              <Plus size={15} /> Add Employee
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Employees"
          value={employees.length}
          icon={Users}
          iconBgClass="bg-sage-100 text-sage-700"
          subValue={<span>{employees.length - resignedCount} active</span>}
        />
        <SummaryCard
          label="Staff"
          value={staffCount}
          icon={Briefcase}
          iconBgClass="bg-indigo-50 text-indigo-600"
          subValue={<span>Field & crew members</span>}
        />
        <SummaryCard
          label="Drivers"
          value={driverCount}
          icon={Car}
          iconBgClass="bg-sky-50 text-sky-600"
          subValue={<span>Hauling & truck drivers</span>}
        />
        <SummaryCard
          label="Resigned"
          value={resignedCount}
          icon={UserX}
          iconBgClass="bg-rose-50 text-rose-600"
          subValue={<span>Listed at bottom</span>}
        />
      </div>

      {/* Filter Pills & Search Strip */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: `All (${employees.length})` },
            { id: 'Staff' as const, label: `Staff (${staffCount})` },
            { id: 'Driver' as const, label: `Driver (${driverCount})` },
            { id: 'Resigned' as const, label: `Resigned (${resignedCount})` },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setRoleFilter(tab.id); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                roleFilter === tab.id
                  ? 'bg-sage-700 text-white shadow-xs'
                  : 'bg-sage-50/70 text-sage-600 hover:bg-sage-100 hover:text-sage-900 border border-sage-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search employees..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
          />
        </div>
      </div>

      {/* Cards OR Table */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-sage-200/70 flex flex-col items-center justify-center h-64 text-sage-400">
          <Loader2 size={32} className="animate-spin mb-2" />
          <p className="text-sm">Loading employees...</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {currentItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentItems.map((emp) => {
                const isResigned = emp.type === 'Resigned';
                return (
                  <div
                    key={emp.id}
                    className={`bg-white rounded-2xl border border-sage-200/80 p-5 shadow-xs hover:border-sage-300 hover:shadow-sm transition-all flex flex-col justify-between gap-4 ${
                      isResigned ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-full font-bold text-sm flex items-center justify-center shrink-0 ${getAvatarClass(emp.type)}`}>
                          {emp.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sage-900 text-sm truncate">{emp.name}</h3>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border mt-1 ${getTypeBadgeClass(emp.type)}`}
                          >
                            {emp.type}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-sage-100">
                      <span className="text-[11px] font-mono text-sage-400 truncate max-w-[110px]" title={emp.id}>
                        ID: {emp.id}
                      </span>
                      {permissions.canEdit && (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleEdit(emp)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 min-w-[92px] rounded-xl bg-sage-700 hover:bg-sage-800 text-white text-xs font-semibold transition-colors shadow-xs"
                            title="Edit Employee"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          {permissions.canDelete && (
                            <button
                              onClick={() => handleDeleteClick(emp.id)}
                              className="p-1.5 text-sage-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                              title="Delete Employee"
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
            <div className="bg-white rounded-2xl border border-sage-200/70 px-6 py-12 text-center text-sm text-sage-400">
              No matching employees found.
            </div>
          )}

          <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
            <PaginationControls
              totalItems={filteredEmployees.length}
              totalPages={filteredEmployees.length > 0 ? totalPages : 0}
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
        <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Name {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('type')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Type {renderSortIcon('type')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">ID</th>
                  {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((emp) => (
                  <tr
                    key={emp.id}
                    className={`hover:bg-sage-50/50 transition-colors ${emp.type === 'Resigned' ? 'opacity-75' : ''}`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${getAvatarClass(emp.type)}`}>
                          {emp.name.charAt(0)}
                        </div>
                        <span className="font-semibold text-sm text-sage-900">{emp.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getTypeBadgeClass(emp.type)}`}
                      >
                        {emp.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sage-400 text-xs font-mono">{emp.id}</td>
                    {permissions.canEdit && (
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleEdit(emp)}
                            className="p-1.5 bg-sage-700 hover:bg-sage-800 text-white rounded-lg transition-colors shadow-xs"
                            title="Edit Employee"
                          >
                            <Edit2 size={15} />
                          </button>
                          {permissions.canDelete && (
                            <button
                              onClick={() => handleDeleteClick(emp.id)}
                              className="p-1.5 text-sage-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Delete Employee"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={permissions.canEdit ? 4 : 3} className="px-6 py-12 text-center text-sm text-sage-400">
                      No matching employees found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            totalItems={filteredEmployees.length}
            totalPages={filteredEmployees.length > 0 ? totalPages : 0}
            indexOfFirstItem={indexOfFirstItem}
            indexOfLastItem={indexOfLastItem}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
            entriesPerPage={entriesPerPage}
            setEntriesPerPage={setEntriesPerPage}
          />
        </div>
      )}

      <EmployeeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
        initialData={editingEmployee}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Employee"
        message="Are you sure you want to delete this employee? This action cannot be undone."
        isLoading={isActionLoading}
      />
    </div>
  );
};

export default Employees;
