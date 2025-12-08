import { NextRequest, NextResponse } from "next/server";
import { runStatisticalAnalysis, formatEntityLabel } from "@/lib/statistics";
import { supabase } from "@/lib/supabase";
import { buildDailyDigestMessage, buildTestMessage } from "@/lib/slack-messages";
import { debugLog, errorLog } from "@/lib/helpers";

// ============================================================
// PROACTIVE SLACK DAILY PUSH
// ============================================================

const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL;

/**
 * Extract top bugs from calls data
 */
async function getTopBugs(hoursBack: number = 24) {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
        .from("calls")
        .select("bug")
        .gte("created_at", cutoff)
        .not("bug", "is", null);

    if (error || !data) return [];

    // Count bug occurrences
    const bugCounts: Record<string, number> = {};
    for (const call of data) {
        const title = call.bug?.title;
        if (title) {
            bugCounts[title] = (bugCounts[title] || 0) + 1;
        }
    }

    // Convert to array and sort
    return Object.entries(bugCounts)
        .map(([title, count]) => ({
            title: formatEntityLabel(`bug:${title}`),
            count,
            severity: count >= 5 ? "critical" : count >= 3 ? "high" : "medium",
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
}

/**
 * Extract top feature requests from calls data
 */
async function getTopFeatures(hoursBack: number = 24) {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
        .from("calls")
        .select("feature_request")
        .gte("created_at", cutoff)
        .not("feature_request", "is", null);

    if (error || !data) return [];

    const featureCounts: Record<string, number> = {};
    for (const call of data) {
        const title = call.feature_request?.title;
        if (title) {
            featureCounts[title] = (featureCounts[title] || 0) + 1;
        }
    }

    return Object.entries(featureCounts)
        .map(([title, count]) => ({
            title: formatEntityLabel(`feature:${title}`),
            count,
            priority: count >= 5 ? "must-have" : count >= 3 ? "important" : "nice-to-have",
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
}

/**
 * Extract competitor mentions with trend data
 */
async function getTopCompetitors(hoursBack: number = 24) {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();
    const previousCutoff = new Date(Date.now() - hoursBack * 2 * 60 * 60 * 1000).toISOString();

    // Current period
    const { data: currentData } = await supabase
        .from("calls")
        .select("competitor")
        .gte("created_at", cutoff)
        .not("competitor", "is", null);

    // Previous period for trend
    const { data: previousData } = await supabase
        .from("calls")
        .select("competitor")
        .gte("created_at", previousCutoff)
        .lt("created_at", cutoff)
        .not("competitor", "is", null);

    const currentCounts: Record<string, number> = {};
    const previousCounts: Record<string, number> = {};

    for (const call of currentData ?? []) {
        const name = call.competitor?.name;
        if (name) currentCounts[name] = (currentCounts[name] || 0) + 1;
    }

    for (const call of previousData ?? []) {
        const name = call.competitor?.name;
        if (name) previousCounts[name] = (previousCounts[name] || 0) + 1;
    }

    return Object.entries(currentCounts)
        .map(([name, count]) => {
            const previous = previousCounts[name] || 0;
            const changePercent = previous > 0
                ? Math.round(((count - previous) / previous) * 100)
                : count > 0 ? 100 : 0;

            return { name, count, changePercent };
        })
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
}

/**
 * Find potential case study opportunities
 */
async function getCaseStudyOpportunities(hoursBack: number = 24) {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
        .from("calls")
        .select("summary, transcript")
        .gte("created_at", cutoff)
        .gte("sentiment_score", 8); // High sentiment = potential case study

    if (error || !data || data.length === 0) return [];

    // Look for positive indicators in transcripts
    const positivePatterns = [
        /saved?\s+(\d+\s*(hours?|%|percent|minutes?|days?))/i,
        /increased?\s+(\d+\s*%)/i,
        /love\s+(the|this|your)/i,
        /recommend/i,
        /great\s+(experience|product|tool)/i,
    ];

    const opportunities = [];

    for (const call of data.slice(0, 5)) {
        const transcript = call.transcript || "";
        const matchedQuote = positivePatterns
            .map(p => transcript.match(p))
            .find(m => m);

        if (matchedQuote) {
            // Extract a snippet around the match
            const matchIndex = transcript.indexOf(matchedQuote[0]);
            const start = Math.max(0, matchIndex - 20);
            const end = Math.min(transcript.length, matchIndex + matchedQuote[0].length + 30);
            const quote = transcript.slice(start, end).trim();

            opportunities.push({
                company: "Customer", // We don't have company names stored
                quote: quote.length > 100 ? quote.slice(0, 100) + "..." : quote,
                strength: "moderate" as const,
            });
        }
    }

    return opportunities.slice(0, 3);
}

/**
 * Send message to Slack webhook
 */
async function sendToSlack(message: { text: string; blocks: unknown[] }): Promise<boolean> {
    if (!SLACK_WEBHOOK_URL) {
        errorLog("SLACK_WEBHOOK_URL not configured");
        return false;
    }

    try {
        const response = await fetch(SLACK_WEBHOOK_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(message),
        });

        if (!response.ok) {
            const errorText = await response.text();
            errorLog("Slack webhook error:", errorText);
            return false;
        }

        debugLog("Slack message sent successfully");
        return true;
    } catch (error) {
        errorLog("Failed to send Slack message:", error);
        return false;
    }
}

// ============================================================
// ROUTE HANDLERS
// ============================================================

/**
 * GET - Triggered by Vercel Cron or manual test
 * Generates and sends the daily digest
 */
export async function GET(request: NextRequest) {
    debugLog("Daily push triggered (GET)");

    // Check for test mode
    const { searchParams } = new URL(request.url);
    const testMode = searchParams.get("test") === "true";

    if (testMode) {
        debugLog("Test mode - sending test message");
        const success = await sendToSlack(buildTestMessage());
        return NextResponse.json({
            success,
            message: success ? "Test message sent to Slack" : "Failed to send test message",
        });
    }

    try {
        // Gather all data
        debugLog("Running statistical analysis...");
        const findings = await runStatisticalAnalysis(24);

        debugLog("Fetching top bugs...");
        const topBugs = await getTopBugs(24);

        debugLog("Fetching top features...");
        const topFeatures = await getTopFeatures(24);

        debugLog("Fetching top competitors...");
        const topCompetitors = await getTopCompetitors(24);

        debugLog("Finding case study opportunities...");
        const caseStudies = await getCaseStudyOpportunities(24);

        // Build the message
        const dashboardUrl = process.env.NEXT_PUBLIC_APP_URL
            ? `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`
            : undefined;

        const message = buildDailyDigestMessage({
            findings,
            topBugs,
            topFeatures,
            topCompetitors,
            caseStudies,
            dashboardUrl,
        });

        // Send to Slack
        const success = await sendToSlack(message);

        if (success) {
            debugLog("Daily digest sent successfully");
            return NextResponse.json({
                success: true,
                message: "Daily digest sent to Slack",
                stats: {
                    callsAnalyzed: findings.sampleSize,
                    bugs: topBugs.length,
                    features: topFeatures.length,
                    competitors: topCompetitors.length,
                    caseStudies: caseStudies.length,
                },
            });
        } else {
            return NextResponse.json(
                { success: false, error: "Failed to send to Slack webhook" },
                { status: 500 }
            );
        }
    } catch (error) {
        errorLog("Daily push error:", error);
        return NextResponse.json(
            { success: false, error: String(error) },
            { status: 500 }
        );
    }
}

/**
 * POST - Manual trigger with optional parameters
 */
export async function POST(request: NextRequest) {
    debugLog("Daily push triggered (POST)");

    try {
        const body = await request.json().catch(() => ({}));
        const hoursBack = body.hoursBack || 24;

        // Same logic as GET but with configurable hours
        const findings = await runStatisticalAnalysis(hoursBack);
        const topBugs = await getTopBugs(hoursBack);
        const topFeatures = await getTopFeatures(hoursBack);
        const topCompetitors = await getTopCompetitors(hoursBack);
        const caseStudies = await getCaseStudyOpportunities(hoursBack);

        const dashboardUrl = process.env.NEXT_PUBLIC_APP_URL
            ? `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`
            : undefined;

        const message = buildDailyDigestMessage({
            findings,
            topBugs,
            topFeatures,
            topCompetitors,
            caseStudies,
            dashboardUrl,
        });

        const success = await sendToSlack(message);

        return NextResponse.json({
            success,
            message: success ? "Daily digest sent to Slack" : "Failed to send",
            stats: {
                callsAnalyzed: findings.sampleSize,
                bugs: topBugs.length,
                features: topFeatures.length,
                competitors: topCompetitors.length,
                caseStudies: caseStudies.length,
            },
        });
    } catch (error) {
        errorLog("Daily push POST error:", error);
        return NextResponse.json(
            { success: false, error: String(error) },
            { status: 500 }
        );
    }
}
