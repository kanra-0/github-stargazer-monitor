import { NextResponse } from "next/server";
import { runStatisticalAnalysis } from "@/lib/statistics";
import { runAgentPipeline, SynthesizedInsights } from "@/lib/agents";
import { debugLog, errorLog } from "@/lib/helpers";

export interface InsightsResponse {
    // Statistical foundation
    stats: {
        sampleSize: number;
        confidence: number;
        periodStart: string;
        periodEnd: string;
        frequencies: {
            bugs: number;
            features: number;
            competitors: number;
            total: number;
        };
    };
    // Agent-synthesized insights
    insights: SynthesizedInsights;
    // Metadata
    generatedAt: string;
    processingTimeMs: number;
}

/**
 * GET /api/insights
 * Returns full statistical + agent analysis
 */
export async function GET() {
    return runInsightsAnalysis(24);
}

/**
 * POST /api/insights
 * Accepts custom time window
 */
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const hoursBack = body.hoursBack ?? 24;
        return runInsightsAnalysis(hoursBack);
    } catch (error) {
        errorLog("Insights API parse error:", error);
        return runInsightsAnalysis(24);
    }
}

async function runInsightsAnalysis(hoursBack: number): Promise<NextResponse> {
    const startTime = Date.now();

    try {
        debugLog(`Running full insights analysis (${hoursBack}h)...`);

        // Step 1: Statistical Foundation
        const statFindings = await runStatisticalAnalysis(hoursBack);

        // Step 2: Agent Pipeline (parallel agents → sequential synthesizer)
        const synthesized = await runAgentPipeline(statFindings);

        const processingTime = Date.now() - startTime;

        const response: InsightsResponse = {
            stats: {
                sampleSize: statFindings.sampleSize,
                confidence: statFindings.confidence,
                periodStart: statFindings.periodStart,
                periodEnd: statFindings.periodEnd,
                frequencies: statFindings.frequencies,
            },
            insights: synthesized,
            generatedAt: new Date().toISOString(),
            processingTimeMs: processingTime,
        };

        debugLog(`Insights analysis complete in ${processingTime}ms`);
        return NextResponse.json(response);
    } catch (error) {
        errorLog("Insights API error:", error);
        return NextResponse.json(
            { error: "Failed to generate insights" },
            { status: 500 }
        );
    }
}
