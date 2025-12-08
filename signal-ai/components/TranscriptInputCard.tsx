"use client";

import { useState } from "react";

interface TranscriptInputCardProps {
    onAnalyzeSingle: (transcript: string) => void;
    onAnalyzeBulk: (transcripts: string[]) => void;
    isLoading: boolean;
}

export function TranscriptInputCard({
    onAnalyzeSingle,
    onAnalyzeBulk,
    isLoading,
}: TranscriptInputCardProps) {
    const [mode, setMode] = useState<"single" | "bulk">("single");
    const [text, setText] = useState("");

    const handleSubmit = () => {
        if (!text.trim()) return;

        if (mode === "single") {
            onAnalyzeSingle(text.trim());
        } else {
            const transcripts = text
                .split(/---+/)
                .map((t) => t.trim())
                .filter((t) => t.length > 0);
            if (transcripts.length > 0) {
                onAnalyzeBulk(transcripts);
            }
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            handleSubmit();
        }
    };

    const transcriptCount = mode === "bulk"
        ? text.split(/---+/).filter((t) => t.trim().length > 0).length
        : 0;

    return (
        <div className="bg-white border border-[#d9dde1] rounded-lg overflow-hidden border-l-4 border-l-transparent hover:border-l-[#bf0462] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
            {/* Header - VWO Style */}
            <div className="px-6 py-5 border-b border-[#e1e1e1]">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[#f4f8fd] border border-[#e1e1e1] flex items-center justify-center">
                        <svg className="w-5 h-5 text-[#bf0462]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-[#1c304b]">Transcripts</h3>
                        <p className="text-sm text-[#6e7680]">Paste call transcripts for analysis</p>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className="p-6">
                {/* Mode Toggle - VWO Pill Style */}
                <div className="flex items-center gap-2 mb-4">
                    <span className="text-xs font-medium text-[#6e7680]">Mode:</span>
                    <div className="flex gap-1">
                        <button
                            type="button"
                            onClick={() => setMode("single")}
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

                {/* Input */}
                <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                        mode === "single"
                            ? "Paste your call transcript here...\n\nPress Ctrl+Enter to analyze"
                            : "Paste multiple transcripts, separated by ---\n\nTranscript 1...\n---\nTranscript 2...\n---\nTranscript 3..."
                    }
                    className="w-full h-36 px-4 py-3 text-sm text-[#1c304b] placeholder-[#6e7680] bg-white border border-[#e1e1e1] rounded-lg resize-none focus:outline-none focus:border-[#bf0462] transition-colors"
                    disabled={isLoading}
                />

                {mode === "bulk" && transcriptCount > 0 && (
                    <p className="mt-2 text-xs text-[#6e7680]">
                        {transcriptCount} transcript{transcriptCount !== 1 ? "s" : ""} detected
                    </p>
                )}

                {/* Footer with Button - VWO Style */}
                <div className="flex items-center justify-between mt-4 pt-4 border-t border-[#e1e1e1]">
                    <div className="flex items-center gap-2 text-xs text-[#6e7680]">
                        <span>⏱️</span>
                        <span>~5 seconds</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isLoading || !text.trim()}
                        className={`px-5 py-2 rounded-md text-sm font-semibold transition-all ${isLoading || !text.trim()
                            ? "bg-[#e1e1e1] text-[#6e7680] cursor-not-allowed"
                            : "bg-[#bf0462] text-white hover:bg-[#d10570]"
                            }`}
                    >
                        {isLoading ? "Analyzing..." : mode === "single" ? "Analyze" : `Analyze ${transcriptCount || ""}`}
                    </button>
                </div>
            </div>
        </div>
    );
}
