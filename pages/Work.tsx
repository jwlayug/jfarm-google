import React, { useState } from 'react';
import { Plus, MoreHorizontal, User, Trash2, Edit2, Loader2, ChevronUp, ChevronDown, Briefcase, Calendar, DollarSign, Download } from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { Workbook } from 'exceljs';
import { saveAs } from 'file-saver';
import { Work, WorkEmployee } from '../types';
import WorkEmployeeModal from '../components/modals/WorkEmployeeModal';
import WorkModal from '../components/modals/WorkModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { WorkPeriodFilter } from '../components/summaries/WorkPeriodFilter';
import { useSearchParams } from 'react-router-dom';

const WorkPage: React.FC = () => {
    const { works, workEmployees, isLoading, services, permissions } = useFarmData();
    const [searchParams, setSearchParams] = useSearchParams();

    // UI State
    const activeTab = (searchParams.get('tab') as 'works' | 'employees' | 'summary') || 'works';
    // const [activeTab, setActiveTab] = useState<'works' | 'employees' | 'summary'>('works'); // Replaced by URL state

    const [searchQuery, setSearchQuery] = useState('');
    const [entriesPerPage, setEntriesPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

    // Summary Filter State
    const [selectedWorkIds, setSelectedWorkIds] = useState<string[]>([]); // Empty = All, otherwise specific IDs

    // Modal State
    const [isWorkModalOpen, setIsWorkModalOpen] = useState(false);
    const [editingWork, setEditingWork] = useState<Work | null>(null);

    const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
    const [editingEmp, setEditingEmp] = useState<WorkEmployee | null>(null);

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteType, setDeleteType] = useState<'work' | 'employee' | null>(null);
    const [itemToDelete, setItemToDelete] = useState<string | null>(null);
    const [isActionLoading, setIsActionLoading] = useState(false);

    // --- Data Filtering ---
    // Calculate max date for each work type to sort groups by recency
    const worksByType = works.reduce((acc, work) => {
        const date = new Date(work.date).getTime();
        if (!acc[work.type] || date > acc[work.type]) {
            acc[work.type] = date;
        }
        return acc;
    }, {} as Record<string, number>);

    const filteredWorks = works.filter(w =>
        w.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        w.date.includes(searchQuery)
    ).sort((a, b) => {
        // 1. Sort by Group's Latest Date (Descending)
        const maxDateA = worksByType[a.type] || 0;
        const maxDateB = worksByType[b.type] || 0;
        if (maxDateA !== maxDateB) return maxDateB - maxDateA;

        // 2. Sort by Type Name (Alphabetical) works as tie-breaker for groups with same max date
        if (a.type < b.type) return -1;
        if (a.type > b.type) return 1;

        // 3. Sort by Date within the group (Descending)
        return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    const filteredEmployees = workEmployees.filter(e =>
        e.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.type.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // --- Summary Calculations ---
    const getSummaryData = () => {
        // Filter works by selected IDs
        const summaryWorks = works.filter(w => {
            if (selectedWorkIds.length === 0) return true;
            return selectedWorkIds.includes(w.id);
        });

        // 1. Work Summaries (By Type)
        const worksByType: Record<string, { count: number, totalWage: number }> = {};
        let totalMonthCost = 0;

        summaryWorks.forEach(w => {
            const cost = w.wage * w.attendance.length;
            totalMonthCost += cost;

            if (!worksByType[w.type]) {
                worksByType[w.type] = { count: 0, totalWage: 0 };
            }
            worksByType[w.type].count += 1;
            worksByType[w.type].totalWage += cost;
        });

        // 2. Employee Data
        const empStats: Record<string, { days: number, earnings: number }> = {};
        summaryWorks.forEach(w => {
            w.attendance.forEach(att => {
                if (!empStats[att.employeeId]) {
                    empStats[att.employeeId] = { days: 0, earnings: 0 };
                }
                empStats[att.employeeId].days += 1;
                empStats[att.employeeId].earnings += w.wage;
            });
        });

        // Map all workEmployees, fill statistics
        const employeeSummaries = workEmployees.map(emp => ({
            ...emp,
            days: empStats[emp.id]?.days || 0,
            earnings: empStats[emp.id]?.earnings || 0
        }))
            // Filter rule: Show if they have earnings OR if we are showing "All Time" (no filter) -> actually better to just show active ones in summary to reduce noise
            // User might want to see who worked in that specific filtered batch.
            .filter(e => e.days > 0);

        return {
            totalWorks: summaryWorks.length,
            totalCost: totalMonthCost,
            byType: Object.entries(worksByType).map(([type, stats]) => ({ type, ...stats })),
            employeeSummaries: employeeSummaries.sort((a, b) => b.earnings - a.earnings)
        };
    };

    const summaryData = activeTab === 'summary' ? getSummaryData() : null;

    // --- Pagination ---
    let currentList: any[] = [];
    if (activeTab === 'works') currentList = filteredWorks;
    else if (activeTab === 'employees') currentList = filteredEmployees;

    // For summary, we might want to paginate the employee table if it's long, but let's keep it simple first.
    // Actually, let's paginate the employee summary list if activeTab is summary
    if (activeTab === 'summary' && summaryData) {
        currentList = summaryData.employeeSummaries.filter(e =>
            e.name.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }

    const totalPages = Math.ceil(currentList.length / entriesPerPage);
    const indexOfLastItem = currentPage * entriesPerPage;
    const indexOfFirstItem = indexOfLastItem - entriesPerPage;
    const currentItems = currentList.slice(indexOfFirstItem, indexOfLastItem);

    const handlePageChange = (page: number) => {
        if (page >= 1 && page <= totalPages) setCurrentPage(page);
    };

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
        setActiveMenuId(null);
    };

    const handleEditEmp = (emp: WorkEmployee) => {
        if (!permissions.canEdit) return;
        setEditingEmp(emp);
        setIsEmpModalOpen(true);
        setActiveMenuId(null);
    };

    const handleDeleteClick = (id: string, type: 'work' | 'employee') => {
        if (!permissions.canDelete) return;
        setItemToDelete(id);
        setDeleteType(type);
        setIsDeleteModalOpen(true);
        setActiveMenuId(null);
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
            console.error("Delete failed", error);
            alert("Failed to delete item");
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

        // --- Title and Metadata ---
        worksheet.mergeCells('A1:D1');
        const titleCell = worksheet.getCell('A1');
        titleCell.value = 'WORK ATTENDANCE SUMMARY';
        titleCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: 'FF2F3E2E' } }; // Sage Dark
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        titleCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFEBEDEA' } // Sage Light
        };

        const today = new Date();
        worksheet.mergeCells('A2:D2');
        const dateCell = worksheet.getCell('A2');
        dateCell.value = `Generated on: ${today.toLocaleDateString()} ${today.toLocaleTimeString()}`;
        dateCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF555555' } };
        dateCell.alignment = { horizontal: 'center', vertical: 'middle' };

        // Add a blank row
        worksheet.addRow([]);

        // --- Table Headers ---
        const headerRow = worksheet.addRow(['Employee Name', 'Type', 'Days Worked', 'Total Earnings']);
        headerRow.height = 25;

        headerRow.eachCell((cell) => {
            cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }; // White Text
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF556B2F' } // Sage Green (approx #556B2F)
            };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'medium' },
                right: { style: 'thin' }
            };
        });

        // --- Data Rows ---
        let totalEarnings = 0;
        summaryData.employeeSummaries.forEach((emp, index) => {
            const row = worksheet.addRow([
                emp.name,
                emp.type.toUpperCase(),
                emp.days,
                emp.earnings
            ]);

            totalEarnings += emp.earnings;

            // Zebra Stripping
            if (index % 2 !== 0) {
                row.eachCell({ includeEmpty: true }, (cell) => {
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FFF9FAF9' } // Very light sage/white
                    };
                });
            }

            // Cell Styles
            row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 }; // Name
            row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' }; // Type
            row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' }; // Days
            row.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' }; // Earnings
            row.getCell(4).numFmt = '₱#,##0.00';

            // Borders
            row.eachCell({ includeEmpty: true }, (cell) => {
                cell.border = {
                    top: { style: 'thin', color: { argb: 'FFD3D3D3' } },
                    left: { style: 'thin', color: { argb: 'FFD3D3D3' } },
                    bottom: { style: 'thin', color: { argb: 'FFD3D3D3' } },
                    right: { style: 'thin', color: { argb: 'FFD3D3D3' } }
                };
            });
        });

        // --- Totals Row ---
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
            fgColor: { argb: 'FFE0E8E0' } // Lighter Sage
        };
        // Top border for total
        totalRow.getCell(4).border = {
            top: { style: 'double' },
            bottom: { style: 'thick' }
        };

        // --- Column Widths ---
        worksheet.getColumn(1).width = 35; // Name
        worksheet.getColumn(2).width = 15; // Type
        worksheet.getColumn(3).width = 15; // Days
        worksheet.getColumn(4).width = 25; // Earnings

        // Generate buffer
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        saveAs(blob, `Attendance_Summary_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    return (
        <div className="space-y-6" onClick={() => setActiveMenuId(null)}>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-sage-800">Work Management</h1>
                    <p className="text-sage-500 text-sm">Manage work entries and specialized employees.</p>
                </div>

                {permissions.canCreate && activeTab !== 'summary' && (
                    <button
                        onClick={handleAdd}
                        className="bg-sage-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-sage-700 transition-colors shadow-sm"
                    >
                        <Plus size={18} /> {activeTab === 'works' ? 'New Work Entry' : 'Add Employee'}
                    </button>
                )}
            </div>

            {/* Tabs */}
            <div className="flex border-b border-sage-200 gap-6">
                <button
                    onClick={() => handleTabChange('works')}
                    className={`pb-3 text-sm font-medium transition-colors border-b-2 px-2
                    ${activeTab === 'works' ? 'border-sage-600 text-sage-800' : 'border-transparent text-sage-500 hover:text-sage-700'}`}
                >
                    Work Entries
                </button>
                <button
                    onClick={() => handleTabChange('employees')}
                    className={`pb-3 text-sm font-medium transition-colors border-b-2 px-2
                    ${activeTab === 'employees' ? 'border-sage-600 text-sage-800' : 'border-transparent text-sage-500 hover:text-sage-700'}`}
                >
                    Work Employees
                </button>
                <button
                    onClick={() => handleTabChange('summary')}
                    className={`pb-3 text-sm font-medium transition-colors border-b-2 px-2
                    ${activeTab === 'summary' ? 'border-sage-600 text-sage-800' : 'border-transparent text-sage-500 hover:text-sage-700'}`}
                >
                    Summary
                </button>
            </div>

            {/* Summary Filters */}
            {activeTab === 'summary' && (
                <div className="bg-white p-4 rounded-xl shadow-sm border border-sage-100 flex items-center gap-4 z-10 relative">
                    <div className="flex items-center gap-2">
                        <Briefcase size={18} className="text-sage-500" />
                        <span className="text-sm text-sage-600 font-medium">Filter Works:</span>
                        <WorkPeriodFilter
                            works={works}
                            selectedWorkIds={selectedWorkIds}
                            onChange={setSelectedWorkIds}
                        />
                    </div>
                    <div className="ml-auto">
                        <button
                            onClick={handleDownloadAttendance}
                            className="flex items-center gap-2 px-3 py-1.5 bg-sage-100 text-sage-700 rounded-lg hover:bg-sage-200 transition-colors text-sm font-medium"
                        >
                            <Download size={16} />
                            Download Attendance
                        </button>
                    </div>
                </div>
            )}

            {/* Summary Dashboard */}
            {activeTab === 'summary' && summaryData && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Metrics */}
                    <div className="space-y-4">
                        <div className="bg-gradient-to-br from-sage-500 to-sage-600 rounded-xl p-6 text-white shadow-md">
                            <div className="text-sage-100 text-sm font-medium mb-1">Total Wages Paid</div>
                            <div className="text-3xl font-bold">₱{summaryData.totalCost.toLocaleString()}</div>
                            <div className="mt-2 text-xs text-sage-200 bg-white/10 inline-block px-2 py-1 rounded">
                                {selectedWorkIds.length === 0 ? "Showing All Time" :
                                    selectedWorkIds.length === 1 ? "1 Work Selected" :
                                        `${selectedWorkIds.length} Works Selected`}
                            </div>
                        </div>

                        <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-6">
                            <h3 className="text-sage-800 font-bold mb-4 text-sm uppercase tracking-wide">Work Breakdown</h3>
                            <div className="space-y-3">
                                {summaryData.byType.length > 0 ? summaryData.byType.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center text-sm border-b border-sage-50 pb-2 last:border-0">
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full bg-sage-400"></div>
                                            <span className="text-sage-700 font-medium">{item.type}</span>
                                            <span className="text-xs text-sage-400">({item.count} sessions)</span>
                                        </div>
                                        <span className="text-sage-800 font-mono">₱{item.totalWage.toLocaleString()}</span>
                                    </div>
                                )) : (
                                    <div className="text-center text-sage-400 py-4 text-sm italic">No work records for this period.</div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Employee Table */}
                    <div className="bg-white rounded-xl shadow-sm border border-sage-100 overflow-hidden flex flex-col h-full">
                        <div className="p-4 border-b border-sage-100 bg-sage-50/50">
                            <h3 className="text-sage-800 font-bold text-sm uppercase tracking-wide">Employee Wage Summary</h3>
                        </div>
                        <div className="flex-1 overflow-auto">
                            <table className="w-full text-left">
                                <thead className="bg-sage-50 text-xs font-bold text-sage-600 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Employee</th>
                                        <th className="px-4 py-3 text-center">Days</th>
                                        <th className="px-4 py-3 text-right">Total Earnings</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-sage-50">
                                    {currentItems.length > 0 ? currentItems.map(emp => (
                                        <tr key={emp.id} className="hover:bg-sage-50 transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-sage-800 text-sm">{emp.name}</div>
                                                <div className="text-[10px] text-sage-400 capitalize">{emp.type}</div>
                                            </td>
                                            <td className="px-4 py-3 text-center text-sm text-sage-600">
                                                {emp.days}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-sage-700 text-sm">
                                                ₱{emp.earnings.toLocaleString()}
                                            </td>
                                        </tr>
                                    )) : (
                                        <tr><td colSpan={3} className="px-4 py-8 text-center text-sage-400 text-sm">No active employees found.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {/* Mini Pagination for Summary Table */}
                        {totalPages > 1 && (
                            <div className="p-3 border-t border-sage-100 flex justify-end gap-2">
                                <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1} className="px-2 py-1 text-xs border rounded disabled:opacity-50">Prev</button>
                                <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages} className="px-2 py-1 text-xs border rounded disabled:opacity-50">Next</button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {activeTab !== 'summary' && (
                <div className="bg-white rounded-xl shadow-sm border border-sage-100 overflow-hidden">
                    {/* Controls */}
                    <div className="p-4 border-b border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-2 text-sm text-sage-600">
                            <span>Show</span>
                            <select
                                value={entriesPerPage}
                                onChange={(e) => { setEntriesPerPage(Number(e.target.value)); setCurrentPage(1); }}
                                className="bg-sage-50 border border-sage-200 rounded px-2 py-1 focus:outline-none focus:border-sage-400 text-sage-700 text-xs"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>
                            <span>entries</span>
                        </div>
                        <div className="relative w-full sm:w-auto">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400 font-medium text-xs">Search:</span>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                                placeholder={activeTab === 'works' ? "Search type or date..." : "Search name..."}
                                className="pl-16 pr-4 py-1.5 border border-sage-200 rounded-lg text-sm focus:outline-none focus:border-sage-400 w-full sm:w-64"
                            />
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center h-64 text-sage-500">
                            <Loader2 size={32} className="animate-spin mb-2 text-sage-400" />
                            <p>Loading data...</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse min-w-[600px]">
                                <thead>
                                    <tr className="bg-sage-50 border-b border-sage-200 text-xs font-bold text-sage-600 uppercase tracking-wider">
                                        {activeTab === 'works' ? (
                                            <>
                                                <th className="px-6 py-4">Date</th>
                                                <th className="px-6 py-4">Work Type</th>
                                                <th className="px-6 py-4">Wage</th>
                                                <th className="px-6 py-4">Attendance</th>
                                            </>
                                        ) : (
                                            <>
                                                <th className="px-6 py-4">Name</th>
                                                <th className="px-6 py-4">Type</th>
                                                <th className="px-6 py-4">ID</th>
                                            </>
                                        )}
                                        {permissions.canEdit && <th className="px-6 py-4 text-right">Actions</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-sage-100">
                                    {currentItems.length > 0 ? (
                                        currentItems.map((item: any, index: number) => {
                                            const showGroupHeader = activeTab === 'works' && (index === 0 || item.type !== currentItems[index - 1].type);
                                            return (
                                                <React.Fragment key={item.id}>
                                                    {showGroupHeader && (
                                                        <tr className="bg-sage-100/50">
                                                            <td colSpan={permissions.canEdit ? 5 : 4} className="px-6 py-2 font-bold text-sage-800 text-sm uppercase tracking-wider border-y border-sage-200">
                                                                {item.type}
                                                            </td>
                                                        </tr>
                                                    )}
                                                    <tr className="hover:bg-sage-50 transition-colors group">
                                                        {activeTab === 'works' ? (
                                                            <>
                                                                <td className="px-6 py-4">
                                                                    <div className="flex items-center gap-2 text-sage-800">
                                                                        <Calendar size={14} className="text-sage-400" />
                                                                        <span className="font-medium text-sm">{item.date}</span>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    <div className="flex items-center gap-2 text-sage-800">
                                                                        <Briefcase size={14} className="text-sage-400" />
                                                                        <span className="font-medium text-sm">{item.type}</span>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4 text-sage-700 font-mono">
                                                                    ₱{item.wage.toLocaleString()}
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    <div className="flex items-center gap-2 text-sage-600">
                                                                        <User size={14} className="text-sage-400" />
                                                                        <span className="text-sm">{item.attendance?.length || 0} Present</span>
                                                                    </div>
                                                                </td>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <td className="px-6 py-4">
                                                                    <div className="flex items-center gap-3">
                                                                        <div className="w-8 h-8 bg-sage-200 rounded-full flex items-center justify-center text-sage-700 shrink-0">
                                                                            <User size={16} />
                                                                        </div>
                                                                        <span className="font-medium text-sage-800 text-sm">{item.name}</span>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4">
                                                                    <span className={`px-2 py-1 rounded text-xs font-medium capitalize
                                                            ${item.type === 'regular' ? 'bg-blue-50 text-blue-600' :
                                                                            item.type === 'irregular' ? 'bg-amber-50 text-amber-600' :
                                                                                'bg-red-50 text-red-600'}`}>
                                                                        {item.type}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 text-sage-500 text-xs font-mono">{item.id}</td>
                                                            </>
                                                        )}

                                                        {permissions.canEdit && (
                                                            <td className="px-6 py-4 text-right">
                                                                <div className="flex items-center justify-end gap-2">
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            activeTab === 'works' ? handleEditWork(item) : handleEditEmp(item);
                                                                        }}
                                                                        className="p-2 text-sage-400 hover:text-sage-600 hover:bg-sage-100 rounded-lg transition-colors"
                                                                    >
                                                                        <Edit2 size={16} />
                                                                    </button>
                                                                    {permissions.canDelete && (
                                                                        <button
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                handleDeleteClick(item.id, activeTab === 'works' ? 'work' : 'employee');
                                                                            }}
                                                                            className="p-2 text-red-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                                        >
                                                                            <Trash2 size={16} />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                </React.Fragment>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={permissions.canEdit ? (activeTab === 'works' ? 5 : 4) : (activeTab === 'works' ? 4 : 3)} className="px-6 py-12 text-center text-sage-400">
                                                No {activeTab === 'works' ? 'work entries' : 'employees'} found.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Pagination Footer */}
                    <div className="p-4 border-t border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-sage-500">
                        <div>
                            Showing {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} to {Math.min(indexOfLastItem, currentList.length)} of {currentList.length} entries
                        </div>
                        <div className="flex gap-1">
                            <button
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                                className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Previous
                            </button>

                            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                                <button
                                    key={page}
                                    onClick={() => handlePageChange(page)}
                                    className={`px-3 py-1 border rounded text-xs ${currentPage === page ? 'bg-sage-600 text-white border-sage-600' : 'border-sage-200 hover:bg-sage-50'}`}
                                >
                                    {page}
                                </button>
                            ))}

                            <button
                                onClick={() => handlePageChange(currentPage + 1)}
                                disabled={currentPage === totalPages || totalPages === 0}
                                className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </div>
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
                title={deleteType === 'work' ? "Delete Work Entry" : "Delete Work Employee"}
                message={deleteType === 'work' ? "Are you sure you want to delete this work entry? This action cannot be undone." : "Are you sure you want to delete this employee? History of their works may still reference them."}
                isLoading={isActionLoading}
            />

        </div>
    );
};

export default WorkPage;
