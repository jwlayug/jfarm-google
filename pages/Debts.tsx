import React, { useState, useMemo } from 'react';
import {
  Wallet, CheckCircle2, AlertCircle, User, ChevronUp, ChevronDown,
  Loader2, Search, CreditCard, Users
} from 'lucide-react';
import { Employee, Debt } from '../types';
import { useFarmData } from '../context/FarmContext';
import DebtModal from '../components/modals/DebtModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'type' | 'debt';
type SortDirection = 'asc' | 'desc';

const Debts: React.FC = () => {
  const { employees, debts, isLoading, services, permissions } = useFarmData();

  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleManageDebt = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsModalOpen(true);
  };

  const handleAddDebt = async (debtData: Omit<Debt, 'id'>) => {
    if (!permissions.canCreate) return;
    try {
      await services.debts.add(debtData);
    } catch (error) {
      alert('Failed to add debt');
    }
  };

  const handleTogglePaid = async (debt: Debt) => {
    if (!permissions.canEdit) return;
    try {
      const updatedStatus = !debt.paid;
      await services.debts.update(debt.id, { paid: updatedStatus });
    } catch (error) {
      alert('Failed to update debt status');
    }
  };

  const handleDeleteDebtClick = async (id: string) => {
    if (!permissions.canDelete) return;
    setItemToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await services.debts.delete(itemToDelete);
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      alert('Failed to delete debt');
    } finally {
      setIsDeleting(false);
    }
  };

  // Pre-compute debt balance per employee
  const employeeDebtMap = useMemo(() => {
    const map: Record<string, number> = {};
    employees.forEach(emp => {
      const empDebts = debts.filter(d => d.employeeId === emp.id);
      const totalDebts = empDebts
        .filter(d => (!d.type || d.type === 'debt') && !d.paid)
        .reduce((sum, d) => sum + d.amount, 0);
      const totalPayments = empDebts
        .filter(d => d.type === 'payment')
        .reduce((sum, d) => sum + d.amount, 0);
      map[emp.id] = totalDebts - totalPayments;
    });
    return map;
  }, [employees, debts]);

  const summaryStats = useMemo(() => {
    let totalOutstanding = 0;
    let totalPayable = 0;
    let withDebtCount = 0;
    let clearCount = 0;

    employees.forEach(emp => {
      const bal = employeeDebtMap[emp.id] || 0;
      if (bal > 0) {
        totalOutstanding += bal;
        withDebtCount++;
      } else {
        if (bal < 0) totalPayable += Math.abs(bal);
        clearCount++;
      }
    });

    return { totalOutstanding, totalPayable, withDebtCount, clearCount };
  }, [employees, employeeDebtMap]);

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
    const list = employees.filter(e =>
      !q ||
      e.name.toLowerCase().includes(q) ||
      e.type.toLowerCase().includes(q)
    );

    if (!sortField) return list;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'type') cmp = a.type.localeCompare(b.type);
      else cmp = (employeeDebtMap[a.id] || 0) - (employeeDebtMap[b.id] || 0);
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [employees, searchQuery, sortField, sortDirection, employeeDebtMap]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredEmployees.slice(indexOfFirstItem, indexOfLastItem);

  const selectedEmployeeDebts = selectedEmployee
    ? debts.filter(d => d.employeeId === selectedEmployee.id)
    : [];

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
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Debts</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Track and manage employee debts, cash advances, and payments.
          </p>
        </div>
      </div>

      {/* Minimalist Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard
          label="Total Outstanding Debt"
          value={`₱${summaryStats.totalOutstanding.toLocaleString()}`}
          icon={CreditCard}
          iconBgClass="bg-rose-50 text-rose-600"
        />
        <SummaryCard
          label="Employees with Debt"
          value={summaryStats.withDebtCount}
          icon={AlertCircle}
          iconBgClass="bg-amber-50 text-amber-600"
        />
        <SummaryCard
          label="Cleared / Credit"
          value={summaryStats.clearCount}
          icon={Users}
          iconBgClass="bg-emerald-50 text-emerald-600"
          subtext={summaryStats.totalPayable > 0 ? `To Give: ₱${summaryStats.totalPayable.toLocaleString()}` : undefined}
        />
      </div>

      {/* Search & Count Strip */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-medium text-sage-500 tabular-nums">
          {filteredEmployees.length} {filteredEmployees.length === 1 ? 'employee' : 'employees'}
          {searchQuery.trim() ? ' matching search' : ''}
        </span>

        <div className="relative w-full sm:w-64">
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

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 text-sage-400">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading debts...</p>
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
                      Employee {renderSortIcon('name')}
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
                  <th
                    onClick={() => handleSort('debt')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-800 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Outstanding Debt {renderSortIcon('debt')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((emp) => {
                  const totalDebt = employeeDebtMap[emp.id] || 0;
                  return (
                    <tr key={emp.id} className="hover:bg-sage-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sage-100 text-sage-700 flex items-center justify-center shrink-0">
                            <User size={15} />
                          </div>
                          <span className="font-semibold text-sm text-sage-900">{emp.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                            emp.type === 'Driver'
                              ? 'bg-blue-50 text-blue-700 border-blue-100'
                              : emp.type === 'Staff'
                                ? 'bg-purple-50 text-purple-700 border-purple-100'
                                : emp.type === 'Resigned'
                                  ? 'bg-gray-100 text-gray-600 border-gray-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-100'
                          }`}
                        >
                          {emp.type}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {totalDebt > 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-full text-xs tabular-nums">
                            <AlertCircle size={13} /> ₱{totalDebt.toLocaleString()}
                          </span>
                        ) : totalDebt < 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-teal-700 font-semibold bg-teal-50 border border-teal-200/80 px-2.5 py-1 rounded-full text-xs tabular-nums">
                            <Wallet size={13} /> To Give: ₱{Math.abs(totalDebt).toLocaleString()}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full text-xs">
                            <CheckCircle2 size={13} /> No Debt
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {permissions.canEdit && (
                          <button
                            onClick={() => handleManageDebt(emp)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-sage-200/80 hover:bg-sage-700 hover:text-white hover:border-sage-700 text-sage-700 text-xs font-semibold transition-colors shadow-sm ml-auto"
                          >
                            <Wallet size={13} /> Manage Debt
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-sm text-sage-400">
                      No employees found. Add employees first to manage debts.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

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

      <DebtModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        employee={selectedEmployee}
        debts={selectedEmployeeDebts}
        onAdd={handleAddDebt}
        onTogglePaid={handleTogglePaid}
        onDelete={handleDeleteDebtClick}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Debt Record"
        message="Are you sure you want to delete this debt record? This action cannot be undone."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Debts;
