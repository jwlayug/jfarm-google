import { X, FileText, Calendar, DollarSign, Users, ChevronDown, ChevronUp, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useState } from 'react';
import { StoreReceipt } from '../../types';

interface ReceiptHistoryModalProps {
    isOpen: boolean;
    onClose: () => void;

    receipts: StoreReceipt[];
    onDelete: (id: string) => void;
}

const ReceiptHistoryModal: React.FC<ReceiptHistoryModalProps> = ({ isOpen, onClose, receipts, onDelete }) => {
    const [expandedIds, setExpandedIds] = useState<string[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [paperSize, setPaperSize] = useState<'80mm' | '58mm'>('58mm');
    const ITEMS_PER_PAGE = 6;

    // Reset pagination when opened
    React.useEffect(() => {
        if (isOpen) setCurrentPage(1);
    }, [isOpen]);


    const toggleExpand = (id: string) => {
        setExpandedIds(prev => prev.includes(id) ? prev.filter(mid => mid !== id) : [...prev, id]);
    };

    const handleDownload = (e: React.MouseEvent, receipt: StoreReceipt) => {
        e.stopPropagation();
        import('jspdf').then(({ jsPDF }) => {
            // Calculate estimated height
            let estimatedHeight = 50;
            estimatedHeight += (receipt.itemsSnapshot?.length || 0) * 6;

            const isSmall = paperSize === '58mm';
            const docWidth = isSmall ? 58 : 80;

            const startX = isSmall ? 3 : 6;
            const endX = isSmall ? (58 - 3) : 70;
            const centerX = isSmall ? (58 / 2) : 38;

            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: [docWidth, estimatedHeight]
            });

            let y = 10;

            const centerText = (text: string, yPos: number, size = 10, bold = false) => {
                doc.setFontSize(size);
                doc.setFont("helvetica", bold ? "bold" : "normal");
                doc.text(text, centerX, yPos, { align: 'center' });
            };

            // Header
            centerText("JFARM STORE", y, 14, true);
            y += 6;
            centerText("Payment Receipt (Copy)", y, 10);
            y += 6;

            doc.setFontSize(8);
            doc.setFont("helvetica", "normal");
            doc.text(`Date: ${new Date(receipt.date).toLocaleDateString()}`, startX, y);
            doc.text(new Date(receipt.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), endX, y, { align: 'right' });
            y += 4;
            doc.text(`ID: ${receipt.receiptNumber || receipt.id.slice(0, 8)}`, startX, y);
            y += 4;

            // Divider
            doc.setLineWidth(0.1);
            doc.line(startX, y, endX, y);
            y += 5;

            // Content
            if (receipt.itemsSnapshot) {
                doc.setFontSize(9);
                receipt.itemsSnapshot.forEach(item => {
                    doc.setFont("helvetica", "normal");

                    let itemText = `${item.quantity}x ${item.name}`;
                    // Estimate unit price since we only stored total amount and quantity in snapshot in older versions
                    // But for new ones we might want to be precise. 
                    // ideally we should have stored unit price. 
                    // Based on the history modal logic: amount is the total line amount.
                    const unitPrice = item.amount / item.quantity;

                    if (item.quantity > 1) {
                        // Match user's preferred format from EmployeeSummaryTab: (...)
                        itemText += ` (${unitPrice.toLocaleString()})`;
                    }

                    doc.text(itemText, startX, y);

                    doc.setFont("helvetica", "bold");
                    doc.text(`P${item.amount.toLocaleString()}`, endX, y, { align: 'right' });
                    y += 6;
                });
            }

            // Divider
            (doc as any).setLineDash([1, 1], 0);
            doc.line(startX, y, endX, y);
            (doc as any).setLineDash([], 0);
            y += 4;

            // Total
            y += 2;
            doc.setFontSize(12);
            doc.setFont("helvetica", "bold");
            doc.text("GRAND TOTAL", startX, y);
            doc.text(`P${receipt.totalAmount.toLocaleString()}`, endX, y, { align: 'right' });
            y += 8;

            centerText("Thank you!", y, 9, false);

            doc.save(`Receipt-${receipt.receiptNumber || receipt.id}.pdf`);
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col animate-in zoom-in-95 duration-200">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                            <FileText className="text-sage-600" />
                            Receipt History
                        </h2>
                        <select
                            value={paperSize}
                            onChange={(e) => setPaperSize(e.target.value as '80mm' | '58mm')}
                            className="text-xs border border-gray-200 rounded-md px-2 py-1 bg-gray-50 text-gray-600 font-medium focus:outline-none focus:ring-1 focus:ring-sage-500"
                        >
                            <option value="80mm">80mm Paper</option>
                            <option value="58mm">58mm Paper</option>
                        </select>
                    </div>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full transition-colors">
                        <X size={20} className="text-gray-500" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                    {receipts.length === 0 ? (
                        <div className="text-center text-gray-400 py-12">
                            <FileText size={48} className="mx-auto mb-2 opacity-20" />
                            <p>No receipt history found.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {receipts.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE).map((receipt) => (
                                <div key={receipt.id} className="bg-white border boundary-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow relative">
                                    <div
                                        className="flex items-start justify-between cursor-pointer"
                                        onClick={() => toggleExpand(receipt.id)}
                                    >
                                        <div>
                                            <div className="text-xs text-gray-400 font-mono mb-1 flex items-center gap-1">
                                                <Calendar size={12} />
                                                {new Date(receipt.date).toLocaleDateString()} at {new Date(receipt.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                            <div className="font-semibold text-gray-800 text-sm mb-1 flex items-center gap-2">
                                                ID: {receipt.receiptNumber || receipt.id.slice(0, 8)}
                                                {expandedIds.includes(receipt.id) ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
                                            </div>
                                            <div className="text-sm text-gray-600 flex items-center gap-1">
                                                <Users size={14} />
                                                <span className="truncate max-w-[200px]">
                                                    {receipt.employeeNames?.join(', ') || 'Various Employees'}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <div className="text-right">
                                                <div className="text-lg font-bold text-sage-600">
                                                    ₱{receipt.totalAmount.toLocaleString()}
                                                </div>
                                                <div className="text-xs text-gray-400">
                                                    {receipt.itemsSnapshot?.length || 0} items
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onDelete(receipt.id);
                                                    }}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                                    title="Delete Receipt Record"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                                <button
                                                    onClick={(e) => handleDownload(e, receipt)}
                                                    className="px-3 py-1 text-xs font-bold text-sage-600 bg-sage-50 hover:bg-sage-100 border border-sage-200 rounded-full flex items-center gap-1 transition-colors"
                                                >
                                                    <FileText size={12} /> Download
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expandable Details */}
                                    {expandedIds.includes(receipt.id) && (
                                        <div className="mt-4 pt-4 border-t border-dashed border-gray-200 animate-in slide-in-from-top-1 duration-200">
                                            <div className="bg-gray-50/80 rounded-xl p-4 text-sm border border-gray-100/50">
                                                <div className="grid grid-cols-[1fr_60px_80px] sm:grid-cols-[1fr_80px_100px] gap-4 text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">
                                                    <div>Item</div>
                                                    <div className="text-center">Qty</div>
                                                    <div className="text-right">Amount</div>
                                                </div>
                                                <div className="space-y-1">
                                                    {receipt.itemsSnapshot?.map((item, idx) => (
                                                        <div key={idx} className="grid grid-cols-[1fr_60px_80px] sm:grid-cols-[1fr_80px_100px] gap-4 items-center py-2 border-b border-gray-100 last:border-0 hover:bg-gray-100/50 rounded-lg px-2 -mx-2 transition-colors">
                                                            <div className="font-medium text-gray-700 truncate">{item.name}</div>
                                                            <div className="text-center text-gray-500 bg-white border border-gray-200 rounded-md py-0.5 text-xs shadow-sm font-mono">
                                                                {item.quantity}
                                                            </div>
                                                            <div className="text-right font-semibold text-gray-800">
                                                                ₱{item.amount.toLocaleString()}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                                <div className="mt-3 pt-3 flex justify-between items-center">
                                                    <span className="text-xs text-gray-400 uppercase font-bold tracking-wider">Grand Total</span>
                                                    <div className="text-lg font-black text-sage-600">
                                                        ₱{receipt.totalAmount.toLocaleString()}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                            ))}

                            {/* Pagination Controls */}
                            {receipts.length > ITEMS_PER_PAGE && (
                                <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                                    <div className="text-sm text-gray-400">
                                        Showing <span className="font-medium text-gray-700">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to <span className="font-medium text-gray-700">{Math.min(currentPage * ITEMS_PER_PAGE, receipts.length)}</span> of <span className="font-medium text-gray-700">{receipts.length}</span> results
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                            disabled={currentPage === 1}
                                            className="p-1 rounded-md hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                        >
                                            <ChevronLeft size={20} className="text-gray-500" />
                                        </button>
                                        <span className="text-sm font-medium text-gray-600">
                                            Page {currentPage} of {Math.ceil(receipts.length / ITEMS_PER_PAGE)}
                                        </span>
                                        <button
                                            onClick={() => setCurrentPage(p => Math.min(Math.ceil(receipts.length / ITEMS_PER_PAGE), p + 1))}
                                            disabled={currentPage === Math.ceil(receipts.length / ITEMS_PER_PAGE)}
                                            className="p-1 rounded-md hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
                                        >
                                            <ChevronRight size={20} className="text-gray-500" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50 rounded-b-xl flex justify-end">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-white border border-gray-200 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div >
    );
};

export default ReceiptHistoryModal;
