import React, { useState, useMemo, useRef } from 'react';
import {
  Download, Users, Layers, Map,
  Calendar, Filter, Loader2, CreditCard, DollarSign, FileJson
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
import { AttendancePrintTemplateVertical } from '../components/summaries/AttendancePrintTemplateVertical';
import { generateDriverReportPDF } from '../utils/pdfGenerator';

// --- TYPES ---
type TabType = 'employee' | 'group' | 'land';

const Summaries: React.FC = () => {
  const {
    employees, groups, travels, lands, plates, destinations, drivers, debts, isLoading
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
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // Filters
  const [selectedTravelIds, setSelectedTravelIds] = useState<string[]>([]); // Empty = All Selected
  const [selectedLandId, setSelectedLandId] = useState<string>('all');

  // Additional Filters for Land Tab
  const [selectedDestId, setSelectedDestId] = useState<string>('all');
  const [selectedDriverId, setSelectedDriverId] = useState<string>('all');
  const [selectedTicketOwner, setSelectedTicketOwner] = useState<string>('all');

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
        if (selectedLandId !== 'all' && t.land !== selectedLandId) return false;

        // New Filters for Land Tab
        if (selectedDestId !== 'all' && t.destination !== selectedDestId) return false;
        if (selectedDriverId !== 'all' && t.driver !== selectedDriverId) return false;
        if (selectedTicketOwner !== 'all' && t.ticketOwner !== selectedTicketOwner) return false;
      }
      return true;
    });
  }, [travels, selectedTravelIds, selectedLandId, selectedDestId, selectedDriverId, selectedTicketOwner, activeTab]);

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
    return travelsWithFinancials
      .filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()))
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
  }, [travelsWithFinancials, searchQuery]);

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
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        height: attendancePrintVerticalRef.current.scrollHeight,
        windowHeight: attendancePrintVerticalRef.current.scrollHeight
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('l', 'mm', 'a4'); // Landscape for "Vertical" (Wide list of dates)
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

      pdf.save(`JFarm_Attendance_Vertical_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("Failed to generate attendance report", error);
      alert("Failed to generate attendance report.");
    } finally {
      setIsGeneratingAttendanceReportV(false);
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
        groups: groups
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
    if (!landPrintRef.current) return;
    setIsGeneratingLandReport(true);
    try {
      // 1. Reset any previous spacers/margins
      const elements = Array.from(landPrintRef.current.querySelectorAll('.break-inside-avoid')) as HTMLElement[];
      elements.forEach(el => el.style.marginTop = '0px');

      // 2. Calculate Spacers for A4 Pagination
      // A4 Size at 96 DPI (approximate web standard)
      // Width: 794px, Height: 1123px
      const PAGE_HEIGHT = 1080; // Slightly less than 1123 to be safe
      let currentHeight = 0;

      // Add header height
      const header = landPrintRef.current.querySelector('.print-header') as HTMLElement;
      if (header) currentHeight += header.offsetHeight;

      // Add container padding if any (px-8 pb-10 = 32px top + 40px bottom roughly, but we care about vertical flow)
      // The container has `space-y-8` (2rem = 32px) between elements.
      // We need to account for this gap in our calculation.
      const GAP = 32;

      elements.forEach((el, index) => {
        const elHeight = el.offsetHeight;
        const siblingGap = index > 0 ? GAP : 0;

        // Calculate potential position including the sibling gap
        const potentialStart = currentHeight + siblingGap;
        const potentialEnd = potentialStart + elHeight;

        const startPage = Math.floor(potentialStart / PAGE_HEIGHT);
        const endPage = Math.floor(potentialEnd / PAGE_HEIGHT);

        if (endPage > startPage) {
          // Only push if the element is smaller than a page.
          if (elHeight < PAGE_HEIGHT) {
            const spaceNeeded = (startPage + 1) * PAGE_HEIGHT - currentHeight;
            el.style.marginTop = `${spaceNeeded}px`;
            currentHeight += spaceNeeded + elHeight;
          } else {
            // Let it break naturally, restore gap
            if (index > 0) el.style.marginTop = `${GAP}px`;
            currentHeight += siblingGap + elHeight;
          }
        } else {
          // Fits on page, restore gap
          if (index > 0) el.style.marginTop = `${GAP}px`;
          currentHeight += siblingGap + elHeight;
        }
      });

      await new Promise(resolve => setTimeout(resolve, 500)); // Wait for layout updates

      // 3. Capture Canvas
      const canvas = await html2canvas(landPrintRef.current, {
        scale: 2, // High res for print
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        height: landPrintRef.current.scrollHeight,
        windowHeight: landPrintRef.current.scrollHeight
      });

      // 4. Generate PDF
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = 210; // A4 width in mm
      const pdfHeight = 297; // A4 height in mm

      // Calculate dimensions in PDF
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      // Add subsequent pages
      while (heightLeft > 0) {
        position = heightLeft - imgHeight; // Negative position to show lower parts of image
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      pdf.save(`JFarm_Land_Summary_${new Date().toISOString().split('T')[0]}.pdf`);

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



  return (
    <div className="space-y-6 min-h-screen pb-20 relative">
      {/* Header and Tabs */}
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold text-sage-800">Global Summary</h1>
          <p className="text-sage-500 text-sm">Comprehensive view of operations and finances.</p>
        </div>
        <div className="overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0">
          <div className="bg-white p-1.5 rounded-xl border border-sage-100 shadow-sm inline-flex w-full md:w-auto min-w-max">
            {[{ id: 'employee', label: 'Employee Summary', icon: Users }, { id: 'group', label: 'Group Summary', icon: Layers }, { id: 'land', label: 'Land Summary', icon: Map }].map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id as TabType); setSearchQuery(''); setCurrentPage(1); }}
                className={`flex-1 md:flex-none px-6 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-all whitespace-nowrap
                    ${activeTab === tab.id ? 'bg-sage-600 text-white shadow-md' : 'text-sage-500 hover:bg-sage-50 hover:text-sage-700'}
                  `}
              >
                <tab.icon size={16} /> {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center h-64 text-sage-400">
          <Loader2 size={40} className="animate-spin mb-4" />
          <p>Loading data...</p>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="bg-white p-4 rounded-xl border border-sage-100 shadow-sm flex flex-col lg:flex-row gap-4 justify-between z-10 relative">
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 w-full lg:w-auto items-center">
              <div className="flex items-center gap-2 text-sage-400 mb-1 sm:mb-0 mr-2 font-medium text-sm">
                <Filter size={16} /> Filters:
              </div>

              {/* 1. Group/Travel Filter (Available for All Tabs) */}
              <GroupTravelFilter
                label="Travel"
                groups={groups}
                travels={travels}
                selectedTravelIds={selectedTravelIds}
                onChange={setSelectedTravelIds}
              />

              {/* 2. Land-Specific Filters */}
              {activeTab === 'land' && (
                <>
                  <select
                    value={selectedLandId}
                    onChange={(e) => setSelectedLandId(e.target.value)}
                    className="px-2 py-1 bg-sage-50 border border-sage-200 rounded-lg text-xs font-medium focus:outline-none min-w-[120px]"
                  >
                    <option value="all">All Lands</option>
                    {lands.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>

                  <select
                    value={selectedDestId}
                    onChange={(e) => setSelectedDestId(e.target.value)}
                    className="px-2 py-1 bg-sage-50 border border-sage-200 rounded-lg text-xs font-medium focus:outline-none min-w-[120px]"
                  >
                    <option value="all">All Destinations</option>
                    {destinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>

                  <select
                    value={selectedDriverId}
                    onChange={(e) => setSelectedDriverId(e.target.value)}
                    className="px-2 py-1 bg-sage-50 border border-sage-200 rounded-lg text-xs font-medium focus:outline-none min-w-[120px]"
                  >
                    <option value="all">All Drivers</option>
                    {drivers.map(d => {
                      const emp = employees.find(e => e.id === d.employeeId);
                      return <option key={d.id} value={d.employeeId}>{emp?.name || 'Unknown'}</option>;
                    })}
                  </select>

                  <select
                    value={selectedTicketOwner}
                    onChange={(e) => setSelectedTicketOwner(e.target.value)}
                    className="px-2 py-1 bg-sage-50 border border-sage-200 rounded-lg text-xs font-medium focus:outline-none min-w-[120px]"
                  >
                    <option value="all">All Owners</option>
                    {ticketOwners.map(owner => (
                      <option key={owner} value={owner}>{owner}</option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <div className="flex gap-2 lg:ml-auto w-full sm:w-auto">
              {activeTab === 'land' && (
                <button
                  onClick={handleLandDownload}
                  disabled={isGeneratingLandReport}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                >
                  {isGeneratingLandReport ? <Loader2 size={16} className="animate-spin" /> : <Map size={16} />}
                  <span className="sm:hidden lg:inline">Land Report</span>
                </button>
              )}

              {activeTab === 'land' && (
                <button
                  onClick={handleDriverDownload}
                  disabled={isGeneratingDriverReport}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                >
                  {isGeneratingDriverReport ? <Loader2 size={16} className="animate-spin" /> : <DollarSign size={16} />}
                  <span className="sm:hidden lg:inline">Report</span>
                </button>
              )}

              {activeTab === 'employee' && (
                <>
                  <button
                    onClick={handleAttendanceDownloadHorizontal}
                    disabled={isGeneratingAttendanceReportH}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {isGeneratingAttendanceReportH ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
                    <span className="sm:hidden lg:inline">Attendance (H)</span>
                  </button>
                  <button
                    onClick={handleAttendanceDownloadVertical}
                    disabled={isGeneratingAttendanceReportV}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {isGeneratingAttendanceReportV ? <Loader2 size={16} className="animate-spin" /> : <Calendar size={16} />}
                    <span className="sm:hidden lg:inline">Attendance (V)</span>
                  </button>
                  <button
                    onClick={handleEmployeeJsonDownload}
                    disabled={isGeneratingJson}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-sage-700 hover:bg-sage-800 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
                  >
                    {isGeneratingJson ? <Loader2 size={16} className="animate-spin" /> : <FileJson size={16} />}
                    <span className="sm:hidden lg:inline">JSON</span>
                  </button>
                </>
              )}

              <button onClick={handleDownload} disabled={isGeneratingReport} className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-bold shadow-sm transition-colors disabled:opacity-50">
                {isGeneratingReport ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                <span className="sm:hidden lg:inline">Summary</span>
              </button>
            </div>
          </div>

          {/* CONTENT */}
          {activeTab === 'employee' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <SummaryCard label="Total Trips" value={filteredTravels.length} colorClass="bg-blue-50 border-blue-100 text-blue-700" icon={Calendar} />
                <SummaryCard label="Total Wages Paid" value={formatCurrency(empAggregates.totalWages)} colorClass="bg-green-50 border-green-100 text-green-700" icon={DollarSign} />
                <SummaryCard label="Unpaid Debt" value={formatCurrency(empAggregates.totalDebts)} colorClass="bg-amber-50 border-amber-100 text-amber-700" icon={CreditCard} />
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-sage-100 overflow-hidden">
                {(() => {
                  const { currentItems, totalPages, indexOfFirstItem, indexOfLastItem } = getPaginatedData(employeeSummaryData);
                  return (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[600px]">
                          <thead className="bg-sage-50 text-sage-700 text-xs uppercase font-bold tracking-wider border-b border-sage-200">
                            <tr>
                              <th className="px-6 py-4 text-center">Days Worked</th>
                              <th className="px-6 py-4 text-right">Employee</th>
                              <th className="px-6 py-4 text-left">Total Earnings</th>
                              <th className="px-6 py-4 text-right text-red-600">Unpaid Debt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-sage-100">
                            {currentItems.map(emp => (
                              <tr
                                key={emp.id}
                                onClick={() => handleEmployeeClick(employees.find(e => e.id === emp.id) as Employee)}
                                className="hover:bg-sage-50 transition-colors cursor-pointer"
                              >
                                <td className="px-6 py-4 text-center">
                                  <span className="bg-blue-50 text-blue-700 px-2.5 py-1 rounded-lg font-bold text-xs whitespace-nowrap">
                                    {emp.daysWorked} Present
                                  </span>
                                  <span className="mx-1">-</span>
                                  <span className="bg-red-50 text-red-700 px-2.5 py-1 rounded-lg font-bold text-xs whitespace-nowrap">
                                    {emp.daysAbsent} Absent
                                  </span>
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="font-bold text-sage-800">{emp.name}</div>
                                </td>
                                <td className="px-6 py-4 text-left font-mono font-bold text-green-700">{formatCurrency(emp.totalWage)}</td>
                                <td className="px-6 py-4 text-right font-mono font-bold text-red-500">{emp.unpaidDebt > 0 ? formatCurrency(emp.unpaidDebt) : '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div >
                      <PaginationControls
                        totalItems={employeeSummaryData.length}
                        totalPages={totalPages}
                        indexOfFirstItem={indexOfFirstItem}
                        indexOfLastItem={indexOfLastItem}
                        currentPage={currentPage}
                        setCurrentPage={setCurrentPage}
                      />
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {(activeTab === 'group' || activeTab === 'land') && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                <SummaryCard label="Trips" value={travelAggregates.count} colorClass="bg-blue-50 border-blue-100 text-blue-700" />
                <SummaryCard label="Tons - Bags" value={`${travelAggregates.tons.toFixed(2)}➝${travelAggregates.bags.toFixed(2)}`} colorClass="bg-yellow-50 border-yellow-100 text-yellow-700" />
                <SummaryCard label="Molasses" value={travelAggregates.molasses.toFixed(2)} colorClass="bg-orange-50 border-orange-100 text-orange-700" />
                <SummaryCard label="Income" value={formatCurrency(travelAggregates.income)} colorClass="bg-indigo-50 border-indigo-100 text-indigo-700" />
                <SummaryCard label="Expenses" value={formatCurrency(travelAggregates.expenses)} colorClass="bg-red-50 border-red-100 text-red-700" />
                <SummaryCard label="Gain/Loss (tons - bags) * sugar price" value={formatCurrency(travelAggregates.totalGainLoss)} colorClass={travelAggregates.totalGainLoss >= 0 ? 'bg-green-50 border-green-100 text-green-700' : 'bg-red-50 border-red-100 text-red-700'} />
                <SummaryCard label="Net" value={formatCurrency(travelAggregates.net)} colorClass={travelAggregates.net >= 0 ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-rose-50 border-rose-100 text-rose-700'} />
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-sage-100 overflow-hidden">
                {(() => {
                  const { currentItems, totalPages, indexOfFirstItem, indexOfLastItem } = getPaginatedData(travelSummaryData);
                  return (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[800px]">
                          <thead className="bg-sage-50 text-sage-700 text-xs uppercase font-bold tracking-wider border-b border-sage-200">
                            <tr>
                              {activeTab === 'land' && <th className="px-6 py-4">Land</th>}
                              <th className="px-6 py-4">Travel</th>
                              <th className="px-6 py-4">Route</th>
                              <th className="px-6 py-4">Driver</th>
                              <th className="px-6 py-4 text-right">Ton-Bag</th>
                              <th className="px-6 py-4 text-right">Mol</th>
                              <th className="px-6 py-4 text-right text-indigo-600">Income</th>
                              <th className="px-6 py-4 text-right text-red-500">Exp</th>
                              <th className="px-6 py-4 text-right">Net</th>
                              <th className="px-6 py-4 text-right">Gain/Loss</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-sage-100">
                            {currentItems.map(travel => (
                              <tr
                                key={travel.id}
                                onClick={() => handleTravelClick(travel)}
                                className="hover:bg-sage-50 transition-colors cursor-pointer"
                              >
                                {activeTab === 'land' && <td className="px-6 py-4 text-xs text-sage-600">{getLandName(travel.land)}</td>}
                                <td className="px-6 py-4 text-xs text-sage-600">
                                  <div>{travel.name} ➝ {travel.ticket}</div>
                                  {travel.ticketOwner && <div className="text-[10px] text-sage-400">Owner: {travel.ticketOwner}</div>}
                                </td>
                                <td className="px-6 py-4 text-xs text-sage-600">{getPlateName(travel.plateNumber)} ➝ {getDestName(travel.destination)}</td>
                                <td className="px-6 py-4 text-xs text-sage-700">{getEmployeeName(travel.driver)}</td>
                                <td className="px-6 py-4 text-right text-xs text-sage-700">
                                  {travel.tons.toFixed(2)} ➝ <span className={`font-bold ${getBagsColor(travel.tons, travel.bags)}`}>{travel.bags.toFixed(2)}</span>
                                </td>
                                <td className="px-6 py-4 text-right text-xs text-sage-700">
                                  {travel.molasses ? travel.molasses.toFixed(2) : '-'}
                                </td>
                                <td className="px-6 py-4 text-right font-mono text-indigo-600 text-xs">{formatCurrency(travel.totalIncome)}</td>
                                <td className="px-6 py-4 text-right font-mono text-red-500 text-xs">{formatCurrency(travel.totalExpenses)}</td>
                                <td className={`px-6 py-4 text-right font-mono text-xs ${travel.netIncome >= 0 ? 'text-sage-700' : 'text-rose-600'}`}>{formatCurrency(Math.abs(travel.netIncome))}</td>
                                <td className="px-6 py-4 text-right font-mono text-xs">
                                  {(() => {
                                    const diff = (travel.bags || 0) - (travel.tons || 0);
                                    const value = diff * (travel.sugarcane_price || 0);
                                    if (value === 0) return <span className="text-sage-400">-</span>;
                                    return (
                                      <span className={value > 0 ? 'text-green-600' : 'text-red-600'}>
                                        {formatCurrency(Math.abs(value))}
                                      </span>
                                    );
                                  })()}
                                </td>
                              </tr>
                            ))}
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
                      />
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </>
      )
      }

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
          getEmployeeName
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
      <LandPrintTemplate
        ref={landPrintRef}
        lands={lands}
        filteredTravels={travelsWithFinancials}
        selectedLandId={selectedLandId}
        helpers={{
          formatCurrency,
          getPlateName,
          getDestName
        }}
      />

      {/* ATTENDANCE PRINT TEMPLATES */}
      <div className="absolute top-0 left-0 -z-50 opacity-0 overflow-hidden w-0 h-0">
        <AttendancePrintTemplateHorizontal
          ref={attendancePrintHorizontalRef}
          filteredTravels={filteredTravels}
          employees={employees}
          groups={groups}
        />
        <AttendancePrintTemplateVertical
          ref={attendancePrintVerticalRef}
          filteredTravels={filteredTravels}
          employees={employees}
          groups={groups}
        />
      </div>


    </div >
  );
};

export default Summaries;
