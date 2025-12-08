"use client";

import { useState, useCallback } from "react";
import { NavHeader } from "@/components/NavHeader";
import { MiniHero } from "@/components/MiniHero";
import { TranscriptInputCard } from "@/components/TranscriptInputCard";
import { AudioInputCard } from "@/components/AudioInputCard";
import { InsightReceipt } from "@/components/InsightReceipt";
import { debugLog, errorLog } from "@/lib/helpers";
import type { Insight } from "@/types/insights";

export default function FastLanePage() {
  const [insight, setInsight] = useState<Insight | null>(null);
  const [priorityScore, setPriorityScore] = useState<number | undefined>();
  const [calculation, setCalculation] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyzeSingle = useCallback(async (transcript: string) => {
    setIsLoading(true);
    setError(null);
    setInsight(null);
    try {
      debugLog("Analyzing single transcript...");
      const response = await fetch("/api/analyze-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Analysis failed");
      }
      const data = await response.json();
      debugLog("Analysis complete:", data.summary);
      setInsight(data);
      setPriorityScore(data.priorityScore);
      setCalculation(data.calculation);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      errorLog("Analysis error:", message);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleAnalyzeBulk = useCallback(async (transcripts: string[]) => {
    setIsLoading(true);
    setError(null);
    setInsight(null);
    try {
      debugLog(`Analyzing ${transcripts.length} transcripts...`);
      const response = await fetch("/api/bulk-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "transcript", items: transcripts }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Bulk analysis failed");
      }
      const data = await response.json();
      debugLog("Bulk job created:", data.jobId);
      alert(`✅ Bulk job started! ${transcripts.length} transcripts queued. Check the Daily Signal page for results.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      errorLog("Bulk analysis error:", message);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleAnalyzeSingleAudio = useCallback(async (file: File) => {
    setIsAudioLoading(true);
    setError(null);
    setInsight(null);
    try {
      debugLog("Uploading audio file...");
      const formData = new FormData();
      formData.append("file", file);

      const uploadResponse = await fetch("/api/analyze-audio", {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorData = await uploadResponse.json();
        throw new Error(errorData.error || "Audio analysis failed");
      }

      const data = await uploadResponse.json();
      debugLog("Audio analysis complete:", data.summary);
      setInsight(data);
      setPriorityScore(data.priorityScore);
      setCalculation(data.calculation);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      errorLog("Audio analysis error:", message);
      setError(message);
    } finally {
      setIsAudioLoading(false);
    }
  }, []);

  const handleAnalyzeBulkAudio = useCallback(async (files: File[]) => {
    setIsAudioLoading(true);
    setError(null);
    setInsight(null);
    try {
      debugLog(`Processing ${files.length} audio files...`);
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        await fetch("/api/analyze-audio", {
          method: "POST",
          body: formData,
        });
      }
      alert(`✅ ${files.length} audio files processed! Check the Daily Signal page for results.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error";
      errorLog("Bulk audio error:", message);
      setError(message);
    } finally {
      setIsAudioLoading(false);
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f8fd]">
      <NavHeader />

      <MiniHero
        badge="AI-Powered Analysis"
        title="Turn Every Call Into Revenue Signals"
        subtitle="Fast Lane prevents lost deals today. Paste a transcript or upload audio to get instant insights."
      />

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-10">
        {/* Input Section */}
        <section className="mb-10">
          <div className="grid md:grid-cols-2 gap-6">
            <TranscriptInputCard
              onAnalyzeSingle={handleAnalyzeSingle}
              onAnalyzeBulk={handleAnalyzeBulk}
              isLoading={isLoading}
            />
            <AudioInputCard
              onAnalyzeSingle={handleAnalyzeSingleAudio}
              onAnalyzeBulk={handleAnalyzeBulkAudio}
              isLoading={isAudioLoading}
            />
          </div>
        </section>

        {/* Error Display */}
        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <div className="flex items-start gap-3">
              <span className="text-lg">⚠️</span>
              <div>
                <p className="font-semibold">Analysis Error</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Results Section */}
        {insight && (
          <section>
            <h2 className="text-lg font-bold text-[#1c304b] mb-4">Analysis Result</h2>
            <InsightReceipt
              insight={insight}
              priorityScore={priorityScore}
              calculation={calculation}
            />
          </section>
        )}

        {/* Empty State */}
        {!insight && !error && !isLoading && !isAudioLoading && (
          <div className="bg-white rounded-lg border border-[#e1e1e1] p-12 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-[#f4f8fd] rounded-lg flex items-center justify-center">
              <span className="text-3xl">💬</span>
            </div>
            <h3 className="text-lg font-bold text-[#1c304b] mb-2">
              Ready to Analyze
            </h3>
            <p className="text-sm text-[#6e7680] max-w-md mx-auto">
              Paste a call transcript or upload an audio file above to extract
              bugs, feature requests, competitor mentions, and more.
            </p>
          </div>
        )}
      </main>

      {/* VWO-style Stats Banner */}
      <section className="bg-[#f4f8fd] border-t border-b border-[#e1e1e1] py-10 mt-8">
        <div className="max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <p className="text-3xl font-bold text-[#26134d]">3361</p>
              <p className="text-sm text-[#6e7680] mt-1">Calls analyzed so far</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-[#26134d]">7170</p>
              <p className="text-sm text-[#6e7680] mt-1">Insights extracted</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-[#26134d]">1083</p>
              <p className="text-sm text-[#6e7680] mt-1">Bugs detected</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-[#bf0462]">95%</p>
              <p className="text-sm text-[#6e7680] mt-1">Accuracy</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-[#e1e1e1]">
        <div className="max-w-5xl mx-auto px-6 py-6 text-center">
          <p className="text-xs text-[#6e7680]">
            Signal AI • Evidence + Volume = Action
          </p>
        </div>
      </footer>
    </div>
  );
}
