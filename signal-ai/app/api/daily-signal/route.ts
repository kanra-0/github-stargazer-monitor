import { NextResponse } from "next/server";
import { generateThemeName } from "@/lib/gemini";
import { fetchTodaysCalls, clusterCalls, extractEvidenceQuotes } from "@/lib/similarity";
import { computeSeverity } from "@/lib/helpers";
import type { ThemeCluster } from "@/types/themes";
import { debugLog, errorLog } from "@/lib/helpers";

/**
 * POST /api/daily-signal
 * 
 * Per SPEC.md:
 * - Fetch today's calls
 * - Find similarity neighbors via pgvector
 * - Cluster when ≥2 calls share theme
 * - Compute: call_count_today, call_percent_today, spike_vs_threshold (vs threshold=2)
 * - Gemini Pro names theme
 * - Output: Array of ThemeCluster
 */
export async function POST() {
    try {
        debugLog("Generating daily signal...");

        // Step 1: Fetch today's calls (last 24 hours per SPEC.md)
        const todaysCalls = await fetchTodaysCalls();
        const totalCalls = todaysCalls.length;

        if (totalCalls === 0) {
            debugLog("No calls found for today");
            return NextResponse.json([]);
        }

        debugLog(`Found ${totalCalls} calls today`);

        // Step 2: Cluster similar calls
        const clusters = clusterCalls(todaysCalls, 0.5);
        debugLog(`Found ${clusters.length} clusters`);

        if (clusters.length === 0) {
            debugLog("No clusters formed (need ≥2 similar calls)");
            return NextResponse.json([]);
        }

        // Step 3: Build ThemeCluster objects
        const themeClusters: ThemeCluster[] = [];
        const THRESHOLD = 2; // Per SPEC.md: threshold=2

        for (const cluster of clusters) {
            const callCount = cluster.calls.length;
            const callPercent = Math.round((callCount / totalCalls) * 100);
            const spikeVsThreshold = callCount - THRESHOLD;

            // Per SPEC.md: If spike_vs_threshold < 1 → do not show card
            if (spikeVsThreshold < 1) {
                debugLog(`Skipping cluster with spike ${spikeVsThreshold} (below threshold)`);
                continue;
            }

            // Get summaries for theme naming
            const summaries = cluster.calls.map((c) => c.summary);

            // Generate theme name using Gemini
            const themeName = await generateThemeName(summaries);

            // Compute severity based on call_percent_today per SPEC.md
            const severity = computeSeverity(callPercent);

            // Extract evidence quotes
            const evidenceQuotes = extractEvidenceQuotes(cluster.calls, 3);

            const themeCluster: ThemeCluster = {
                theme_name: themeName,
                call_count_today: callCount,
                call_percent_today: callPercent,
                spike_vs_threshold: spikeVsThreshold,
                severity,
                evidence_quotes: evidenceQuotes,
                created_at: new Date().toISOString(),
            };

            themeClusters.push(themeCluster);

            // Small delay to avoid rate limiting on Gemini
            await new Promise((resolve) => setTimeout(resolve, 500));
        }

        // Sort by severity (Critical first)
        const severityOrder = { Critical: 0, High: 1, Medium: 2, Low: 3 };
        themeClusters.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

        debugLog(`Returning ${themeClusters.length} theme clusters`);
        return NextResponse.json(themeClusters);
    } catch (error) {
        errorLog("Daily signal API error:", error);
        return NextResponse.json(
            { error: "Failed to generate daily signal" },
            { status: 500 }
        );
    }
}

/**
 * GET handler for convenience
 */
export async function GET() {
    return POST();
}
