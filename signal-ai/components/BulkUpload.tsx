"use client";

import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";

interface JobStatus {
    id: string;
    status: string;
    progress: {
        total: number;
        completed: number;
        failed: number;
        percent: number;
    };
    estimatedRemainingMinutes: number;
    results: Record<string, unknown> | null;
    errors: string[] | null;
}

type UploadMode = "transcript" | "audio";

export function BulkUpload() {
    const [mode, setMode] = useState<UploadMode>("transcript");
    const [transcripts, setTranscripts] = useState<string>("");
    const [audioFiles, setAudioFiles] = useState<File[]>([]);
    const [audioUrls, setAudioUrls] = useState<string>("");
    const [isUploading, setIsUploading] = useState(false);
    const [jobId, setJobId] = useState<string | null>(null);
    const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const parseTranscripts = (text: string): string[] => {
        return text.split(/---+/).map(t => t.trim()).filter(t => t.length >= 10);
    };

    const parseAudioUrls = (text: string): string[] => {
        return text.split(/\n/).map(url => url.trim()).filter(url => url.startsWith("http"));
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        const audioOnly = files.filter(f =>
            f.type.startsWith("audio/") || f.name.match(/\.(mp3|wav|m4a|webm)$/i)
        );
        setAudioFiles(prev => [...prev, ...audioOnly]);
    };

    const removeFile = (index: number) => {
        setAudioFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleUpload = useCallback(async () => {
        let items: string[] = [];
        const uploadType: "transcript" | "audio" = mode;

        if (mode === "transcript") {
            items = parseTranscripts(transcripts);
            if (items.length === 0) {
                setError("Enter at least one transcript (min 10 chars, separated by ---)");
                return;
            }
        } else {
            if (audioFiles.length > 0) {
                setError("Uploading files...");
                const uploadedUrls: string[] = [];
                for (const file of audioFiles) {
                    try {
                        const formData = new FormData();
                        formData.append("file", file);
                        const response = await fetch("/api/upload-audio", { method: "POST", body: formData });
                        if (response.ok) {
                            const data = await response.json();
                            uploadedUrls.push(data.url);
                        }
                    } catch { }
                }
                items = uploadedUrls;
            } else {
                items = parseAudioUrls(audioUrls);
            }
            if (items.length === 0) {
                setError("Add audio files or enter URLs");
                return;
            }
        }

        setIsUploading(true);
        setError(null);

        try {
            const response = await fetch("/api/bulk-upload", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: uploadType, items }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || "Upload failed");
            setJobId(data.jobId);
            pollJobStatus(data.jobId);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Upload failed");
            setIsUploading(false);
        }
    }, [mode, transcripts, audioFiles, audioUrls]);

    const pollJobStatus = useCallback(async (id: string) => {
        const checkStatus = async () => {
            try {
                const response = await fetch(`/api/jobs/${id}`);
                const data = await response.json();
                if (response.ok) {
                    setJobStatus(data);
                    if (data.status === "processing") {
                        setTimeout(checkStatus, 3000);
                    } else {
                        setIsUploading(false);
                    }
                }
            } catch { }
        };
        checkStatus();
    }, []);

    const resetForm = () => {
        setJobId(null);
        setJobStatus(null);
        setTranscripts("");
        setAudioFiles([]);
        setAudioUrls("");
        setError(null);
    };

    const transcriptCount = parseTranscripts(transcripts).length;
    const audioCount = audioFiles.length + parseAudioUrls(audioUrls).length;

    if (jobId && jobStatus) {
        return (
            <div className="space-y-4">
                {/* Progress */}
                <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                        <span className={`font-medium ${jobStatus.status === "complete" ? "text-green-600" :
                                jobStatus.status === "failed" ? "text-red-600" : "text-[#0b76d8]"
                            }`}>
                            {jobStatus.status === "processing" ? "⏳ Processing..." :
                                jobStatus.status === "complete" ? "✅ Complete" : "❌ Failed"}
                        </span>
                        <span className="text-[#6e7680]">{jobStatus.progress.completed}/{jobStatus.progress.total}</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                        <div
                            className="h-2 rounded-full transition-all duration-500 bg-gradient-to-r from-[#089d52] to-[#0fc56a]"
                            style={{ width: `${jobStatus.progress.percent}%` }}
                        />
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-2 bg-green-50 rounded-lg">
                        <div className="text-xl font-bold text-green-600">{jobStatus.progress.completed - jobStatus.progress.failed}</div>
                        <div className="text-xs text-green-600/70">Success</div>
                    </div>
                    <div className="p-2 bg-red-50 rounded-lg">
                        <div className="text-xl font-bold text-red-500">{jobStatus.progress.failed}</div>
                        <div className="text-xs text-red-500/70">Failed</div>
                    </div>
                    <div className="p-2 bg-blue-50 rounded-lg">
                        <div className="text-xl font-bold text-blue-600">{jobStatus.estimatedRemainingMinutes}m</div>
                        <div className="text-xs text-blue-600/70">ETA</div>
                    </div>
                </div>

                {/* Actions */}
                {jobStatus.status === "complete" && (
                    <div className="flex gap-2">
                        <Button onClick={() => window.location.href = "/dashboard"} className="flex-1 btn-gradient rounded-xl">
                            Dashboard →
                        </Button>
                        <Button onClick={resetForm} variant="outline" className="rounded-xl">
                            Upload More
                        </Button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Mode Toggle */}
            <div className="flex gap-2 p-1 bg-gray-100 rounded-lg">
                <button
                    onClick={() => setMode("transcript")}
                    className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-all ${mode === "transcript" ? "bg-white shadow text-[#1c304b]" : "text-[#6e7680] hover:text-[#1c304b]"
                        }`}
                >
                    📝 Text
                </button>
                <button
                    onClick={() => setMode("audio")}
                    className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-all ${mode === "audio" ? "bg-white shadow text-[#1c304b]" : "text-[#6e7680] hover:text-[#1c304b]"
                        }`}
                >
                    🎤 Audio
                </button>
            </div>

            {mode === "transcript" ? (
                <>
                    <textarea
                        className="w-full h-32 px-4 py-3 bg-[#f4f8fd] border border-gray-200 rounded-xl text-sm text-[#2b3945] placeholder:text-[#6e7680] resize-none focus:border-[#089d52] focus:ring-2 focus:ring-[#089d52]/10"
                        placeholder={`Transcript 1...\n---\nTranscript 2...\n---\nTranscript 3...`}
                        value={transcripts}
                        onChange={(e) => setTranscripts(e.target.value)}
                        disabled={isUploading}
                    />
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[#6e7680]">{transcriptCount} transcript{transcriptCount !== 1 ? "s" : ""}</span>
                        <Button
                            onClick={handleUpload}
                            disabled={isUploading || transcriptCount === 0}
                            className="btn-gradient rounded-xl px-6"
                        >
                            {isUploading ? "Processing..." : `Upload ${transcriptCount} →`}
                        </Button>
                    </div>
                </>
            ) : (
                <>
                    <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center cursor-pointer hover:border-[#089d52]/50 hover:bg-gray-50 transition-all"
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="audio/*"
                            multiple
                            className="hidden"
                            onChange={handleFileSelect}
                            disabled={isUploading}
                        />
                        <div className="text-2xl mb-1">🎵</div>
                        <p className="text-sm text-[#6e7680]">Click to add audio files</p>
                    </div>

                    {audioFiles.length > 0 && (
                        <div className="space-y-2 max-h-24 overflow-y-auto">
                            {audioFiles.map((file, i) => (
                                <div key={i} className="flex items-center justify-between p-2 bg-[#f4f8fd] rounded-lg text-sm">
                                    <span className="truncate flex-1">{file.name}</span>
                                    <button onClick={() => removeFile(i)} className="text-[#6e7680] hover:text-red-500 ml-2">✕</button>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[#6e7680]">{audioCount} file{audioCount !== 1 ? "s" : ""}</span>
                        <Button
                            onClick={handleUpload}
                            disabled={isUploading || audioCount === 0}
                            className="btn-gradient rounded-xl px-6"
                        >
                            {isUploading ? "Processing..." : `Upload ${audioCount} →`}
                        </Button>
                    </div>
                </>
            )}

            {error && (
                <p className="text-sm text-red-600">{error}</p>
            )}
        </div>
    );
}
