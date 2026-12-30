import React, { useState, useMemo } from 'react';
import {
  Wallet, CheckCircle2, AlertCircle, ChevronUp, ChevronDown,
  Loader2, Search, CreditCard, Users, LayoutGrid, Table as TableIcon,
  Plus, ArrowUpRight, ArrowDownRight, Scale, X
} from 'lucide-react';
import { Employee, Debt } from '../types';
import { useFarmData } from '../context/FarmContext';
import DebtModal from '../components/modals/DebtModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type SortField = 'name' | 'type' | 'debt';
type SortDirection = 'asc' | 'desc';
type DebtStatusFilter = 'all' | 'debt' | 'credit' | 'clear';

interface EmployeeLedgerStats {
  balance: number;
  unpaidDebts: number;
  payments: number;
  recordCount: number;
}

const Debts: React.FC = () => {
  const { employees, debts, isLoading, services, permissions } = useFarmData();

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [statusFilter, setStatusFilter] = useState<DebtStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(12);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isQuickPickerOpen, setIsQuickPickerOpen] = useState(false);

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

  // Pre-compute full ledger stats per employee
  const employeeLedgerMap = useMemo(() => {
    const map: Record<string, EmployeeLedgerStats> = {};
    employees.forEach(emp => {
      const empDebts = debts.filter(d => d.employeeId === emp.id);
      const unpaidDebts = empDebts
        .filter(d => (!d.type || d.type === 'debt') && !d.paid)
        .reduce((sum, d) => sum + d.amount, 0);
      const payments = empDebts
        .filter(d => d.type === 'payment')
        .reduce((sum, d) => sum + d.amount, 0);
      map[emp.id] = {
        balance: unpaidDebts - payments,
        unpaidDebts,
        payments,
        recordCount: empDebts.length,
      };
    });
    return map;
  }, [employees, debts]);

  const summaryStats = useMemo(() => {
    let totalOutstanding = 0;
    let totalPayable = 0;
    let withDebtCount = 0;
    let creditCount = 0;
    let zeroCount = 0;

    employees.forEach(emp => {
      const bal = employeeLedgerMap[emp.id]?.balance || 0;
      if (bal > 0) {
        totalOutstanding += bal;
        withDebtCount++;
      } else if (bal < 0) {
        totalPayable += Math.abs(bal);
        creditCount++;
      } else {
        zeroCount++;
      }
    });

    return {
      totalOutstanding,
      totalPayable,
      netLedger: totalOutstanding - totalPayable,
      withDebtCount,
      creditCount,
      zeroCount,
      clearCount: creditCount + zeroCount,
    };
  }, [employees, employeeLedgerMap]);

  // Interactive top non-zero balances for visual quick-bar
  const topBalanceBars = useMemo(() => {
    const list = employees
      .map(emp => ({
        emp,
        balance: employeeLedgerMap[emp.id]?.balance || 0,
      }))
      .filter(x => x.balance !== 0)
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
      .slice(0, 6);

    const maxAbs = list.reduce((m, x) => Math.max(m, Math.abs(x.balance)), 1);
    return { list, maxAbs };
  }, [employees, employeeLedgerMap]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection(field === 'debt' ? 'desc' : 'asc');
    }
    setCurrentPage(1);
  };

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = employees.filter(e => {
      const bal = employeeLedgerMap[e.id]?.balance || 0;
      if (statusFilter === 'debt' && bal <= 0) return false;
      if (statusFilter === 'credit' && bal >= 0) return false;
      if (statusFilter === 'clear' && bal !== 0) return false;

      return (
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.type.toLowerCase().includes(q)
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
      let cmp = 0;
      if (sortField === 'type') cmp = a.type.localeCompare(b.type);
      else cmp = (employeeLedgerMap[a.id]?.balance || 0) - (employeeLedgerMap[b.id]?.balance || 0);
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [employees, searchQuery, statusFilter, sortField, sortDirection, employeeLedgerMap]);

  const sortedEmployeesForPicker = useMemo(() => {
    return [...employees].sort((a, b) => {
      const aResigned = a.type === 'Resigned' ? 1 : 0;
      const bResigned = b.type === 'Resigned' ? 1 : 0;
      if (aResigned !== bResigned) return aResigned - bResigned;
      return a.name.localeCompare(b.name);
    });
  }, [employees]);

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
        <ChevronDown size={9} className={`-mt-1 ${active && sortDirection === 'desc' ? 'text-sage-800' : 'opacity-50'} `} />
      </span>
    );
  };

  const getTypeBadgeClass = (type: string) => {
    if (type === 'Driver') return 'bg-slate-200/70 text-slate-700 border-slate-300/70';
    if (type === 'Staff') return 'bg-sage-200/70 text-sage-800 border-sage-300/70';
    if (type === 'Resigned') return 'bg-stone-200/80 text-stone-700 border-stone-300/70';
    return 'bg-amber-100/70 text-amber-800 border-amber-300/60';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Debts & Ledger</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Track cash advances, repayments, and employee credit balances.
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

          {permissions.canCreate && employees.length > 0 && (
            <button
              type="button"
              onClick={() => setIsQuickPickerOpen(true)}
              className="bg-sage-700 hover:bg-sage-800 text-white px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
            >
              <Plus size={15} /> Record Debt / Payment
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Outstanding Debt"
          value={`₱${summaryStats.totalOutstanding.toLocaleString()}`}
          colorClass={summaryStats.totalOutstanding > 0 ? 'text-rose-800' : 'text-sage-900'}
          icon={CreditCard}
          iconBgClass="bg-rose-100/70 text-rose-700"
          subValue={<span>{summaryStats.withDebtCount} {summaryStats.withDebtCount === 1 ? 'employee' : 'employees'} with debt</span>}
        />
        <SummaryCard
          label="To Give (Credits)"
          value={`₱${summaryStats.totalPayable.toLocaleString()}`}
          colorClass={summaryStats.totalPayable > 0 ? 'text-teal-800' : 'text-sage-900'}
          icon={Wallet}
          iconBgClass="bg-teal-100/70 text-teal-800"
          subValue={<span>{summaryStats.creditCount} {summaryStats.creditCount === 1 ? 'employee' : 'employees'} overpaid</span>}
        />
        <SummaryCard
          label="Net Ledger"
          value={
            summaryStats.netLedger < 0
              ? `-₱${Math.abs(summaryStats.netLedger).toLocaleString()}`
              : `₱${summaryStats.netLedger.toLocaleString()}`
          }
          colorClass={summaryStats.netLedger >= 0 ? 'text-sage-900' : 'text-teal-800'}
          icon={Scale}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>Outstanding minus credits</span>}
        />
        <SummaryCard
          label="Cleared Accounts"
          value={summaryStats.zeroCount}
          icon={Users}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>{employees.length} total employees</span>}
        />
      </div>

      {/* Interactive Top Balances Visual Strip */}
      {topBalanceBars.list.length > 0 && (
        <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sage-600">
              Top Active Balances (Click to Manage)
            </h2>
            <span className="text-[11px] text-sage-500">Sorted by highest amount</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {topBalanceBars.list.map(({ emp, balance }) => {
              const pct = Math.max(8, Math.round((Math.abs(balance) / topBalanceBars.maxAbs) * 100));
              const isDebt = balance > 0;
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => handleManageDebt(emp)}
                  className="text-left rounded-xl border border-sage-300/60 bg-[#F4F7F1] hover:bg-sage-100 hover:border-sage-400 px-3 py-2.5 transition-all group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                    <span className="font-semibold text-sage-900 truncate group-hover:text-sage-950">
                      {emp.name}
                    </span>
                    <span className={`font-mono font-bold tabular-nums shrink-0 ${isDebt ? 'text-rose-800' : 'text-teal-800'}`}>
                      {isDebt ? `₱${balance.toLocaleString()}` : `To Give: ₱${Math.abs(balance).toLocaleString()}`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-sage-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${isDebt ? 'bg-rose-600/80' : 'bg-teal-600/80'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Pills & Search Strip */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: `All (${employees.length})` },
            { id: 'debt' as const, label: `Has Debt (${summaryStats.withDebtCount})` },
            { id: 'credit' as const, label: `To Give (${summaryStats.creditCount})` },
            { id: 'clear' as const, label: `Cleared (${summaryStats.zeroCount})` },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => { setStatusFilter(tab.id); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-sage-800 text-sage-50 shadow-xs'
                  : 'bg-[#F4F7F1] text-sage-700 hover:bg-sage-200/70 hover:text-sage-900 border border-sage-300/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search employees..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* Cards OR Table */}
      {isLoading ? (
        <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 flex flex-col items-center justify-center h-64 text-sage-500">
          <Loader2 size={32} className="animate-spin mb-2" />
          <p className="text-sm">Loading debts...</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {currentItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentItems.map((emp) => {
                const ledger = employeeLedgerMap[emp.id] || {
                  balance: 0,
                  unpaidDebts: 0,
                  payments: 0,
                  recordCount: 0,
                };
                const bal = ledger.balance;

                return (
                  <div
                    key={emp.id}
                    onClick={() => permissions.canEdit && handleManageDebt(emp)}
                    className={`bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5 shadow-xs transition-all flex flex-col justify-between gap-4 ${
                      permissions.canEdit ? 'cursor-pointer hover:bg-[#EAF0E6] hover:border-sage-400' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-sage-200/90 text-sage-800 font-bold text-sm flex items-center justify-center shrink-0">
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

                      {bal > 0 ? (
                        <span className="inline-flex items-center gap-1 text-rose-800 font-bold bg-rose-100/70 border border-rose-300/70 px-2.5 py-1 rounded-xl text-xs tabular-nums shrink-0">
                          <AlertCircle size={13} /> ₱{bal.toLocaleString()}
                        </span>
                      ) : bal < 0 ? (
                        <span className="inline-flex items-center gap-1 text-teal-800 font-bold bg-teal-100/70 border border-teal-300/70 px-2.5 py-1 rounded-xl text-xs tabular-nums shrink-0">
                          <Wallet size={13} /> To Give: ₱{Math.abs(bal).toLocaleString()}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold bg-emerald-100/70 border border-emerald-300/70 px-2.5 py-1 rounded-xl text-xs shrink-0">
                          <CheckCircle2 size={13} /> Cleared
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                        <div className="text-[10px] text-rose-800 font-semibold flex items-center gap-1">
                          <ArrowUpRight size={11} /> Unpaid Debts
                        </div>
                        <div className="font-mono font-bold text-rose-900 tabular-nums mt-0.5">
                          ₱{ledger.unpaidDebts.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                        <div className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1">
                          <ArrowDownRight size={11} /> Payments
                        </div>
                        <div className="font-mono font-bold text-emerald-900 tabular-nums mt-0.5">
                          ₱{ledger.payments.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-sage-300/50">
                      <span className="text-[11px] text-sage-600 tabular-nums">
                        {ledger.recordCount} {ledger.recordCount === 1 ? 'entry' : 'entries'}
                      </span>
                      {permissions.canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleManageDebt(emp);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sage-800 hover:bg-sage-900 text-sage-50 text-xs font-semibold transition-colors shadow-xs"
                        >
                          <Wallet size={13} /> Manage Ledger
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 px-6 py-12 text-center text-sm text-sage-500">
              No matching employees found.
            </div>
          )}

          <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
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
        <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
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
                      Balance {renderSortIcon('debt')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-100/80">
                {currentItems.length > 0 ? currentItems.map((emp) => {
                  const totalDebt = employeeLedgerMap[emp.id]?.balance || 0;
                  return (
                    <tr
                      key={emp.id}
                      onClick={() => permissions.canEdit && handleManageDebt(emp)}
                      className={`hover:bg-sage-50/50 transition-colors ${permissions.canEdit ? 'cursor-pointer' : ''}`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-sage-100 text-sage-700 font-bold text-xs flex items-center justify-center shrink-0">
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
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleManageDebt(emp);
                            }}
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

      {/* Quick Employee Picker for Recording Debt/Payment */}
      {isQuickPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sage-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-sage-200 shadow-xl w-full max-w-md p-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center">
                  <Wallet size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-sage-900">Record Debt / Payment</h3>
                  <p className="text-xs text-sage-500">Select an employee to open their ledger</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickPickerOpen(false)}
                className="p-1.5 rounded-lg text-sage-400 hover:text-sage-700 hover:bg-sage-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {sortedEmployeesForPicker.map((emp) => {
                const bal = employeeLedgerMap[emp.id]?.balance || 0;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setIsQuickPickerOpen(false);
                      handleManageDebt(emp);
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl border border-sage-200 hover:border-sage-400 hover:bg-sage-50/70 transition-all flex items-center justify-between group"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-bold text-sage-900 truncate">{emp.name}</div>
                      <div className="text-[11px] text-sage-500">{emp.type}</div>
                    </div>
                    <span className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                      bal > 0 ? 'text-rose-600' : bal < 0 ? 'text-teal-700' : 'text-emerald-700'
                    }`}>
                      {bal > 0 ? `₱${bal.toLocaleString()}` : bal < 0 ? `To Give: ₱${Math.abs(bal).toLocaleString()}` : 'Cleared'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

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
        title="Delete Record"
        message="Are you sure you want to delete this debt/payment record? This action cannot be undone."
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Debts;
