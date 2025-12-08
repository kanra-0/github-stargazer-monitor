"use client";

import { useState, useRef, useCallback } from "react";

interface AudioInputCardProps {
    onAnalyzeSingle: (file: File) => void;
    onAnalyzeBulk: (files: File[]) => void;
    isLoading: boolean;
}

export function AudioInputCard({
    onAnalyzeSingle,
    onAnalyzeBulk,
    isLoading,
}: AudioInputCardProps) {
    const [mode, setMode] = useState<"single" | "bulk">("single");
    const [files, setFiles] = useState<File[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setIsDragging(false);

            const droppedFiles = Array.from(e.dataTransfer.files).filter((f) =>
                f.type.startsWith("audio/")
            );

            if (mode === "single" && droppedFiles.length > 0) {
                setFiles([droppedFiles[0]]);
            } else {
                setFiles((prev) => [...prev, ...droppedFiles]);
            }
        },
        [mode]
    );

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || []);
        if (mode === "single" && selectedFiles.length > 0) {
            setFiles([selectedFiles[0]]);
        } else {
            setFiles((prev) => [...prev, ...selectedFiles]);
        }
    };

    const handleSubmit = () => {
        if (files.length === 0) return;

        if (mode === "single") {
            onAnalyzeSingle(files[0]);
        } else {
            onAnalyzeBulk(files);
        }
    };

    const removeFile = (index: number) => {
        setFiles((prev) => prev.filter((_, i) => i !== index));
    };

    const clearFiles = () => {
        setFiles([]);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    return (
        <div className="bg-white border border-[#d9dde1] rounded-lg overflow-hidden border-l-4 border-l-transparent hover:border-l-[#bf0462] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
            {/* Header - VWO Style */}
            <div className="px-6 py-5 border-b border-[#e1e1e1]">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#f4f8fd] border border-[#e1e1e1] flex items-center justify-center">
                        <svg className="w-5 h-5 text-[#0b76d8]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-[#1c304b]">Audio Files</h3>
                        <p className="text-sm text-[#6e7680]">Upload call recordings</p>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="p-6">
                {/* Mode Toggle */}
                <div className="flex items-center gap-2 mb-4">
                    <span className="text-xs font-medium text-[#6e7680]">Mode:</span>
                    <div className="flex gap-1">
                        <button
                            type="button"
                            onClick={() => {
                                setMode("single");
                                if (files.length > 1) setFiles([files[0]]);
                            }}
                            className={`px-3 py-1 rounded text-xs font-medium transition-all ${mode === "single"
                                ? "bg-[#26134d] text-white"
                                : "bg-[#f4f8fd] text-[#1c304b] hover:bg-[#e8eef5]"
                                }`}
                        >
                            Single
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode("bulk")}
                            className={`px-3 py-1 rounded text-xs font-medium transition-all ${mode === "bulk"
                                ? "bg-[#26134d] text-white"
                                : "bg-[#f4f8fd] text-[#1c304b] hover:bg-[#e8eef5]"
                                }`}
                        >
                            Bulk
                        </button>
                    </div>
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    multiple={mode === "bulk"}
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={isLoading}
                />

                {/* Drop Zone */}
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`h-36 flex flex-col items-center justify-center border border-dashed rounded-lg cursor-pointer transition-all ${isDragging
                        ? "border-[#0b76d8] bg-[#0b76d8]/5"
                        : "border-[#e1e1e1] bg-[#f4f8fd] hover:bg-[#e8eef5]"
                        } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                    {files.length === 0 ? (
                        <>
                            <svg
                                className="w-8 h-8 mb-2 text-[#6e7680]"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={1.5}
                                    d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                                />
                            </svg>
                            <p className="text-sm text-[#1c304b] font-medium">
                                Drop audio file{mode === "bulk" ? "s" : ""} here
                            </p>
                            <p className="text-xs text-[#6e7680] mt-1">
                                or click to browse
                            </p>
                        </>
                    ) : (
                        <div className="w-full px-3 max-h-28 overflow-y-auto">
                            {files.map((file, i) => (
                                <div
                                    key={i}
                                    className="flex items-center justify-between py-2 border-b border-[#e1e1e1] last:border-0"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className="text-[#0b76d8]">🎵</span>
                                        <span className="text-sm text-[#1c304b] truncate">
                                            {file.name}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            removeFile(i);
                                        }}
                                        className="text-[#6e7680] hover:text-[#bf0462] transition-colors p-1 text-xs"
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {files.length > 0 && (
                    <div className="flex items-center justify-end mt-2">
                        <button
                            type="button"
                            onClick={clearFiles}
                            className="text-xs text-[#0b76d8] hover:text-[#bf0462] transition-colors"
                        >
                            Clear all
                        </button>
                    </div>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#e1e1e1]">
                    <div className="flex items-center gap-2 text-xs text-[#6e7680]">
                        <span>⏱️</span>
                        <span>~30 seconds</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading || files.length === 0}
                        className={`px-5 py-2 rounded-md text-sm font-semibold transition-all ${isLoading || files.length === 0
                            ? "bg-[#e1e1e1] text-[#6e7680] cursor-not-allowed"
                            : "bg-[#bf0462] text-white hover:bg-[#d10570]"
                            }`}
                    >
                        {isLoading ? "Processing..." : "Transcribe & Analyze"}
                    </button>
                </div>
            </div>
        </div>
    );
}
