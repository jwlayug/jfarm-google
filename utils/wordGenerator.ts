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
