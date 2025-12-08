"use client";

import { useState, useRef, useCallback, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { debugLog, errorLog } from "@/lib/helpers";

interface AudioUploadProps {
    onAnalyze?: (audioUrl: string) => void;
    isLoading?: boolean;
}

const ACCEPTED_TYPES = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/mp4", "audio/m4a", "audio/ogg", "audio/webm"];
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export function AudioUpload({ onAnalyze, isLoading = false }: AudioUploadProps) {
    const [file, setFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const handleFileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        setError(null);
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) {
            setFile(null);
            return;
        }
        if (!ACCEPTED_TYPES.includes(selectedFile.type)) {
            setError("Invalid file type. Please upload MP3, WAV, M4A, OGG, or WebM.");
            setFile(null);
            return;
        }
        if (selectedFile.size > MAX_FILE_SIZE) {
            setError("File too large. Maximum size is 50MB.");
            setFile(null);
            return;
        }
        setFile(selectedFile);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const droppedFile = e.dataTransfer?.files?.[0];
        if (droppedFile && ACCEPTED_TYPES.includes(droppedFile.type) && droppedFile.size <= MAX_FILE_SIZE) {
            setFile(droppedFile);
            setError(null);
        }
    }, []);

    const handleUpload = useCallback(async () => {
        if (!file) return;
        setUploading(true);
        setError(null);

        try {
            debugLog("Uploading audio file:", file.name);
            const timestamp = Date.now();
            const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
            const filePath = `${timestamp}-${sanitizedName}`;

            const { data, error: uploadError } = await supabase.storage
                .from("sales-calls")
                .upload(filePath, file, { cacheControl: "3600", upsert: false });

            if (uploadError) throw new Error(uploadError.message);

            debugLog("Upload successful:", data.path);
            const { data: urlData } = supabase.storage.from("sales-calls").getPublicUrl(data.path);
            const publicUrl = urlData.publicUrl;
            debugLog("Public URL:", publicUrl);

            if (onAnalyze) onAnalyze(publicUrl);

            setFile(null);
            if (inputRef.current) inputRef.current.value = "";
        } catch (err) {
            const message = err instanceof Error ? err.message : "Upload failed";
            errorLog("Audio upload error:", message);
            setError(message);
        } finally {
            setUploading(false);
        }
    }, [file, onAnalyze]);

    const isProcessing = uploading || isLoading;

    return (
        <div className="space-y-4">
            {/* Drop Zone */}
            <div
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`relative border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all
                    ${isDragging ? "border-[#0b76d8] bg-[#0b76d8]/5" : "border-gray-200 hover:border-[#0b76d8]/50 hover:bg-gray-50"}
                    ${isProcessing ? "opacity-50 cursor-not-allowed" : ""}`}
            >
                <input
                    ref={inputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleFileChange}
                    disabled={isProcessing}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <div className="text-3xl mb-2">🎵</div>
                <p className="text-sm text-[#6e7680]">
                    {file ? (
                        <span className="text-[#1c304b] font-medium">{file.name}</span>
                    ) : (
                        <>Drop audio file or <span className="text-[#0b76d8] font-medium">browse</span></>
                    )}
                </p>
                <p className="text-xs text-[#6e7680] mt-1">MP3, WAV, M4A • Max 50MB</p>
            </div>

            {/* File Info */}
            {file && (
                <div className="flex items-center gap-3 p-3 bg-[#f4f8fd] rounded-xl">
                    <span className="text-xl">🎧</span>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#1c304b] truncate">{file.name}</p>
                        <p className="text-xs text-[#6e7680]">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
                    </div>
                    <button
                        onClick={() => { setFile(null); if (inputRef.current) inputRef.current.value = ""; }}
                        className="text-[#6e7680] hover:text-[#1c304b] transition-colors"
                    >
                        ✕
                    </button>
                </div>
            )}

            {/* Error */}
            {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                    {error}
                </div>
            )}

            {/* Submit */}
            <Button
                onClick={handleUpload}
                disabled={!file || isProcessing}
                className="w-full btn-gradient py-3 rounded-xl font-semibold"
            >
                {uploading ? (
                    <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Uploading...
                    </span>
                ) : isLoading ? (
                    <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Analyzing...
                    </span>
                ) : (
                    "Upload & Analyze →"
                )}
            </Button>
        </div>
    );
}
