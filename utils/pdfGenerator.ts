import jsPDF from 'jspdf';
import { Travel, Group, Employee, Driver, Land } from '../types';

interface ReportData {
    filteredTravels: Travel[];
    groups: Group[];
    employees: Employee[];
    drivers: Driver[];
    lands: Land[];
}

export const generateDriverReportPDF = (data: ReportData, options?: { customTruckingRate?: number; customWageRate?: number }) => {
    const { filteredTravels, groups, employees, lands } = data;
    const doc = new jsPDF();

    // Settings
    const margin = 20;
    const pageWidth = 210;
    const contentWidth = pageWidth - (margin * 2);
    let yPos = 20;

    // Helpers
    const addText = (text: string, x: number, y: number, options?: any) => {
        doc.text(text, x, y, options);
    };

    const checkPageBreak = (heightNeeded: number) => {
        if (yPos + heightNeeded > 280) {
            doc.addPage();
            yPos = 20;
        }
    };

    const drawLine = (y: number, color: [number, number, number] = [200, 200, 200], width = 0.5) => {
        doc.setDrawColor(color[0], color[1], color[2]);
        doc.setLineWidth(width);
        doc.line(margin, y, pageWidth - margin, y);
    };

    // --- HEADER ---
    doc.setFillColor(76, 175, 80); // Sage/Green header
    doc.rect(0, 0, pageWidth, 40, 'F');

    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    addText('JFarm', margin, 20);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(232, 245, 233); // Light sage
    addText('SUGARCANE MANAGEMENT SYSTEM', margin, 26);

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    addText('Expense Report', pageWidth - margin, 20, { align: 'right' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    addText(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - margin, 28, { align: 'right' });

    yPos = 55;

    // 1. Group Data
    const travelsByDriver = filteredTravels.reduce((acc, travel) => {
        const driverId = travel.driver;
        if (!acc[driverId]) acc[driverId] = [];
        acc[driverId].push(travel);
        return acc;
    }, {} as Record<string, Travel[]>);

    const driverIds = Object.keys(travelsByDriver).sort((a, b) => {
        const nameA = employees.find(e => e.id === a)?.name || '';
        const nameB = employees.find(e => e.id === b)?.name || '';
        return nameA.localeCompare(nameB);
    });

    // Globals
    let globalWageTotal = 0;
    let globalTruckingTotal = 0;
    let globalOtherExpensesTotal = 0;
    let globalTipsTotal = 0;
    let globalGrandTotal = 0;

    // 2. Loop Drivers
    driverIds.forEach(driverId => {
        const driverTravels = travelsByDriver[driverId].sort((a, b) => {
            const dateA = new Date(a.date || a.name || '').getTime();
            const dateB = new Date(b.date || b.name || '').getTime();
            return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB);
        });

        const driverObj = employees.find(e => e.id === driverId);
        const driverName = driverObj?.name || 'Unknown Driver';
        const isMac = driverName.toLowerCase().includes('mac');

        let totalTons = 0;
        let totalBags = 0;
        let totalWage = 0;
        let totalTrucking = 0;
        let totalTips = 0;

        const truckingData: any[] = [];
        const tipsData: any[] = [];
        const expenseData: any[] = [];

        // Pre-calculate
        driverTravels.forEach(t => {
            totalTons += (t.tons || 0);
            totalBags += (t.bags || 0);

            const group = groups.find(g => g.id === t.groupId);
            // Use custom wage rate if provided, otherwise fallback to group wage
            const wageRate = options?.customWageRate !== undefined ? options.customWageRate : (group?.wage || 0);
            totalWage += (t.tons || 0) * wageRate;

            if (t.expenses) {
                t.expenses.forEach(e => {
                    if (isMac && e.name.toLowerCase() === 'gas') return;
                    expenseData.push({ name: e.name, amount: e.amount });
                });
            }

            if (isMac) {
                // Use custom trucking rate if provided, otherwise fallback to 150
                const truckingRate = options?.customTruckingRate !== undefined ? options.customTruckingRate : 150;
                const truckingCost = (t.tons || 0) * truckingRate;
                totalTrucking += truckingCost;
                truckingData.push({ tons: t.tons || 0, amount: truckingCost });

                if (t.driverTip && t.driverTip > 0) {
                    totalTips += t.driverTip;
                    const dStr = new Date(t.date || t.name || '').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                    tipsData.push({ date: dStr !== 'Invalid Date' ? dStr : (t.name || '-'), amount: t.driverTip });
                }
            }
        });

        // Group Expenses with Same Name and Amount
        const groupedExpensesMap = new Map<string, { name: string; amount: number; count: number }>();
        expenseData.forEach(item => {
            const key = `${item.name.trim().toLowerCase()}-${item.amount}`;
            if (groupedExpensesMap.has(key)) {
                const entry = groupedExpensesMap.get(key)!;
                entry.count += 1;
            } else {
                groupedExpensesMap.set(key, { name: item.name, amount: item.amount, count: 1 });
            }
        });

        const groupedExpenseData = Array.from(groupedExpensesMap.values()).map(item => ({
            name: item.count > 1 ? `${item.name} * ${item.count}` : item.name,
            amount: item.amount * item.count
        }));

        const totalOtherExpenses = groupedExpenseData.reduce((acc, curr) => acc + curr.amount, 0);
        const overall = totalWage + totalTrucking + totalOtherExpenses + totalTips;

        globalWageTotal += totalWage;
        globalTruckingTotal += totalTrucking;
        globalOtherExpensesTotal += totalOtherExpenses;
        globalTipsTotal += totalTips;
        globalGrandTotal += overall;

        // --- RENDER DRIVER SECTION ---
        checkPageBreak(60);

        // Driver Header
        doc.setTextColor(55, 65, 81); // Charcoal
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`${driverName} (${driverObj?.type || 'Driver'})`, margin, yPos);

        // Summary Line for Driver
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text(`${driverTravels.length} Trips  •  Total Tons: ${totalTons.toFixed(2)}  •  Total Bags: ${totalBags.toFixed(2)}`, margin, yPos + 6);

        yPos += 12;
        drawLine(yPos, [200, 200, 200], 0.2);
        yPos += 8;

        // SECTION 1: TRAVELS
        checkPageBreak(driverTravels.length * 6 + 20);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text('TRAVELS', margin, yPos);
        yPos += 6;

        doc.setFont('courier', 'normal');
        doc.setTextColor(70, 70, 70);
        driverTravels.forEach(t => {
            const dateStr = new Date(t.date || t.name || '').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            // Date left, details center-ish, tons/bags right
            doc.text(dateStr !== 'Invalid Date' ? dateStr : (t.name || '-'), margin + 5, yPos);
            const landName = lands.find(l => l.id === t.land)?.name || t.land;
            doc.text(`${landName}`, margin + 35, yPos);
            doc.text(`${t.tons.toFixed(2)}`, margin + 80, yPos);
            doc.text(`${filteredTravels.find(x => x.id === t.id)?.bags?.toFixed(2) || '0.00'}`, margin + 100, yPos);
            yPos += 5;
        });

        // Totals
        doc.setDrawColor(200, 200, 200);
        doc.line(margin + 80, yPos, margin + 120, yPos);
        yPos += 5;
        doc.setFont('helvetica', 'bold');
        doc.text(`${totalTons.toFixed(2)}tons`, margin + 80, yPos);
        doc.text(`${totalBags.toFixed(2)}bags`, margin + 100, yPos);

        yPos += 10;

        // SECTION 2: WAGE COMPUTATION
        checkPageBreak(driverTravels.length * 6 + 20);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text('WAGE COMPUTATION', margin, yPos);
        yPos += 6;

        doc.setFont('courier', 'normal'); // Monospace for math alignment
        doc.setTextColor(70, 70, 70);
        driverTravels.forEach(t => {
            const group = groups.find(g => g.id === t.groupId);
            const rate = options?.customWageRate !== undefined ? options.customWageRate : (group?.wage || 0); // Display used rate
            const val = (t.tons || 0) * rate;
            doc.text(`${t.tons.toFixed(2)} x ${rate}`, margin + 5, yPos);
            doc.text(`= ${Math.round(val).toLocaleString()}`, margin + 80, yPos); // Align visually
            yPos += 5;
        });
        // Subtotal Line
        doc.setDrawColor(220, 220, 220);
        doc.line(margin + 80, yPos, margin + 110, yPos);
        yPos += 5;
        doc.setFont('courier', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(`Wage Total = ${Math.round(totalWage).toLocaleString()}`, margin + 5, yPos);
        yPos += 10;

        // SECTION 3: TRUCKING (Mac)
        if (isMac) {
            checkPageBreak(truckingData.length * 6 + 20);
            doc.setFont('helvetica', 'bold');
            doc.text('TRUCKING', margin, yPos);
            yPos += 6;

            const currentTruckingRate = options?.customTruckingRate !== undefined ? options.customTruckingRate : 150;

            doc.setFont('courier', 'normal');
            doc.setTextColor(70, 70, 70);
            truckingData.forEach(td => {
                doc.text(`${td.tons.toFixed(2)} x ${currentTruckingRate}`, margin + 5, yPos);
                doc.text(`= ${Math.round(td.amount).toLocaleString()}`, margin + 80, yPos);
                yPos += 5;
            });
            doc.setDrawColor(220, 220, 220);
            doc.line(margin + 80, yPos, margin + 110, yPos);
            yPos += 5;
            doc.setFont('courier', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(`Trucking Total = ${Math.round(totalTrucking).toLocaleString()}`, margin + 5, yPos);
            yPos += 10;
        }

        // SECTION 4: TIPS (Mac)
        if (isMac && tipsData.length > 0) {
            checkPageBreak(tipsData.length * 6 + 20);
            doc.setFont('helvetica', 'bold');
            doc.text('DRIVER ADVANCE', margin, yPos);
            yPos += 6;

            doc.setFont('courier', 'normal');
            doc.setTextColor(70, 70, 70);
            tipsData.forEach(td => {
                doc.text(`${td.date}`, margin + 5, yPos);
                doc.text(`= ${td.amount.toLocaleString()}`, margin + 80, yPos);
                yPos += 5;
            });
            doc.line(margin + 80, yPos, margin + 110, yPos);
            yPos += 5;
            doc.setFont('courier', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(`Advance Total = ${Math.round(totalTips).toLocaleString()}`, margin + 5, yPos);
            yPos += 10;
        }

        // SECTION 5: OTHER EXPENSES
        if (groupedExpenseData.length > 0) {
            checkPageBreak(groupedExpenseData.length * 6 + 20);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text('OTHER EXPENSES', margin, yPos);
            yPos += 6;

            doc.setFont('courier', 'normal');
            doc.setTextColor(70, 70, 70);
            groupedExpenseData.forEach(e => {
                doc.text(`${e.name}`, margin + 5, yPos);
                doc.text(`= ${e.amount.toLocaleString()}`, margin + 80, yPos);
                yPos += 5;
            });
            doc.line(margin + 80, yPos, margin + 110, yPos);
            yPos += 5;
            doc.setFont('courier', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(`Expenses Total = ${totalOtherExpenses.toLocaleString()}`, margin + 5, yPos);
            yPos += 10;
        }

        // DRIVER GRAND TOTAL
        checkPageBreak(25);
        yPos += 5;
        doc.setFillColor(243, 244, 246); // Light gray bg
        doc.rect(margin, yPos - 8, contentWidth, 16, 'F'); // Highlight box

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text('OVERALL TOTAL', margin + 5, yPos + 2);

        doc.text(`${Math.round(overall).toLocaleString()}`, pageWidth - margin - 5, yPos + 2, { align: 'right' });

        yPos += 20; // Final spacing for next driver
    });

    // --- REPORT SUMMARY PAGE (Optional, or at bottom) ---
    checkPageBreak(80);
    doc.addPage(); // Force a new page for the heavy totals to look clean? Or just spacing. Let's force new page for clarity.
    yPos = 20;

    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('REPORT SUMMARY', margin, yPos);
    yPos += 15;

    doc.setFontSize(12);
    doc.setFont('courier', 'normal');

    const rightAlignX = pageWidth / 2 + 20;

    // Function to add total line
    const addTotalLine = (label: string, value: number, isGrand: boolean = false) => {
        if (value === 0 && !isGrand) return;
        doc.setFont('helvetica', isGrand ? 'bold' : 'normal');
        doc.setFontSize(isGrand ? 16 : 12);
        doc.text(label, margin, yPos);
        doc.text(Math.round(value).toLocaleString(), rightAlignX, yPos, { align: 'right' });
        yPos += isGrand ? 15 : 10;
    };

    addTotalLine('Total Wages', globalWageTotal);
    addTotalLine('Total Trucking', globalTruckingTotal);
    addTotalLine('Total Driver Advance', globalTipsTotal);
    addTotalLine('Total Other Expenses', globalOtherExpensesTotal);

    yPos += 5;
    drawLine(yPos, [0, 0, 0], 0.5);
    yPos += 15;

    addTotalLine('GRAND TOTAL', globalGrandTotal, true);

    // Save
    doc.save(`JFarm_Driver_Expenses_${new Date().toISOString().split('T')[0]}.pdf`);
};
