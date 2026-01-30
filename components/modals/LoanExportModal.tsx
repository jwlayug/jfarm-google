import React, { useState } from 'react';
import { X, Download, CheckSquare, Square, FileText, Loader2 } from 'lucide-react';
import { Loan, LoanPayment } from '../../types';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';

interface LoanExportModalProps {
    isOpen: boolean;
    onClose: () => void;
    loans: Loan[];
    farmName?: string;
}

const LoanExportModal: React.FC<LoanExportModalProps> = ({ isOpen, onClose, loans, farmName }) => {
    const [selectedLoans, setSelectedLoans] = useState<string[]>([]);
    const [isExporting, setIsExporting] = useState(false);

    // Toggle selection for a single loan
    const toggleSelection = (loanId: string) => {
        setSelectedLoans(prev =>
            prev.includes(loanId)
                ? prev.filter(id => id !== loanId)
                : [...prev, loanId]
        );
    };

    // Toggle select all
    const toggleSelectAll = () => {
        if (selectedLoans.length === loans.length) {
            setSelectedLoans([]);
        } else {
            setSelectedLoans(loans.map(l => l.id));
        }
    };

    if (!isOpen) return null;

    const handleExport = async () => {
        if (selectedLoans.length === 0) return;

        setIsExporting(true);

        try {
            const selectedLoanData = loans.filter(l => selectedLoans.includes(l.id));
            const grandTotalAmount = selectedLoanData.reduce((sum, l) => sum + l.totalAmount, 0);
            const grandTotalBalance = selectedLoanData.reduce((sum, l) => sum + l.remainingBalance, 0);

            const doc = new Document({
                sections: [
                    {
                        properties: {},
                        children: [
                            new Paragraph({
                                text: "Loan Report",
                                heading: HeadingLevel.TITLE,
                                alignment: AlignmentType.CENTER,
                            }),
                            new Paragraph({
                                text: `Generated on: ${new Date().toLocaleDateString()}`,
                                alignment: AlignmentType.CENTER,
                                spacing: { after: 400 },
                            }),
                            ...(farmName ? [
                                new Paragraph({
                                    text: `Farm: ${farmName}`,
                                    alignment: AlignmentType.CENTER,
                                    spacing: { after: 400 },
                                })
                            ] : []),

                            ...selectedLoanData.flatMap((loan) => [
                                new Paragraph({
                                    text: loan.description,
                                    heading: HeadingLevel.HEADING_2,
                                    spacing: { before: 400, after: 200 },
                                }),
                                new Table({
                                    width: {
                                        size: 100,
                                        type: WidthType.PERCENTAGE,
                                    },
                                    rows: [
                                        // Header Row
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Detail", bold: true })] })], width: { size: 30, type: WidthType.PERCENTAGE } }),
                                                new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Value", bold: true })] })], width: { size: 70, type: WidthType.PERCENTAGE } }),
                                            ],
                                        }),
                                        // Total Amount
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph("Total Amount")] }),
                                                new TableCell({ children: [new Paragraph(`₱${loan.totalAmount.toLocaleString()}`)] }),
                                            ],
                                        }),
                                        // Remaining Balance
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph("Remaining Balance")] }),
                                                new TableCell({ children: [new Paragraph(`₱${loan.remainingBalance.toLocaleString()}`)] }),
                                            ],
                                        }),
                                        // Total Paid
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph("Total Paid")] }),
                                                new TableCell({ children: [new Paragraph(`₱${loan.totalPaidLifetime.toLocaleString()}`)] }),
                                            ],
                                        }),
                                        // Loan Date
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph("Loan Date")] }),
                                                new TableCell({ children: [new Paragraph(new Date(loan.loanDate).toLocaleDateString())] }),
                                            ],
                                        }),
                                        // Due Date
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph("Due Date")] }),
                                                new TableCell({ children: [new Paragraph(new Date(loan.dueDate).toLocaleDateString())] }),
                                            ],
                                        }),
                                        // Status
                                        new TableRow({
                                            children: [
                                                new TableCell({ children: [new Paragraph("Status")] }),
                                                new TableCell({ children: [new Paragraph(loan.paid ? "Paid Off" : "Active")] }),
                                            ],
                                        }),
                                    ],
                                }),

                                // Payments Table (if any)
                                ...(loan.payments && loan.payments.length > 0 ? [
                                    new Paragraph({
                                        text: "Payment History",
                                        heading: HeadingLevel.HEADING_3,
                                        spacing: { before: 200, after: 100 },
                                    }),
                                    new Table({
                                        width: {
                                            size: 100,
                                            type: WidthType.PERCENTAGE,
                                        },
                                        rows: [
                                            new TableRow({
                                                children: [
                                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Date", bold: true })] })] }),
                                                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Amount", bold: true })] })] }),
                                                ]
                                            }),
                                            ...loan.payments.map((p: LoanPayment) =>
                                                new TableRow({
                                                    children: [
                                                        new TableCell({ children: [new Paragraph(new Date(p.paymentDate).toLocaleDateString())] }),
                                                        new TableCell({ children: [new Paragraph(`₱${p.amount.toLocaleString()}`)] }),
                                                    ]
                                                })
                                            )
                                        ]
                                    })
                                ] : []),
                                new Paragraph({ text: "", spacing: { after: 200 } }), // Spacer
                            ]),

                            new Paragraph({
                                text: "Grand Total Summary",
                                heading: HeadingLevel.HEADING_1,
                                spacing: { before: 800, after: 400 },
                                alignment: AlignmentType.CENTER,
                            }),
                            new Table({
                                width: {
                                    size: 100,
                                    type: WidthType.PERCENTAGE,
                                },
                                rows: [
                                    new TableRow({
                                        children: [
                                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Description", bold: true })] })] }),
                                            new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Amount", bold: true })] })] }),
                                        ],
                                    }),
                                    new TableRow({
                                        children: [
                                            new TableCell({ children: [new Paragraph("Total Loan Amount (All Selected)")] }),
                                            new TableCell({ children: [new Paragraph(`₱${grandTotalAmount.toLocaleString()}`)] }),
                                        ],
                                    }),
                                    new TableRow({
                                        children: [
                                            new TableCell({ children: [new Paragraph("Total Remaining Balance")] }),
                                            new TableCell({ children: [new Paragraph(`₱${grandTotalBalance.toLocaleString()}`)] }),
                                        ],
                                    }),
                                ],
                            }),
                        ],
                    },
                ],
            });

            const blob = await Packer.toBlob(doc);
            saveAs(blob, `Loan_Report_${new Date().toISOString().split('T')[0]}.docx`);
            onClose();
        } catch (error) {
            console.error("Error generating report:", error);
            alert("Failed to generate report.");
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                <div className="bg-sage-600 px-6 py-4 flex justify-between items-center shrink-0">
                    <h2 className="text-white font-bold text-lg flex items-center gap-2">
                        <Download size={20} /> Export Loans to Word
                    </h2>
                    <button onClick={onClose} className="text-sage-200 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-4 border-b border-sage-100 flex items-center justify-between shrink-0">
                    <p className="text-sage-600 text-sm">Select loans to include in the report:</p>
                    <button
                        onClick={toggleSelectAll}
                        className="text-sm font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                    >
                        {selectedLoans.length === loans.length ? (
                            <>
                                <CheckSquare size={16} /> Deselect All
                            </>
                        ) : (
                            <>
                                <Square size={16} /> Select All
                            </>
                        )}
                    </button>
                </div>

                <div className="overflow-y-auto p-4 space-y-2 flex-grow">
                    {loans.length === 0 ? (
                        <div className="text-center py-8 text-sage-400">
                            No loans available to export.
                        </div>
                    ) : (
                        loans.map((loan) => (
                            <div
                                key={loan.id}
                                onClick={() => toggleSelection(loan.id)}
                                className={`p-3 rounded-lg border cursor-pointer transition-all flex items-center gap-3 ${selectedLoans.includes(loan.id)
                                    ? 'bg-indigo-50 border-indigo-200'
                                    : 'bg-white border-sage-100 hover:bg-sage-50'
                                    }`}
                            >
                                <div className={`text-indigo-600 flex-shrink-0`}>
                                    {selectedLoans.includes(loan.id) ? <CheckSquare size={20} /> : <Square size={20} />}
                                </div>
                                <div className="flex-grow">
                                    <div className="flex justify-between items-center">
                                        <h4 className="font-semibold text-sage-800">{loan.description}</h4>
                                        <span className={`text-xs px-2 py-0.5 rounded-full border ${loan.paid
                                            ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                            : 'bg-amber-50 text-amber-600 border-amber-100'
                                            }`}>
                                            {loan.paid ? 'Paid' : 'Active'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center mt-1 text-xs text-sage-500">
                                        <span>Due: {loan.dueDate}</span>
                                        <span>Amt: ₱{loan.totalAmount.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="border-t border-sage-100 p-4 shrink-0 flex justify-between items-center bg-sage-50">
                    <div className="text-sm text-sage-500">
                        {selectedLoans.length} loans selected
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sage-600 hover:bg-sage-100 rounded-lg font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleExport}
                            disabled={selectedLoans.length === 0 || isExporting}
                            className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isExporting ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
                            Download Word
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LoanExportModal;
