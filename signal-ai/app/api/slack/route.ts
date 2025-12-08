import { NextRequest, NextResponse } from "next/server";
import { runStatisticalAnalysis, getTrends } from "@/lib/statistics";
import { debugLog, errorLog } from "@/lib/helpers";

// ============================================================
// SLACK BOT COMMAND HANDLERS
// ============================================================

interface SlackCommand {
    command: string;
    text: string;
    user_id: string;
    user_name: string;
    channel_id: string;
    response_url: string;
}

/**
 * Handle /signal trending - Top rising themes
 */
async function handleTrending(): Promise<string> {
    const trends = await getTrends(24, 24);
    const rising = trends.filter(t => t.direction === "up").slice(0, 5);

    if (rising.length === 0) {
        return "📊 *No significant trending topics in the last 24 hours.*";
    }

    const trendLines = rising.map((t, i) => {
        const emoji = t.changePercent > 100 ? "🔥" : t.changePercent > 50 ? "📈" : "↗️";
        return `${i + 1}. ${emoji} *${t.entity.replace(/^(bug|feature|competitor):/, "")}*: +${t.changePercent}% (${t.previousCount} → ${t.currentCount})`;
    });

    return `📈 *TRENDING UP (Last 24h)*\n\n${trendLines.join("\n")}`;
}

/**
 * Handle /signal about <topic> - Deep dive on a topic
 */
async function handleAbout(topic: string): Promise<string> {
    if (!topic) {
        return "❓ Usage: `/signal about <topic>`\nExample: `/signal about SSO`";
    }

    const trends = await getTrends(24, 168); // Compare today vs past week
    const matching = trends.filter(t =>
        t.entity.toLowerCase().includes(topic.toLowerCase())
    );

    if (matching.length === 0) {
        return `🔍 No mentions of "${topic}" found in recent calls.`;
    }

    const insights = matching.map(t => {
        const type = t.entity.split(":")[0];
        const name = t.entity.replace(/^(bug|feature|competitor):/, "");
        const trend = t.direction === "up" ? "📈 Rising" : t.direction === "down" ? "📉 Declining" : "➡️ Stable";
        return `*${name}* (${type})\n   ${trend}: ${t.changePercent > 0 ? "+" : ""}${t.changePercent}% (${t.currentCount} mentions today)`;
    });

    return `🔍 *About "${topic}"*\n\n${insights.join("\n\n")}`;
}

/**
 * Handle /signal competitors - Competitor mention summary
 */
async function handleCompetitors(): Promise<string> {
    const findings = await runStatisticalAnalysis(24);
    const compTrends = findings.trends.filter(t => t.entity.startsWith("competitor:"));

    if (compTrends.length === 0 && findings.frequencies.competitors === 0) {
        return "⚔️ *No competitor mentions detected in the last 24 hours.*";
    }

    const compLines = compTrends.map(t => {
        const name = t.entity.replace("competitor:", "");
        const threat = t.changePercent > 50 ? "🔴 High" : t.changePercent > 0 ? "🟡 Medium" : "🟢 Low";
        return `• *${name}*: ${t.currentCount} mentions (${t.changePercent > 0 ? "+" : ""}${t.changePercent}%) - ${threat} threat`;
    });

    return `⚔️ *COMPETITOR INTELLIGENCE*\n\nTotal mentions: ${findings.frequencies.competitors} / ${findings.sampleSize} calls\n\n${compLines.join("\n") || "No specific competitors identified."}`;
}

/**
 * Handle /signal urgent - Critical issues needing attention
 */
async function handleUrgent(): Promise<string> {
    const findings = await runStatisticalAnalysis(24);

    // Find critical items: high z-scores or big spikes
    const critical = findings.zScores.filter(z => z.isSignificant && z.zScore > 2);
    const spikes = findings.trends.filter(t => t.changePercent > 100);
    const anomalies = findings.anomalies;

    if (critical.length === 0 && spikes.length === 0 && anomalies.length === 0) {
        return "✅ *No urgent issues detected.* All patterns within normal range.";
    }

    const urgentItems: string[] = [];

    if (critical.length > 0) {
        urgentItems.push("*🚨 CRITICAL (Statistically Significant):*");
        critical.slice(0, 3).forEach(c => {
            urgentItems.push(`   • ${c.entity}: ${c.zScore}σ above normal (${c.count} occurrences)`);
        });
    }

    if (spikes.length > 0) {
        urgentItems.push("\n*📊 MAJOR SPIKES:*");
        spikes.slice(0, 3).forEach(s => {
            urgentItems.push(`   • ${s.entity}: +${s.changePercent}%`);
        });
    }

    if (anomalies.length > 0) {
        urgentItems.push("\n*⚠️ ANOMALIES:*");
        anomalies.slice(0, 3).forEach(a => {
            urgentItems.push(`   • ${a.description}`);
        });
    }

    return `🚨 *URGENT ISSUES*\n\n${urgentItems.join("\n")}`;
}

/**
 * Handle /signal summary - Daily executive summary
 */
async function handleSummary(): Promise<string> {
    const findings = await runStatisticalAnalysis(24);
    const { frequencies, sampleSize, confidence, trends, anomalies } = findings;

    const topTrend = trends[0];
    const topAnomaly = anomalies[0];

    let summary = `📋 *DAILY SIGNAL SUMMARY*\n\n`;
    summary += `*Calls Analyzed:* ${sampleSize}\n`;
    summary += `*Confidence:* ${Math.round(confidence * 100)}%\n\n`;

    summary += `*📊 Breakdown:*\n`;
    summary += `   • 🐛 Bugs: ${frequencies.bugs}\n`;
    summary += `   • ✨ Features: ${frequencies.features}\n`;
    summary += `   • ⚔️ Competitors: ${frequencies.competitors}\n\n`;

    if (topTrend) {
        summary += `*📈 Top Trend:*\n`;
        summary += `   ${topTrend.entity}: ${topTrend.changePercent > 0 ? "+" : ""}${topTrend.changePercent}%\n\n`;
    }

    if (topAnomaly) {
        summary += `*⚠️ Notable:*\n`;
        summary += `   ${topAnomaly.description}\n`;
    }

    return summary;
}

// ============================================================
// MAIN HANDLER
// ============================================================

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();

        // Parse Slack command data
        const command: SlackCommand = {
            command: formData.get("command") as string ?? "",
            text: formData.get("text") as string ?? "",
            user_id: formData.get("user_id") as string ?? "",
            user_name: formData.get("user_name") as string ?? "",
            channel_id: formData.get("channel_id") as string ?? "",
            response_url: formData.get("response_url") as string ?? "",
        };

        debugLog(`Slack command: ${command.command} ${command.text} from ${command.user_name}`);

        // Route to appropriate handler
        const subcommand = command.text.split(" ")[0].toLowerCase();
        const args = command.text.slice(subcommand.length).trim();

        let response: string;

        switch (subcommand) {
            case "trending":
                response = await handleTrending();
                break;
            case "about":
                response = await handleAbout(args);
                break;
            case "competitors":
                response = await handleCompetitors();
                break;
            case "urgent":
                response = await handleUrgent();
                break;
            case "summary":
                response = await handleSummary();
                break;
            case "help":
            case "":
                response = `🤖 *Signal AI Commands:*\n
• \`/signal trending\` - Top rising themes
• \`/signal about <topic>\` - Deep dive on a topic
• \`/signal competitors\` - Competitor intelligence
• \`/signal urgent\` - Critical issues
• \`/signal summary\` - Daily executive summary`;
                break;
            default:
                response = `❓ Unknown command: "${subcommand}"\nTry \`/signal help\` for available commands.`;
        }

        // Return Slack-formatted response
        return NextResponse.json({
            response_type: "in_channel",
            text: response,
        });
    } catch (error) {
        errorLog("Slack API error:", error);
        return NextResponse.json({
            response_type: "ephemeral",
            text: "❌ Error processing command. Please try again.",
        });
    }
}
