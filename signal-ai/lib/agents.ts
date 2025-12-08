import { GoogleGenAI } from "@google/genai";
import { debugLog, errorLog } from "@/lib/helpers";
import type { StatisticalFindings, TrendData, ZScoreResult, AnomalyResult } from "@/lib/statistics";

// ============================================================
// TYPES
// ============================================================

export interface AgentInsight {
    agentName: string;
    insight: string;
    confidence: number;
    evidence: string[];
}

export interface SynthesizedInsights {
    topInsights: Array<{
        rank: number;
        title: string;
        summary: string;
        math: string;
        reasoning: string;
        evidence: string[];
        severity: "Critical" | "High" | "Medium" | "Low";
        confidence: number;
    }>;
    trends: Array<{
        entity: string;
        direction: "up" | "down" | "stable" | "new";
        change: string;
        interpretation: string;
        displayLabel?: string;
        currentCount?: number;
    }>;
    competitors: Array<{
        name: string;
        mentions: number;
        threatLevel: "High" | "Medium" | "Low";
        context: string;
    }>;
    anomalies: Array<{
        type: string;
        description: string;
        significance: string;
    }>;
    executiveSummary: string;
}

// ============================================================
// GEMINI CLIENT
// ============================================================

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY");
}

const ai = new GoogleGenAI({ apiKey });

// ============================================================
// INDIVIDUAL AGENTS
// ============================================================

/**
 * Insight Analyst Agent: Explains why statistical findings matter
 */
async function runInsightAnalyst(findings: StatisticalFindings): Promise<AgentInsight> {
    const prompt = `You are a senior product analyst at a SaaS company.

Given these statistical findings from customer call analysis:
- Total calls: ${findings.sampleSize}
- Bugs mentioned: ${findings.frequencies.bugs}
- Feature requests: ${findings.frequencies.features}  
- Competitor mentions: ${findings.frequencies.competitors}
- Confidence level: ${findings.confidence * 100}%

Top trends:
${findings.trends.slice(0, 5).map(t => `- ${t.entity}: ${t.changePercent > 0 ? '+' : ''}${t.changePercent}%`).join('\n')}

Z-score outliers (statistically significant):
${findings.zScores.filter(z => z.isSignificant).map(z => `- ${z.entity}: ${z.zScore}σ`).join('\n') || 'None detected'}

Provide a brief insight (2-3 sentences) explaining what this data means for the product team. Focus on the business impact.

Respond in this exact JSON format:
{
  "insight": "Your 2-3 sentence insight",
  "confidence": 0.85,
  "evidence": ["key stat 1", "key stat 2"]
}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const text = response.text?.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim() ?? "";
        const parsed = JSON.parse(text);

        return {
            agentName: "InsightAnalyst",
            insight: parsed.insight,
            confidence: parsed.confidence ?? 0.8,
            evidence: parsed.evidence ?? [],
        };
    } catch (error) {
        errorLog("InsightAnalyst failed:", error);
        return {
            agentName: "InsightAnalyst",
            insight: `Analysis of ${findings.sampleSize} calls shows ${findings.frequencies.bugs} bug reports.`,
            confidence: 0.5,
            evidence: [],
        };
    }
}

/**
 * Competitive Intelligence Agent: Analyzes competitor mentions
 */
async function runCompIntelAgent(findings: StatisticalFindings): Promise<AgentInsight> {
    const competitorTrends = findings.trends.filter(t => t.entity.startsWith("competitor:"));

    if (competitorTrends.length === 0) {
        return {
            agentName: "CompIntelAgent",
            insight: "No significant competitor activity detected in recent calls.",
            confidence: 0.9,
            evidence: [],
        };
    }

    const prompt = `You are a competitive intelligence analyst.

Competitor mentions in customer calls:
${competitorTrends.map(t => `- ${t.entity.replace('competitor:', '')}: ${t.currentCount} mentions (${t.changePercent > 0 ? '+' : ''}${t.changePercent}% change)`).join('\n')}

Total competitor mentions: ${findings.frequencies.competitors} out of ${findings.sampleSize} calls

Assess the competitive threat and provide a brief insight (2-3 sentences).

Respond in this exact JSON format:
{
  "insight": "Your competitive analysis",
  "confidence": 0.85,
  "evidence": ["competitor mention 1", "trend observation"]
}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const text = response.text?.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim() ?? "";
        const parsed = JSON.parse(text);

        return {
            agentName: "CompIntelAgent",
            insight: parsed.insight,
            confidence: parsed.confidence ?? 0.8,
            evidence: parsed.evidence ?? [],
        };
    } catch (error) {
        errorLog("CompIntelAgent failed:", error);
        return {
            agentName: "CompIntelAgent",
            insight: `${findings.frequencies.competitors} competitor mentions detected.`,
            confidence: 0.5,
            evidence: [],
        };
    }
}

/**
 * Trend Analyst Agent: Identifies patterns and explains trends
 */
async function runTrendAnalyst(findings: StatisticalFindings): Promise<AgentInsight> {
    const significantTrends = findings.trends.filter(t => Math.abs(t.changePercent) > 20);

    if (significantTrends.length === 0) {
        return {
            agentName: "TrendAnalyst",
            insight: "No significant trend changes detected. Patterns remain stable.",
            confidence: 0.9,
            evidence: [],
        };
    }

    const prompt = `You are a data analyst specializing in trend detection.

Significant trends detected in customer calls:
${significantTrends.slice(0, 5).map(t => `- ${t.entity}: ${t.previousCount} → ${t.currentCount} (${t.changePercent > 0 ? '+' : ''}${t.changePercent}%)`).join('\n')}

Anomalies detected:
${findings.anomalies.map(a => `- ${a.type}: ${a.description}`).join('\n') || 'None'}

Explain what these trends mean and predict what might happen next (2-3 sentences).

Respond in this exact JSON format:
{
  "insight": "Your trend analysis and prediction",
  "confidence": 0.85,
  "evidence": ["trend 1", "trend 2"]
}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const text = response.text?.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim() ?? "";
        const parsed = JSON.parse(text);

        return {
            agentName: "TrendAnalyst",
            insight: parsed.insight,
            confidence: parsed.confidence ?? 0.8,
            evidence: parsed.evidence ?? [],
        };
    } catch (error) {
        errorLog("TrendAnalyst failed:", error);
        return {
            agentName: "TrendAnalyst",
            insight: `${significantTrends.length} significant trends detected.`,
            confidence: 0.5,
            evidence: [],
        };
    }
}

// ============================================================
// SYNTHESIZER AGENT
// ============================================================

/**
 * Synthesizer Agent: Combines all agent insights into ranked, actionable output
 */
async function runSynthesizer(
    agentInsights: AgentInsight[],
    findings: StatisticalFindings
): Promise<SynthesizedInsights> {
    const prompt = `You are a chief product officer synthesizing insights from multiple analysts.

Statistical Data:
- Sample size: ${findings.sampleSize} calls
- Bugs: ${findings.frequencies.bugs}
- Features: ${findings.frequencies.features}
- Competitors: ${findings.frequencies.competitors}
- Confidence: ${findings.confidence * 100}%

Agent Reports:
${agentInsights.map(a => `**${a.agentName}** (${a.confidence * 100}% confident): ${a.insight}`).join('\n\n')}

Top Trends:
${findings.trends.slice(0, 5).map(t => `- ${t.entity}: ${t.changePercent > 0 ? '+' : ''}${t.changePercent}%`).join('\n')}

Anomalies:
${findings.anomalies.slice(0, 3).map(a => `- ${a.description}`).join('\n') || 'None'}

Create a synthesized report with:
1. Top 3 ranked insights (most important first)
2. Key trend interpretations
3. Competitor assessment
4. Executive summary (2 sentences)

Respond in this exact JSON format:
{
  "topInsights": [
    {
      "rank": 1,
      "title": "Brief title",
      "summary": "What happened",
      "math": "The statistical proof (e.g., +300%, 3σ above mean)",
      "reasoning": "Why this matters",
      "evidence": ["quote or stat"],
      "severity": "Critical|High|Medium|Low",
      "confidence": 0.9
    }
  ],
  "trends": [
    {"entity": "name", "direction": "up", "change": "+50%", "interpretation": "What it means"}
  ],
  "competitors": [
    {"name": "Competitor", "mentions": 5, "threatLevel": "High", "context": "Why mentioned"}
  ],
  "executiveSummary": "2 sentence summary for executives"
}`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const rawText = response.text ?? "";
        debugLog("Synthesizer raw response length:", rawText.length);

        const text = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        debugLog("Synthesizer cleaned response preview:", text.substring(0, 200));

        const parsed = JSON.parse(text);

        return {
            topInsights: parsed.topInsights ?? [],
            trends: parsed.trends ?? [],
            competitors: parsed.competitors ?? [],
            anomalies: findings.anomalies.map(a => ({
                type: a.type,
                description: a.description,
                significance: `${Math.round(a.confidence * 100)}% confidence`,
            })),
            executiveSummary: parsed.executiveSummary ?? "Analysis complete.",
        };
    } catch (error) {
        const errMsg = error instanceof Error ? error.message : String(error);
        errorLog("Synthesizer failed:", errMsg);

        // Helper to get clean title from trend
        const getCleanTitle = (t: typeof findings.trends[0]): string => {
            return t.displayLabel ?? t.entity.replace(/^(bug|feature|competitor):/, "");
        };

        // Helper to get reasoning based on direction
        const getReasoning = (t: typeof findings.trends[0]): string => {
            if (t.direction === "new") {
                return `This is a new topic that appeared for the first time in the analysis period with ${t.currentCount} mention${t.currentCount > 1 ? "s" : ""}.`;
            }
            if (t.direction === "up") {
                return `This topic has increased by ${t.changePercent}% compared to the previous period, indicating growing customer attention.`;
            }
            if (t.direction === "down") {
                return `This topic has decreased by ${Math.abs(t.changePercent)}% compared to the previous period.`;
            }
            return `This topic remains stable compared to the previous period.`;
        };

        // Return fallback with useful info
        return {
            topInsights: findings.trends.slice(0, 3).map((t, i) => ({
                rank: i + 1,
                title: getCleanTitle(t),
                summary: t.direction === "new"
                    ? `New topic with ${t.currentCount} mention${t.currentCount > 1 ? "s" : ""}`
                    : `${t.direction === 'up' ? 'Increased' : t.direction === 'down' ? 'Decreased' : 'Stable'} ${Math.abs(t.changePercent)}%`,
                math: t.direction === "new"
                    ? `NEW: ${t.currentCount} occurrence${t.currentCount > 1 ? "s" : ""}`
                    : `${t.previousCount} → ${t.currentCount} (${t.changePercent > 0 ? '+' : ''}${t.changePercent}%)`,
                reasoning: getReasoning(t),
                evidence: [],
                severity: (t.direction === "new" ? "High" : Math.abs(t.changePercent) > 100 ? "Critical" : Math.abs(t.changePercent) > 50 ? "High" : "Medium") as "Critical" | "High" | "Medium" | "Low",
                confidence: findings.confidence,
            })),
            trends: findings.trends.slice(0, 5).map(t => ({
                entity: t.entity,
                direction: t.direction,
                change: t.direction === "new" ? "NEW" : `${t.changePercent > 0 ? '+' : ''}${t.changePercent}%`,
                interpretation: t.direction === "new" ? "First time seen" : t.direction === 'up' ? 'Increasing' : t.direction === 'down' ? 'Decreasing' : 'Stable',
                displayLabel: t.displayLabel,
                currentCount: t.currentCount,
            })),
            competitors: [],
            anomalies: findings.anomalies.map(a => ({
                type: a.type,
                description: a.description,
                significance: `${Math.round(a.confidence * 100)}% confidence`,
            })),
            executiveSummary: `Analysis of ${findings.sampleSize} calls identified ${findings.frequencies.bugs} bug reports, ${findings.frequencies.features} feature requests, and ${findings.frequencies.competitors} competitor mentions.`,
        };
    }
}

// ============================================================
// ORCHESTRATOR
// ============================================================

/**
 * Run all agents sequentially with delays to avoid rate limiting,
 * then synthesizer
 */
export async function runAgentPipeline(findings: StatisticalFindings): Promise<SynthesizedInsights> {
    debugLog("Starting agent pipeline...");

    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

    // Step 1: Run agents sequentially with delays to avoid rate limiting
    const startTime = Date.now();

    const insightAnalyst = await runInsightAnalyst(findings);
    await delay(1000); // 1 second delay

    const compIntel = await runCompIntelAgent(findings);
    await delay(1000);

    const trendAnalyst = await runTrendAnalyst(findings);
    await delay(1000);

    debugLog(`Sequential agents completed in ${Date.now() - startTime}ms`);

    // Step 2: Run synthesizer
    const agentInsights = [insightAnalyst, compIntel, trendAnalyst];
    const synthesized = await runSynthesizer(agentInsights, findings);

    debugLog(`Agent pipeline complete. Top insight: ${synthesized.topInsights[0]?.title ?? 'None'}`);

    return synthesized;
}
