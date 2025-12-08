/**
 * Bulk Upload API
 * Accepts multiple transcripts or audio URLs and processes them with job tracking
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { analyzeTranscriptMultiAgent } from "@/lib/extraction-agents";
import { analyzeTranscript, generateEmbedding, transcribeAudio } from "@/lib/gemini";
import { errorLog, debugLog } from "@/lib/helpers";

// Request schema
const BulkUploadSchema = z.object({
    type: z.enum(["transcript", "audio"]),
    items: z.array(z.string()).min(1).max(50), // Array of transcripts or audio URLs
});

// Process a single transcript (with fallback)
async function processTranscript(transcript: string, jobId: string): Promise<{
    success: boolean;
    callId?: string;
    error?: string;
}> {
    try {
        // Try multi-agent first
        let summary: string;
        let sentiment_score: number;
        let bug: { title: string; quote: string | null };
        let feature_request: { title: string; quote: string | null };
        let competitor: { name: string; quote: string | null };

        try {
            const analysis = await analyzeTranscriptMultiAgent(transcript);
            const totalFindings =
                analysis.agentOutputs.bugs.length +
                analysis.agentOutputs.features.length +
                analysis.agentOutputs.competitors.length;

            if (totalFindings > 0) {
                summary = analysis.summary;
                sentiment_score = analysis.agentOutputs.signals.sentiment_raw;
                bug = {
                    title: analysis.agentOutputs.bugs[0]?.title ?? "",
                    quote: analysis.agentOutputs.bugs[0]?.quote ?? null,
                };
                feature_request = {
                    title: analysis.agentOutputs.features[0]?.title ?? "",
                    quote: analysis.agentOutputs.features[0]?.quote ?? null,
                };
                competitor = {
                    name: analysis.agentOutputs.competitors[0]?.name ?? "",
                    quote: analysis.agentOutputs.competitors[0]?.quote ?? null,
                };
            } else {
                throw new Error("Multi-agent returned 0 findings");
            }
        } catch {
            // Fallback to legacy
            const insight = await analyzeTranscript(transcript);
            summary = insight.summary;
            sentiment_score = insight.sentiment_score;
            bug = insight.bug;
            feature_request = insight.feature_request;
            competitor = insight.competitor;
        }

        // Generate embedding
        const embedding = await generateEmbedding(summary);

        // Insert into database
        const { data, error } = await supabase
            .from("calls")
            .insert({
                transcript,
                summary,
                sentiment_score,
                bug,
                feature_request,
                competitor,
                embedding,
            })
            .select("id")
            .single();

        if (error) throw error;

        return { success: true, callId: data.id };
    } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { success: false, error: msg };
    }
}

// Process a single audio file (transcribe then analyze)
async function processAudio(audioUrl: string, jobId: string): Promise<{
    success: boolean;
    callId?: string;
    error?: string;
}> {
    try {
        debugLog(`[Audio] Transcribing: ${audioUrl}`);

        // Step 1: Transcribe audio to text
        const transcript = await transcribeAudio(audioUrl);

        if (!transcript || transcript.length < 10) {
            throw new Error("Transcription too short or empty");
        }

        debugLog(`[Audio] Transcribed ${transcript.length} chars, now analyzing...`);

        // Step 2: Process the transcript (reuse existing function)
        const result = await processTranscript(transcript, jobId);

        // Update the call record with audio_url if successful
        if (result.success && result.callId) {
            await supabase
                .from("calls")
                .update({ audio_url: audioUrl })
                .eq("id", result.callId);
        }

        return result;
    } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { success: false, error: msg };
    }
}

// Update job progress
async function updateJobProgress(
    jobId: string,
    processed: number,
    failed: number,
    errors: string[]
) {
    await supabase
        .from("jobs")
        .update({
            processed_items: processed,
            failed_items: failed,
            errors,
            updated_at: new Date().toISOString(),
        })
        .eq("id", jobId);
}

// Mark job complete
async function completeJob(
    jobId: string,
    processed: number,
    failed: number,
    errors: string[],
    results: Record<string, unknown>
) {
    await supabase
        .from("jobs")
        .update({
            status: failed === processed ? "failed" : "complete",
            processed_items: processed,
            failed_items: failed,
            errors,
            results,
            updated_at: new Date().toISOString(),
        })
        .eq("id", jobId);
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const parseResult = BulkUploadSchema.safeParse(body);

        if (!parseResult.success) {
            return NextResponse.json(
                { error: "Invalid request", details: parseResult.error.flatten() },
                { status: 400 }
            );
        }

        const { type, items } = parseResult.data;

        debugLog(`Bulk upload started: ${items.length} ${type}s`);

        // Create job record
        const { data: job, error: jobError } = await supabase
            .from("jobs")
            .insert({
                type: type === "transcript" ? "bulk_transcript" : "bulk_audio",
                status: "processing",
                total_items: items.length,
                processed_items: 0,
                failed_items: 0,
            })
            .select("id")
            .single();

        if (jobError || !job) {
            errorLog("Failed to create job:", jobError);
            return NextResponse.json(
                { error: "Failed to create job" },
                { status: 500 }
            );
        }

        const jobId = job.id;
        debugLog(`Job created: ${jobId}`);

        // Return immediately with job ID
        // Processing continues in background
        const response = NextResponse.json({
            jobId,
            message: `Processing ${items.length} ${type}s. Check /api/jobs/${jobId} for status.`,
            estimatedTimeMinutes: Math.ceil(items.length * 0.5), // ~30 sec per item
        }, { status: 202 });

        // Process items in background (fire and forget)
        // Note: In Vercel, use waitUntil() for true background processing
        setImmediate(async () => {
            let processed = 0;
            let failed = 0;
            const errors: string[] = [];
            const callIds: string[] = [];

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                debugLog(`Processing item ${i + 1}/${items.length}`);

                // Add delay between items to avoid rate limits
                if (i > 0) {
                    await new Promise(r => setTimeout(r, 2000)); // 2 sec delay
                }

                if (type === "transcript") {
                    const result = await processTranscript(item, jobId);
                    if (result.success) {
                        callIds.push(result.callId!);
                    } else {
                        failed++;
                        errors.push(`Item ${i + 1}: ${result.error}`);
                    }
                } else {
                    // Audio processing - transcribe then analyze
                    const result = await processAudio(item, jobId);
                    if (result.success) {
                        callIds.push(result.callId!);
                    } else {
                        failed++;
                        errors.push(`Item ${i + 1}: ${result.error}`);
                    }
                }

                processed++;

                // Update progress every item
                await updateJobProgress(jobId, processed, failed, errors);
            }

            // Complete the job
            await completeJob(jobId, processed, failed, errors, {
                callIds,
                successCount: processed - failed,
                failureCount: failed,
            });

            debugLog(`Job ${jobId} completed: ${processed - failed}/${processed} successful`);
        });

        return response;

    } catch (error) {
        errorLog("Bulk upload API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
