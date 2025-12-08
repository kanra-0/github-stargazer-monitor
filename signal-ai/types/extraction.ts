/**
 * Strict JSON schemas for multi-agent transcript extraction
 * All agents return these structured types - no free text allowed
 */

// ============================================================
// AGENT OUTPUT TYPES
// ============================================================

export interface BugFinding {
    id: string;                    // "bug_001"
    title: string;                 // "SSO Login Failure"
    severity_raw: 1 | 2 | 3 | 4;   // 1=low, 4=critical
    quote: string;                 // Exact customer words
    impact_mentioned: boolean;     // Did they mention business impact?
    frequency_hint: number;        // Times mentioned in call (1-5)
    confidence: number;            // 0.0-1.0
}

export interface FeatureFinding {
    id: string;
    title: string;
    priority_raw: 1 | 2 | 3;       // 1=nice-to-have, 3=must-have
    quote: string;
    use_case: string;
    competitor_has_it: boolean;    // Did they compare to competitor?
    confidence: number;
}

export interface CompetitorFinding {
    id: string;
    name: string;                  // "Mixpanel"
    context: "pricing" | "features" | "switching" | "comparison" | "other";
    threat_raw: 1 | 2 | 3;         // 1=low, 3=high
    quote: string;
    confidence: number;
}

export interface CaseStudyFinding {
    potential: boolean;
    strength_raw: 1 | 2 | 3;       // 1=weak, 3=strong
    quotable_quotes: string[];     // Max 3
    metrics_mentioned: string[];   // "saved 20 hours", "$50k saved"
    would_recommend: boolean | null;
    confidence: number;
}

export interface GeneralSignals {
    sentiment_raw: number;         // 1-10
    urgency_raw: 1 | 2 | 3 | 4;    // 1=none, 4=immediate
    churn_risk_raw: 1 | 2 | 3;     // 1=low, 3=high
    upsell_potential: boolean;
    decision_timeline: string | null;
    stakeholders: string[];
    confidence: number;
}

// ============================================================
// AGGREGATED OUTPUT
// ============================================================

export interface AllAgentOutputs {
    bugs: BugFinding[];
    features: FeatureFinding[];
    competitors: CompetitorFinding[];
    caseStudy: CaseStudyFinding;
    signals: GeneralSignals;
}

export interface AggregatedScore {
    finalScore: number;
    bugScore: number;
    featureScore: number;
    competitorThreat: number;
    caseStudyScore: number;
    sentiment: number;
    urgencyMultiplier: number;
    churnFlag: boolean;
    topEvidenceIds: string[];
    calculation: string;  // Audit trail
}

// ============================================================
// FINAL CALL ANALYSIS
// ============================================================

export interface CallAnalysis {
    // Raw agent outputs (for audit)
    agentOutputs: AllAgentOutputs;

    // Deterministic scores
    scores: AggregatedScore;

    // Rendered English summary
    summary: string;

    // Metadata
    transcriptLength: number;
    processingTimeMs: number;
    agentErrors: string[];
}
