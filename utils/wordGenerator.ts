import { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, AlignmentType, BorderStyle, HeadingLevel, ShadingType, VerticalAlign, Footer, PageNumber } from "docx";
import { saveAs } from "file-saver";
import { Land } from "../types";

interface GenerateLandWordReportProps {
    lands: Land[];
    filteredTravels: any[];
    helpers: {
        formatCurrency: (amount: number) => string;
        getPlateName: (id: string) => string;
        getDestName: (id: string) => string;
    };
}

const COL_WIDTHS = [
    1200, // Date
    2500, // Route 
    1300, // Tons -> Bags
    1000, // Molasses
    1300, // Income
    1300, // Expenses
    1400, // Net Income
];

export const generateLandInsights = (travels: any[], landName: string, formatCurrency: (n: number) => string, getPlateName: (id: string) => string): Table => {
    const totals = travels.reduce((acc, t) => ({
        income: acc.income + (t.totalIncome || 0),
        expense: acc.expense + (t.totalExpenses || 0),
        tons: acc.tons + (t.tons || 0),
        net: acc.net + (t.netIncome || 0),
        count: acc.count + 1
    }), { income: 0, expense: 0, tons: 0, net: 0, count: 0 });

    const profitMargin = totals.income > 0 ? (totals.net / totals.income) * 100 : 0;

    // Insight 1: Profitability
    let profitText = "";
    let profitColor = "2D3748";
    if (profitMargin > 50) {
        profitText = `Financial Health Assessment: S-Tier Performance. This land is operating at a high efficiency ratio (${profitMargin.toFixed(1)}% margin). Recommendation: Maintain current operational protocols.`;
        profitColor = "2F855A"; // Green
    } else if (profitMargin > 20) {
        profitText = `Financial Health Assessment: Stable. Profit margins are healthy (${profitMargin.toFixed(1)}%), though optimization of variable costs could yield higher returns.`;
        profitColor = "2B6CB0"; // Blue
    } else {
        profitText = `Financial Warning: Operational costs are significantly eroding profit margins (Current Margin: ${profitMargin.toFixed(1)}%). Immediate review of expense allocation to improving net yield is recommended.`;
        profitColor = "C53030"; // Red
    }

    // Insight 2: Production Efficiency (Segmented by Truck Type)
    // We assume presence of "6" in name implies 6-wheeler (Light), otherwise Standard/Heavy (10-wheeler)
    const heavyThreshold = 15;
    const lightThreshold = 8; // Conservative 6-wheeler target

    const buckets = travels.reduce((acc: any, t: any) => {
        const plateName = getPlateName(t.plateNumber).toLowerCase();
        const type = plateName.includes("6") ? 'light' : 'heavy';

        acc[type].tons += (t.tons || 0);
        acc[type].count += 1;
        return acc;
    }, { light: { tons: 0, count: 0 }, heavy: { tons: 0, count: 0 } });

    const prodParagraphs: Paragraph[] = [];

    // Analyze Heavy (Default/10-Wheeler)
    if (buckets.heavy.count > 0) {
        const heavyAvg = buckets.heavy.tons / buckets.heavy.count;
        if (heavyAvg < heavyThreshold) {
            prodParagraphs.push(new Paragraph({
                bullet: { level: 0 },
                spacing: { before: 50, after: 50 },
                children: [new TextRun({ text: `Efficiency Audit (Heavy Logistics): Avg yield ${heavyAvg.toFixed(2)}t is below target (${heavyThreshold}t). Investigate loading efficiency.`, font: "Segoe UI", size: 20 })]
            }));
        } else {
            prodParagraphs.push(new Paragraph({
                bullet: { level: 0 },
                spacing: { before: 50, after: 50 },
                children: [new TextRun({ text: `Efficiency Audit (Heavy Logistics): Optimal yield verified (${heavyAvg.toFixed(2)}t avg).`, font: "Segoe UI", size: 20 })]
            }));
        }
    }

    // Analyze Light (6-Wheeler)
    if (buckets.light.count > 0) {
        const lightAvg = buckets.light.tons / buckets.light.count;
        if (lightAvg < lightThreshold) {
            prodParagraphs.push(new Paragraph({
                bullet: { level: 0 },
                spacing: { before: 50, after: 50 },
                children: [new TextRun({ text: `Efficiency Audit (6-Wheeler): Avg yield ${lightAvg.toFixed(2)}t is below target (${lightThreshold}t). Check unit utilization.`, font: "Segoe UI", size: 20 })]
            }));
        } else {
            prodParagraphs.push(new Paragraph({
                bullet: { level: 0 },
                spacing: { before: 50, after: 50 },
                children: [new TextRun({ text: `Efficiency Audit (6-Wheeler): Optimal yield verified (${lightAvg.toFixed(2)}t avg).`, font: "Segoe UI", size: 20 })]
            }));
        }
    }

    // Fallback if no specific data mapped (unlikely)
    if (prodParagraphs.length === 0) {
        prodParagraphs.push(new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: "Efficiency Audit: Insufficient data for logistics analysis.", font: "Segoe UI", size: 20 })]
        }));
    }

    // Insight 3: Cost Analysis
    const expenseBreakdown = travels.reduce((acc: any, t: any) => {
        if (t.expenses) {
            t.expenses.forEach((e: any) => {
                const name = e.name || "Miscellaneous";
                acc[name] = (acc[name] || 0) + e.amount;
            });
        }
        // Also account for standard deductions if not explicit expenses
        // (Just analyzing explicit extra expenses for now as per schema)
        return acc;
    }, {});

    // Find top expense
    let topExpenseName = "None";
    let topExpenseAmount = 0;
    Object.entries(expenseBreakdown).forEach(([name, amount]: [string, any]) => {
        if (amount > topExpenseAmount) {
            topExpenseAmount = amount;
            topExpenseName = name;
        }
    });

    let costText = "";
    if (topExpenseAmount > 0) {
        const percent = totals.expense > 0 ? (topExpenseAmount / totals.expense) * 100 : 0;
        costText = `Cost Structure Analysis: The primary non-standard expenditure is '${topExpenseName}' (${percent.toFixed(0)}% of tracked expenses). Recommendation: Review vendor contracts or usage protocols for this item.`;
    } else {
        costText = `Cost Structure Analysis: No significant variable expenses recorded. Expense management is optimal.`;
    }

    // Insight 4: Scalability
    let scaleText = "";
    if (profitMargin > 40 && totals.count > 5) {
        scaleText = `Scalability Forecast: Prime candidate for expansion. High margins and consistent volume suggest that reinvestment in adjacent acreage or machinery upgrades will yield positive ROI.`;
    } else if (profitMargin > 40 && totals.count <= 5) {
        scaleText = `Scalability Forecast: High Potential. Margins are excellent but sample size is low. Recommendation: Increase production frequency to maximize land utility before further asset acquisition.`;
    } else if (profitMargin > 15) {
        scaleText = `Scalability Forecast: Steady Growth. Focus on incremental efficiency improvements (reducing '${topExpenseName}' costs) to boost margins before aggressive expansion.`;
    } else {
        scaleText = `Scalability Forecast: Consolidation Phase. Current performance does not support expansion. Focus on cost-cutting and yield optimization to restore core profitability.`;
    }


    // Card Content
    return new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
            // Header Row
            new TableRow({
                children: [
                    new TableCell({
                        children: [
                            new Paragraph({
                                text: `ACCOUNTANT'S EXECUTIVE SUMMARY - ${landName.toUpperCase()}`,
                                alignment: AlignmentType.LEFT,
                                run: { color: "FFFFFF", bold: true, font: "Segoe UI", size: 24 }
                            })
                        ],
                        shading: { fill: "2D3748", type: ShadingType.CLEAR, color: "auto" }, // Dark Slate
                        margins: { top: 100, bottom: 100, left: 200, right: 200 },
                        borders: {
                            top: { style: BorderStyle.SINGLE, size: 2, color: "2D3748" },
                            left: { style: BorderStyle.SINGLE, size: 2, color: "2D3748" },
                            right: { style: BorderStyle.SINGLE, size: 2, color: "2D3748" },
                            bottom: { style: BorderStyle.NIL }
                        }
                    })
                ]
            }),
            // Content Row
            new TableRow({
                children: [
                    new TableCell({
                        children: [
                            new Paragraph({
                                bullet: { level: 0 },
                                spacing: { before: 100, after: 100 },
                                children: [new TextRun({ text: profitText, font: "Segoe UI", size: 20, color: profitColor, bold: true })]
                            }),
                            ...prodParagraphs,
                            new Paragraph({
                                bullet: { level: 0 },
                                spacing: { before: 100, after: 100 },
                                children: [new TextRun({ text: costText, font: "Segoe UI", size: 20 })]
                            }),
                            new Paragraph({
                                bullet: { level: 0 },
                                spacing: { before: 100, after: 100 },
                                children: [new TextRun({ text: scaleText, font: "Segoe UI", size: 20, bold: true, color: "4A5568" })]
                            }),
                            new Paragraph({
                                text: `Fiscal Summary: Gross Revenue ${formatCurrency(totals.income)} | Total Expenditure ${formatCurrency(totals.expense)} | Net Position ${formatCurrency(totals.net)}`,
                                spacing: { before: 200, after: 100 },
                                alignment: AlignmentType.CENTER,
                                run: { italics: true, color: "718096", font: "Segoe UI", size: 18 }
                            })
                        ],
                        shading: { fill: "F7FAFC", type: ShadingType.CLEAR, color: "auto" }, // Very Light Gray
                        margins: { top: 200, bottom: 200, left: 200, right: 200 },
                        borders: {
                            top: { style: BorderStyle.NIL },
                            left: { style: BorderStyle.SINGLE, size: 2, color: "2D3748" },
                            right: { style: BorderStyle.SINGLE, size: 2, color: "2D3748" },
                            bottom: { style: BorderStyle.SINGLE, size: 2, color: "2D3748" }
                        }
                    })
                ]
            })
        ],
        margins: {
            top: 400, // Space before card
            bottom: 400, // Space after card
        }
    });
};

export const generateLandWordReport = async ({
    lands,
    filteredTravels,
    helpers
}: GenerateLandWordReportProps) => {
    const { formatCurrency, getPlateName, getDestName } = helpers;

    // 1. Get Relevant Lands
    const activeLandIds = new Set(filteredTravels.map((t) => t.land));
    const landsToPrint = lands.filter((l) => activeLandIds.has(l.id));

    // Sort Lands A-Z
    landsToPrint.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    const children: (Paragraph | Table)[] = [];

    // Global Report Title
    children.push(
        new Paragraph({
            text: "LAND TRAVEL REPORT",
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: {
                after: 600,
                before: 200
            },
            run: {
                font: "Segoe UI",
                size: 32,
                bold: true,
                color: "1A202C"
            }
        })
    );

    // Current Date Subtitle
    // children.push(
    //     new Paragraph({
    //         text: `Generated on ${new Date().toLocaleDateString()}`,
    //         alignment: AlignmentType.CENTER,
    //         spacing: { after: 800 },
    //         run: {
    //             font: "Segoe UI",
    //             size: 20,
    //             color: "718096"
    //         }
    //     })
    // );

    // Helpers
    // Header Cell Helper
    const th = (text: string, align: any = AlignmentType.LEFT) => new TableCell({
        children: [new Paragraph({
            alignment: align,
            children: [new TextRun({ text, bold: true, color: "FFFFFF", font: "Segoe UI", size: 18 })]
        })],
        shading: { fill: "4A5568", type: ShadingType.CLEAR, color: "auto" }, // Dark Slate
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 100, bottom: 100, left: 100, right: 100 }
    });

    // Body Cell Helper
    const td = (text: string | TextRun[], align: any = AlignmentType.LEFT, fill: string = "FFFFFF", bold: boolean = false, color: string = "1A202C", borders: any = null) => {
        const runs = Array.isArray(text) ? text : [new TextRun({ text, bold, color, font: "Segoe UI", size: 18 })];
        const defaultBorders = {
            bottom: { style: BorderStyle.SINGLE, size: 2, color: "E2E8F0" },
            top: { style: BorderStyle.NIL },
            left: { style: BorderStyle.NIL },
            right: { style: BorderStyle.NIL },
        };

        return new TableCell({
            children: [new Paragraph({ alignment: align, children: runs })],
            shading: { fill: fill, type: ShadingType.CLEAR, color: "auto" },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 100, bottom: 100, left: 100, right: 100 },
            borders: borders || defaultBorders
        });
    };

    const allRows: TableRow[] = [];
    const grandTotals = {
        trips: 0,
        tons: 0,
        bags: 0,
        molasses: 0,
        income: 0,
        expenses: 0,
        net: 0
    };

    // Main Header Row (Once)
    allRows.push(new TableRow({
        children: [
            th("DATE"),
            th("ROUTE"),
            th("TONS / BAGS", AlignmentType.RIGHT),
            th("MOL", AlignmentType.RIGHT),
            th("INCOME", AlignmentType.RIGHT),
            th("EXPENSES", AlignmentType.RIGHT),
            th("NET", AlignmentType.RIGHT),
        ],
        tableHeader: true
    }));

    landsToPrint.forEach((land, index) => {
        if (!land) return;

        // 2. Get Travels for this Land
        const landTravels = filteredTravels
            .filter((t) => t.land === land.id)
            .sort((a, b) => {
                const dateA = new Date(a.date || a.name || "").getTime();
                const dateB = new Date(b.date || b.name || "").getTime();
                return (isNaN(dateA) ? 0 : dateA) - (isNaN(dateB) ? 0 : dateB);
            });

        if (landTravels.length === 0) return;

        // Calculate Land Totals
        const landTotals = landTravels.reduce(
            (acc: any, curr: any) => ({
                tons: acc.tons + (curr.tons || 0),
                bags: acc.bags + (curr.bags || 0),
                molasses: acc.molasses + (curr.molasses || 0),
                income: acc.income + (curr.totalIncome || 0),
                expenses: acc.expenses + (curr.totalExpenses || 0),
                net: acc.net + (curr.netIncome || 0),
            }),
            { tons: 0, bags: 0, molasses: 0, income: 0, expenses: 0, net: 0 }
        );

        // Update Grand Totals
        grandTotals.trips += landTravels.length;
        grandTotals.tons += landTotals.tons;
        grandTotals.bags += landTotals.bags;
        grandTotals.molasses += landTotals.molasses;
        grandTotals.income += landTotals.income;
        grandTotals.expenses += landTotals.expenses;
        grandTotals.net += landTotals.net;

        // --- LAND SECTION DIVIDER ---
        // A single cell row spanning all columns
        allRows.push(new TableRow({
            children: [
                new TableCell({
                    children: [
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: (land.name || "Unnamed").toUpperCase(),
                                    bold: true,
                                    size: 24, // 12pt
                                    color: "2D3748",
                                    font: "Segoe UI"
                                }),
                                new TextRun({
                                    text: `   •   ${landTravels.length} Trips`,
                                    size: 18, // 9pt
                                    color: "4A5568", // Gray
                                    font: "Segoe UI"
                                }),
                                new TextRun({
                                    text: `   •   Total Net: ${formatCurrency(Math.abs(landTotals.net))}`,
                                    size: 20, // 10pt
                                    color: landTotals.net >= 0 ? "2F855A" : "C53030", // Green or Red
                                    font: "Segoe UI",
                                    bold: true
                                })
                            ],
                            alignment: AlignmentType.LEFT
                        })
                    ],
                    columnSpan: 7, // Span all columns
                    shading: { fill: "E2E8F0", type: ShadingType.CLEAR, color: "auto" }, // Light Gray Divider
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: 200, bottom: 200, left: 100, right: 100 },
                    borders: {
                        top: { style: BorderStyle.SINGLE, size: 6, color: "A0AEC0" },
                        bottom: { style: BorderStyle.SINGLE, size: 6, color: "A0AEC0" },
                        left: { style: BorderStyle.NIL },
                        right: { style: BorderStyle.NIL }
                    }
                })
            ]
        }));

        // --- ACCOUNTANT INSIGHTS ---
        const insightsTable = generateLandInsights(landTravels, land.name || "Unknown Land", formatCurrency, getPlateName);
        children.push(insightsTable); // Push the table object directly

        // Spacer after insights
        children.push(new Paragraph({ text: "", spacing: { after: 200 } }));


        // Rows
        landTravels.forEach((t: any, i: number) => {
            const bg = i % 2 === 0 ? "FFFFFF" : "F7FAFC"; // Alternating rows
            const dateStr = new Date(t.date || t.name || "").toLocaleDateString();

            // Route Cell - Custom handling for mixed style
            const routeRuns = [
                new TextRun({ text: getPlateName(t.plateNumber), font: "Segoe UI", size: 18, color: "2D3748" }),
                new TextRun({ text: " → ", font: "Segoe UI", size: 18, color: "A0AEC0" }),
                new TextRun({ text: getDestName(t.destination), font: "Segoe UI", size: 16, color: "4A5568" }),
            ];
            if (t.ticketOwner) {
                routeRuns.push(new TextRun({ text: `\n(${t.ticketOwner})`, font: "Segoe UI", size: 14, italics: true, color: "718096" }));
            }
            if (t.sugarcane_price) {
                routeRuns.push(new TextRun({ text: `\nPrice: ${formatCurrency(t.sugarcane_price)}`, font: "Segoe UI", size: 14, italics: true, color: "718096" }));
            }

            allRows.push(new TableRow({
                children: [
                    td(dateStr === "Invalid Date" ? "-" : dateStr, AlignmentType.LEFT, bg),
                    td(routeRuns, AlignmentType.LEFT, bg),
                    td(`${t.tons?.toFixed(2)} / ${t.bags?.toFixed(2)}`, AlignmentType.RIGHT, bg),
                    td(t.molasses?.toFixed(2) || "-", AlignmentType.RIGHT, bg),
                    td(formatCurrency(t.totalIncome), AlignmentType.RIGHT, bg, false, "38A169"),
                    td(formatCurrency(t.totalExpenses), AlignmentType.RIGHT, bg, false, "E53E3E"),
                    td(formatCurrency(Math.abs(t.netIncome)), AlignmentType.RIGHT, bg, true, t.netIncome >= 0 ? "2B6CB0" : "E53E3E"),
                ]
            }));
        });

        // Land Totals Footer (Optional: You might want to remove this if the divider has specific info, but redundancy is good for scrolling)
        // Let's keep it but make it subtle
        const totalBg = "EDF2F7";
        allRows.push(new TableRow({
            children: [
                td("", AlignmentType.LEFT, totalBg),
                td(`SUBTOTAL (${landTravels.length})`, AlignmentType.RIGHT, totalBg, true),
                td(`${landTotals.tons.toFixed(2)} / ${landTotals.bags.toFixed(2)}`, AlignmentType.RIGHT, totalBg, true),
                td(landTotals.molasses.toFixed(2), AlignmentType.RIGHT, totalBg, true),
                td(formatCurrency(landTotals.income), AlignmentType.RIGHT, totalBg, true, "38A169"),
                td(formatCurrency(landTotals.expenses), AlignmentType.RIGHT, totalBg, true, "E53E3E"),
                td(formatCurrency(Math.abs(landTotals.net)), AlignmentType.RIGHT, totalBg, true, landTotals.net >= 0 ? "2B6CB0" : "E53E3E"),
            ]
        }));
    });

    // GRAND TOTAL SUMMARY ROW
    const grandTotalBg = "2D3748"; // Dark Slate
    allRows.push(new TableRow({
        children: [
            td("", AlignmentType.LEFT, grandTotalBg),
            td(`GRAND TOTAL (${grandTotals.trips} Trips)`, AlignmentType.RIGHT, grandTotalBg, true, "FFFFFF"),
            td(`${grandTotals.tons.toFixed(2)} / ${grandTotals.bags.toFixed(2)}`, AlignmentType.RIGHT, grandTotalBg, true, "FFFFFF"),
            td(grandTotals.molasses.toFixed(2), AlignmentType.RIGHT, grandTotalBg, true, "FFFFFF"),
            td(formatCurrency(grandTotals.income), AlignmentType.RIGHT, grandTotalBg, true, "FFFFFF"),
            td(formatCurrency(grandTotals.expenses), AlignmentType.RIGHT, grandTotalBg, true, "FFFFFF"),
            td(formatCurrency(Math.abs(grandTotals.net)), AlignmentType.RIGHT, grandTotalBg, true, "FFFFFF"),
        ]
    }));

    // Add the single table with all rows
    if (allRows.length > 0) {
        children.push(new Table({
            rows: allRows,
            width: { size: 100, type: WidthType.PERCENTAGE },
            columnWidths: COL_WIDTHS,
            borders: {
                top: { style: BorderStyle.NIL },
                bottom: { style: BorderStyle.NIL },
                left: { style: BorderStyle.NIL },
                right: { style: BorderStyle.NIL },
                insideVertical: { style: BorderStyle.NIL },
            }
        }));
    }

    const doc = new Document({
        sections: [{
            properties: {},
            children: children,
            footers: {
                default: new Footer({
                    children: [
                        new Paragraph({
                            children: [
                                new TextRun({
                                    children: [
                                        "Page ",
                                        PageNumber.CURRENT,
                                        " of ",
                                        PageNumber.TOTAL_PAGES
                                    ],
                                    font: "Segoe UI",
                                    size: 18,
                                    color: "718096"
                                }),
                            ],
                            alignment: AlignmentType.CENTER,
                            border: {
                                top: { style: BorderStyle.SINGLE, size: 2, color: "E2E8F0" }
                            },
                            spacing: {
                                before: 200
                            }
                        })
                    ]
                })
            }
        }]
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `JFarm_Land_Report_${new Date().toISOString().split("T")[0]}.docx`);
};
