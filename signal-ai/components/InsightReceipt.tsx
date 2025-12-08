"use client";

import { useState } from "react";
import { getSentimentColor, getSentimentEmoji } from "@/lib/helpers";
import type { Insight } from "@/types/insights";

interface InsightReceiptProps {
    insight: Insight;
    priorityScore?: number;
    calculation?: string;
}

function getSeverityFromScore(score: number): {
    label: string;
    badgeClass: string;
} {
    if (score >= 40) return { label: "Critical", badgeClass: "bg-red-100 text-red-700" };
    if (score >= 25) return { label: "High", badgeClass: "bg-orange-100 text-orange-700" };
    if (score >= 10) return { label: "Medium", badgeClass: "bg-amber-100 text-amber-700" };
    return { label: "Low", badgeClass: "bg-green-100 text-green-700" };
}

export function InsightReceipt({ insight, priorityScore, calculation }: InsightReceiptProps) {
    const [showCalc, setShowCalc] = useState(false);
    const { summary, sentiment_score, bug, feature_request, competitor } = insight;

    const score = priorityScore ?? sentiment_score * 5;
    const severity = getSeverityFromScore(score);

    const hasFindings = bug?.title || feature_request?.title || competitor?.name;

    return (
        <div className="bg-white rounded-lg border border-[#e1e1e1]">
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#e1e1e1]">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#f4f8fd] border border-[#e1e1e1] flex items-center justify-center">
                            <span className="text-lg">📋</span>
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-semibold text-[#089d52] uppercase tracking-wide">
                                    Analysis Complete
                                </span>
                            </div>
                            <h3 className="text-base font-bold text-[#1c304b] line-clamp-2">
                                {summary ?? "Call Analysis"}
                            </h3>
                        </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                        <p className="text-xs text-[#6e7680] mb-1">Priority Score</p>
                        <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${severity.badgeClass}`}>
                                {severity.label}
                            </span>
                            <span className="text-xl font-bold text-[#26134d]">{score.toFixed(1)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Metrics Row */}
            <div className="px-6 py-4 border-b border-[#e1e1e1] bg-[#f4f8fd]/50">
                <div className="flex items-center gap-6">
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium ${getSentimentColor(sentiment_score)}`}>
                        <span>{getSentimentEmoji(sentiment_score)}</span>
                        <span>Sentiment {sentiment_score}/10</span>
                    </div>

                    {calculation && (
                        <button
                            type="button"
                            onClick={() => setShowCalc(!showCalc)}
                            className="text-xs text-[#0b76d8] hover:text-[#bf0462] font-medium transition-colors"
                        >
                            {showCalc ? "Hide calculation" : "View calculation"}
                        </button>
                    )}
                </div>

                {showCalc && calculation && (
                    <div className="mt-3 p-3 bg-[#1c304b] rounded text-xs text-[#089d52] font-mono">
                        {calculation}
                    </div>
                )}
            </div>

            {/* Findings */}
            <div className="p-6">
                {hasFindings ? (
                    <div className="space-y-4">
                        <p className="text-xs font-semibold text-[#6e7680] uppercase tracking-wide">
                            Key Findings
                        </p>

                        <div className="grid gap-3">
                            {bug?.title && (
                                <div className="flex items-start gap-3 p-4 bg-[#f4f8fd] rounded-lg border border-[#e1e1e1]">
                                    <div className="w-8 h-8 rounded bg-red-100 flex items-center justify-center flex-shrink-0">
                                        <span>🐛</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-semibold text-red-600 uppercase">Bug</span>
                                        </div>
                                        <p className="text-sm font-semibold text-[#1c304b]">{bug.title}</p>
                                        {bug.quote && (
                                            <p className="text-xs text-[#6e7680] italic mt-1">"{bug.quote}"</p>
                                        )}
                                    </div>
                                </div>
                            )}

                            {feature_request?.title && (
                                <div className="flex items-start gap-3 p-4 bg-[#f4f8fd] rounded-lg border border-[#e1e1e1]">
                                    <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center flex-shrink-0">
                                        <span>✨</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-semibold text-blue-600 uppercase">Feature Request</span>
                                        </div>
                                        <p className="text-sm font-semibold text-[#1c304b]">{feature_request.title}</p>
                                        {feature_request.quote && (
                                            <p className="text-xs text-[#6e7680] italic mt-1">"{feature_request.quote}"</p>
                                        )}
                                    </div>
                                </div>
                            )}

                            {competitor?.name && (
                                <div className="flex items-start gap-3 p-4 bg-[#f4f8fd] rounded-lg border border-[#e1e1e1]">
                                    <div className="w-8 h-8 rounded bg-amber-100 flex items-center justify-center flex-shrink-0">
                                        <span>⚔️</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-semibold text-amber-600 uppercase">Competitor</span>
                                        </div>
                                        <p className="text-sm font-semibold text-[#1c304b]">{competitor.name}</p>
                                        {competitor.quote && (
                                            <p className="text-xs text-[#6e7680] italic mt-1">"{competitor.quote}"</p>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-6">
                        <div className="w-12 h-12 mx-auto mb-3 bg-green-100 rounded-lg flex items-center justify-center">
                            <span className="text-2xl">✅</span>
                        </div>
                        <p className="text-sm font-semibold text-[#1c304b]">No issues detected</p>
                        <p className="text-xs text-[#6e7680] mt-1">This call appears to be positive</p>
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#e1e1e1] flex items-center justify-between">
                <div className="flex items-center gap-4 text-xs text-[#6e7680]">
                    <span>📊 Analysis complete</span>
                    <span>⏱️ Just now</span>
                </div>
                <button className="px-4 py-2 text-xs font-semibold text-white bg-[#bf0462] rounded hover:bg-[#d10570] transition-colors">
                    View Details
                </button>
            </div>
        </div>
    );
}
