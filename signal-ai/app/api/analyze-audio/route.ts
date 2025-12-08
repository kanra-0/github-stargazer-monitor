import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { transcribeAudio, analyzeTranscript, generateEmbedding } from "@/lib/gemini";
import { supabase } from "@/lib/supabase";
import { errorLog, debugLog } from "@/lib/helpers";

/**
 * POST /api/analyze-audio
 * 
 * Per SPEC.md:
 * Input: { "audioUrl": "https://..." }
 * Behavior: Gemini Flash → transcript → insight → embedding
 * Output: Same shape as /analyze-text (Insight object)
 */

// Request body schema
const RequestSchema = z.object({
    audioUrl: z.string().url("Must be a valid URL"),
});

export async function POST(request: NextRequest) {
    try {
        // Parse and validate request body
        const body = await request.json();
        const parseResult = RequestSchema.safeParse(body);

        if (!parseResult.success) {
            return NextResponse.json(
                { error: "Invalid request", details: parseResult.error.flatten() },
                { status: 400 }
            );
        }

        const { audioUrl } = parseResult.data;

        debugLog("Analyzing audio from:", audioUrl);

        // Step 1: Transcribe audio with Gemini Flash
        const transcript = await transcribeAudio(audioUrl);

        debugLog("Transcript generated, length:", transcript.length);

        // Step 2: Analyze transcript (same as /analyze-text)
        const insight = await analyzeTranscript(transcript);

        debugLog("Analysis complete:", insight.summary);

        // Step 3: Generate embedding from the summary
        const embedding = await generateEmbedding(insight.summary);

        debugLog("Embedding generated, dimensions:", embedding.length);

        // Step 4: Insert into database with audio_url
        const { data, error } = await supabase
            .from("calls")
            .insert({
                audio_url: audioUrl,
                transcript,
                summary: insight.summary,
                sentiment_score: insight.sentiment_score,
                bug: insight.bug,
                feature_request: insight.feature_request,
                competitor: insight.competitor,
                embedding,
            })
            .select("id, created_at")
            .single();

        if (error) {
            errorLog("Database insert failed:", error);
            // Still return the insight even if DB fails
            return NextResponse.json(insight, { status: 200 });
        }

        debugLog("Inserted into database:", data.id);

        // Return the insight with the database created_at
        return NextResponse.json(
            {
                ...insight,
                created_at: data.created_at,
            },
            { status: 200 }
        );
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        errorLog("analyze-audio API error:", errorMessage);

        return NextResponse.json(
            { error: errorMessage || "Internal server error" },
            { status: 500 }
        );
    }
}
