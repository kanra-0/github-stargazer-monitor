/**
 * Multi-Agent Transcript Extraction System
 * 5 specialized agents + deterministic aggregator + LLM renderer
 */

import { GoogleGenAI } from "@google/genai";
import { debugLog, errorLog } from "@/lib/helpers";
import type {
    BugFinding,
    FeatureFinding,
    CompetitorFinding,
    CaseStudyFinding,
    GeneralSignals,
    AllAgentOutputs,
    AggregatedScore,
    CallAnalysis,
} from "@/types/extraction";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

const ai = new GoogleGenAI({ apiKey });
const MODEL = "gemini-2.5-flash";

// ============================================================
// AGENT PROMPTS (Strict JSON output)
// ============================================================

const BUG_HUNTER_PROMPT = `You are a QA specialist analyzing a sales call transcript.
Find ALL bugs, errors, or issues mentioned by the customer.

Return ONLY valid JSON array (no markdown):
[
  {
    "id": "bug_001",
    "title": "Short bug name (max 50 chars)",
    "severity_raw": 1-4 (1=low, 2=medium, 3=high, 4=critical),
    "quote": "Exact customer words mentioning this issue",
    "impact_mentioned": true/false (did they mention business impact?),
    "frequency_hint": 1-5 (how many times mentioned in this call),
    "confidence": 0.0-1.0 (your confidence this is a real bug)
  }
]

If no bugs found, return empty array: []

TRANSCRIPT:
`;

const FEATURE_FINDER_PROMPT = `You are a Product Manager analyzing a sales call transcript.
Find ALL feature requests, wishlist items, or functionality gaps.

Return ONLY valid JSON array (no markdown):
[
  {
    "id": "feature_001",
    "title": "Feature name (max 50 chars)",
    "priority_raw": 1-3 (1=nice-to-have, 2=important, 3=must-have),
    "quote": "Exact customer words requesting this",
    "use_case": "Why they want it (1 sentence)",
    "competitor_has_it": true/false (did they mention a competitor has this?),
    "confidence": 0.0-1.0
  }
]

If no features found, return empty array: []

TRANSCRIPT:
`;

const COMPETITOR_INTEL_PROMPT = `You are a Competitive Intelligence analyst analyzing a sales call.
Find ALL competitor mentions, comparisons, or switching threats.

Return ONLY valid JSON array (no markdown):
[
  {
    "id": "competitor_001",
    "name": "Competitor name",
    "context": "pricing" | "features" | "switching" | "comparison" | "other",
    "threat_raw": 1-3 (1=low, 2=medium, 3=high threat),
    "quote": "Exact words mentioning competitor",
    "confidence": 0.0-1.0
  }
]

If no competitors mentioned, return empty array: []

TRANSCRIPT:
`;

const CASE_STUDY_PROMPT = `You are a Marketing specialist analyzing a sales call.
Find evidence of success stories, positive outcomes, or testimonial potential.

Return ONLY valid JSON object (no markdown):
{
  "potential": true/false (is this a case study candidate?),
  "strength_raw": 1-3 (1=weak, 2=moderate, 3=strong),
  "quotable_quotes": ["up to 3 quotable testimonials"],
  "metrics_mentioned": ["any numbers/stats mentioned, e.g. 'saved 20 hours'"],
  "would_recommend": true/false/null (did they indicate willingness?),
  "confidence": 0.0-1.0
}

TRANSCRIPT:
`;

const GENERAL_SIGNALS_PROMPT = `You are a Customer Success analyst analyzing a sales call.
Extract general signals NOT covered by bugs, features, competitors, or case studies.

Return ONLY valid JSON object (no markdown):
{
  "sentiment_raw": 1-10 (1=very negative, 10=very positive),
  "urgency_raw": 1-4 (1=none, 2=future, 3=soon, 4=immediate),
  "churn_risk_raw": 1-3 (1=low, 2=medium, 3=high),
  "upsell_potential": true/false,
  "decision_timeline": "string or null (e.g. 'Q1 2024', 'next month')",
  "stakeholders": ["names of decision makers mentioned"],
  "confidence": 0.0-1.0
}

TRANSCRIPT:
`;

// ============================================================
// INDIVIDUAL AGENT RUNNERS
// ============================================================

async function runBugHunter(transcript: string): Promise<BugFinding[]> {
    try {
        console.log("[BUG_HUNTER] Starting...");
        console.log("[BUG_HUNTER] Transcript length:", transcript.length);
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: BUG_HUNTER_PROMPT + transcript,
        });
        console.log("[BUG_HUNTER] Got response object:", !!response);
        console.log("[BUG_HUNTER] Response keys:", Object.keys(response || {}));
        const rawText = response.text;
        console.log("[BUG_HUNTER] Raw text type:", typeof rawText, "length:", rawText?.length ?? 0);
        if (!rawText || rawText.trim() === "") {
            console.log("[BUG_HUNTER] Empty response from Gemini");
            return [];
        }
        console.log("[BUG_HUNTER] Raw text preview:", rawText.substring(0, 500));
        const text = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        if (!text || text === "" || text === "[]") {
            console.log("[BUG_HUNTER] No bugs found after parsing");
            return [];
        }
        const parsed = JSON.parse(text);
        console.log("[BUG_HUNTER] Parsed result:", JSON.stringify(parsed).substring(0, 200));
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error("[BUG_HUNTER] Failed:", error);
        return [];
    }
}

async function runFeatureFinder(transcript: string): Promise<FeatureFinding[]> {
    try {
        debugLog("Feature Finder starting...");
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: FEATURE_FINDER_PROMPT + transcript,
        });
        const rawText = response.text ?? "[]";
        debugLog("Feature Finder raw response:", rawText.substring(0, 200));
        const text = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
        const parsed = JSON.parse(text);
        debugLog("Feature Finder found:", parsed.length, "features");
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        errorLog("Feature Finder failed:", error);
        return [];
    }
}

async function runCompetitorIntel(transcript: string): Promise<CompetitorFinding[]> {
    try {
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: COMPETITOR_INTEL_PROMPT + transcript,
        });
        const text = response.text?.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim() ?? "[]";
        const parsed = JSON.parse(text);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        errorLog("Competitor Intel failed:", error);
        return [];
    }
}

async function runCaseStudySpotter(transcript: string): Promise<CaseStudyFinding> {
    const defaultCaseStudy: CaseStudyFinding = {
        potential: false,
        strength_raw: 1,
        quotable_quotes: [],
        metrics_mentioned: [],
        would_recommend: null,
        confidence: 0,
    };
    try {
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: CASE_STUDY_PROMPT + transcript,
        });
        const text = response.text?.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim() ?? "{}";
        return { ...defaultCaseStudy, ...JSON.parse(text) };
    } catch (error) {
        errorLog("Case Study Spotter failed:", error);
        return defaultCaseStudy;
    }
}

async function runGeneralSignals(transcript: string): Promise<GeneralSignals> {
    const defaultSignals: GeneralSignals = {
        sentiment_raw: 5,
        urgency_raw: 1,
        churn_risk_raw: 1,
        upsell_potential: false,
        decision_timeline: null,
        stakeholders: [],
        confidence: 0.5,
    };
    try {
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: GENERAL_SIGNALS_PROMPT + transcript,
        });
        const text = response.text?.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim() ?? "{}";
        return { ...defaultSignals, ...JSON.parse(text) };
    } catch (error) {
        errorLog("General Signals failed:", error);
        return defaultSignals;
    }
}

// ============================================================
// DETERMINISTIC SCORE AGGREGATOR (NO LLM)
// ============================================================

export function aggregateScores(outputs: AllAgentOutputs): AggregatedScore {
    const { bugs, features, competitors, caseStudy, signals } = outputs;

    // RULE 1: Bug severity score (weighted by frequency)
    const bugScore = bugs.reduce(
        (sum, b) => sum + (b.severity_raw * b.frequency_hint * b.confidence),
        0
    );

    // RULE 2: Feature priority score (boost if competitor has it)
    const featureScore = features.reduce((sum, f) => {
        const competitorBoost = f.competitor_has_it ? 1.5 : 1.0;
        return sum + (f.priority_raw * competitorBoost * f.confidence);
    }, 0);

    // RULE 3: Competitor threat level
    const competitorThreat = competitors.reduce(
        (sum, c) => sum + (c.threat_raw * c.confidence),
        0
    );

    // RULE 4: Case study value
    const caseStudyScore = caseStudy.potential
        ? caseStudy.strength_raw * caseStudy.quotable_quotes.length * caseStudy.confidence
        : 0;

    // RULE 5: Urgency multiplier
    const urgencyMap: Record<number, number> = { 1: 1.0, 2: 1.2, 3: 1.5, 4: 2.0 };
    const urgencyMultiplier = urgencyMap[signals.urgency_raw] ?? 1.0;

    // RULE 6: Churn risk flag
    const churnFlag = signals.churn_risk_raw >= 2 && signals.sentiment_raw <= 4;

    // CALCULATE FINAL WEIGHTED SCORE
    const finalScore =
        ((bugScore * 3.0) +           // Bugs weighted 3x
            (featureScore * 2.0) +        // Features weighted 2x
            (competitorThreat * 2.5) +    // Competitors weighted 2.5x
            (caseStudyScore * 1.5)) *     // Case studies weighted 1.5x
        urgencyMultiplier;

    // TOP EVIDENCE (by confidence × severity)
    type EvidenceItem = { id: string; confidence: number; score: number };
    const allEvidence: EvidenceItem[] = [
        ...bugs.map(b => ({ id: b.id, confidence: b.confidence, score: b.severity_raw })),
        ...features.map(f => ({ id: f.id, confidence: f.confidence, score: f.priority_raw })),
        ...competitors.map(c => ({ id: c.id, confidence: c.confidence, score: c.threat_raw })),
    ];

    const topEvidenceIds = allEvidence
        .sort((a, b) => (b.confidence * b.score) - (a.confidence * a.score))
        .slice(0, 3)
        .map(e => e.id);

    return {
        finalScore: Math.round(finalScore * 100) / 100,
        bugScore: Math.round(bugScore * 100) / 100,
        featureScore: Math.round(featureScore * 100) / 100,
        competitorThreat: Math.round(competitorThreat * 100) / 100,
        caseStudyScore: Math.round(caseStudyScore * 100) / 100,
        sentiment: signals.sentiment_raw,
        urgencyMultiplier,
        churnFlag,
        topEvidenceIds,
        calculation: `(bugs:${bugScore.toFixed(1)}×3 + features:${featureScore.toFixed(1)}×2 + competitors:${competitorThreat.toFixed(1)}×2.5 + caseStudy:${caseStudyScore.toFixed(1)}×1.5) × urgency:${urgencyMultiplier}`,
    };
}

// ============================================================
// LLM RENDERER (Formatting Only)
// ============================================================

async function renderToEnglish(
    scores: AggregatedScore,
    outputs: AllAgentOutputs
): Promise<string> {
    // Get top quotes for evidence
    const topQuotes: string[] = [];
    for (const id of scores.topEvidenceIds) {
        const bug = outputs.bugs.find(b => b.id === id);
        if (bug) { topQuotes.push(bug.quote); continue; }
        const feature = outputs.features.find(f => f.id === id);
        if (feature) { topQuotes.push(feature.quote); continue; }
        const comp = outputs.competitors.find(c => c.id === id);
        if (comp) { topQuotes.push(comp.quote); }
    }

    const prompt = `Convert this analysis into a 3-sentence executive summary.
DO NOT add information. Only format what's given.

SCORES:
- Overall Priority: ${scores.finalScore}
- Bug Impact: ${scores.bugScore} (${outputs.bugs.length} bugs found)
- Feature Demand: ${scores.featureScore} (${outputs.features.length} requests)
- Competitor Threat: ${scores.competitorThreat} (${outputs.competitors.length} mentions)
- Case Study Potential: ${scores.caseStudyScore}
- Sentiment: ${scores.sentiment}/10
- Urgency: ${scores.urgencyMultiplier}x
- Churn Risk: ${scores.churnFlag ? 'HIGH' : 'normal'}

TOP EVIDENCE:
${topQuotes.map(q => `- "${q}"`).join('\n')}

Write exactly 3 sentences. Be direct. End with one action recommendation.`;

    try {
        const response = await ai.models.generateContent({
            model: MODEL,
            contents: prompt,
        });
        return response.text ?? "Analysis complete. Review the detailed findings below.";
    } catch (error) {
        errorLog("Renderer failed:", error);
        return `Priority score: ${scores.finalScore}. Found ${outputs.bugs.length} bugs, ${outputs.features.length} feature requests, ${outputs.competitors.length} competitor mentions. ${scores.churnFlag ? "HIGH CHURN RISK - immediate action needed." : "Review findings for details."}`;
    }
}

// ============================================================
// MAIN ORCHESTRATOR
// ============================================================

/**
 * Run full 5-agent extraction on a transcript
 * Returns structured analysis with audit trail
 */
export async function analyzeTranscriptMultiAgent(transcript: string): Promise<CallAnalysis> {
    const startTime = Date.now();
    const errors: string[] = [];

    debugLog("Starting 5-agent transcript analysis...");

    // Run agents sequentially with small delays to avoid rate limits
    // (Parallel execution hits rate limits with 5 concurrent calls)

    debugLog("Running Bug Hunter...");
    const bugs = await runBugHunter(transcript).catch(e => { errors.push(`BugHunter: ${e}`); return []; });

    await new Promise(r => setTimeout(r, 300)); // Small delay
    debugLog("Running Feature Finder...");
    const features = await runFeatureFinder(transcript).catch(e => { errors.push(`FeatureFinder: ${e}`); return []; });

    await new Promise(r => setTimeout(r, 300));
    debugLog("Running Competitor Intel...");
    const competitors = await runCompetitorIntel(transcript).catch(e => { errors.push(`CompetitorIntel: ${e}`); return []; });

    await new Promise(r => setTimeout(r, 300));
    debugLog("Running Case Study Spotter...");
    const caseStudy = await runCaseStudySpotter(transcript).catch(e => {
        errors.push(`CaseStudy: ${e}`);
        return { potential: false, strength_raw: 1 as const, quotable_quotes: [], metrics_mentioned: [], would_recommend: null, confidence: 0 };
    });

    await new Promise(r => setTimeout(r, 300));
    debugLog("Running General Signals...");
    const signals = await runGeneralSignals(transcript).catch(e => {
        errors.push(`GeneralSignals: ${e}`);
        return { sentiment_raw: 5, urgency_raw: 1 as const, churn_risk_raw: 1 as const, upsell_potential: false, decision_timeline: null, stakeholders: [], confidence: 0.5 };
    });

    const agentOutputs: AllAgentOutputs = { bugs, features, competitors, caseStudy, signals };

    debugLog(`Agents complete: ${bugs.length} bugs, ${features.length} features, ${competitors.length} competitors`);

    // Deterministic score aggregation (NO LLM)
    const scores = aggregateScores(agentOutputs);

    debugLog(`Scores calculated: finalScore=${scores.finalScore}, calculation=${scores.calculation}`);

    // LLM rendering (formatting only)
    const summary = await renderToEnglish(scores, agentOutputs);

    const processingTime = Date.now() - startTime;
    debugLog(`Analysis complete in ${processingTime}ms`);

    return {
        agentOutputs,
        scores,
        summary,
        transcriptLength: transcript.length,
        processingTimeMs: processingTime,
        agentErrors: errors,
    };
}
