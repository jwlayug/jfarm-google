import React, { useState, useEffect } from 'react';
import { Upload, FileText, Loader2, Image as ImageIcon, Download, AlertCircle, CheckCircle } from 'lucide-react';
import { geminiService } from '../lib/GeminiService';
import { Document, Packer, Paragraph, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, PageOrientation, TextRun, AlignmentType, convertInchesToTwip } from 'docx';
import { saveAs } from 'file-saver';

interface CellStyle {
    bold?: boolean;
    fill?: string;
    color?: string;
    align?: 'left' | 'center' | 'right';
}

interface CellData {
    value: string | number;
    style?: CellStyle;
}

const WordConverter: React.FC = () => {
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [fileName, setFileName] = useState<string>("");
    const [isConverting, setIsConverting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [convertedData, setConvertedData] = useState<CellData[][] | null>(null);

    // Simulate progress
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isConverting) {
            setProgress(0);
            interval = setInterval(() => {
                setProgress(prev => {
                    const next = prev + Math.random() * 5;
                    return next > 90 ? 90 : next;
                });
            }, 300);
        } else {
            if (convertedData) setProgress(100);
        }
        return () => clearInterval(interval);
    }, [isConverting, convertedData]);

    const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setError("Please upload a valid image file (JPG, PNG).");
            return;
        }

        setFileName(file.name);
        setError(null);
        setConvertedData(null);
        setProgress(0);

        const reader = new FileReader();
        reader.onload = (e) => {
            setSelectedImage(e.target?.result as string);
        };
        reader.readAsDataURL(file);
    };

    const handleConvert = async () => {
        if (!selectedImage) return;

        setIsConverting(true);
        setError(null);
        setConvertedData(null);

        try {
            const resultJson = await geminiService.imageToExcel(selectedImage);

            try {
                const data = JSON.parse(resultJson);
                if (Array.isArray(data) && Array.isArray(data[0])) {
                    const normalized = data.map((row: any[]) =>
                        row.map(cell => {
                            if (typeof cell === 'object' && cell !== null && 'value' in cell) {
                                return cell as CellData;
                            }
                            return { value: cell } as CellData;
                        })
                    );
                    setConvertedData(normalized);
                } else {
                    throw new Error("AI returned invalid structure. Expected an array of rows.");
                }
            } catch (parseError) {
                console.error("JSON Parse Error:", parseError, resultJson);
                throw new Error("Failed to parse the data returned by AI. It might not be valid JSON.");
            }

        } catch (err: any) {
            console.error("Conversion Error:", err);
            setError(err.message || "An error occurred during conversion.");
        } finally {
            setIsConverting(false);
        }
    };

    const handleDownloadWord = async () => {
        if (!convertedData) return;

        try {
            // Helper to sanitize hex colors for docx (must be stripped of #)
            const validateColor = (c: string | undefined): string | undefined => {
                if (!c) return undefined;
                const clean = c.replace(/#/g, '').trim();
                // Check if valid hex (3 or 6 chars)
                if (/^[0-9A-Fa-f]{3}$/.test(clean) || /^[0-9A-Fa-f]{6}$/.test(clean)) {
                    return clean;
                }
                return undefined;
            };

            const rows = convertedData.map(row => {
                const cells = row.map(cell => {
                    const { value, style } = cell;

                    // Styles
                    let shading = undefined;
                    const cleanFill = validateColor(style?.fill);

                    if (cleanFill) {
                        shading = {
                            fill: cleanFill,
                            type: ShadingType.CLEAR,
                            color: "auto"
                        };
                    }

                    // Alignment
                    let alignment = AlignmentType.LEFT as any;
                    if (style?.align === 'center') alignment = AlignmentType.CENTER;
                    if (style?.align === 'right') alignment = AlignmentType.RIGHT;

                    // Font Color
                    const cleanFontColor = validateColor(style?.color) || "000000";

                    return new TableCell({
                        children: [
                            new Paragraph({
                                children: [
                                    new TextRun({
                                        text: value?.toString() || "",
                                        bold: !!style?.bold,
                                        color: cleanFontColor,
                                        font: "Calibri",
                                        size: 22 // 11pt
                                    })
                                ],
                                alignment: alignment
                            })
                        ],
                        shading: shading,
                        margins: {
                            top: convertInchesToTwip(0.05),
                            bottom: convertInchesToTwip(0.05),
                            left: convertInchesToTwip(0.05),
                            right: convertInchesToTwip(0.05),
                        }
                    });
                });

                return new TableRow({
                    children: cells
                });
            });

            const table = new Table({
                rows: rows,
                width: {
                    size: 100, // 100%
                    type: WidthType.PERCENTAGE,
                },
                borders: {
                    top: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
                    bottom: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
                    left: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
                    right: { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" },
                    insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: "EEEEEE" },
                    insideVertical: { style: BorderStyle.SINGLE, size: 1, color: "EEEEEE" },
                }
            });

            const doc = new Document({
                sections: [{
                    properties: {
                        page: {
                            size: {
                                orientation: PageOrientation.LANDSCAPE,
                                width: convertInchesToTwip(11),
                                height: convertInchesToTwip(8.5)
                            },
                            margin: {
                                top: convertInchesToTwip(0.5),
                                bottom: convertInchesToTwip(0.5),
                                left: convertInchesToTwip(0.5),
                                right: convertInchesToTwip(0.5),
                            }
                        }
                    },
                    children: [
                        new Paragraph({
                            children: [new TextRun({ text: "Converted Data", bold: true, size: 28 })],
                            spacing: { after: 200 }
                        }),
                        table
                    ],
                }],
            });

            const buffer = await Packer.toBlob(doc);
            saveAs(buffer, `Converted_${fileName.replace(/\.[^/.]+$/, "")}.docx`);

        } catch (e: any) {
            console.error("Word Generation Error:", e);
            alert(`Failed to generate Word file. Details: ${e.message || e}`);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 max-w-5xl mx-auto px-4">
            <div className="text-center space-y-2 mt-8">
                <div className="inline-flex items-center justify-center p-3 bg-blue-50 text-blue-600 rounded-full mb-4 shadow-sm ring-1 ring-blue-100">
                    <FileText size={32} />
                </div>
                <h1 className="text-3xl font-bold text-gray-800">
                    Word Converter
                </h1>
                <p className="text-gray-500 max-w-lg mx-auto">
                    Transform your images into editable Word documents specifically formatted for Letter (Landscape).
                </p>
            </div>

            {/* Upload Area */}
            <div className={`
                relative p-12 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center text-center transition-all duration-300
                ${selectedImage
                    ? 'border-blue-300 bg-white ring-4 ring-blue-50/50'
                    : 'border-gray-200 hover:border-blue-400 hover:bg-blue-50'
                }
            `}>

                {selectedImage ? (
                    <div className="relative group w-full max-w-xl">
                        <div className="absolute -inset-1 bg-gradient-to-r from-blue-200 to-cyan-100 rounded-lg blur opacity-50 group-hover:opacity-100 transition duration-1000"></div>
                        <img
                            src={selectedImage}
                            alt="Preview"
                            className="relative w-full rounded-lg shadow-xl object-contain bg-white"
                        />
                    </div>
                ) : (
                    <div className="space-y-4 pointer-events-none">
                        <div className="w-20 h-20 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                            <Upload size={36} strokeWidth={1.5} />
                        </div>
                        <div>
                            <h3 className="text-xl font-semibold text-gray-800">Upload Image</h3>
                            <p className="text-gray-400 mt-1">Drag & drop or click to select</p>
                        </div>
                    </div>
                )}

                <label className="absolute inset-0 cursor-pointer" onClick={(e) => selectedImage && e.preventDefault()}>
                    <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                    />
                </label>

                {selectedImage && (
                    <div className="mt-8 z-10 flex gap-4">
                        <label className="cursor-pointer px-6 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 font-medium transition-colors shadow-sm text-sm">
                            Change Image
                            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                        </label>
                        <button
                            onClick={handleConvert}
                            disabled={isConverting}
                            className="flex items-center gap-2 px-8 py-2.5 bg-blue-800 text-white rounded-xl font-bold shadow-lg hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform hover:scale-105 active:scale-95 text-sm"
                        >
                            {isConverting ? (
                                <>
                                    <Loader2 className="animate-spin" size={16} />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <FileText size={16} />
                                    Convert Now
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>

            {/* Progress Bar */}
            {(isConverting || (progress > 0 && progress < 100)) && (
                <div className="max-w-xl mx-auto space-y-2 animate-in fade-in slide-in-from-bottom-2">
                    <div className="flex justify-between text-xs text-blue-600 font-medium px-1">
                        <span>Extracting data & formatting...</span>
                        <span>{Math.round(progress)}%</span>
                    </div>
                    <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-blue-600 transition-all duration-300 ease-out"
                            style={{ width: `${progress}%` }}
                        />
                    </div>
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="flex items-center gap-3 text-red-600 bg-red-50 px-6 py-4 rounded-xl border border-red-100 text-sm max-w-xl mx-auto shadow-sm animate-in fade-in slide-in-from-bottom-2">
                    <AlertCircle size={20} className="shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            {/* Results Preview */}
            {convertedData && !isConverting && (
                <div className="mt-12 border-t border-gray-100 pt-10 animate-in fade-in slide-in-from-bottom-8">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-green-100 text-green-700 rounded-lg">
                                <CheckCircle size={20} />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-gray-800">Conversion Complete</h2>
                                <p className="text-xs text-gray-500">{convertedData.length} rows processed</p>
                            </div>
                        </div>
                        <button
                            onClick={handleDownloadWord}
                            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-bold transition-all shadow-md hover:shadow-lg transform active:scale-95"
                        >
                            <Download size={18} />
                            Download Word File
                        </button>
                    </div>

                    <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden ring-1 ring-black/5">
                        <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                            <table className="w-full text-sm border-collapse">
                                <tbody className="bg-white">
                                    {convertedData.map((row, rowIndex) => (
                                        <tr key={rowIndex} className="group">
                                            {row.map((cell, colIndex) => {
                                                const style: React.CSSProperties = {
                                                    fontWeight: cell.style?.bold ? 'bold' : 'normal',
                                                    backgroundColor: cell.style?.fill || 'transparent',
                                                    color: cell.style?.color || 'inherit',
                                                    textAlign: cell.style?.align || 'left',
                                                };

                                                return (
                                                    <td
                                                        key={colIndex}
                                                        className="px-4 py-3 border border-gray-100 whitespace-nowrap text-gray-700"
                                                        style={style}
                                                    >
                                                        {cell.value}
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WordConverter;
