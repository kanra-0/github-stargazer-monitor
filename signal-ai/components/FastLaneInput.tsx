"use client";

import { useState, useCallback, type KeyboardEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { debugLog } from "@/lib/helpers";

interface FastLaneInputProps {
    onAnalyze?: (transcript: string) => void;
    isLoading?: boolean;
}

export function FastLaneInput({ onAnalyze, isLoading = false }: FastLaneInputProps) {
    const [transcript, setTranscript] = useState("");

    const handleSubmit = useCallback(
        (e?: FormEvent<HTMLFormElement>) => {
            e?.preventDefault();
            if (transcript.trim()) {
                if (onAnalyze) {
                    onAnalyze(transcript);
                } else {
                    debugLog("Analyzing transcript:", transcript);
                }
            }
        },
        [transcript, onAnalyze]
    );

    const handleKeyDown = useCallback(
        (e: KeyboardEvent<HTMLTextAreaElement>) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleSubmit();
            }
        },
        [handleSubmit]
    );

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <label htmlFor="transcript-input" className="sr-only">
                Sales call transcript
            </label>
            <textarea
                id="transcript-input"
                aria-label="Sales call transcript"
                placeholder="Paste your sales call transcript here..."
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={5}
                className="w-full px-4 py-3 bg-[#f4f8fd] border border-gray-200 rounded-xl text-[#2b3945] placeholder:text-[#6e7680] resize-none focus:border-[#bf0462] focus:ring-2 focus:ring-[#bf0462]/10 transition-all"
            />
            <Button
                type="submit"
                disabled={!transcript.trim() || isLoading}
                className="w-full btn-gradient py-3 rounded-xl font-semibold"
            >
                {isLoading ? (
                    <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Analyzing...
                    </span>
                ) : (
                    "Analyze Call →"
                )}
            </Button>
            <p className="text-xs text-[#6e7680] text-center">
                Press <kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-[#2b3945] font-mono text-[10px]">Ctrl</kbd>+<kbd className="px-1.5 py-0.5 bg-gray-100 rounded text-[#2b3945] font-mono text-[10px]">Enter</kbd> to submit
            </p>
        </form>
    );
}
