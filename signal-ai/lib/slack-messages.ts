/**
 * Slack Message Builder - Rich Block Kit formatting for daily digest
 */

import type { StatisticalFindings, TrendData } from "@/lib/statistics";

// ============================================================
// TYPES
// ============================================================

interface SlackBlock {
    type: string;
    text?: {
        type: string;
        text: string;
        emoji?: boolean;
    };
    elements?: Array<{
        type: string;
        text?: string | { type: string; text: string; emoji?: boolean };
        style?: string;
        url?: string;
        action_id?: string;
    }>;
    accessory?: {
        type: string;
        text: { type: string; text: string; emoji?: boolean };
        url?: string;
        action_id?: string;
    };
}

interface SlackMessage {
    text: string; // Fallback text for notifications
    blocks: SlackBlock[];
}

interface CaseStudyOpportunity {
    company: string;
    quote: string;
    strength: "strong" | "moderate" | "weak";
}

interface DailyDigestData {
    findings: StatisticalFindings;
    topBugs: Array<{ title: string; count: number; severity: string }>;
    topFeatures: Array<{ title: string; count: number; priority: string }>;
    topCompetitors: Array<{ name: string; count: number; changePercent: number }>;
    caseStudies: CaseStudyOpportunity[];
    dashboardUrl?: string;
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function getSeverityEmoji(count: number, changePercent: number): string {
    if (count >= 5 || changePercent >= 100) return "🔴";
    if (count >= 3 || changePercent >= 50) return "🟡";
    return "🟢";
}

function getTrendArrow(direction: string): string {
    switch (direction) {
        case "up": return "📈";
        case "down": return "📉";
        case "new": return "🆕";
        default: return "➡️";
    }
}

function formatPercentChange(percent: number): string {
    if (percent === 0) return "";
    return percent > 0 ? `(+${percent}%)` : `(${percent}%)`;
}

// ============================================================
// SECTION BUILDERS
// ============================================================

function buildHeader(sampleSize: number, confidence: number): SlackBlock[] {
    const date = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    });

    return [
        {
            type: "header",
            text: {
                type: "plain_text",
                text: "📡 Signal AI Daily Digest",
                emoji: true,
            },
        },
        {
            type: "context",
            elements: [
                {
                    type: "mrkdwn",
                    text: `${date} • *${sampleSize} calls analyzed* • ${Math.round(confidence * 100)}% confidence`,
                },
            ],
        },
        {
            type: "divider",
        } as SlackBlock,
    ];
}

function buildBugSection(bugs: Array<{ title: string; count: number; severity: string }>): SlackBlock[] {
    if (bugs.length === 0) {
        return [{
            type: "section",
            text: {
                type: "mrkdwn",
                text: "🐛 *BUGS*\n_No bug reports in the last 24 hours_ ✅",
            },
        }];
    }

    const bugLines = bugs.slice(0, 5).map((bug, i) => {
        const emoji = getSeverityEmoji(bug.count, 0);
        return `${i + 1}. *${bug.title}* — ${bug.count} mention${bug.count > 1 ? "s" : ""} ${emoji}`;
    }).join("\n");

    return [{
        type: "section",
        text: {
            type: "mrkdwn",
            text: `🐛 *TOP BUGS*\n${bugLines}`,
        },
    }];
}

function buildFeatureSection(features: Array<{ title: string; count: number; priority: string }>): SlackBlock[] {
    if (features.length === 0) {
        return [{
            type: "section",
            text: {
                type: "mrkdwn",
                text: "✨ *FEATURE REQUESTS*\n_No feature requests in the last 24 hours_",
            },
        }];
    }

    const featureLines = features.slice(0, 5).map((f, i) => {
        const priority = f.priority === "must-have" ? "🔥" : f.priority === "important" ? "⭐" : "";
        return `${i + 1}. *${f.title}* — ${f.count} request${f.count > 1 ? "s" : ""} ${priority}`;
    }).join("\n");

    return [{
        type: "section",
        text: {
            type: "mrkdwn",
            text: `✨ *FEATURE REQUESTS*\n${featureLines}`,
        },
    }];
}

function buildCompetitorSection(competitors: Array<{ name: string; count: number; changePercent: number }>): SlackBlock[] {
    if (competitors.length === 0) {
        return [{
            type: "section",
            text: {
                type: "mrkdwn",
                text: "⚔️ *COMPETITOR INTEL*\n_No competitor mentions detected_ ✅",
            },
        }];
    }

    const compLines = competitors.slice(0, 5).map((c) => {
        const emoji = getSeverityEmoji(c.count, c.changePercent);
        const change = formatPercentChange(c.changePercent);
        return `• *${c.name}*: ${c.count} mentions ${change} ${emoji}`;
    }).join("\n");

    return [{
        type: "section",
        text: {
            type: "mrkdwn",
            text: `⚔️ *COMPETITOR INTEL*\n${compLines}`,
        },
    }];
}

function buildCaseStudySection(caseStudies: CaseStudyOpportunity[]): SlackBlock[] {
    if (caseStudies.length === 0) {
        return [];
    }

    const csLines = caseStudies.slice(0, 3).map((cs) => {
        const emoji = cs.strength === "strong" ? "🌟" : cs.strength === "moderate" ? "⭐" : "💫";
        return `${emoji} *${cs.company}*\n_"${cs.quote}"_`;
    }).join("\n\n");

    return [
        {
            type: "divider",
        } as SlackBlock,
        {
            type: "section",
            text: {
                type: "mrkdwn",
                text: `📖 *CASE STUDY OPPORTUNITIES*\n\n${csLines}`,
            },
        },
    ];
}

function buildTrendSection(trends: TrendData[]): SlackBlock[] {
    const significantTrends = trends.filter(t =>
        t.direction !== "stable" && (Math.abs(t.changePercent) >= 25 || t.direction === "new")
    ).slice(0, 3);

    if (significantTrends.length === 0) {
        return [];
    }

    const trendLines = significantTrends.map((t) => {
        const arrow = getTrendArrow(t.direction);
        const change = t.direction === "new" ? "NEW" : formatPercentChange(t.changePercent);
        return `${arrow} *${t.displayLabel}* ${change}`;
    }).join("\n");

    return [
        {
            type: "divider",
        } as SlackBlock,
        {
            type: "section",
            text: {
                type: "mrkdwn",
                text: `📊 *NOTABLE TRENDS*\n${trendLines}`,
            },
        },
    ];
}

function buildFooter(dashboardUrl?: string): SlackBlock[] {
    const blocks: SlackBlock[] = [
        {
            type: "divider",
        } as SlackBlock,
        {
            type: "context",
            elements: [
                {
                    type: "mrkdwn",
                    text: "Generated by Signal AI • _Evidence + Volume = Action_",
                },
            ],
        },
    ];

    if (dashboardUrl) {
        blocks.push({
            type: "actions",
            elements: [
                {
                    type: "button",
                    text: {
                        type: "plain_text",
                        text: "📊 View Dashboard",
                        emoji: true,
                    },
                    url: dashboardUrl,
                    action_id: "view_dashboard",
                },
            ],
        });
    }

    return blocks;
}

// ============================================================
// MAIN MESSAGE BUILDER
// ============================================================

/**
 * Build the complete daily digest Slack message
 */
export function buildDailyDigestMessage(data: DailyDigestData): SlackMessage {
    const { findings, topBugs, topFeatures, topCompetitors, caseStudies, dashboardUrl } = data;

    const blocks: SlackBlock[] = [
        ...buildHeader(findings.sampleSize, findings.confidence),
        ...buildBugSection(topBugs),
        ...buildFeatureSection(topFeatures),
        ...buildCompetitorSection(topCompetitors),
        ...buildTrendSection(findings.trends),
        ...buildCaseStudySection(caseStudies),
        ...buildFooter(dashboardUrl),
    ];

    // Fallback text for notifications
    const fallbackText = `📡 Signal AI Daily Digest: ${findings.sampleSize} calls analyzed. ` +
        `${topBugs.length} bugs, ${topFeatures.length} features, ${topCompetitors.length} competitor mentions.`;

    return {
        text: fallbackText,
        blocks,
    };
}

/**
 * Build a simple test message for webhook verification
 */
export function buildTestMessage(): SlackMessage {
    return {
        text: "✅ Signal AI webhook test successful!",
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "✅ *Signal AI Webhook Test*\n\nYour Slack integration is working correctly. You'll receive daily digests at 9:00 AM IST.",
                },
            },
        ],
    };
}

/**
 * Build an error notification message
 */
export function buildErrorMessage(error: string): SlackMessage {
    return {
        text: `⚠️ Signal AI Error: ${error}`,
        blocks: [
            {
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: `⚠️ *Signal AI Alert*\n\nFailed to generate daily digest:\n\`\`\`${error}\`\`\``,
                },
            },
        ],
    };
}
