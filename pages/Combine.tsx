import React, { useState, useRef } from 'react';
import { Upload, FileJson, Loader2, ArrowRight, Merge, Download, FileText } from 'lucide-react';
import { Travel, Employee, Group, Land, Destination } from '../types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// Use the requested template
import { AttendancePrintTemplate } from '../components/summaries/AttendancePrintTemplate';
import { AttendancePrintTemplatePortrait } from '../components/summaries/AttendancePrintTemplatePortrait';
import { useFarmData } from '../context/FarmContext';
import ExcelJS from 'exceljs';

interface SnapshotData {
    version: number;
    type: string;
    travels: Travel[];
    employees: Employee[];
    groups: Group[];
    lands?: Land[];
    destinations?: Destination[];
}

const Combine: React.FC = () => {
    const { lands, destinations } = useFarmData();
    const [file1Data, setFile1Data] = useState<SnapshotData | null>(null);
    const [file2Data, setFile2Data] = useState<SnapshotData | null>(null);
    const [mergedData, setMergedData] = useState<{ travels: Travel[], employees: Employee[], groups: Group[], lands: Land[], destinations: Destination[] } | null>(null);
    const [isMerging, setIsMerging] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isDownloadingPortrait, setIsDownloadingPortrait] = useState(false);
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);

    // Ref for the hidden print container
    const printRef = useRef<HTMLDivElement>(null);
    const printPortraitRef = useRef<HTMLDivElement>(null);

    const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>, setFile: (data: SnapshotData | null) => void) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const json = JSON.parse(e.target?.result as string);
                // Basic validation
                if (json.travels && Array.isArray(json.travels)) {
                    setFile(json);
                } else {
                    alert("Invalid file format: Missing travels data.");
                }
            } catch (err) {
                console.error("Error parsing JSON", err);
                alert("Error parsing JSON file.");
            }
        };
        reader.readAsText(file);
    };

    const handleCombine = () => {
        if (!file1Data || !file2Data) return;
        setIsMerging(true);

        setTimeout(() => {
            // --- SMART MERGE LOGIC ---
            // Helper for aggressive name normalization
            const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

            // 1. Prepare Base Lists (from File 1)
            const mergedGroups = [...(file1Data.groups || [])];
            const mergedEmployees = [...(file1Data.employees || [])];
            // Merge lands from files if available, AND include context lands to ensure maximum coverage.
            const mergedLands = [...(file1Data.lands || []), ...(file2Data.lands || []), ...lands];

            // Dedupe Lands
            const uniqueLandsMap = new Map<string, Land>();
            mergedLands.forEach(l => uniqueLandsMap.set(l.id, l));
            const uniqueLands = Array.from(uniqueLandsMap.values());

            // Merge Destinations
            const mergedDestinations = [...(file1Data.destinations || []), ...(file2Data.destinations || []), ...destinations];
            // Dedupe Destinations
            const uniqueDestinationsMap = new Map<string, Destination>();
            mergedDestinations.forEach(d => uniqueDestinationsMap.set(d.id, d));
            const uniqueDestinations = Array.from(uniqueDestinationsMap.values());

            // Mappings for File 2 IDs -> File 1 IDs (or new IDs)
            const groupMap = new Map<string, string>(); // OldId -> NewId
            const empMap = new Map<string, string>();   // OldId -> NewId

            // 2. Process Employees from File 2 (MOVED UP - Must be done before Groups)
            (file2Data.employees || []).forEach(e2 => {
                const e2Norm = normalize(e2.name);
                // Try to find matching Employee in Base by NAME
                const existingEmp = mergedEmployees.find(e1 => normalize(e1.name) === e2Norm);

                if (existingEmp) {
                    empMap.set(e2.id, existingEmp.id);
                } else {
                    mergedEmployees.push(e2);
                    empMap.set(e2.id, e2.id);
                }
            });

            // 3. Process Groups from File 2
            (file2Data.groups || []).forEach(g2 => {
                const g2Norm = normalize(g2.name);
                // Try to find matching Group in Base by NAME
                const existingGroup = mergedGroups.find(g1 => normalize(g1.name) === g2Norm && g1.wage === g2.wage);

                if (existingGroup) {
                    groupMap.set(g2.id, existingGroup.id);
                    // Note: We might want to merge employee lists here if they differ, but usually groups are static.
                } else {
                    // Create NEW group, but we MUST remap its members!
                    const newGroup = { ...g2 };
                    if (newGroup.employees) {
                        newGroup.employees = newGroup.employees.map(oldEmpId =>
                            empMap.has(oldEmpId) ? empMap.get(oldEmpId)! : oldEmpId
                        );
                    }
                    mergedGroups.push(newGroup);
                    groupMap.set(g2.id, g2.id);
                }
            });

            // 4. Process Travels
            // We need to remap:
            // - t.groupId -> groupMap
            // - t.driver -> empMap
            // - t.attendance -> empMap

            const mappedTravels2 = (file2Data.travels || []).map(t => {
                const newTravel = { ...t };

                // Remap Group
                if (t.groupId && groupMap.has(t.groupId)) {
                    newTravel.groupId = groupMap.get(t.groupId)!;
                }

                // Remap Driver
                if (t.driver && empMap.has(t.driver)) {
                    newTravel.driver = empMap.get(t.driver)!;
                }

                // Remap Attendance
                if (t.attendance) {
                    newTravel.attendance = t.attendance.map(a => ({
                        ...a,
                        employeeId: empMap.has(a.employeeId) ? empMap.get(a.employeeId)! : a.employeeId
                    }));
                }

                return newTravel;
            });

            // Combine Travels
            // We still need to dedupe Travels themselves if they are identical (same ID? same Date/Route?).
            // Dedupe by ID:
            const allTravels = [...file1Data.travels, ...mappedTravels2];
            const uniqueTravelsMap = new Map<string, Travel>();

            allTravels.forEach(t => {
                uniqueTravelsMap.set(t.id, t); // Later overwrites earlier
            });

            const uniqueTravels = Array.from(uniqueTravelsMap.values());

            setMergedData({
                travels: uniqueTravels,
                employees: mergedEmployees,
                groups: mergedGroups,
                lands: uniqueLands,
                destinations: uniqueDestinations
            });
            setIsMerging(false);
        }, 500); // Simulate processing
    };

    const handleDownloadPdf = async () => {
        if (!printRef.current) return;
        setIsDownloading(true);
        try {
            await new Promise(resolve => setTimeout(resolve, 500)); // Wait for render

            const canvas = await html2canvas(printRef.current, {
                scale: 3, // High safe scale
                backgroundColor: '#ffffff',
                useCORS: true,
                logging: false,
                height: printRef.current.scrollHeight,
                windowHeight: printRef.current.scrollHeight,
                onclone: (doc) => {
                    const element = doc.querySelector('[data-print-container="landscape"]') as HTMLElement;
                    if (element) {
                        element.style.visibility = 'visible';
                        element.style.position = 'static';
                        element.style.display = 'block';
                    }
                }
            });

            const imgData = canvas.toDataURL('image/jpeg', 1.0);
            const pdf = new jsPDF('l', 'mm', 'a4');
            const pdfWidth = 297;
            const pdfHeight = 210;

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

            pdf.save(`JFarm_Combined_Attendance_Landscape_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error("Failed to generate combined report", error);
            alert("Failed to generate combined report.");
        } finally {
            setIsDownloading(false);
        }
    };

    const handleDownloadPortraitPdf = async () => {
        if (!printPortraitRef.current) return;
        setIsDownloadingPortrait(true);
        try {
            await new Promise(resolve => setTimeout(resolve, 500)); // Wait for render

            const canvas = await html2canvas(printPortraitRef.current, {
                scale: 3,
                backgroundColor: '#ffffff',
                useCORS: true,
                logging: false,
                // height: printPortraitRef.current.scrollHeight, // Let it calculate naturally
                // windowHeight: printPortraitRef.current.scrollHeight,
                onclone: (doc) => {
                    const element = doc.querySelector('[data-print-container="portrait"]') as HTMLElement;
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

            pdf.save(`JFarm_Combined_Attendance_Portrait_${new Date().toISOString().split('T')[0]}.pdf`);
        } catch (error) {
            console.error("Failed to generate portrait report", error);
            alert("Failed to generate portrait report.");
        } finally {
            setIsDownloadingPortrait(false);
        }
    };

    const handleDownloadExcel = async () => {
        if (!mergedData) return;
        setIsDownloadingExcel(true);
        try {
            const { travels: filteredTravels, employees, groups, lands, destinations } = mergedData;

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

            relevantEmployees.forEach(emp => {
                const row = worksheet.getRow(currentRow);

                // Col 1: Name
                const nameCell = row.getCell(1);
                nameCell.value = emp.name;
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

                    // Pre-calculate TONS_ROW index used in formulas.
                    // TONS_ROW = START_ROW(2) + 1(header) + relevantEmployees.length + 1(spacer) + 1(WAGE ROW) + 1(ADD POT ROW)
                    const TONS_ROW_IDX = START_ROW + relevantEmployees.length + 4;

                    if (isPresent && group && t.tons !== undefined) {
                        const wage = t.wage !== undefined ? t.wage : (group.wage || 0);
                        const addPot = t.additionalPotMoney || 0;

                        const presentStaffCount = t.attendance?.filter(a => {
                            const m = employees.find(e => e.id === a.employeeId);
                            return a.present && m?.type === 'Staff';
                        }).length || 1;

                        // Formula: =ROUND(((TONS_CELL * Wage) + AddPot) / Count, 2)
                        const tonsCellRef = worksheet.getCell(TONS_ROW_IDX, colIdx).address;
                        const count = presentStaffCount;

                        // Simplified parens: (TONS * Wage + AddPot) / Count
                        cell.value = { formula: `ROUND((${tonsCellRef}*${wage}+${addPot})/${count}, 2)` };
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

            addFooterRow('DEST', t => destinations.find(d => d.id === t.destination)?.name || t.destination || '-');
            addFooterRow('LAND', t => lands.find(l => l.id === t.land)?.name || t.land || '-');
            addFooterRow('DRIVER', t => employees.find(e => e.id === t.driver)?.name || '-');
            addFooterRow('TO', t => t.ticketOwner || '-');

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
            anchor.download = `JFarm_Combined_Attendance_Excel_${new Date().toISOString().split('T')[0]}.xlsx`;
            anchor.click();
            window.URL.revokeObjectURL(url);

        } catch (e: any) {
            console.error("Failed to generate combined Excel", e);
            alert(`Failed to generate combined Excel: ${e.message || e}`);
        } finally {
            setIsDownloadingExcel(false);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
            <div>
                <h1 className="text-2xl font-bold text-sage-800 flex items-center gap-2">
                    <Merge className="text-sage-600" />
                    Combine Reports
                </h1>
                <p className="text-sage-500 text-sm">Upload two JSON snapshots to merge them into a single Attendance Report.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center max-w-4xl mx-auto">
                {/* File 1 */}
                <div className={`p-8 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center transition-colors
          ${file1Data ? 'border-sage-500 bg-sage-50' : 'border-sage-200 hover:border-sage-400'}`}>
                    <FileJson size={48} className={file1Data ? 'text-sage-600' : 'text-sage-300'} />
                    <h3 className="mt-4 font-bold text-sage-700">{file1Data ? 'Snapshot 1 Loaded' : 'Upload First Snapshot'}</h3>
                    <p className="text-xs text-sage-400 mt-1 mb-4">{file1Data ? `${file1Data.travels.length} travels found` : 'Select a JSON file'}</p>

                    <input
                        type="file"
                        accept=".json"
                        onChange={(e) => handleFileUpload(e, setFile1Data)}
                        className="block w-full text-sm text-sage-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-sage-100 file:text-sage-700
              hover:file:bg-sage-200
              cursor-pointer"
                    />
                </div>

                {/* File 2 */}
                <div className={`p-8 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center transition-colors
          ${file2Data ? 'border-sage-500 bg-sage-50' : 'border-sage-200 hover:border-sage-400'}`}>
                    <FileJson size={48} className={file2Data ? 'text-sage-600' : 'text-sage-300'} />
                    <h3 className="mt-4 font-bold text-sage-700">{file2Data ? 'Snapshot 2 Loaded' : 'Upload Second Snapshot'}</h3>
                    <p className="text-xs text-sage-400 mt-1 mb-4">{file2Data ? `${file2Data.travels.length} travels found` : 'Select a JSON file'}</p>

                    <input
                        type="file"
                        accept=".json"
                        onChange={(e) => handleFileUpload(e, setFile2Data)}
                        className="block w-full text-sm text-sage-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-sage-100 file:text-sage-700
              hover:file:bg-sage-200
              cursor-pointer"
                    />
                </div>
            </div>

            <div className="flex justify-center">
                <button
                    onClick={handleCombine}
                    disabled={!file1Data || !file2Data || isMerging}
                    className="flex items-center gap-2 px-8 py-3 bg-sage-700 text-white rounded-xl font-bold shadow-lg hover:bg-sage-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 active:scale-95"
                >
                    {isMerging ? <Loader2 className="animate-spin" /> : <Merge />}
                    Merge & Generate Preview
                </button>
            </div>

            {mergedData && (
                <div className="mt-12 border-t border-sage-200 pt-8 animate-in fade-in slide-in-from-bottom-8">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-xl font-bold text-sage-800">Preview</h2>
                        <div className="flex gap-2">
                            <button
                                onClick={handleDownloadPdf}
                                disabled={isDownloading}
                                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-bold transition-colors shadow-sm"
                            >
                                {isDownloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                                Download Landscape
                            </button>
                            <button
                                onClick={handleDownloadPortraitPdf}
                                disabled={isDownloadingPortrait}
                                className="flex items-center gap-2 px-4 py-2 bg-sage-700 text-white rounded-lg hover:bg-sage-800 font-bold transition-colors shadow-sm"
                            >
                                {isDownloadingPortrait ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                                Download Portrait
                            </button>
                            <button
                                onClick={handleDownloadExcel}
                                disabled={isDownloadingExcel}
                                className="flex items-center gap-2 px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-800 font-bold transition-colors shadow-sm"
                            >
                                {isDownloadingExcel ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />}
                                Download Excel
                            </button>
                        </div>
                    </div>

                    {/* Preview Container - Scaled Down using zoom to fix layout size */}
                    {/* zoom: 0.70 creates a nice fit without the ghost layout space of transform: scale */}
                    <div className="bg-sage-100 p-4 rounded-xl overflow-auto border border-sage-200 shadow-inner flex justify-center">
                        <div style={{ zoom: 0.65 }} className="origin-top shadow-lg">
                            <AttendancePrintTemplate
                                filteredTravels={mergedData.travels}
                                employees={mergedData.employees}
                                groups={mergedData.groups}
                            />
                        </div>
                    </div>

                    {/* Print Container - Hidden, Fixed, Unscaled. REF THIS! */}
                    {/* This div is effectively invisible but exist in DOM for html2canvas */}
                    <div className="fixed top-0 left-0 -z-50" style={{ opacity: 0, pointerEvents: 'none' }}>
                        <div ref={printRef} data-print-container="landscape" className="bg-white">
                            {/* Ensure bg-white is on the container so transparent backgrounds don't happen */}
                            <AttendancePrintTemplate
                                filteredTravels={mergedData.travels}
                                employees={mergedData.employees}
                                groups={mergedData.groups}
                            />
                        </div>
                    </div>

                    <div className="fixed top-0 left-0 -z-50" style={{ opacity: 0, pointerEvents: 'none' }}>
                        <div ref={printPortraitRef} data-print-container="portrait" className="bg-white">
                            <AttendancePrintTemplatePortrait
                                filteredTravels={mergedData.travels}
                                employees={mergedData.employees}
                                groups={mergedData.groups}
                                lands={mergedData.lands}
                                destinations={mergedData.destinations}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Combine;
