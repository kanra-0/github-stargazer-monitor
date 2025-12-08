/**
 * Shared utilities for Signal AI
 * All derived fields and mappings live here — single source of truth.
 */

import type { ThemeCluster } from "@/types/themes";

// ============================================================
// SEVERITY MAPPING
// ============================================================

/**
 * Maps call_percent_today to severity level.
 * Per SPEC.md:
 *   ≥25% → Critical
 *   15–25% → High
 *   5–15% → Medium
 *   <5% → Low
 */
export function computeSeverity(
    callPercentToday: number
): ThemeCluster["severity"] {
    if (callPercentToday >= 25) return "Critical";
    if (callPercentToday >= 15) return "High";
    if (callPercentToday >= 5) return "Medium";
    return "Low";
}

// ============================================================
// THEME CLUSTER DISPLAY HELPERS
// ============================================================

export interface SeverityStyles {
    border: string;
    badge: string;
    icon: string;
}

/**
 * Returns Tailwind classes for severity-based styling.
 * Uses only CSS variable tokens from THEME.md.
 */
export function getSeverityStyles(
    severity: ThemeCluster["severity"]
): SeverityStyles {
    switch (severity) {
        case "Critical":
            return {
                border: "border-l-4 border-l-[var(--destructive)]",
                badge: "bg-[var(--destructive)] text-[var(--text-white)]",
                icon: "🚨",
            };
        case "High":
            return {
                border: "border-l-4 border-l-[var(--color-yellow)]",
                badge: "bg-[var(--color-yellow)] text-[var(--text-white)]",
                icon: "⚠️",
            };
        case "Medium":
            return {
                border: "border-l-4 border-l-[var(--color-blue)]",
                badge: "bg-[var(--color-blue)] text-[var(--text-white)]",
                icon: "📊",
            };
        case "Low":
        default:
            return {
                border: "border-l-4 border-l-[var(--text-muted)]",
                badge: "bg-[var(--text-muted)] text-[var(--text-white)]",
                icon: "📋",
            };
    }
}

// ============================================================
// SENTIMENT HELPERS
// ============================================================

/**
 * Returns CSS class for sentiment badge based on score.
 */
export function getSentimentColor(score: number): string {
    if (score >= 7) return "bg-[var(--color-green)]";
    if (score >= 4) return "bg-[var(--color-yellow)]";
    return "bg-[var(--destructive)]";
}

/**
 * Returns emoji indicator for sentiment score.
 */
export function getSentimentEmoji(score: number): string {
    if (score >= 7) return "🟢";
    if (score >= 4) return "🟡";
    return "🔴";
}

// ============================================================
// FILTERING
// ============================================================

/**
 * Filters out theme clusters that don't meet threshold.
 * Per SPEC.md: If spike_vs_threshold < 1 → do not show card
 */
export function filterVisibleClusters(
    clusters: ThemeCluster[]
): ThemeCluster[] {
    return clusters.filter((cluster) => cluster.spike_vs_threshold >= 1);
}

// ============================================================
// LOGGING (Environment-aware)
// ============================================================

const isDev = process.env.NODE_ENV !== "production";

/**
 * Debug log — only runs in development.
 */
export function debugLog(message: string, ...args: unknown[]): void {
    if (isDev) {
        console.log(`[DEBUG] ${message}`, ...args);
    }
}

/**
 * Error log — always visible.
 */
export function errorLog(message: string, ...args: unknown[]): void {
    console.error(`[ERROR] ${message}`, ...args);
}
