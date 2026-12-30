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
import { embedHorizontalBarChartInXlsx, EmbedBalanceChartOptions } from '../utils/excelChartHelper';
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
  const [isGeneratingExcelWithDebt, setIsGeneratingExcelWithDebt] = useState(false);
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
    const destMap = new Map<string, { income: number; bags: number; priceSum: number; priceCount: number }>();
    let totalIncome = 0;
    let totalBags = 0;

    travelSummaryData.forEach(t => {
      const price = t.sugarcane_price || 0;
      const bags = t.bags || 0;
      const destId = t.destination || 'Unknown';

      if (bags > 0) {
        const income = price * bags;
        totalIncome += income;
        totalBags += bags;

        const current = destMap.get(destId) || { income: 0, bags: 0, priceSum: 0, priceCount: 0 };
        current.income += income;
        current.bags += bags;
        destMap.set(destId, current);
      } else if (price > 0) {
        const current = destMap.get(destId) || { income: 0, bags: 0, priceSum: 0, priceCount: 0 };
        current.priceSum += price;
        current.priceCount += 1;
        destMap.set(destId, current);
      }
    });

    const overallAvg = totalBags > 0 ? totalIncome / totalBags : 0;
    const destAvgs = Array.from(destMap.entries()).map(([id, data]) => ({
      id,
      name: destinations.find(d => d.id === id)?.name || id,
      avg: data.bags > 0 ? data.income / data.bags : (data.priceCount > 0 ? data.priceSum / data.priceCount : 0)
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

  const exportAttendanceExcel = async (includeDebt: boolean) => {
    if (includeDebt) {
      setIsGeneratingExcelWithDebt(true);
    } else {
      setIsGeneratingExcel(true);
    }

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
        views: [{ showGridLines: false }],
        pageSetup: includeDebt
          ? {
              orientation: 'landscape',
              fitToPage: true,
              fitToWidth: 1,
              fitToHeight: 0,
              paperSize: 9,
              horizontalCentered: true,
              printTitlesRow: '1:1',
              margins: {
                top: 0.28,
                left: 0.25,
                bottom: 0.28,
                right: 0.25,
                header: 0.12,
                footer: 0.12,
              },
            }
          : undefined,
        headerFooter: includeDebt
          ? { oddFooter: '&L&8JFarm — Attendance & Wages&R&8Page &P of &N' }
          : undefined,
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
      const signedCurrencyFmt = '#,##0.00;-#,##0.00;0.00';
      const numberFmt = '#,##0.00';
      const centerAlign: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'center' };
      const leftAlign: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'left' };
      const rightAlign: Partial<ExcelJS.Alignment> = { vertical: 'middle', horizontal: 'right' };

      // --- LAYOUT CONSTANTS ---
      const START_ROW = includeDebt ? 1 : 2;
      let currentRow = START_ROW;

      // --- HEADER ROW ---
      const headers = [
        'Employee',
        ...sortedTravels.map(t => t.date ? new Date(t.date).toLocaleDateString() : '-'),
        'Earnings',
        ...(includeDebt ? ['Unpaid Debt', 'Net Pay'] : []),
      ];
      const headerRow = worksheet.getRow(currentRow);
      if (includeDebt) headerRow.height = 20;

      headers.forEach((h, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = h;
        cell.fill = headerFill;
        cell.font = headerFont;
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        if (idx === 0) cell.alignment = leftAlign;
      });
      currentRow++;

      // --- DATA ROWS ---
      const DATA_START_ROW = currentRow; // 1-based index for formulas
      const EMP_START_ROW = currentRow;
      const earningsColIdx = sortedTravels.length + 2;
      const debtColIdx = sortedTravels.length + 3;
      const netPayColIdx = sortedTravels.length + 4;
      const employeeDebtCellMap = new Map<string, ExcelJS.Cell>();

      relevantEmployees.forEach((emp, empIdx) => {
        const row = worksheet.getRow(currentRow);
        const stripeFill: ExcelJS.Fill | undefined = empIdx % 2 === 1
          ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } }
          : undefined;

        // Col 1: Name
        const nameCell = row.getCell(1);
        nameCell.value = `${empIdx + 1}. ${emp.name}`;
        nameCell.font = { ...dataFont, bold: true };
        nameCell.alignment = leftAlign;
        nameCell.border = borderStyle;
        if (stripeFill) nameCell.fill = stripeFill;

        // Travel Cols
        sortedTravels.forEach((t, tIdx) => {
          const colIdx = tIdx + 2;
          const cell = row.getCell(colIdx);

          const att = t.attendance?.find(a => a.employeeId === emp.id);
          const isPresent = att?.present;
          const group = groups.find(g => g.id === t.groupId);

          const EMP_BLOCK_ROWS = relevantEmployees.length * 2;
          const WAGE_ROW_IDX = START_ROW + EMP_BLOCK_ROWS + 2;
          const ADD_POT_ROW_IDX = START_ROW + EMP_BLOCK_ROWS + 3;
          const TONS_ROW_IDX = START_ROW + EMP_BLOCK_ROWS + 5;

          if (isPresent && group && t.tons !== undefined) {
            const presentStaffCount = t.attendance?.filter(a => {
              const m = employees.find(e => e.id === a.employeeId);
              return a.present && m?.type === 'Staff';
            }).length || 1;

            const tonsCellRef = worksheet.getCell(TONS_ROW_IDX, colIdx).address;
            const wageCellRef = worksheet.getCell(WAGE_ROW_IDX, colIdx).address;
            const addPotCellRef = worksheet.getCell(ADD_POT_ROW_IDX, colIdx).address;
            const count = presentStaffCount;

            cell.value = { formula: `ROUND((${tonsCellRef}*${wageCellRef}+${addPotCellRef})/${count}, 2)` };
            cell.numFmt = currencyFmt;
          } else {
            cell.value = '-';
            cell.alignment = centerAlign;
          }

          cell.border = borderStyle;
          if (stripeFill) cell.fill = stripeFill;
        });

        // Earnings Column
        const totalCell = row.getCell(earningsColIdx);
        if (sortedTravels.length > 0) {
          const firstTravelRef = row.getCell(2).address;
          const lastTravelRef = row.getCell(sortedTravels.length + 1).address;
          totalCell.value = { formula: `SUM(${firstTravelRef}:${lastTravelRef})` };
        } else {
          totalCell.value = 0;
        }
        totalCell.numFmt = currencyFmt;
        totalCell.font = { ...dataFont, bold: true };
        totalCell.border = borderStyle;
        if (stripeFill) totalCell.fill = stripeFill;

        if (includeDebt) {
          const debtCell = row.getCell(debtColIdx);
          debtCell.value = 0;
          debtCell.numFmt = signedCurrencyFmt;
          debtCell.font = { ...dataFont, bold: true, color: { argb: 'FFB91C1C' } };
          debtCell.alignment = rightAlign;
          debtCell.border = borderStyle;
          if (stripeFill) debtCell.fill = stripeFill;
          employeeDebtCellMap.set(emp.id, debtCell);

          const netCell = row.getCell(netPayColIdx);
          netCell.value = { formula: `${totalCell.address}-${debtCell.address}` };
          netCell.numFmt = signedCurrencyFmt;
          netCell.font = { ...dataFont, bold: true, color: { argb: 'FF047857' } };
          netCell.alignment = rightAlign;
          netCell.border = borderStyle;
          if (stripeFill) netCell.fill = stripeFill;
        }

        currentRow++;

        // Blank notes row below each employee
        const noteRow = worksheet.getRow(currentRow);
        noteRow.height = 18;
        const noteBorder: Partial<ExcelJS.Borders> = {
          bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
          left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
          right: { style: 'thin', color: { argb: 'FFE5E7EB' } }
        };
        const totalCols = headers.length;
        for (let c = 1; c <= totalCols; c++) {
          const nCell = noteRow.getCell(c);
          nCell.value = '';
          nCell.border = noteBorder;
        }
        currentRow++;
      });

      // --- SPACER ROW ---
      if (includeDebt) worksheet.getRow(currentRow).height = 6;
      currentRow++;

      // --- WAGE ROW ---
      const wageRow = worksheet.getRow(currentRow);
      const wageLabel = wageRow.getCell(1);
      wageLabel.value = "GROUP WAGE";
      wageLabel.font = { ...dataFont, bold: true, size: 9 };
      wageLabel.alignment = rightAlign;
      wageLabel.border = borderStyle;
      wageLabel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };

      sortedTravels.forEach((t, i) => {
        const cell = wageRow.getCell(i + 2);
        const group = groups.find(g => g.id === t.groupId);
        cell.value = t.wage !== undefined ? t.wage : (group?.wage || 0);
        cell.numFmt = numberFmt;
        cell.font = { ...dataFont, bold: true, color: { argb: 'FF1E40AF' } };
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDBEAFE' } };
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
        cell.font = { ...dataFont, bold: true, color: { argb: 'FF047857' } };
        cell.alignment = centerAlign;
        cell.border = borderStyle;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } };
      });
      currentRow++;

      // --- FOOTER ROWS (TONS, DEST, LAND, DRIVER, TO) ---
      const tonsRowIdx = currentRow;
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
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFDD0' } };
      });

      const totalColLetter = worksheet.getColumn(earningsColIdx).letter;
      const firstEmpRow = EMP_START_ROW;
      const lastEmpRow = EMP_START_ROW + (relevantEmployees.length * 2) - 1;

      if (relevantEmployees.length > 0) {
        const grandTotalCell = tonsRow.getCell(earningsColIdx);
        grandTotalCell.value = { formula: `SUM(${totalColLetter}${firstEmpRow}:${totalColLetter}${lastEmpRow})` };
        grandTotalCell.numFmt = currencyFmt;
        grandTotalCell.font = { ...dataFont, bold: true, size: 12 };
        grandTotalCell.alignment = rightAlign;
        grandTotalCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
        grandTotalCell.border = borderStyle;

        if (includeDebt) {
          const debtColLetter = worksheet.getColumn(debtColIdx).letter;
          const grandDebtCell = tonsRow.getCell(debtColIdx);
          grandDebtCell.value = { formula: `SUM(${debtColLetter}${firstEmpRow}:${debtColLetter}${lastEmpRow})` };
          grandDebtCell.numFmt = signedCurrencyFmt;
          grandDebtCell.font = { ...dataFont, bold: true, size: 12, color: { argb: 'FFB91C1C' } };
          grandDebtCell.alignment = rightAlign;
          grandDebtCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
          grandDebtCell.border = borderStyle;

          const netColLetter = worksheet.getColumn(netPayColIdx).letter;
          const grandNetCell = tonsRow.getCell(netPayColIdx);
          grandNetCell.value = { formula: `SUM(${netColLetter}${firstEmpRow}:${netColLetter}${lastEmpRow})` };
          grandNetCell.numFmt = signedCurrencyFmt;
          grandNetCell.font = { ...dataFont, bold: true, size: 12, color: { argb: 'FF047857' } };
          grandNetCell.alignment = rightAlign;
          grandNetCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E0E0' } };
          grandNetCell.border = borderStyle;
        }
      }

      currentRow++;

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
      if (includeDebt) {
        worksheet.getRow(currentRow).height = 8;
        currentRow += 1;
      } else {
        currentRow += 2; // Spacer
      }

      const summaryTitleRow = worksheet.getRow(currentRow);
      summaryTitleRow.getCell(1).value = "GLOBAL SUMMARY";
      summaryTitleRow.getCell(1).border = borderStyle;
      summaryTitleRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF556B2F' } };
      summaryTitleRow.getCell(1).font = { ...dataFont, bold: true, color: { argb: 'FFFFFFFF' } };
      currentRow++;

      const grandTotalTons = sortedTravels.reduce((sum, t) => sum + (t.tons || 0), 0);
      const summaryTonsRow = worksheet.getRow(currentRow);
      summaryTonsRow.getCell(1).value = "Total Tons:";
      summaryTonsRow.getCell(1).font = { ...dataFont, bold: true };
      summaryTonsRow.getCell(1).border = borderStyle;
      summaryTonsRow.getCell(2).value = grandTotalTons;
      summaryTonsRow.getCell(2).numFmt = numberFmt;
      summaryTonsRow.getCell(2).border = borderStyle;
      currentRow++;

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
        notesTitleRow.getCell(1).font = { ...dataFont, bold: true, color: { argb: 'FFFF0000' } };
        currentRow++;

        uniqueReminders.forEach(note => {
          const noteRow = worksheet.getRow(currentRow);
          noteRow.getCell(1).value = `• ${note}`;
          noteRow.getCell(1).font = { ...dataFont, italic: true };
          currentRow++;
        });
      }

      // --- DEBT & PAYMENT DETAILS TAB (PRINT-READY COMPACT LEDGER + CHART BELOW) ---
      let chartEmbedOptions: EmbedBalanceChartOptions | null = null;
      if (includeDebt) {
        const debtSheetName = 'Debt & Payments';
        const debtWorksheet = workbook.addWorksheet(debtSheetName, {
          views: [{ showGridLines: false }],
          pageSetup: {
            orientation: 'portrait',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            paperSize: 9,
            horizontalCentered: true,
            printTitlesRow: '1:2',
            margins: {
              top: 0.28,
              left: 0.25,
              bottom: 0.28,
              right: 0.25,
              header: 0.12,
              footer: 0.12,
            },
          },
          headerFooter: {
            oddFooter: '&L&8JFarm — Debt & Payments&R&8Page &P of &N',
          },
        });

        const ledgerFont: Partial<ExcelJS.Font> = { name: 'Calibri', size: 10 };
        const groupEndBorder: Partial<ExcelJS.Borders> = {
          ...borderStyle,
          bottom: { style: 'thin', color: { argb: 'FF64748B' } },
        };
        const oddGroupFill: ExcelJS.Fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
        const subtotalFill: ExcelJS.Fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF1F5F9' },
        };

        let debtRow = 1;

        const debtSectionTitleRow = debtWorksheet.getRow(debtRow);
        debtSectionTitleRow.height = 21;
        for (let c = 1; c <= 5; c++) {
          const cell = debtSectionTitleRow.getCell(c);
          cell.fill = headerFill;
          cell.border = borderStyle;
          cell.font = { ...headerFont, size: 11 };
        }
        debtWorksheet.mergeCells(debtRow, 1, debtRow, 5);
        debtSectionTitleRow.getCell(1).value = 'DEBT & PAYMENT DETAILS';
        debtSectionTitleRow.getCell(1).alignment = leftAlign;
        debtRow++;

        const debtHeaderRow = debtWorksheet.getRow(debtRow);
        debtHeaderRow.height = 18;
        ['Employee', 'Description', 'Date', 'Type', 'Amount'].forEach((h, idx) => {
          const cell = debtHeaderRow.getCell(idx + 1);
          cell.value = h;
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5ECD0' } };
          cell.font = { ...ledgerFont, bold: true, color: { argb: 'FF30372F' } };
          cell.border = groupEndBorder;
          cell.alignment = idx === 4 ? rightAlign : (idx === 2 || idx === 3 ? centerAlign : leftAlign);
        });
        debtRow++;

        const ledgerStartRow = debtRow;
        let hasAnyLedgerEntry = false;
        let empGroupIdx = 0;
        const debtSummaryEntries: {
          name: string;
          firstRow: number;
          lastRow: number;
          netBalance: number;
        }[] = [];

        relevantEmployees.forEach((emp) => {
          const empDebts = debts
            .filter(d => d.employeeId === emp.id && (!d.type || d.type === 'debt') && !d.paid)
            .map(d => ({
              label: d.description?.trim() || 'Debt',
              date: d.date || '',
              type: 'Debt' as const,
              signedAmount: d.amount || 0,
            }));

          const empPayments = debts
            .filter(d => d.employeeId === emp.id && d.type === 'payment')
            .map(p => ({
              label: p.description?.trim() || 'Payment',
              date: p.date || '',
              type: 'Payment' as const,
              signedAmount: -(p.amount || 0),
            }));

          const entries = [...empDebts, ...empPayments].sort((a, b) => {
            const timeA = a.date ? new Date(a.date).getTime() : 0;
            const timeB = b.date ? new Date(b.date).getTime() : 0;
            if (timeA !== timeB) return timeA - timeB;
            return a.type === 'Debt' ? -1 : 1;
          });

          if (entries.length === 0) return;

          hasAnyLedgerEntry = true;
          const isSingleEntry = entries.length === 1;
          const groupFill = empGroupIdx % 2 === 1 ? oddGroupFill : undefined;
          empGroupIdx++;
          const empFirstEntryRow = debtRow;

          entries.forEach((entry, entryIdx) => {
            const row = debtWorksheet.getRow(debtRow);
            const isDebt = entry.type === 'Debt';
            const formattedDate = entry.date ? new Date(entry.date).toLocaleDateString() : '-';
            const rowBorder = isSingleEntry ? groupEndBorder : borderStyle;

            const c1 = row.getCell(1);
            c1.value = entryIdx === 0 ? emp.name : '';
            c1.font = { ...ledgerFont, bold: entryIdx === 0 };
            c1.alignment = leftAlign;
            c1.border = rowBorder;
            if (groupFill) c1.fill = groupFill;

            const c2 = row.getCell(2);
            c2.value = entry.label;
            c2.font = ledgerFont;
            c2.alignment = { ...leftAlign, wrapText: true };
            c2.border = rowBorder;
            if (groupFill) c2.fill = groupFill;

            const c3 = row.getCell(3);
            c3.value = formattedDate;
            c3.font = ledgerFont;
            c3.alignment = centerAlign;
            c3.border = rowBorder;
            if (groupFill) c3.fill = groupFill;

            const c4 = row.getCell(4);
            c4.value = entry.type;
            c4.font = { ...ledgerFont, bold: true, color: { argb: isDebt ? 'FFB91C1C' : 'FF047857' } };
            c4.alignment = centerAlign;
            c4.border = rowBorder;
            if (groupFill) c4.fill = groupFill;

            const c5 = row.getCell(5);
            c5.value = entry.signedAmount;
            c5.numFmt = signedCurrencyFmt;
            c5.font = { ...ledgerFont, color: { argb: isDebt ? 'FFB91C1C' : 'FF047857' } };
            c5.alignment = rightAlign;
            c5.border = rowBorder;
            if (groupFill) c5.fill = groupFill;

            if (isSingleEntry) {
              const topDebtCell = employeeDebtCellMap.get(emp.id);
              if (topDebtCell) {
                topDebtCell.value = { formula: `'${debtSheetName}'!${c5.address}` };
              }
            }

            debtRow++;
          });

          const empLastEntryRow = debtRow - 1;
          const netBalance = Math.round(entries.reduce((sum, e) => sum + e.signedAmount, 0) * 100) / 100;
          debtSummaryEntries.push({
            name: emp.name,
            firstRow: empFirstEntryRow,
            lastRow: empLastEntryRow,
            netBalance,
          });

          if (!isSingleEntry) {
            const balanceRow = debtWorksheet.getRow(debtRow);
            balanceRow.height = 17;

            for (let c = 1; c <= 5; c++) {
              const cell = balanceRow.getCell(c);
              cell.fill = subtotalFill;
              cell.border = groupEndBorder;
            }

            balanceRow.getCell(1).value = '';
            balanceRow.getCell(2).value = `Subtotal (${entries.length} items)`;
            balanceRow.getCell(2).font = { ...ledgerFont, italic: true, size: 9, color: { argb: 'FF475569' } };
            balanceRow.getCell(2).alignment = leftAlign;

            balanceRow.getCell(4).value = 'Net Balance';
            balanceRow.getCell(4).font = { ...ledgerFont, bold: true, size: 9, color: { argb: 'FF334155' } };
            balanceRow.getCell(4).alignment = centerAlign;

            const balanceAmountCell = balanceRow.getCell(5);
            balanceAmountCell.value = { formula: `SUM(E${empFirstEntryRow}:E${empLastEntryRow})` };
            balanceAmountCell.numFmt = signedCurrencyFmt;
            balanceAmountCell.font = { ...ledgerFont, bold: true, color: { argb: 'FF111827' } };
            balanceAmountCell.alignment = rightAlign;

            // Link Attendance tab's Unpaid Debt cell to this employee's Net Balance cell on Debt & Payments tab
            const topDebtCell = employeeDebtCellMap.get(emp.id);
            if (topDebtCell) {
              topDebtCell.value = { formula: `'${debtSheetName}'!${balanceAmountCell.address}` };
            }

            debtRow++;
          }
        });

        if (!hasAnyLedgerEntry) {
          const emptyRow = debtWorksheet.getRow(debtRow);
          emptyRow.getCell(1).value = 'No unpaid debts or payment records found.';
          emptyRow.getCell(1).font = { ...ledgerFont, italic: true, color: { argb: 'FF6B7280' } };
          debtRow++;
        } else {
          const ledgerEndRow = debtRow - 1;
          const totalLedgerRow = debtWorksheet.getRow(debtRow);
          totalLedgerRow.height = 20;
          const totalFill: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE5ECD0' } };

          for (let c = 1; c <= 5; c++) {
            const cell = totalLedgerRow.getCell(c);
            cell.fill = totalFill;
            cell.border = groupEndBorder;
          }

          debtWorksheet.mergeCells(debtRow, 1, debtRow, 4);
          totalLedgerRow.getCell(1).value = 'TOTAL OUTSTANDING DEBT';
          totalLedgerRow.getCell(1).font = { ...ledgerFont, bold: true, size: 10.5, color: { argb: 'FF1F2937' } };
          totalLedgerRow.getCell(1).alignment = rightAlign;

          const totalBalanceCell = totalLedgerRow.getCell(5);
          totalBalanceCell.value = {
            formula: `SUMIF(D${ledgerStartRow}:D${ledgerEndRow},"Debt",E${ledgerStartRow}:E${ledgerEndRow})+SUMIF(D${ledgerStartRow}:D${ledgerEndRow},"Payment",E${ledgerStartRow}:E${ledgerEndRow})`,
          };
          totalBalanceCell.numFmt = signedCurrencyFmt;
          totalBalanceCell.font = { ...ledgerFont, bold: true, size: 11, color: { argb: 'FFB91C1C' } };
          totalBalanceCell.alignment = rightAlign;
          debtRow++;
        }

        // --- SUMMARY TABLE (COLUMNS G & H, ROW 2) + EMBEDDED CHART BELOW LEDGER (COLUMNS A..E) ---
        if (debtSummaryEntries.length > 0) {
          const sortedChartEntries = [...debtSummaryEntries].sort((a, b) => {
            if (b.netBalance !== a.netBalance) return b.netBalance - a.netBalance;
            return a.name.localeCompare(b.name);
          });

          const summaryHeaderRowIdx = 2;
          const summaryHeaderRow = debtWorksheet.getRow(summaryHeaderRowIdx);
          [
            { col: 7, label: 'Employee', align: leftAlign },
            { col: 8, label: 'Net Balance', align: rightAlign },
          ].forEach(({ col, label, align }) => {
            const cell = summaryHeaderRow.getCell(col);
            cell.value = label;
            cell.fill = headerFill;
            cell.font = { ...ledgerFont, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.border = groupEndBorder;
            cell.alignment = align;
          });

          const summaryStartRow = summaryHeaderRowIdx + 1;
          sortedChartEntries.forEach((entry, idx) => {
            const r = debtWorksheet.getRow(summaryStartRow + idx);
            const stripeFill = idx % 2 === 1 ? oddGroupFill : undefined;

            const empCell = r.getCell(7);
            empCell.value = entry.name;
            empCell.font = { ...ledgerFont, bold: true, color: { argb: 'FF1F2937' } };
            empCell.alignment = leftAlign;
            empCell.border = borderStyle;
            if (stripeFill) empCell.fill = stripeFill;

            const balCell = r.getCell(8);
            balCell.value = {
              formula: `SUM(E${entry.firstRow}:E${entry.lastRow})`,
              result: entry.netBalance,
            };
            balCell.numFmt = '#,##0.00';
            balCell.font = {
              ...ledgerFont,
              bold: true,
              color: {
                argb: entry.netBalance < 0 ? 'FF0D9488' : entry.netBalance > 0 ? 'FFB91C1C' : 'FF374151',
              },
            };
            balCell.alignment = rightAlign;
            balCell.border = borderStyle;
            if (stripeFill) balCell.fill = stripeFill;
          });

          const summaryEndRow = summaryStartRow + sortedChartEntries.length - 1;
          const chartTopRow1Based = debtRow + 1; // 1 blank spacer row below TOTAL OUTSTANDING DEBT
          const chartRowHeight = Math.max(19, sortedChartEntries.length + 7);
          const chartBottomRowExclusive0Based = chartTopRow1Based - 1 + chartRowHeight;

          // Keep printed pages focused on Ledger + Chart (Columns A..E) without shrinking for G..H
          debtWorksheet.pageSetup.printArea = `A1:E${chartBottomRowExclusive0Based}`;

          chartEmbedOptions = {
            sheetName: debtSheetName,
            headerRow: summaryHeaderRowIdx,
            dataStartRow: summaryStartRow,
            dataEndRow: summaryEndRow,
            nameColLetter: 'G',
            valueColLetter: 'H',
            chartTitle: 'Net Balance by Employee',
            items: sortedChartEntries.map(e => ({ name: e.name, netBalance: e.netBalance })),
            anchor: {
              fromCol: 0,
              fromRow: chartTopRow1Based - 1,
              toCol: 5,
              toRow: chartBottomRowExclusive0Based,
            },
          };

          debtWorksheet.getColumn(6).width = 3;
          debtWorksheet.getColumn(7).width = 20;
          debtWorksheet.getColumn(8).width = 15;
        }

        debtWorksheet.getColumn(1).width = 20;
        debtWorksheet.getColumn(2).width = 30;
        debtWorksheet.getColumn(3).width = 12;
        debtWorksheet.getColumn(4).width = 12;
        debtWorksheet.getColumn(5).width = 14;
      }

      // --- COLUMN WIDTHS ---
      worksheet.getColumn(1).width = includeDebt ? 22 : 25;
      for (let i = 0; i < sortedTravels.length; i++) {
        worksheet.getColumn(i + 2).width = includeDebt ? 10.5 : 12;
      }
      worksheet.getColumn(earningsColIdx).width = includeDebt ? 13.5 : 18;

      if (includeDebt) {
        worksheet.getColumn(debtColIdx).width = 13.5;
        worksheet.getColumn(netPayColIdx).width = 13.5;
      }

      // --- GENERATE BLOB ---
      const rawBuffer = await workbook.xlsx.writeBuffer();
      const finalBuffer = chartEmbedOptions
        ? await embedHorizontalBarChartInXlsx(rawBuffer as ArrayBuffer, chartEmbedOptions)
        : rawBuffer;
      const blob = new Blob([finalBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      const dateStr = new Date().toISOString().split('T')[0];
      anchor.download = includeDebt
        ? `JFarm_Attendance_With_Debt_${dateStr}.xlsx`
        : `JFarm_Attendance_Excel_${dateStr}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);

    } catch (e: any) {
      console.error("Failed to generate Excel", e);
      alert(`Failed to generate Excel: ${e.message || e}`);
    } finally {
      if (includeDebt) {
        setIsGeneratingExcelWithDebt(false);
      } else {
        setIsGeneratingExcel(false);
      }
    }
  };

  const handleAttendanceDownloadExcel = () => exportAttendanceExcel(false);
  const handleAttendanceWithDebtDownloadExcel = () => exportAttendanceExcel(true);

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
    isGeneratingExcel ||
    isGeneratingExcelWithDebt;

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
            id: 'excel-debt',
            label: 'Attendance with Debt',
            description: 'Attendance, debts & payments',
            format: 'XLSX',
            icon: CreditCard,
            loading: isGeneratingExcelWithDebt,
            onClick: handleAttendanceWithDebtDownloadExcel,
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
                        {sugarPriceStats.destAvgs.map(d => (
                          <span key={d.id} className="flex justify-between gap-2 text-[10px]">
                            <span className="truncate max-w-[110px]">{d.name}</span>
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
