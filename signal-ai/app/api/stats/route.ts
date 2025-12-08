import { NextResponse } from "next/server";
import { runStatisticalAnalysis } from "@/lib/statistics";
import { debugLog, errorLog } from "@/lib/helpers";

/**
 * GET /api/stats
 * Returns statistical analysis of call data
 */
export async function GET() {
    try {
        debugLog("Running statistical analysis...");

        const findings = await runStatisticalAnalysis(24);

        return NextResponse.json(findings);
    } catch (error) {
        errorLog("Stats API error:", error);
        return NextResponse.json(
            { error: "Failed to run statistical analysis" },
            { status: 500 }
        );
    }
}

/**
 * POST /api/stats
 * Accepts custom time window
 */
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const hoursBack = body.hoursBack ?? 24;

        debugLog(`Running statistical analysis (${hoursBack}h)...`);

        const findings = await runStatisticalAnalysis(hoursBack);

        return NextResponse.json(findings);
    } catch (error) {
        errorLog("Stats API error:", error);
        return NextResponse.json(
            { error: "Failed to run statistical analysis" },
            { status: 500 }
        );
    }
}
