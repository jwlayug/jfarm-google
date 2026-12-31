import React, { useState, useMemo } from 'react';
import {
  Plus, Trash2, Edit2, Loader2, Briefcase, Calendar, DollarSign, Download,
  Users, LayoutGrid, Table as TableIcon, Search, MapPin, Sprout
} from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { Workbook } from 'exceljs';
import { saveAs } from 'file-saver';
import { Work, WorkEmployee } from '../types';
import WorkEmployeeModal from '../components/modals/WorkEmployeeModal';
import WorkModal from '../components/modals/WorkModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { WorkPeriodFilter } from '../components/summaries/WorkPeriodFilter';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';
import { useSearchParams } from 'react-router-dom';

function getWorkAttendanceCounts(work: Work) {
  let fullCount = 0;
  let halfCount = 0;
  (work.attendance || []).forEach(att => {
    if (att.status === 'half') halfCount++;
    else fullCount++;
  });
  const totalPayout = fullCount * work.wage + halfCount * (work.wage / 2);
  return { fullCount, halfCount, totalPayout };
}

const WorkPage: React.FC = () => {
  const { works, workEmployees, lands, isLoading, services, permissions } = useFarmData();
  const [searchParams, setSearchParams] = useSearchParams();

  // UI State
  const activeTab = (searchParams.get('tab') as 'works' | 'employees' | 'summary') || 'works';
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [searchQuery, setSearchQuery] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(12);
  const [currentPage, setCurrentPage] = useState(1);

  // Summary Filter State
  const [selectedWorkIds, setSelectedWorkIds] = useState<string[]>([]);

  // Modal State
  const [isWorkModalOpen, setIsWorkModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<Work | null>(null);

  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<WorkEmployee | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteType, setDeleteType] = useState<'work' | 'employee' | null>(null);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const getLandName = (landId?: string) => {
    if (!landId) return '';
    return lands.find(l => l.id === landId)?.name || landId;
  };

  // Global KPI stats
  const globalKpis = useMemo(() => {
    const totalPaidAllTime = works.reduce((sum, w) => sum + getWorkAttendanceCounts(w).totalPayout, 0);
    const activeEmpCount = workEmployees.filter(e => e.type !== 'resign').length;
    const avgWage =
      works.length > 0 ? works.reduce((sum, w) => sum + (w.wage || 0), 0) / works.length : 0;
    return { totalPaidAllTime, activeEmpCount, avgWage };
  }, [works, workEmployees]);

  // --- Data Filtering ---
  const worksByType = useMemo(() => {
    return works.reduce((acc, work) => {
      const date = new Date(work.date).getTime();
      if (!acc[work.type] || date > acc[work.type]) {
        acc[work.type] = date;
      }
      return acc;
    }, {} as Record<string, number>);
  }, [works]);

  const filteredWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return works
      .filter(w =>
        !q ||
        w.type.toLowerCase().includes(q) ||
        w.date.includes(q) ||
        (w.notes && w.notes.toLowerCase().includes(q)) ||
        (w.landId && getLandName(w.landId).toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const maxDateA = worksByType[a.type] || 0;
        const maxDateB = worksByType[b.type] || 0;
        if (maxDateA !== maxDateB) return maxDateB - maxDateA;
        if (a.type < b.type) return -1;
        if (a.type > b.type) return 1;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });
  }, [works, searchQuery, worksByType, lands]);

  // Alphabetical + resigned last for Work Employees
  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workEmployees
      .filter(e =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.type.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const aRes = a.type === 'resign' ? 1 : 0;
        const bRes = b.type === 'resign' ? 1 : 0;
        if (aRes !== bRes) return aRes - bRes;
        return a.name.localeCompare(b.name);
      });
  }, [workEmployees, searchQuery]);

  // --- Summary Calculations (Full Day + Half Day) ---
  const summaryData = useMemo(() => {
    if (activeTab !== 'summary') return null;

    const summaryWorks = works.filter(w =>
      selectedWorkIds.length === 0 ? true : selectedWorkIds.includes(w.id)
    );

    const byTypeMap: Record<string, { count: number; totalWage: number }> = {};
    let totalMonthCost = 0;

    summaryWorks.forEach(w => {
      const { totalPayout } = getWorkAttendanceCounts(w);
      totalMonthCost += totalPayout;

      if (!byTypeMap[w.type]) {
        byTypeMap[w.type] = { count: 0, totalWage: 0 };
      }
      byTypeMap[w.type].count += 1;
      byTypeMap[w.type].totalWage += totalPayout;
    });

    const empStats: Record<string, { days: number; earnings: number }> = {};
    summaryWorks.forEach(w => {
      (w.attendance || []).forEach(att => {
        if (!empStats[att.employeeId]) {
          empStats[att.employeeId] = { days: 0, earnings: 0 };
        }
        const isHalf = att.status === 'half';
        empStats[att.employeeId].days += isHalf ? 0.5 : 1;
        empStats[att.employeeId].earnings += isHalf ? w.wage / 2 : w.wage;
      });
    });

    const employeeSummaries = workEmployees
      .map(emp => ({
        ...emp,
        days: empStats[emp.id]?.days || 0,
        earnings: empStats[emp.id]?.earnings || 0,
      }))
      .filter(e => e.days > 0)
      .sort((a, b) => b.earnings - a.earnings);

    return {
      totalWorks: summaryWorks.length,
      totalCost: totalMonthCost,
      byType: Object.entries(byTypeMap).map(([type, stats]) => ({ type, ...stats })),
      employeeSummaries,
    };
  }, [activeTab, works, workEmployees, selectedWorkIds]);

  // --- Pagination ---
  let currentList: any[] = [];
  if (activeTab === 'works') currentList = filteredWorks;
  else if (activeTab === 'employees') currentList = filteredEmployees;
  else if (activeTab === 'summary' && summaryData) {
    const q = searchQuery.trim().toLowerCase();
    currentList = summaryData.employeeSummaries.filter(
      e => !q || e.name.toLowerCase().includes(q)
    );
  }

  const totalPages = Math.max(1, Math.ceil(currentList.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = currentList.slice(indexOfFirstItem, indexOfLastItem);

  // --- Handlers ---
  const handleTabChange = (tab: 'works' | 'employees' | 'summary') => {
    setSearchParams({ tab });
    setCurrentPage(1);
    setSearchQuery('');
  };

  const handleAdd = () => {
    if (!permissions.canCreate) return;
    if (activeTab === 'works') {
      setEditingWork(null);
      setIsWorkModalOpen(true);
    } else if (activeTab === 'employees') {
      setEditingEmp(null);
      setIsEmpModalOpen(true);
    }
  };

  const handleEditWork = (work: Work) => {
    if (!permissions.canEdit) return;
    setEditingWork(work);
    setIsWorkModalOpen(true);
  };

  const handleEditEmp = (emp: WorkEmployee) => {
    if (!permissions.canEdit) return;
    setEditingEmp(emp);
    setIsEmpModalOpen(true);
  };

  const handleDeleteClick = (id: string, type: 'work' | 'employee') => {
    if (!permissions.canDelete) return;
    setItemToDelete(id);
    setDeleteType(type);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete || !deleteType) return;
    setIsActionLoading(true);
    try {
      if (deleteType === 'work') {
        await services.works.delete(itemToDelete);
      } else {
        await services.workEmployees.delete(itemToDelete);
      }
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
      setDeleteType(null);
    } catch (error) {
      console.error('Delete failed', error);
      alert('Failed to delete item');
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSaveWork = async (data: Omit<Work, 'id'>) => {
    if (editingWork) {
      await services.works.update(editingWork.id, data);
    } else {
      await services.works.add(data);
    }
  };

  const handleSaveEmp = async (data: Omit<WorkEmployee, 'id'>) => {
    if (editingEmp) {
      await services.workEmployees.update(editingEmp.id, data);
    } else {
      await services.workEmployees.add(data);
    }
  };

  const handleDownloadAttendance = async () => {
    if (!summaryData) return;

    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet('Attendance Summary');

    worksheet.mergeCells('A1:D1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'WORK / ARAW ATTENDANCE SUMMARY';
    titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FF2F3E2E' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    titleCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEBEDEA' },
    };

    const today = new Date();
    worksheet.mergeCells('A2:D2');
    const dateCell = worksheet.getCell('A2');
    dateCell.value = `Generated on: ${today.toLocaleDateString()} ${today.toLocaleTimeString()}`;
    dateCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF555555' } };
    dateCell.alignment = { horizontal: 'center', vertical: 'middle' };

    worksheet.addRow([]);

    const headerRow = worksheet.addRow(['Employee Name', 'Type', 'Days Worked', 'Total Earnings']);
    headerRow.height = 25;

    headerRow.eachCell(cell => {
      cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF556B2F' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'medium' },
        right: { style: 'thin' },
      };
    });

    let totalEarnings = 0;
    summaryData.employeeSummaries.forEach((emp, index) => {
      const row = worksheet.addRow([
        emp.name,
        emp.type.toUpperCase(),
        emp.days,
        emp.earnings,
      ]);

      totalEarnings += emp.earnings;

      if (index % 2 !== 0) {
        row.eachCell({ includeEmpty: true }, cell => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF9FAF9' },
          };
        });
      }

      row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
      row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
      row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };
      row.getCell(3).numFmt = '0.##';
      row.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };
      row.getCell(4).numFmt = '₱#,##0.00';

      row.eachCell({ includeEmpty: true }, cell => {
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD3D3D3' } },
          left: { style: 'thin', color: { argb: 'FFD3D3D3' } },
          bottom: { style: 'thin', color: { argb: 'FFD3D3D3' } },
          right: { style: 'thin', color: { argb: 'FFD3D3D3' } },
        };
      });
    });

    const totalRow = worksheet.addRow(['', 'TOTAL', '', totalEarnings]);
    totalRow.height = 30;

    totalRow.getCell(2).font = { bold: true };
    totalRow.getCell(2).alignment = { horizontal: 'right', vertical: 'middle' };

    const totalAmountCell = totalRow.getCell(4);
    totalAmountCell.font = { bold: true, size: 12, color: { argb: 'FF2F3E2E' } };
    totalAmountCell.numFmt = '₱#,##0.00';
    totalAmountCell.alignment = { horizontal: 'right', vertical: 'middle' };
    totalAmountCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E8E0' },
    };
    totalRow.getCell(4).border = {
      top: { style: 'double' },
      bottom: { style: 'thick' },
    };

    worksheet.getColumn(1).width = 35;
    worksheet.getColumn(2).width = 15;
    worksheet.getColumn(3).width = 15;
    worksheet.getColumn(4).width = 25;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    saveAs(blob, `Work_Attendance_Summary_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const getEmpBadgeClass = (type: string) => {
    if (type === 'regular') return 'bg-emerald-100/70 text-emerald-800 border-emerald-300/60';
    if (type === 'irregular') return 'bg-amber-100/70 text-amber-800 border-amber-300/60';
    return 'bg-stone-200/80 text-stone-700 border-stone-300/70';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Work & Araw</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage fixed-rate daily work (Araw), half-days, and work crew payroll.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {activeTab !== 'summary' && (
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
          )}

          {permissions.canCreate && activeTab !== 'summary' && (
            <button
              onClick={handleAdd}
              className="bg-sage-800 hover:bg-sage-900 text-sage-50 px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
            >
              <Plus size={15} /> {activeTab === 'works' ? 'New Work / Araw' : 'Add Employee'}
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Work Sessions"
          value={works.length}
          icon={Sprout}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>Logged Araw & work days</span>}
        />
        <SummaryCard
          label="Work Crew"
          value={globalKpis.activeEmpCount}
          icon={Users}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>{workEmployees.length} total registered</span>}
        />
        <SummaryCard
          label="Total Wages Paid"
          value={`₱${globalKpis.totalPaidAllTime.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
          icon={DollarSign}
          iconBgClass="bg-amber-100/70 text-amber-800"
          subValue={<span>Includes full & half days</span>}
        />
        <SummaryCard
          label="Avg Daily Rate"
          value={`₱${globalKpis.avgWage.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
          icon={Briefcase}
          iconBgClass="bg-slate-200/70 text-slate-700"
          subValue={<span>Half day = rate ÷ 2</span>}
        />
      </div>

      {/* Navigation Tabs + Search Bar */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'works' as const, label: `Work Entries (${works.length})` },
            { id: 'employees' as const, label: `Work Employees (${workEmployees.length})` },
            { id: 'summary' as const, label: 'Summary & Export' },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                activeTab === tab.id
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
            onChange={e => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={
              activeTab === 'works'
                ? 'Search work, date, land...'
                : 'Search work employees...'
            }
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* SUMMARY TAB */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          <div className="bg-[#EEF2EB] p-4 rounded-2xl border border-sage-300/70 flex flex-wrap items-center justify-between gap-4 z-10 relative">
            <div className="flex flex-wrap items-center gap-2.5">
              <Briefcase size={16} className="text-sage-700" />
              <span className="text-xs text-sage-700 font-semibold">Filter Works:</span>
              <WorkPeriodFilter
                works={works}
                selectedWorkIds={selectedWorkIds}
                onChange={setSelectedWorkIds}
              />
            </div>
            <button
              onClick={handleDownloadAttendance}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-sage-800 hover:bg-sage-900 text-sage-50 rounded-xl transition-colors text-xs font-semibold shadow-xs"
            >
              <Download size={14} /> Download Attendance
            </button>
          </div>

          {summaryData && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Left: Filtered Totals & Breakdown */}
              <div className="space-y-4">
                <div className="bg-sage-800 rounded-2xl p-5 text-sage-50 shadow-sm border border-sage-700">
                  <div className="text-sage-200 text-xs font-semibold uppercase tracking-wider">
                    Filtered Wages Paid
                  </div>
                  <div className="text-3xl font-bold font-mono tabular-nums mt-1">
                    ₱{summaryData.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="mt-2.5 text-[11px] text-sage-200 bg-white/10 inline-block px-2.5 py-1 rounded-lg">
                    {selectedWorkIds.length === 0
                      ? 'Showing All Time'
                      : selectedWorkIds.length === 1
                      ? '1 Work Selected'
                      : `${selectedWorkIds.length} Works Selected`}
                  </div>
                </div>

                <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5">
                  <h3 className="text-sage-800 font-bold mb-3 text-xs uppercase tracking-wider">
                    Work Breakdown
                  </h3>
                  <div className="space-y-2.5">
                    {summaryData.byType.length > 0 ? (
                      summaryData.byType.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between items-center text-xs border-b border-sage-300/40 pb-2 last:border-0"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-600" />
                            <span className="text-sage-900 font-semibold">{item.type}</span>
                            <span className="text-[11px] text-sage-500">({item.count})</span>
                          </div>
                          <span className="text-sage-900 font-mono font-bold tabular-nums">
                            ₱{item.totalWage.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-sage-500 py-4 text-xs italic">
                        No work records for this period.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Employee Wage Table */}
              <div className="lg:col-span-2 bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden flex flex-col">
                <div className="px-5 py-3.5 border-b border-sage-300/60 bg-[#E6ECE1] flex items-center justify-between">
                  <h3 className="text-sage-800 font-bold text-xs uppercase tracking-wider">
                    Employee Wage Summary
                  </h3>
                  <span className="text-[11px] text-sage-600 tabular-nums">
                    {currentList.length} employees
                  </span>
                </div>
                <div className="flex-1 overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-[#EAEFE5] text-[11px] font-semibold text-sage-600 uppercase tracking-wider border-b border-sage-300/50">
                      <tr>
                        <th className="px-5 py-3">Employee</th>
                        <th className="px-5 py-3 text-center">Days (Full = 1, Half = 0.5)</th>
                        <th className="px-5 py-3 text-right">Total Earnings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sage-300/50">
                      {currentItems.length > 0 ? (
                        currentItems.map(emp => (
                          <tr key={emp.id} className="hover:bg-[#EAEFE5] transition-colors">
                            <td className="px-5 py-3">
                              <div className="font-semibold text-sage-900 text-sm">{emp.name}</div>
                              <div className="text-[11px] text-sage-500 capitalize">{emp.type}</div>
                            </td>
                            <td className="px-5 py-3 text-center text-sm font-semibold text-sage-800 tabular-nums">
                              {emp.days}
                            </td>
                            <td className="px-5 py-3 text-right font-mono font-bold text-emerald-900 text-sm tabular-nums">
                              ₱{emp.earnings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="px-5 py-10 text-center text-sage-500 text-sm">
                            No work attendance found for this filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <PaginationControls
                  totalItems={currentList.length}
                  totalPages={currentList.length > 0 ? totalPages : 0}
                  indexOfFirstItem={indexOfFirstItem}
                  indexOfLastItem={indexOfLastItem}
                  currentPage={safePage}
                  setCurrentPage={setCurrentPage}
                  entriesPerPage={entriesPerPage}
                  setEntriesPerPage={setEntriesPerPage}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* WORK ENTRIES & WORK EMPLOYEES TABS */}
      {activeTab !== 'summary' && (
        isLoading ? (
          <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 flex flex-col items-center justify-center h-64 text-sage-500">
            <Loader2 size={32} className="animate-spin mb-2" />
            <p className="text-sm">Loading work data...</p>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="space-y-4">
            {currentItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeTab === 'works'
                  ? (currentItems as Work[]).map(work => {
                      const { fullCount, halfCount, totalPayout } = getWorkAttendanceCounts(work);
                      const landLabel = getLandName(work.landId);

                      return (
                        <div
                          key={work.id}
                          onClick={() => permissions.canEdit && handleEditWork(work)}
                          className={`bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5 shadow-xs transition-all flex flex-col justify-between gap-4 ${
                            permissions.canEdit
                              ? 'cursor-pointer hover:bg-[#EAF0E6] hover:border-sage-400'
                              : ''
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-sage-200/90 text-sage-800 flex items-center justify-center shrink-0">
                                  <Sprout size={18} />
                                </div>
                                <div className="min-w-0">
                                  <h3 className="font-bold text-sage-900 text-sm truncate">{work.type}</h3>
                                  <div className="text-[11px] text-sage-600 flex items-center gap-1 mt-0.5">
                                    <Calendar size={11} /> {work.date}
                                  </div>
                                </div>
                              </div>

                              <span className="shrink-0 px-2.5 py-1 rounded-xl bg-emerald-100/70 text-emerald-900 border border-emerald-300/60 text-xs font-bold tabular-nums">
                                ₱{work.wage.toLocaleString()}/day
                              </span>
                            </div>

                            {(landLabel || work.notes) && (
                              <div className="mt-2.5 space-y-1 text-[11px] text-sage-600">
                                {landLabel && (
                                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sage-200/60 text-sage-800 font-medium">
                                    <MapPin size={10} /> {landLabel}
                                  </div>
                                )}
                                {work.notes && (
                                  <p className="text-sage-600 line-clamp-2">{work.notes}</p>
                                )}
                              </div>
                            )}

                            <div className="grid grid-cols-3 gap-2 text-xs mt-3.5">
                              <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-2.5 py-2 text-center">
                                <div className="text-[10px] text-emerald-800 font-semibold">Full</div>
                                <div className="font-mono font-bold text-emerald-900 tabular-nums mt-0.5">
                                  {fullCount}
                                </div>
                              </div>
                              <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-2.5 py-2 text-center">
                                <div className="text-[10px] text-amber-800 font-semibold">Half (÷2)</div>
                                <div className="font-mono font-bold text-amber-900 tabular-nums mt-0.5">
                                  {halfCount}
                                </div>
                              </div>
                              <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-2.5 py-2 text-center">
                                <div className="text-[10px] text-sage-600 font-semibold">Total</div>
                                <div className="font-mono font-bold text-sage-900 tabular-nums mt-0.5">
                                  ₱{totalPayout.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                </div>
                              </div>
                            </div>
                          </div>

                          {permissions.canEdit && (
                            <div className="flex items-center justify-end gap-1.5 pt-3 border-t border-sage-300/50">
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  handleEditWork(work);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sage-200/60 hover:bg-sage-800 hover:text-sage-50 text-sage-800 text-xs font-semibold transition-colors"
                              >
                                <Edit2 size={13} /> Edit
                              </button>
                              {permissions.canDelete && (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    handleDeleteClick(work.id, 'work');
                                  }}
                                  className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-xl transition-colors"
                                  title="Delete Work Entry"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  : (currentItems as WorkEmployee[]).map(emp => {
                      const isResigned = emp.type === 'resign';
                      return (
                        <div
                          key={emp.id}
                          className={`rounded-2xl border p-5 shadow-xs transition-all flex flex-col justify-between gap-4 ${
                            isResigned
                              ? 'bg-[#E9ECE6] border-sage-300/60 opacity-85'
                              : 'bg-[#F3F6F0] border-sage-300/70 hover:bg-[#EAF0E6] hover:border-sage-400'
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
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize mt-1 ${getEmpBadgeClass(emp.type)}`}
                                >
                                  {emp.type}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-3 border-t border-sage-300/50">
                            <span className="text-[11px] font-mono text-sage-500 truncate max-w-[140px]">
                              ID: {emp.id}
                            </span>
                            {permissions.canEdit && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditEmp(emp)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sage-200/60 hover:bg-sage-800 hover:text-sage-50 text-sage-800 text-xs font-semibold transition-colors"
                                >
                                  <Edit2 size={13} /> Edit
                                </button>
                                {permissions.canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteClick(emp.id, 'employee')}
                                    className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-xl transition-colors"
                                    title="Delete Work Employee"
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
                No {activeTab === 'works' ? 'work entries' : 'work employees'} found.
              </div>
            )}

            <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
              <PaginationControls
                totalItems={currentList.length}
                totalPages={currentList.length > 0 ? totalPages : 0}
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
                    {activeTab === 'works' ? (
                      <>
                        <th className="px-6 py-3.5">Date</th>
                        <th className="px-6 py-3.5">Work Type</th>
                        <th className="px-6 py-3.5">Fixed Wage</th>
                        <th className="px-6 py-3.5">Attendance</th>
                        <th className="px-6 py-3.5 text-right">Total Payout</th>
                      </>
                    ) : (
                      <>
                        <th className="px-6 py-3.5">Name</th>
                        <th className="px-6 py-3.5">Type</th>
                        <th className="px-6 py-3.5">ID</th>
                      </>
                    )}
                    {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-300/50">
                  {currentItems.length > 0 ? (
                    currentItems.map(item => {
                      if (activeTab === 'works') {
                        const work = item as Work;
                        const { fullCount, halfCount, totalPayout } = getWorkAttendanceCounts(work);
                        const landLabel = getLandName(work.landId);

                        return (
                          <tr
                            key={work.id}
                            onClick={() => permissions.canEdit && handleEditWork(work)}
                            className={`hover:bg-[#EAEFE5] transition-colors ${permissions.canEdit ? 'cursor-pointer' : ''}`}
                          >
                            <td className="px-6 py-4 text-xs font-medium text-sage-700 tabular-nums">
                              {work.date}
                            </td>
                            <td className="px-6 py-4">
                              <div className="font-semibold text-sm text-sage-900">{work.type}</div>
                              {landLabel && (
                                <div className="text-[11px] text-sage-500 flex items-center gap-1 mt-0.5">
                                  <MapPin size={10} /> {landLabel}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 font-mono text-sm text-sage-800 tabular-nums">
                              ₱{work.wage.toLocaleString()}
                            </td>
                            <td className="px-6 py-4 text-xs">
                              <span className="text-emerald-800 font-semibold">{fullCount} Full</span>
                              {halfCount > 0 && (
                                <span className="ml-2 text-amber-800 font-semibold">{halfCount} Half</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right font-mono font-bold text-sm text-emerald-900 tabular-nums">
                              ₱{totalPayout.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            {permissions.canEdit && (
                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleEditWork(work);
                                    }}
                                    className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-lg transition-colors"
                                  >
                                    <Edit2 size={15} />
                                  </button>
                                  {permissions.canDelete && (
                                    <button
                                      onClick={e => {
                                        e.stopPropagation();
                                        handleDeleteClick(work.id, 'work');
                                      }}
                                      className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-lg transition-colors"
                                    >
                                      <Trash2 size={15} />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      }

                      const emp = item as WorkEmployee;
                      return (
                        <tr key={emp.id} className="hover:bg-[#EAEFE5] transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-sage-200/90 text-sage-800 font-bold text-xs flex items-center justify-center shrink-0">
                                {emp.name.charAt(0)}
                              </div>
                              <span className="font-semibold text-sm text-sage-900">{emp.name}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize border ${getEmpBadgeClass(emp.type)}`}
                            >
                              {emp.type}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sage-500 text-xs font-mono">{emp.id}</td>
                          {permissions.canEdit && (
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => handleEditEmp(emp)}
                                  className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-lg transition-colors"
                                >
                                  <Edit2 size={15} />
                                </button>
                                {permissions.canDelete && (
                                  <button
                                    onClick={() => handleDeleteClick(emp.id, 'employee')}
                                    className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-lg transition-colors"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={permissions.canEdit ? (activeTab === 'works' ? 6 : 4) : activeTab === 'works' ? 5 : 3}
                        className="px-6 py-12 text-center text-sm text-sage-500"
                      >
                        No {activeTab === 'works' ? 'work entries' : 'employees'} found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <PaginationControls
              totalItems={currentList.length}
              totalPages={currentList.length > 0 ? totalPages : 0}
              indexOfFirstItem={indexOfFirstItem}
              indexOfLastItem={indexOfLastItem}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
              entriesPerPage={entriesPerPage}
              setEntriesPerPage={setEntriesPerPage}
            />
          </div>
        )
      )}

      {/* Modals */}
      <WorkModal
        isOpen={isWorkModalOpen}
        onClose={() => setIsWorkModalOpen(false)}
        onSave={handleSaveWork}
        initialData={editingWork}
        employees={workEmployees}
      />

      <WorkEmployeeModal
        isOpen={isEmpModalOpen}
        onClose={() => setIsEmpModalOpen(false)}
        onSave={handleSaveEmp}
        initialData={editingEmp}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title={deleteType === 'work' ? 'Delete Work Entry' : 'Delete Work Employee'}
        message={
          deleteType === 'work'
            ? 'Are you sure you want to delete this work entry? This action cannot be undone.'
            : 'Are you sure you want to delete this employee? History of their works may still reference them.'
        }
        isLoading={isActionLoading}
      />
    </div>
  );
};

export default WorkPage;
