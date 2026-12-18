import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Download, Users, Layers, Map as MapIcon,
  Calendar, Filter, Loader2, CreditCard, DollarSign, FileJson, FileText,
  Search, ChevronDown, RotateCcw, TrendingUp, TrendingDown, Scale, Package
} from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { AnalyticsEngine } from '../utils/AnalyticsEngine';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import TravelDetailsModal from '../components/modals/TravelDetailsModal';
import EmployeeSalaryModal from '../components/modals/EmployeeSalaryModal';
import ReportGenerationModal from '../components/modals/ReportGenerationModal';
import { Travel, Employee } from '../types';

// New Components
import { GroupTravelFilter } from '../components/summaries/GroupTravelFilter';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';
import { GeneralPrintTemplate } from '../components/summaries/GeneralPrintTemplate';
import { LandPrintTemplate } from '../components/summaries/LandPrintTemplate';
import { AttendancePrintTemplateHorizontal } from '../components/summaries/AttendancePrintTemplateHorizontal';
import { AttendancePrintTemplatePortrait } from '../components/summaries/AttendancePrintTemplatePortrait';
import { MultiSelectDropdown } from '../components/summaries/MultiSelectDropdown';
import { generateDriverReportPDF } from '../utils/pdfGenerator';
import { generateLandWordReport } from '../utils/wordGenerator';
import ExcelJS from 'exceljs';

// --- TYPES ---
type TabType = 'employee' | 'group' | 'land';

const Summaries: React.FC = () => {
  const {
    employees, groups, travels, lands, destinations, plates, drivers, debts, isLoading
  } = useFarmData();

  // --- STATE ---
  const [activeTab, setActiveTab] = useState<TabType>('employee');
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [isGeneratingLandReport, setIsGeneratingLandReport] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const landPrintRef = useRef<HTMLDivElement>(null);
  const attendancePrintHorizontalRef = useRef<HTMLDivElement>(null);
  const attendancePrintVerticalRef = useRef<HTMLDivElement>(null);
  const [isGeneratingAttendanceReportH, setIsGeneratingAttendanceReportH] = useState(false);
  const [isGeneratingAttendanceReportV, setIsGeneratingAttendanceReportV] = useState(false);
  const [isGeneratingDriverReport, setIsGeneratingDriverReport] = useState(false);
  const [isGeneratingJson, setIsGeneratingJson] = useState(false);
  const [isGeneratingExcel, setIsGeneratingExcel] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filters
  const [selectedTravelIds, setSelectedTravelIds] = useState<string[]>([]); // Empty = All Selected

  // Additional Filters for Land Tab
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>([]);
  const [selectedLandIds, setSelectedLandIds] = useState<string[]>([]);
  const [selectedDriverIds, setSelectedDriverIds] = useState<string[]>([]);
  const [selectedTicketOwners, setSelectedTicketOwners] = useState<string[]>([]);

  // Table Controls
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Modal State
  const [selectedTravel, setSelectedTravel] = useState<Travel | null>(null);
  const [isTravelModalOpen, setIsTravelModalOpen] = useState(false);

  const handleTravelClick = (travel: Travel) => {
    setSelectedTravel(travel);
    setIsTravelModalOpen(true);
  };

  // Employee Modal State
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);

  const handleEmployeeClick = (employee: Employee) => {
    setSelectedEmployee(employee);
    setIsEmployeeModalOpen(true);
  };

  // --- HELPERS ---
  const getEmployeeName = (id: string) => employees.find(e => e.id === id)?.name || id;
  const getGroupName = (id: string) => groups.find(g => g.id === id)?.name || 'Unknown Group';
  const getLandName = (id: string) => lands.find(l => l.id === id)?.name || id;
  const getPlateName = (id: string) => plates.find(p => p.id === id)?.name || id;
  const getDestName = (id: string) => destinations.find(d => d.id === id)?.name || id;

  const getDayOfWeek = (dateStr?: string, nameStr?: string) => {
    try {
      const d = dateStr ? new Date(dateStr) : (nameStr ? new Date(nameStr) : null);
      if (d && !isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'Asia/Singapore' });
      }
    } catch (e) {
      return '';
    }
    return '';
  };

  const formatCurrency = (amount: number) =>
    `₱${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const getBagsColor = (tons: number, bags: number) => {
    if (bags > tons) return 'text-green-600';
    if (bags < tons) return 'text-red-600';
    return 'text-blue-600';
  };

  // --- CALCULATIONS via AnalyticsEngine ---

  // Filtered Travels
  const filteredTravels = useMemo(() => {
    return travels.filter(t => {
      // Travel Filter (If array has items, travel must be in it. If empty, ALL included)
      if (selectedTravelIds.length > 0 && !selectedTravelIds.includes(t.id)) return false;

      if (activeTab === 'land') {
        if (selectedLandIds.length > 0 && !selectedLandIds.includes(t.land)) return false;

        // New Filters for Land Tab
        if (selectedDestIds.length > 0 && !selectedDestIds.includes(t.destination)) return false;
        if (selectedDriverIds.length > 0 && !selectedDriverIds.includes(t.driver)) return false;
        if (selectedTicketOwners.length > 0 && !selectedTicketOwners.includes(t.ticketOwner || '')) return false;
      }
      return true;
    });
  }, [travels, selectedTravelIds, selectedLandIds, selectedDestIds, selectedDriverIds, selectedTicketOwners, activeTab]);

  // 1. Employee Summary
  const employeeSummaryData = useMemo(() => {
    if (activeTab !== 'employee') return [];

    // Get Base Report (Earnings & Present Days)
    const baseReport = AnalyticsEngine.getEmployeeEarningsReport(employees, filteredTravels, groups, debts, drivers);

    // Calculate Absences
    // Logic: Find all groups the employee belongs to.
    // Filter 'filteredTravels' to find all trips made by those groups.
    // If employee was NOT present in a trip made by their group, it counts as absent.
    const extendedReport = baseReport.map(empData => {
      let absentCount = 0;
      const empObj = employees.find(e => e.id === empData.id);

      if (empObj && empObj.type !== 'Driver') { // Drivers usually don't have "absences" in the same group context
        const empGroupIds = groups.filter(g => g.employees.includes(empData.id)).map(g => g.id);

        if (empGroupIds.length > 0) {
          filteredTravels.forEach(t => {
            if (empGroupIds.includes(t.groupId)) {
              // This trip was for one of their groups. Were they present?
              const isPresent = t.attendance.find(a => a.employeeId === empData.id)?.present;
              if (!isPresent) {
                absentCount++;
              }
            }
          });
        }
      }
      return { ...empData, daysAbsent: absentCount };
    });

    return extendedReport
      .filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, filteredTravels, groups, debts, drivers, activeTab, searchQuery]);

  const empAggregates = useMemo(() => {
    return employeeSummaryData.reduce((acc, curr) => ({
      totalDays: acc.totalDays + curr.daysWorked,
      totalWages: acc.totalWages + curr.totalWage,
      totalDebts: acc.totalDebts + curr.unpaidDebt
    }), { totalDays: 0, totalWages: 0, totalDebts: 0 });
  }, [employeeSummaryData]);

  // Data specifically for the Print View (Excluding Drivers for Employee Tab)
  const printEmployeeData = useMemo(() => {
    return employeeSummaryData.filter(e => e.type !== 'Driver');
  }, [employeeSummaryData]);

  const printEmpAggregates = useMemo(() => {
    return printEmployeeData.reduce((acc, curr) => ({
      totalDays: acc.totalDays + curr.daysWorked,
      totalWages: acc.totalWages + curr.totalWage,
      totalDebts: acc.totalDebts + curr.unpaidDebt
    }), { totalDays: 0, totalWages: 0, totalDebts: 0 });
  }, [printEmployeeData]);

  // 2. Group/Land Summary
  // Pre-calculate financials for all filtered travels (needed for Print Views regardless of Search Query)
  const travelsWithFinancials = useMemo(() => {
    return filteredTravels.map(travel => {
      const financials = AnalyticsEngine.calculateTravelFinancials(travel, groups, drivers);
      return {
        ...travel,
        ...financials
      };
    });
  }, [filteredTravels, groups, drivers]);

  const travelSummaryData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return travelsWithFinancials
      .filter(t => {
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          getLandName(t.land).toLowerCase().includes(q) ||
          getDestName(t.destination).toLowerCase().includes(q) ||
          getPlateName(t.plateNumber).toLowerCase().includes(q) ||
          getEmployeeName(t.driver).toLowerCase().includes(q) ||
          (t.ticket && t.ticket.toLowerCase().includes(q)) ||
          (t.ticketOwner && t.ticketOwner.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const getDate = (name: string, date?: string) => {
          // 1. Try parsing the Name as user names travels by date (e.g. "November 17, 2025")
          const nameTime = new Date(name).getTime();
          if (!isNaN(nameTime)) return nameTime;

          // 2. Fallback to explicit date field
          if (date) return new Date(date).getTime();
          return 0;
        };
        // Sort Descending (Latest First)
        return getDate(b.name, b.date) - getDate(a.name, a.date);
      });
  }, [travelsWithFinancials, searchQuery, lands, destinations, plates, employees]);

  const travelAggregates = useMemo(() => {
    return travelSummaryData.reduce((acc, curr) => ({
      count: acc.count + 1,
      tons: acc.tons + (curr.tons || 0),
      molasses: acc.molasses + (curr.molasses || 0),
      bags: acc.bags + (curr.bags || 0),
      income: acc.income + curr.totalIncome,
      expenses: acc.expenses + curr.totalExpenses,
      net: acc.net + curr.netIncome,
      totalGainLoss: acc.totalGainLoss + ((curr.bags || 0) - (curr.tons || 0)) * (curr.sugarcane_price || 0)
    }), { count: 0, tons: 0, molasses: 0, bags: 0, income: 0, expenses: 0, net: 0, totalGainLoss: 0 });
  }, [travelSummaryData]);

  const sugarPriceStats = useMemo(() => {
    const destMap = new Map<string, { income: number, bags: number }>();
    let totalIncome = 0;
    let totalBags = 0;

    travelSummaryData.forEach(t => {
      const price = t.sugarcane_price || 0;
      const bags = t.bags || 0;

      // Only consider records with valid bags to avoid weighting issues
      // If price is 0, we still include it if bags > 0 because it drags down the average (technical zero income)
      // unless user wants only non-zero prices? Usually average price includes all valid transactions.
      // Assuming bags > 0 is the criteria for a "transaction".
      if (bags > 0) {
        const income = price * bags;
        totalIncome += income;
        totalBags += bags;

        const destId = t.destination || 'Unknown';
        const current = destMap.get(destId) || { income: 0, bags: 0 };
        current.income += income;
        current.bags += bags;
        destMap.set(destId, current);
      }
    });

    const overallAvg = totalBags > 0 ? totalIncome / totalBags : 0;
    const destAvgs = Array.from(destMap.entries()).map(([id, data]) => ({
      id,
      name: destinations.find(d => d.id === id)?.name || id,
      avg: data.bags > 0 ? data.income / data.bags : 0
    })).sort((a, b) => b.avg - a.avg);

    return { overallAvg, destAvgs };
  }, [travelSummaryData, destinations]);

  // Chart Data for Print View
  const printChartData = useMemo(() => {
    return [
      { name: 'Income', value: travelAggregates.income, fill: '#778873' }, // Sage
      { name: 'Expense', value: travelAggregates.expenses, fill: '#F87171' }, // Red
      { name: 'Gain/Loss', value: travelAggregates.totalGainLoss, fill: travelAggregates.totalGainLoss >= 0 ? '#34D399' : '#EF4444' }, // Green/Red
      { name: 'Net', value: travelAggregates.net, fill: travelAggregates.net >= 0 ? '#34D399' : '#EF4444' } // Green/Red
    ];
  }, [travelAggregates]);

  // Ticket Owners for Filter
  const ticketOwners = useMemo(() => {
    const owners = new Set<string>();
    travels.forEach(t => {
      if (t.ticketOwner) owners.add(t.ticketOwner);
    });
    return Array.from(owners).sort();
  }, [travels]);

  // --- PAGINATION ---
  const getPaginatedData = (data: any[]) => {
    const totalPages = Math.ceil(data.length / entriesPerPage);
    const indexOfLastItem = currentPage * entriesPerPage;
    const indexOfFirstItem = indexOfLastItem - entriesPerPage;
    const currentItems = data.slice(indexOfFirstItem, indexOfLastItem);
    return { currentItems, totalPages, indexOfFirstItem, indexOfLastItem };
  };

  const handleDownload = async () => {
    if (!printRef.current) return;
    setIsGeneratingReport(true);
    try {
      // Give time for charts to render (even with animation off, safer to wait a tick)
      await new Promise(resolve => setTimeout(resolve, 800));

      const canvas = await html2canvas(printRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false
      });
      const image = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = image;
      link.download = `JFarm_Report_${activeTab}_${new Date().toISOString().split('T')[0]}.png`;
      link.click();
    } catch (error) {
      console.error("Failed to generate report", error);
      alert("Failed to generate report.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleAttendanceDownloadHorizontal = async () => {
    if (!attendancePrintHorizontalRef.current) return;
    setIsGeneratingAttendanceReportH(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Wait for render

      const canvas = await html2canvas(attendancePrintHorizontalRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        height: attendancePrintHorizontalRef.current.scrollHeight,
        windowHeight: attendancePrintHorizontalRef.current.scrollHeight
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('l', 'mm', 'a4'); // Landscape for "Horizontal" as requested
      const pdfWidth = 297;
      const pdfHeight = 210;

      // Calculate dimensions
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      pdf.save(`JFarm_Attendance_Horizontal_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("Failed to generate attendance report", error);
      alert("Failed to generate attendance report.");
    } finally {
      setIsGeneratingAttendanceReportH(false);
    }
  };

  const handleAttendanceDownloadVertical = async () => {
    if (!attendancePrintVerticalRef.current) return;
    setIsGeneratingAttendanceReportV(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500)); // Wait for render

      const canvas = await html2canvas(attendancePrintVerticalRef.current, {
        scale: 3, // Higher scale for better quality
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        // height: attendancePrintVerticalRef.current.scrollHeight, // Let it calculate naturally
        // windowHeight: attendancePrintVerticalRef.current.scrollHeight
        onclone: (doc) => {
          const element = doc.querySelector('[data-print-container="portrait-v"]') as HTMLElement;
          if (element) {
            element.style.visibility = 'visible';
            element.style.position = 'static';
            element.style.display = 'block';
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 1.0);
      const pdf = new jsPDF('p', 'mm', 'a4'); // Portrait
      const pdfWidth = 210;
      const pdfHeight = 297;

      // Calculate dimensions
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pdfHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
        heightLeft -= pdfHeight;
      }

      pdf.save(`JFarm_Attendance_Portrait_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("Failed to generate attendance report", error);
      alert("Failed to generate attendance report.");
    } finally {
      setIsGeneratingAttendanceReportV(false);
    }
  };

  const handleAttendanceDownloadExcel = async () => {
    setIsGeneratingExcel(true);
    try {
      // 1. Prepare Data
      const relevantGroupIds = Array.from(new Set(filteredTravels.map(t => t.groupId)));
      const relevantEmployees = employees.filter(emp => {
        if (emp.type === 'Driver') return false;
        const inGroup = groups.some(g => relevantGroupIds.includes(g.id) && g.employees?.includes(emp.id));
        return inGroup;
      }).sort((a, b) => a.name.localeCompare(b.name));

      const sortedTravels = [...filteredTravels].sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateA - dateB;
      });

      // --- SETUP WORKBOOK ---
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Attendance', {
        views: [{ showGridLines: false }]
      });

      // --- STYLES ---
      const headerFill: ExcelJS.Fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF556B2F' } // Dark Olive Green / Sage-like
      };
      const headerFont: Partial<ExcelJS.Font> = {
        name: 'Calibri',
        size: 11,
        bold: true,
        color: { argb: 'FFFFFFFF' } // White
      };
      const borderStyle: Partial<ExcelJS.Borders> = {
        top: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        left: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } },
        right: { style: 'thin', color: { argb: 'FFCCCCCC' } }
      };
      const dataFont: Partial<ExcelJS.Font> = {
        name: 'Calibri',
        size: 11
      };
      const currencyFmt = '#,##0.00';
      const numberFmt = '#,##0.00';
      const centerAlign: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'center' };
      const leftAlign: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'left' };
      const rightAlign: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'right' };


      // --- LAYOUT CONSTANTS ---
      const START_ROW = 2;
      let currentRow = START_ROW;

      // --- HEADER ROW ---
      const headers = ['Employee', ...sortedTravels.map(t => t.date ? new Date(t.date).toLocaleDateString() : '-'), 'Earnings'];
      const headerRow = worksheet.getRow(currentRow);

      headers.forEach((h, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = h;
        cell.fill = headerFill;
        cell.font = headerFont;
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        if (idx === 0) cell.alignment = leftAlign; // Employee Name Left
      });
      currentRow++;

      // --- DATA ROWS ---
      const DATA_START_ROW = currentRow; // 1-based index for formulas
      const EMP_START_ROW = currentRow;

      relevantEmployees.forEach((emp, empIdx) => {
        const row = worksheet.getRow(currentRow);

        // Col 1: Name
        const nameCell = row.getCell(1);
        nameCell.value = `${empIdx + 1}. ${emp.name}`;
        nameCell.font = { ...dataFont, bold: true };
        nameCell.alignment = leftAlign;
        nameCell.border = borderStyle;
        // Striping
        if ((currentRow - DATA_START_ROW) % 2 === 1) {
          nameCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
        }

        // Travel Cols
        sortedTravels.forEach((t, tIdx) => {
          const colIdx = tIdx + 2;
          const cell = row.getCell(colIdx);

          const att = t.attendance?.find(a => a.employeeId === emp.id);
          const isPresent = att?.present;
          const group = groups.find(g => g.id === t.groupId);

          // We will use formulas referencing the TONS row (which we haven't placed yet, but we know where it will be)
          // TONS row will be after all employees + spacer.
          // Let's calculate the TONS_ROW index relative to current.
          // Wait, simple algebra: TONS_ROW index is constant.
          // TONS_ROW = START_ROW(2) + 1(header) + relevantEmployees.length + 1(spacer) + 1(WAGE ROW) + 1(ADD POT ROW)
          // TONS_ROW_IDX = START_ROW + relevantEmployees.length + 4; 
          // Define Row Indices
          const WAGE_ROW_IDX = START_ROW + relevantEmployees.length + 2;
          const ADD_POT_ROW_IDX = START_ROW + relevantEmployees.length + 3;
          const DIV_POT_ROW_IDX = START_ROW + relevantEmployees.length + 4;
          const TONS_ROW_IDX = START_ROW + relevantEmployees.length + 5;

          if (isPresent && group && t.tons !== undefined) {
            const presentStaffCount = t.attendance?.filter(a => {
              const m = employees.find(e => e.id === a.employeeId);
              return a.present && m?.type === 'Staff';
            }).length || 1;

            const tonsCellRef = worksheet.getCell(TONS_ROW_IDX, colIdx).address;
            const wageCellRef = worksheet.getCell(WAGE_ROW_IDX, colIdx).address;
            const addPotCellRef = worksheet.getCell(ADD_POT_ROW_IDX, colIdx).address;
            const wage = t.wage !== undefined ? t.wage : (group.wage || 0);
            const count = presentStaffCount;

            // Updated Formula: ((TONS * Wage_Cell) + AddPot_Cell) / Count
            cell.value = { formula: `ROUND((${tonsCellRef}*${wageCellRef}+${addPotCellRef})/${count}, 2)` };
            cell.numFmt = currencyFmt;
            cell.numFmt = currencyFmt;
          } else {
            cell.value = '-';
            cell.alignment = centerAlign;
          }

          cell.border = borderStyle;
          if ((currentRow - DATA_START_ROW) % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
          }
        });

        // Total Column
        const totalColIdx = sortedTravels.length + 2;
        const totalCell = row.getCell(totalColIdx);
        // SUM(B_ROW:LAST_ROW)
        const firstTravelRef = row.getCell(2).address;
        const lastTravelRef = row.getCell(sortedTravels.length + 1).address;

        totalCell.value = { formula: `SUM(${firstTravelRef}:${lastTravelRef})` };
        totalCell.numFmt = currencyFmt;
        totalCell.font = { ...dataFont, bold: true };
        totalCell.border = borderStyle;
        if ((currentRow - DATA_START_ROW) % 2 === 1) {
          totalCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
        }

        currentRow++;
      });

      // --- SPACER ROW ---
      currentRow++;

      // --- WAGE ROW ---
      const wageRow = worksheet.getRow(currentRow);
      // Label for the first column
      const wageLabel = wageRow.getCell(1);
      wageLabel.value = "GROUP WAGE";
      wageLabel.font = { ...dataFont, bold: true, size: 9 }; // Match footer size/style
      wageLabel.alignment = rightAlign; // Match footer alignment
      wageLabel.border = borderStyle;
      wageLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } }; // Match footer style

      sortedTravels.forEach((t, i) => {
        const cell = wageRow.getCell(i + 2);
        const group = groups.find(g => g.id === t.groupId);
        cell.value = t.wage !== undefined ? t.wage : (group?.wage || 0);
        cell.numFmt = numberFmt;
        cell.font = { ...dataFont, bold: true, color: { argb: 'FF1E40AF' } }; // Blue text
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } }; // Light Blue background
      });
      currentRow++;

      // --- ADDITIONAL POT MONEY ROW ---
      const addPotRow = worksheet.getRow(currentRow);
      const addPotLabel = addPotRow.getCell(1);
      addPotLabel.value = "ADD'L POT";
      addPotLabel.font = { ...dataFont, bold: true, size: 9 };
      addPotLabel.alignment = rightAlign;
      addPotLabel.border = borderStyle;
      addPotLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };

      sortedTravels.forEach((t, i) => {
        const cell = addPotRow.getCell(i + 2);
        cell.value = t.additionalPotMoney || 0;
        cell.numFmt = currencyFmt;
        cell.font = { ...dataFont, bold: true, color: { argb: 'FF1E40AF' } };
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
      });
      currentRow++;

      // --- DIVIDED POT MONEY ROW ---
      const divPotRow = worksheet.getRow(currentRow);
      const divPotLabel = divPotRow.getCell(1);
      divPotLabel.value = "DIVIDED POT";
      divPotLabel.font = { ...dataFont, bold: true, size: 9 };
      divPotLabel.alignment = rightAlign;
      divPotLabel.border = borderStyle;
      divPotLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };

      sortedTravels.forEach((t, i) => {
        const cell = divPotRow.getCell(i + 2);
        const presentStaffCount = t.attendance?.filter(a => {
          const m = employees.find(e => e.id === a.employeeId);
          return a.present && m?.type === 'Staff';
        }).length || 1;

        cell.value = (t.additionalPotMoney || 0) / presentStaffCount;
        cell.numFmt = currencyFmt;
        cell.font = { ...dataFont, bold: true, color: { argb: 'FF047857' } }; // Emerald 700
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }; // Emerald 100
      });
      currentRow++;

      // --- FOOTER ROWS (TONS, DEST, LAND, DRIVER, TO) ---

      // TONS ROW
      const tonsRowIdx = currentRow; // Should match TONS_ROW_IDX calculated earlier
      const tonsRow = worksheet.getRow(tonsRowIdx);

      const tonsLabel = tonsRow.getCell(1);
      tonsLabel.value = 'TONS';
      tonsLabel.font = { ...dataFont, bold: true };
      tonsLabel.alignment = rightAlign;
      tonsLabel.border = borderStyle;
      tonsLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };

      sortedTravels.forEach((t, i) => {
        const cell = tonsRow.getCell(i + 2);
        cell.value = t.tons || 0;
        cell.numFmt = numberFmt;
        cell.font = { ...dataFont, bold: true };
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFDD0' } }; // Light cream for editable input
      });

      // Grand Total
      const grandTotalCell = tonsRow.getCell(sortedTravels.length + 2);
      // SUM of Employee Totals
      // Ref: Total Column of First Emp to Last Emp
      // Col Index: sortedTravels.length + 2
      const totalColLetter = worksheet.getColumn(sortedTravels.length + 2).letter;
      const firstEmpRow = EMP_START_ROW;
      const lastEmpRow = EMP_START_ROW + relevantEmployees.length - 1;

      if (relevantEmployees.length > 0) {
        grandTotalCell.value = { formula: `SUM(${totalColLetter}${firstEmpRow}:${totalColLetter}${lastEmpRow})` };
        grandTotalCell.numFmt = currencyFmt;
        grandTotalCell.font = { ...dataFont, bold: true, size: 12 };
        grandTotalCell.alignment = rightAlign;
        grandTotalCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
        grandTotalCell.border = borderStyle;
      }

      currentRow++;

      // OTHER FOOTERS (DEST, LAND, DRIVER, TO)
      const addFooterRow = (label: string, getter: (t: any) => string) => {
        const r = worksheet.getRow(currentRow);
        const lbl = r.getCell(1);
        lbl.value = label;
        lbl.font = { ...dataFont, bold: true, size: 9 };
        lbl.alignment = rightAlign;
        lbl.border = borderStyle;
        lbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };

        sortedTravels.forEach((t, i) => {
          const c = r.getCell(i + 2);
          c.value = getter(t);
          c.font = { ...dataFont, size: 9 };
          c.alignment = centerAlign;
          c.border = borderStyle;
        });
        currentRow++;
      };

      addFooterRow('DESTINATION', t => destinations.find(d => d.id === t.destination)?.name || t.destination || '-');
      addFooterRow('LAND', t => lands.find(l => l.id === t.land)?.name || t.land || '-');
      addFooterRow('DRIVER', t => employees.find(e => e.id === t.driver)?.name || '-');
      addFooterRow('OWNER', t => t.ticketOwner || '-');

      // --- GLOBAL SUMMARY SECTION ---
      currentRow += 2; // Spacer

      const summaryTitleRow = worksheet.getRow(currentRow);
      summaryTitleRow.getCell(1).value = "GLOBAL SUMMARY";
      summaryTitleRow.getCell(1).font = { ...dataFont, bold: true, size: 12 };
      summaryTitleRow.getCell(1).border = borderStyle;
      summaryTitleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF556B2F' } }; // Sage Header
      summaryTitleRow.getCell(1).font = { ...dataFont, bold: true, color: { argb: 'FFFFFFFF' } };
      currentRow++;

      // Total Tons
      const grandTotalTons = sortedTravels.reduce((sum, t) => sum + (t.tons || 0), 0);
      const summaryTonsRow = worksheet.getRow(currentRow);
      summaryTonsRow.getCell(1).value = "Total Tons:";
      summaryTonsRow.getCell(1).font = { ...dataFont, bold: true };
      summaryTonsRow.getCell(1).border = borderStyle;
      summaryTonsRow.getCell(2).value = grandTotalTons;
      summaryTonsRow.getCell(2).numFmt = numberFmt;
      summaryTonsRow.getCell(2).border = borderStyle;
      currentRow++;

      // Reminders
      const reminders = sortedTravels
        .filter(t => t.reminder && t.reminder.trim() !== '')
        .map(t => {
          const dateStr = t.date ? new Date(t.date).toLocaleDateString() : 'No Date';
          return `${dateStr} - ${t.reminder}`;
        });

      const uniqueReminders = Array.from(new Set(reminders));

      if (uniqueReminders.length > 0) {
        currentRow++; // Spacer
        const notesTitleRow = worksheet.getRow(currentRow);
        notesTitleRow.getCell(1).value = "Reminders/Notes:";
        notesTitleRow.getCell(1).font = { ...dataFont, bold: true, color: { argb: 'FFFF0000' } }; // Red
        currentRow++;

        uniqueReminders.forEach(note => {
          const noteRow = worksheet.getRow(currentRow);
          noteRow.getCell(1).value = `• ${note}`;
          noteRow.getCell(1).font = { ...dataFont, italic: true };
          currentRow++;
        });
      }

      // --- COLUMN WIDTHS ---
      worksheet.getColumn(1).width = 25; // Employee
      for (let i = 0; i < sortedTravels.length; i++) {
        worksheet.getColumn(i + 2).width = 12;
      }
      worksheet.getColumn(sortedTravels.length + 2).width = 18; // Total

      // --- GENERATE BLOB ---
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `JFarm_Attendance_Excel_${new Date().toISOString().split('T')[0]}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);

    } catch (e: any) {
      console.error("Failed to generate Excel", e);
      alert(`Failed to generate Excel: ${e.message || e}`);
    } finally {
      setIsGeneratingExcel(false);
    }
  };

  const handleEmployeeJsonDownload = () => {
    setIsGeneratingJson(true);
    try {
      // Export Raw Data Snapshot instead of Summary
      const exportData = {
        version: 1,
        type: 'JFarm_Data_Snapshot',
        exportedAt: new Date().toISOString(),
        travels: filteredTravels,
        employees: employees, // We might want all employees to ensure lookups work, or just relevant ones. Let's send all for safety.
        groups: groups,
        lands: lands, // Include lands for lookups
        destinations: destinations // Include destinations for lookups
      };

      const dataStr = JSON.stringify(exportData, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `JFarm_Data_Snapshot_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to download JSON", error);
      alert("Failed to download JSON.");
    } finally {
      setIsGeneratingJson(false);
    }
  };

  const handleLandDownload = async () => {
    setIsGeneratingLandReport(true);
    try {
      await generateLandWordReport({
        lands,
        filteredTravels: travelsWithFinancials,
        helpers: {
          formatCurrency,
          getPlateName,
          getDestName
        }
      });
    } catch (error) {
      console.error("Failed to generate land report", error);
      alert("Failed to generate land report.");
    } finally {
      setIsGeneratingLandReport(false);
    }
  };

  const handleDriverDownload = () => {
    setIsReportModalOpen(true);
  };

  const confirmDriverDownload = (truckingAmount: number, wageAmount: number) => {
    setIsGeneratingDriverReport(true);
    setIsReportModalOpen(false); // Close modal immediately
    try {
      generateDriverReportPDF({
        filteredTravels: travelsWithFinancials,
        groups,
        employees,
        drivers,
        lands
      }, {
        customTruckingRate: truckingAmount,
        customWageRate: wageAmount
      });
    } catch (error) {
      console.error("Failed to generate driver report", error);
      alert("Failed to generate driver report.");
    } finally {
      setIsGeneratingDriverReport(false);
    }
  };



  const isAnyExporting =
    isGeneratingReport ||
    isGeneratingLandReport ||
    isGeneratingAttendanceReportH ||
    isGeneratingAttendanceReportV ||
    isGeneratingDriverReport ||
    isGeneratingJson ||
    isGeneratingExcel;

  const hasActiveFilters =
    selectedTravelIds.length > 0 ||
    searchQuery.trim().length > 0 ||
    (activeTab === 'land' &&
      (selectedLandIds.length > 0 ||
        selectedDestIds.length > 0 ||
        selectedDriverIds.length > 0 ||
        selectedTicketOwners.length > 0));

  const handleResetFilters = () => {
    setSelectedTravelIds([]);
    setSelectedLandIds([]);
    setSelectedDestIds([]);
    setSelectedDriverIds([]);
    setSelectedTicketOwners([]);
    setSearchQuery('');
    setCurrentPage(1);
  };

  const exportOptions = [
    ...(activeTab === 'employee'
      ? [
          {
            id: 'excel',
            label: 'Attendance Sheet',
            description: 'Formula-ready spreadsheet',
            format: 'XLSX',
            icon: FileText,
            loading: isGeneratingExcel,
            onClick: handleAttendanceDownloadExcel,
          },
          {
            id: 'att-h',
            label: 'Attendance Landscape',
            description: 'Wide multi-trip layout',
            format: 'PDF',
            icon: Calendar,
            loading: isGeneratingAttendanceReportH,
            onClick: handleAttendanceDownloadHorizontal,
          },
          {
            id: 'att-v',
            label: 'Attendance Portrait',
            description: 'Vertical itemized sheet',
            format: 'PDF',
            icon: Calendar,
            loading: isGeneratingAttendanceReportV,
            onClick: handleAttendanceDownloadVertical,
          },
          {
            id: 'json',
            label: 'Data Snapshot',
            description: 'Raw filtered records',
            format: 'JSON',
            icon: FileJson,
            loading: isGeneratingJson,
            onClick: handleEmployeeJsonDownload,
          },
        ]
      : []),
    ...(activeTab === 'land'
      ? [
          {
            id: 'land-word',
            label: 'Land Report',
            description: 'Formatted document by land',
            format: 'DOCX',
            icon: FileText,
            loading: isGeneratingLandReport,
            onClick: handleLandDownload,
          },
          {
            id: 'driver-pdf',
            label: 'Driver & Trucking Report',
            description: 'Custom trucking & wage rates',
            format: 'PDF',
            icon: DollarSign,
            loading: isGeneratingDriverReport,
            onClick: handleDriverDownload,
          },
        ]
      : []),
    {
      id: 'summary-png',
      label: 'Summary Snapshot',
      description: 'Printable image of current tab',
      format: 'PNG',
      icon: Download,
      loading: isGeneratingReport,
      onClick: handleDownload,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6 min-h-screen pb-20 relative">
      {/* Header + Tabs + Consolidated Export */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Summaries</h1>
            <p className="text-sage-500 text-sm mt-0.5">
              Operations, payroll, and harvest finances.
            </p>
          </div>

          {/* Export Dropdown */}
          <div className="relative self-start sm:self-auto" ref={exportMenuRef}>
            <button
              onClick={() => setIsExportMenuOpen((prev) => !prev)}
              disabled={isLoading || isAnyExporting}
              className="inline-flex items-center gap-2 px-4 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {isAnyExporting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              <span>{isAnyExporting ? 'Exporting...' : 'Export'}</span>
              <ChevronDown
                size={14}
                className={`text-sage-200 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {isExportMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl border border-sage-200/80 shadow-xl py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3.5 py-2 border-b border-sage-100">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-400">
                    Export {activeTab === 'employee' ? 'Employee' : activeTab === 'group' ? 'Group' : 'Land'} View
                  </p>
                </div>
                <div className="py-1">
                  {exportOptions.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        disabled={opt.loading}
                        onClick={() => {
                          setIsExportMenuOpen(false);
                          opt.onClick();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-sage-50 transition-colors flex items-center justify-between gap-3 disabled:opacity-50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-sage-50 text-sage-600 flex items-center justify-center shrink-0">
                            {opt.loading ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-sage-800 truncate">{opt.label}</p>
                            <p className="text-[11px] text-sage-400 truncate">{opt.description}</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sage-100/80 text-sage-600 shrink-0">
                          {opt.format}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Minimalist Segmented Tab Switcher */}
        <div className="overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0">
          <div className="bg-sage-100/70 p-1 rounded-xl border border-sage-200/50 inline-flex w-full md:w-auto min-w-max">
            {[
              { id: 'employee', label: 'Employee Summary', icon: Users },
              { id: 'group', label: 'Group Summary', icon: Layers },
              { id: 'land', label: 'Land Summary', icon: MapIcon },
            ].map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id as TabType);
                    setSearchQuery('');
                    setCurrentPage(1);
                    setIsExportMenuOpen(false);
                  }}
                  className={`flex-1 md:flex-none px-5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-sage-900 shadow-sm'
                      : 'text-sage-500 hover:text-sage-800'
                  }`}
                >
                  <tab.icon size={15} /> {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center h-64 text-sage-400">
          <Loader2 size={36} className="animate-spin mb-3" />
          <p className="text-sm">Loading summaries...</p>
        </div>
      ) : (
        <>
          {/* Unified Filter & Search Strip */}
          <div className="bg-white px-4 py-3 rounded-2xl border border-sage-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 z-10 relative">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sage-400 mr-1">
                <Filter size={13} /> Filters
              </span>

              <GroupTravelFilter
                label="Travel"
                groups={groups}
                travels={travels}
                selectedTravelIds={selectedTravelIds}
                onChange={(ids) => {
                  setSelectedTravelIds(ids);
                  setCurrentPage(1);
                }}
              />

              {activeTab === 'land' && (
                <>
                  <MultiSelectDropdown
                    label="Land"
                    options={lands.map(l => ({ id: l.id, label: l.name }))}
                    selectedIds={selectedLandIds}
                    onChange={(ids) => {
                      setSelectedLandIds(ids);
                      setCurrentPage(1);
                    }}
                  />

                  <MultiSelectDropdown
                    label="Destination"
                    options={destinations.map(d => ({ id: d.id, label: d.name }))}
                    selectedIds={selectedDestIds}
                    onChange={(ids) => {
                      setSelectedDestIds(ids);
                      setCurrentPage(1);
                    }}
                  />

                  <MultiSelectDropdown
                    label="Driver"
                    options={drivers.map(d => {
                      const emp = employees.find(e => e.id === d.employeeId);
                      return { id: d.employeeId, label: emp?.name || 'Unknown' };
                    })}
                    selectedIds={selectedDriverIds}
                    onChange={(ids) => {
                      setSelectedDriverIds(ids);
                      setCurrentPage(1);
                    }}
                  />

                  <MultiSelectDropdown
                    label="Owner"
                    options={ticketOwners.map(owner => ({ id: owner, label: owner }))}
                    selectedIds={selectedTicketOwners}
                    onChange={(ids) => {
                      setSelectedTicketOwners(ids);
                      setCurrentPage(1);
                    }}
                  />
                </>
              )}

              {hasActiveFilters && (
                <button
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-sage-500 hover:text-sage-800 hover:bg-sage-50 transition-colors"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              )}
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-64 shrink-0">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={
                  activeTab === 'employee'
                    ? 'Search employee...'
                    : 'Search travel, land, driver...'
                }
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
              />
            </div>
          </div>

          {/* CONTENT */}
          {activeTab === 'employee' && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <SummaryCard
                  label="Total Trips"
                  value={filteredTravels.length}
                  icon={Calendar}
                  iconBgClass="bg-sage-50 text-sage-600"
                />
                <SummaryCard
                  label="Total Wages Paid"
                  value={formatCurrency(empAggregates.totalWages)}
                  colorClass="text-emerald-700"
                  icon={DollarSign}
                  iconBgClass="bg-emerald-50 text-emerald-600"
                />
                <SummaryCard
                  label="Unpaid Debt"
                  value={formatCurrency(empAggregates.totalDebts)}
                  colorClass={empAggregates.totalDebts > 0 ? 'text-rose-600' : 'text-sage-900'}
                  icon={CreditCard}
                  iconBgClass={empAggregates.totalDebts > 0 ? 'bg-rose-50 text-rose-500' : 'bg-sage-50 text-sage-500'}
                />
              </div>

              <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
                {(() => {
                  const { currentItems, totalPages, indexOfFirstItem, indexOfLastItem } = getPaginatedData(employeeSummaryData);
                  return (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[600px]">
                          <thead className="bg-sage-50/70 text-sage-500 text-[11px] uppercase font-semibold tracking-wider border-b border-sage-100">
                            <tr>
                              <th className="px-6 py-3.5">Employee</th>
                              <th className="px-6 py-3.5 text-center">Attendance</th>
                              <th className="px-6 py-3.5 text-right">Total Earnings</th>
                              <th className="px-6 py-3.5 text-right">Unpaid Debt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-sage-100/80">
                            {currentItems.length > 0 ? (
                              currentItems.map(emp => (
                                <tr
                                  key={emp.id}
                                  onClick={() => handleEmployeeClick(employees.find(e => e.id === emp.id) as Employee)}
                                  className="hover:bg-sage-50/60 transition-colors cursor-pointer"
                                >
                                  <td className="px-6 py-3.5">
                                    <div className="font-semibold text-sm text-sage-900">{emp.name}</div>
                                  </td>
                                  <td className="px-6 py-3.5 text-center">
                                    <div className="inline-flex items-center gap-1.5">
                                      <span className="bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full font-medium text-xs whitespace-nowrap tabular-nums">
                                        {emp.daysWorked} Present
                                      </span>
                                      <span className={`px-2.5 py-0.5 rounded-full font-medium text-xs whitespace-nowrap tabular-nums ${
                                        emp.daysAbsent > 0 ? 'bg-rose-50 text-rose-600' : 'bg-sage-50 text-sage-400'
                                      }`}>
                                        {emp.daysAbsent} Absent
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-6 py-3.5 text-right font-mono font-semibold text-sm text-emerald-700 tabular-nums">
                                    {formatCurrency(emp.totalWage)}
                                  </td>
                                  <td className={`px-6 py-3.5 text-right font-mono font-semibold text-sm tabular-nums ${
                                    emp.unpaidDebt > 0 ? 'text-rose-600' : 'text-sage-300'
                                  }`}>
                                    {emp.unpaidDebt > 0 ? formatCurrency(emp.unpaidDebt) : '—'}
                                  </td>
                                </tr>
                              ))
                            ) : (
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
                        totalItems={employeeSummaryData.length}
                        totalPages={totalPages}
                        indexOfFirstItem={indexOfFirstItem}
                        indexOfLastItem={indexOfLastItem}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        entriesPerPage={entriesPerPage}
                        setEntriesPerPage={setEntriesPerPage}
                      />
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {(activeTab === 'group' || activeTab === 'land') && (
            <div className="space-y-5 animate-in fade-in duration-300">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <SummaryCard
                  label="Income"
                  value={formatCurrency(travelAggregates.income)}
                  icon={TrendingUp}
                  iconBgClass="bg-sage-50 text-sage-600"
                  subValue={<span>{travelAggregates.count} {travelAggregates.count === 1 ? 'trip' : 'trips'}</span>}
                />
                <SummaryCard
                  label="Expenses"
                  value={formatCurrency(travelAggregates.expenses)}
                  colorClass="text-rose-600"
                  icon={TrendingDown}
                  iconBgClass="bg-rose-50 text-rose-500"
                />
                <SummaryCard
                  label="Net Profit"
                  value={
                    travelAggregates.net < 0
                      ? `-${formatCurrency(Math.abs(travelAggregates.net))}`
                      : formatCurrency(travelAggregates.net)
                  }
                  colorClass={travelAggregates.net >= 0 ? 'text-emerald-700' : 'text-rose-600'}
                  icon={Scale}
                  iconBgClass={travelAggregates.net >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'}
                />
                <SummaryCard
                  label="Production"
                  value={`${travelAggregates.tons.toFixed(2)} → ${travelAggregates.bags.toFixed(2)}`}
                  icon={Package}
                  iconBgClass="bg-sage-50 text-sage-600"
                  subValue={<span>Tons → Bags · Mol: {travelAggregates.molasses.toFixed(2)}</span>}
                />
                <SummaryCard
                  label="Avg Sugar Price"
                  value={formatCurrency(sugarPriceStats.overallAvg)}
                  icon={DollarSign}
                  iconBgClass="bg-sage-50 text-sage-600"
                  subValue={
                    sugarPriceStats.destAvgs.length > 0 ? (
                      <span className="block space-y-0.5">
                        {sugarPriceStats.destAvgs.slice(0, 2).map(d => (
                          <span key={d.id} className="flex justify-between gap-2 text-[10px]">
                            <span className="truncate max-w-[90px]">{d.name}</span>
                            <span className="font-mono tabular-nums">{formatCurrency(d.avg)}</span>
                          </span>
                        ))}
                      </span>
                    ) : undefined
                  }
                />
              </div>

              <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
                {(() => {
                  const { currentItems, totalPages, indexOfFirstItem, indexOfLastItem } = getPaginatedData(travelSummaryData);
                  return (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[820px]">
                          <thead className="bg-sage-50/70 text-sage-500 text-[11px] uppercase font-semibold tracking-wider border-b border-sage-100">
                            <tr>
                              {activeTab === 'land' && <th className="px-5 py-3.5">Land</th>}
                              <th className="px-5 py-3.5">Travel</th>
                              <th className="px-5 py-3.5">Route</th>
                              <th className="px-5 py-3.5">Driver</th>
                              <th className="px-5 py-3.5 text-right">Tons → Bags</th>
                              <th className="px-5 py-3.5 text-right">Molasses</th>
                              <th className="px-5 py-3.5 text-right">Income</th>
                              <th className="px-5 py-3.5 text-right">Expenses</th>
                              <th className="px-5 py-3.5 text-right">Net</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-sage-100/80">
                            {currentItems.length > 0 ? (
                              currentItems.map(travel => (
                                <tr
                                  key={travel.id}
                                  onClick={() => handleTravelClick(travel)}
                                  className="hover:bg-sage-50/60 transition-colors cursor-pointer"
                                >
                                  {activeTab === 'land' && (
                                    <td className="px-5 py-3.5 text-xs font-medium text-sage-800">
                                      {getLandName(travel.land)}
                                    </td>
                                  )}
                                  <td className="px-5 py-3.5 text-xs">
                                    <div className="font-medium text-sage-800">
                                      {travel.name}
                                      {getDayOfWeek(travel.date, travel.name) && (
                                        <span className="text-sage-400 font-normal"> · {getDayOfWeek(travel.date, travel.name)}</span>
                                      )}
                                    </div>
                                    {(travel.ticket || travel.ticketOwner) && (
                                      <div className="text-[11px] text-sage-400 mt-0.5">
                                        {[travel.ticket ? `#${travel.ticket}` : null, travel.ticketOwner].filter(Boolean).join(' · ')}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5 text-xs">
                                    <div className="text-sage-700">
                                      {getPlateName(travel.plateNumber)} → {getDestName(travel.destination)}
                                    </div>
                                    {travel.sugarcane_price !== undefined && (
                                      <div className="text-[11px] text-sage-400 mt-0.5 tabular-nums">
                                        Price: {formatCurrency(travel.sugarcane_price)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-5 py-3.5 text-xs text-sage-700">
                                    {getEmployeeName(travel.driver)}
                                  </td>
                                  <td className="px-5 py-3.5 text-right text-xs text-sage-700 tabular-nums whitespace-nowrap">
                                    {travel.tons.toFixed(2)} →{' '}
                                    <span className={`font-semibold ${getBagsColor(travel.tons, travel.bags)}`}>
                                      {travel.bags.toFixed(2)}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3.5 text-right text-xs text-sage-500 tabular-nums">
                                    {travel.molasses ? travel.molasses.toFixed(2) : '—'}
                                  </td>
                                  <td className="px-5 py-3.5 text-right font-mono text-xs text-sage-800 tabular-nums">
                                    {formatCurrency(travel.totalIncome)}
                                  </td>
                                  <td className="px-5 py-3.5 text-right font-mono text-xs text-rose-600 tabular-nums">
                                    {formatCurrency(travel.totalExpenses)}
                                  </td>
                                  <td className={`px-5 py-3.5 text-right font-mono text-xs font-semibold tabular-nums ${
                                    travel.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-600'
                                  }`}>
                                    {travel.netIncome < 0
                                      ? `-${formatCurrency(Math.abs(travel.netIncome))}`
                                      : formatCurrency(travel.netIncome)}
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={activeTab === 'land' ? 9 : 8} className="px-5 py-12 text-center text-sm text-sage-400">
                                  No matching travel records found.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      <PaginationControls
                        totalItems={travelSummaryData.length}
                        totalPages={totalPages}
                        indexOfFirstItem={indexOfFirstItem}
                        indexOfLastItem={indexOfLastItem}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                        entriesPerPage={entriesPerPage}
                        setEntriesPerPage={setEntriesPerPage}
                      />
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </>
      )}

      {/* HIDDEN PRINT TEMPLATE (MODIFIED FOR BETTER PRESENTATION AND A4 FIT) */}
      <GeneralPrintTemplate
        ref={printRef}
        activeTab={activeTab}
        filteredTravels={filteredTravels}
        printEmpAggregates={printEmpAggregates}
        printEmployeeData={printEmployeeData}
        travelAggregates={travelAggregates}
        travelSummaryData={travelSummaryData}
        printChartData={printChartData}
        helpers={{
          formatCurrency,
          getBagsColor,
          getLandName,
          getPlateName,
          getDestName,
          getEmployeeName,
          getDayOfWeek
        }}
      />

      {/* Travel Details Modal */}
      <TravelDetailsModal
        isOpen={isTravelModalOpen}
        onClose={() => setIsTravelModalOpen(false)}
        travel={selectedTravel}
        group={selectedTravel ? groups.find(g => g.id === selectedTravel.groupId) || null : null}
        employees={employees}
        lands={lands}
        plates={plates}
        destinations={destinations}
        drivers={drivers}
      />

      {/* Employee Salary Modal */}
      <EmployeeSalaryModal
        isOpen={isEmployeeModalOpen}
        onClose={() => setIsEmployeeModalOpen(false)}
        employee={selectedEmployee}
        travels={filteredTravels}
        groups={groups}
        employees={employees}
        debts={debts}
      />

      {/* Report Generation Modal */}
      <ReportGenerationModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        onProceed={confirmDriverDownload}
        isLoading={isGeneratingDriverReport}
      />

      {/* LAND SUMMARY PRINT TEMPLATE */}
      {/* LAND SUMMARY PRINT TEMPLATE - REMOVED (Replaced by Word Export) */}


      {/* ATTENDANCE PRINT TEMPLATES */}
      <div className="fixed top-0 left-0 -z-50" style={{ opacity: 0, pointerEvents: 'none' }}>
        <AttendancePrintTemplateHorizontal
          ref={attendancePrintHorizontalRef}
          filteredTravels={filteredTravels}
          employees={employees}
          groups={groups}
        />
        <div ref={attendancePrintVerticalRef} data-print-container="portrait-v" className="bg-white w-fit">
          <AttendancePrintTemplatePortrait
            filteredTravels={filteredTravels}
            employees={employees}
            groups={groups}
            lands={lands}
            destinations={destinations}
          />
        </div>
      </div>


    </div >
  );
};

export default Summaries;
