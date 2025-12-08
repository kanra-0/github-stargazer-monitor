import { supabase } from "@/lib/supabase";
import { debugLog, errorLog } from "@/lib/helpers";

// ============================================================
// TYPES
// ============================================================

export interface FrequencyData {
    bugs: number;
    features: number;
    competitors: number;
    total: number;
}

export interface TrendData {
    entity: string;
    currentCount: number;
    previousCount: number;
    changePercent: number;
    direction: "up" | "down" | "stable" | "new";
    displayLabel: string; // Clean label for UI
}

export interface ZScoreResult {
    entity: string;
    count: number;
    mean: number;
    stdDev: number;
    zScore: number;
    isSignificant: boolean; // z > 2 or z < -2
}

export interface AnomalyResult {
    entity: string;
    type: "first_occurrence" | "spike" | "unusual_pattern";
    description: string;
    confidence: number;
}

export interface StatisticalFindings {
    frequencies: FrequencyData;
    trends: TrendData[];
    zScores: ZScoreResult[];
    anomalies: AnomalyResult[];
    sampleSize: number;
    confidence: number;
    periodStart: string;
    periodEnd: string;
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Format entity label for clean UI display
 * "bug:sso login failure" -> "SSO Login Failure"
 */
export function formatEntityLabel(entity: string): string {
    // Remove type prefix (bug:, feature:, competitor:)
    const withoutPrefix = entity.replace(/^(bug|feature|competitor):/, "");

    // Capitalize each word
    return withoutPrefix
        .split(/[\s_-]+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(" ")
        .trim();
}

// ============================================================
// FREQUENCY COUNTING
// ============================================================

/**
 * Count frequencies of bugs, features, and competitor mentions
 */
export async function getFrequencies(hoursBack: number = 24): Promise<FrequencyData> {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
        .from("calls")
        .select("bug, feature_request, competitor")
        .gte("created_at", cutoff);

    if (error) {
        errorLog("Failed to get frequencies:", error);
        return { bugs: 0, features: 0, competitors: 0, total: 0 };
    }

    let bugs = 0;
    let features = 0;
    let competitors = 0;

    for (const call of data ?? []) {
        if (call.bug?.title) bugs++;
        if (call.feature_request?.title) features++;
        if (call.competitor?.name) competitors++;
    }

    const total = data?.length ?? 0;
    debugLog(`Frequencies (${hoursBack}h): bugs=${bugs}, features=${features}, competitors=${competitors}, total=${total}`);

    return { bugs, features, competitors, total };
}

// ============================================================
// TREND DETECTION
// ============================================================

/**
 * Compare current period vs previous period to detect trends
 */
export async function getTrends(
    currentHours: number = 24,
    previousHours: number = 24
): Promise<TrendData[]> {
    const now = Date.now();
    const currentCutoff = new Date(now - currentHours * 60 * 60 * 1000).toISOString();
    const previousStart = new Date(now - (currentHours + previousHours) * 60 * 60 * 1000).toISOString();
    const previousEnd = currentCutoff;

    // Get current period data
    const { data: currentData, error: currentError } = await supabase
        .from("calls")
        .select("summary, bug, feature_request, competitor")
        .gte("created_at", currentCutoff);

    // Get previous period data
    const { data: previousData, error: previousError } = await supabase
        .from("calls")
        .select("summary, bug, feature_request, competitor")
        .gte("created_at", previousStart)
        .lt("created_at", previousEnd);

    if (currentError || previousError) {
        errorLog("Failed to get trend data:", currentError || previousError);
        return [];
    }

    // Count entities in each period
    const currentCounts = countEntities(currentData ?? []);
    const previousCounts = countEntities(previousData ?? []);

    // Calculate trends
    const trends: TrendData[] = [];
    const allEntities = new Set([...Object.keys(currentCounts), ...Object.keys(previousCounts)]);

    for (const entity of allEntities) {
        const current = currentCounts[entity] ?? 0;
        const previous = previousCounts[entity] ?? 0;

        if (current === 0 && previous === 0) continue;

        let changePercent = 0;
        let direction: "up" | "down" | "stable" | "new";

        if (previous === 0 && current > 0) {
            // NEW: Mark as "new" instead of fake 100%
            changePercent = 0; // No percentage for new items
            direction = "new";
        } else if (previous > 0) {
            changePercent = Math.round(((current - previous) / previous) * 100);
            direction = changePercent > 10 ? "up" : changePercent < -10 ? "down" : "stable";
        } else {
            direction = "stable";
        }

        // Clean up the label for display
        const displayLabel = formatEntityLabel(entity);

        trends.push({
            entity,
            currentCount: current,
            previousCount: previous,
            changePercent,
            direction,
            displayLabel,
        });
    }

    // Sort by absolute change
    trends.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));

    debugLog(`Detected ${trends.length} trends, top: ${trends[0]?.entity ?? "none"} (${trends[0]?.changePercent ?? 0}%)`);
    return trends;
}

/**
 * Helper: Count entity mentions from calls
 */
function countEntities(calls: Array<{
    summary: string;
    bug?: { title?: string };
    feature_request?: { title?: string };
    competitor?: { name?: string };
}>): Record<string, number> {
    const counts: Record<string, number> = {};

    for (const call of calls) {
        // Count bug titles
        if (call.bug?.title) {
            const key = `bug:${call.bug.title.toLowerCase().slice(0, 50)}`;
            counts[key] = (counts[key] ?? 0) + 1;
        }

        // Count feature requests
        if (call.feature_request?.title) {
            const key = `feature:${call.feature_request.title.toLowerCase().slice(0, 50)}`;
            counts[key] = (counts[key] ?? 0) + 1;
        }

        // Count competitors
        if (call.competitor?.name) {
            const key = `competitor:${call.competitor.name.toLowerCase()}`;
            counts[key] = (counts[key] ?? 0) + 1;
        }
    }

    return counts;
}

// ============================================================
// Z-SCORE CALCULATION
// ============================================================

/**
 * Calculate z-scores to identify statistically significant patterns
 */
export async function getZScores(hoursBack: number = 168): Promise<ZScoreResult[]> {
    // Get a week of data for better statistical significance
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
        .from("calls")
        .select("summary, bug, feature_request, competitor, created_at")
        .gte("created_at", cutoff);

    if (error || !data || data.length < 5) {
        debugLog("Insufficient data for z-score calculation");
        return [];
    }

    // Count entities
    const entityCounts = countEntities(data);
    const counts = Object.values(entityCounts);

    if (counts.length < 2) return [];

    // Calculate mean and standard deviation
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    const variance = counts.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / counts.length;
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return [];

    // Calculate z-scores
    const results: ZScoreResult[] = [];

    for (const [entity, count] of Object.entries(entityCounts)) {
        const zScore = (count - mean) / stdDev;
        results.push({
            entity,
            count,
            mean: Math.round(mean * 100) / 100,
            stdDev: Math.round(stdDev * 100) / 100,
            zScore: Math.round(zScore * 100) / 100,
            isSignificant: Math.abs(zScore) >= 2,
        });
    }

    // Sort by z-score (highest first)
    results.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));

    const significant = results.filter(r => r.isSignificant).length;
    debugLog(`Z-scores calculated: ${results.length} entities, ${significant} significant`);

    return results;
}

// ============================================================
// ANOMALY DETECTION
// ============================================================

/**
 * Detect anomalies: first occurrences, unusual spikes, patterns
 */
export async function getAnomalies(hoursBack: number = 24): Promise<AnomalyResult[]> {
    const now = Date.now();
    const recentCutoff = new Date(now - hoursBack * 60 * 60 * 1000).toISOString();
    const historicalCutoff = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days

    // Get recent data
    const { data: recentData, error: recentError } = await supabase
        .from("calls")
        .select("summary, bug, feature_request, competitor")
        .gte("created_at", recentCutoff);

    // Get historical data
    const { data: historicalData, error: historicalError } = await supabase
        .from("calls")
        .select("summary, bug, feature_request, competitor")
        .gte("created_at", historicalCutoff)
        .lt("created_at", recentCutoff);

    if (recentError || historicalError) {
        errorLog("Failed to get anomaly data:", recentError || historicalError);
        return [];
    }

    const recentEntities = new Set(Object.keys(countEntities(recentData ?? [])));
    const historicalEntities = new Set(Object.keys(countEntities(historicalData ?? [])));

    const anomalies: AnomalyResult[] = [];

    // First occurrences: entities in recent but not in historical
    const recentCounts = countEntities(recentData ?? []);
    const historicalSize = (historicalData ?? []).length;
    const recentSize = (recentData ?? []).length;

    for (const entity of recentEntities) {
        if (!historicalEntities.has(entity)) {
            const [type, name] = entity.split(":");
            const mentionCount = recentCounts[entity] ?? 1;

            // Calculate confidence based on:
            // - How many times it appeared (more = higher confidence it's real)
            // - Sample size (more data = higher confidence)
            // - Historical data exists (if no history, lower confidence in "first" claim)
            const mentionFactor = Math.min(0.3, mentionCount * 0.1); // 0-0.3 based on mentions
            const sampleFactor = Math.min(0.4, recentSize * 0.05); // 0-0.4 based on sample size
            const historyFactor = historicalSize > 0 ? 0.3 : 0.1; // 0.3 if we have history to compare

            const confidence = Math.round((mentionFactor + sampleFactor + historyFactor) * 100) / 100;

            anomalies.push({
                entity,
                type: "first_occurrence",
                description: `First time seeing ${type}: "${formatEntityLabel(entity)}"`,
                confidence: Math.max(0.1, Math.min(0.95, confidence)), // Clamp 0.1-0.95
            });
        }
    }

    // Spike detection using z-scores
    const zScores = await getZScores(168);
    for (const item of zScores) {
        if (item.zScore >= 3) {
            anomalies.push({
                entity: item.entity,
                type: "spike",
                description: `Unusually high frequency (${item.zScore}σ above mean)`,
                confidence: Math.min(0.99, 0.7 + item.zScore * 0.1),
            });
        }
    }

    debugLog(`Detected ${anomalies.length} anomalies`);
    return anomalies;
}

// ============================================================
// COMBINED STATISTICAL ANALYSIS
// ============================================================

/**
 * Run full statistical analysis and return all findings
 */
export async function runStatisticalAnalysis(hoursBack: number = 24): Promise<StatisticalFindings> {
    debugLog(`Running statistical analysis (${hoursBack}h window)...`);

    const [frequencies, trends, zScores, anomalies] = await Promise.all([
        getFrequencies(hoursBack),
        getTrends(hoursBack, hoursBack),
        getZScores(168), // Use week for z-scores
        getAnomalies(hoursBack),
    ]);

    // Calculate overall confidence based on sample size
    const sampleSize = frequencies.total;
    const confidence = Math.min(0.99, 0.5 + sampleSize * 0.02); // Higher sample = higher confidence

    const findings: StatisticalFindings = {
        frequencies,
        trends,
        zScores,
        anomalies,
        sampleSize,
        confidence: Math.round(confidence * 100) / 100,
        periodStart: new Date(Date.now() - hoursBack * 60 * 60 * 1000).toISOString(),
        periodEnd: new Date().toISOString(),
    };

    debugLog(`Statistical analysis complete: ${sampleSize} samples, ${confidence * 100}% confidence`);
    return findings;
}
