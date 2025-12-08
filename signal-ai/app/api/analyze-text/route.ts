import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeTranscriptMultiAgent } from "@/lib/extraction-agents";
import { analyzeTranscript, generateEmbedding } from "@/lib/gemini";
import { supabase } from "@/lib/supabase";
import { errorLog, debugLog } from "@/lib/helpers";
import type { Insight } from "@/types/insights";

// Request body schema
const RequestSchema = z.object({
    transcript: z.string().min(10, "Transcript must be at least 10 characters"),
    // Optional: force legacy single-LLM mode
    useLegacy: z.boolean().optional().default(false),
});

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const parseResult = RequestSchema.safeParse(body);

        if (!parseResult.success) {
            return NextResponse.json(
                { error: "Invalid request", details: parseResult.error.flatten() },
                { status: 400 }
            );
        }

        const { transcript, useLegacy } = parseResult.data;

        // Try multi-agent system first (unless legacy mode requested)
        if (!useLegacy) {
            debugLog("Trying 5-agent system...");

            try {
                const analysis = await analyzeTranscriptMultiAgent(transcript);
                const totalFindings =
                    analysis.agentOutputs.bugs.length +
                    analysis.agentOutputs.features.length +
                    analysis.agentOutputs.competitors.length;

                debugLog(`Multi-agent result: ${totalFindings} findings, score ${analysis.scores.finalScore}`);

                // If multi-agent found anything, use it
                if (totalFindings > 0) {
                    const insight: Insight = {
                        summary: analysis.summary,
                        sentiment_score: analysis.agentOutputs.signals.sentiment_raw,
                        bug: {
                            title: analysis.agentOutputs.bugs[0]?.title ?? "",
                            quote: analysis.agentOutputs.bugs[0]?.quote ?? null,
                        },
                        feature_request: {
                            title: analysis.agentOutputs.features[0]?.title ?? "",
                            quote: analysis.agentOutputs.features[0]?.quote ?? null,
                        },
                        competitor: {
                            name: analysis.agentOutputs.competitors[0]?.name ?? "",
                            quote: analysis.agentOutputs.competitors[0]?.quote ?? null,
                        },
                        created_at: new Date().toISOString(),
                    };

                    const embedding = await generateEmbedding(analysis.summary);

                    const { data, error } = await supabase
                        .from("calls")
                        .insert({
                            transcript,
                            summary: analysis.summary,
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
                    }

                    return NextResponse.json({
                        ...insight,
                        created_at: data?.created_at ?? insight.created_at,
                        _analysis: {
                            mode: "multi-agent",
                            scores: analysis.scores,
                            allBugs: analysis.agentOutputs.bugs,
                            allFeatures: analysis.agentOutputs.features,
                            allCompetitors: analysis.agentOutputs.competitors,
                            caseStudy: analysis.agentOutputs.caseStudy,
                            processingTimeMs: analysis.processingTimeMs,
                        },
                    }, { status: 200 });
                }

                debugLog("Multi-agent returned 0 findings, falling back to legacy");
            } catch (e) {
                errorLog("Multi-agent failed, using legacy:", e);
            }
        }

        // Fallback: Legacy single-LLM analysis
        debugLog("Using legacy single-LLM analysis");
        const insight = await analyzeTranscript(transcript);
        const embedding = await generateEmbedding(insight.summary);

        const { data, error } = await supabase
            .from("calls")
            .insert({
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
        }

        return NextResponse.json({
            ...insight,
            created_at: data?.created_at ?? insight.created_at,
            _analysis: {
                mode: "legacy",
            },
        }, { status: 200 });

    } catch (error) {
        errorLog("analyze-text API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
