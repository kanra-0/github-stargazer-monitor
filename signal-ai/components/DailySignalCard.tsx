"use client";

import { getSeverityStyles } from "@/lib/helpers";
import type { ThemeCluster } from "@/types/themes";

interface DailySignalCardProps {
    cluster: ThemeCluster;
    totalCallsToday: number;
}

export function DailySignalCard({ cluster, totalCallsToday }: DailySignalCardProps) {
    const {
        theme_name,
        call_count_today,
        call_percent_today,
        spike_vs_threshold,
        severity,
        evidence_quotes,
    } = cluster;

    const styles = getSeverityStyles(severity);

    // Severity badge colors using VWO palette
    const severityBadge = {
        Critical: "bg-[#bf0462] text-white",
        High: "bg-[#fde9f7] text-[#bf0462]",
        Medium: "bg-[#f6f0ff] text-[#26134d]",
        Low: "bg-[#e6f5ee] text-[#089d52]",
    };

    // Percentage badge colors (VWO palette)
    const getPercentColor = () => {
        if (call_percent_today >= 30) return "bg-[#fde9f7] text-[#bf0462]";
        if (call_percent_today >= 15) return "bg-[#f6f0ff] text-[#26134d]";
        return "bg-[#e6f5ee] text-[#089d52]";
    };

    return (
        <div className="bg-white border border-[#d9dde1] rounded-lg overflow-hidden border-l-4 border-l-transparent hover:border-l-[#bf0462] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#d9dde1]">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#f4f8fd] border border-[#d9dde1] flex items-center justify-center flex-shrink-0">
                            <span className="text-lg">{styles.icon}</span>
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-[#1c304b]">
                                {theme_name ?? "Unknown Theme"}
                            </h3>
                            <p className="text-sm text-[#6e7680] mt-0.5">
                                {severity} Priority • +{spike_vs_threshold} vs baseline
                            </p>
                        </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded text-xs font-semibold ${severityBadge[severity] || severityBadge.Medium}`}>
                        {severity}
                    </span>
                </div>
            </div>

            {/* Metrics - VWO Dashboard Style */}
            <div className="px-6 py-4 grid grid-cols-3 gap-4 border-b border-[#d9dde1]">
                <div>
                    <p className="text-xs text-[#6e7680] mb-1">Calls Today</p>
                    <div className="flex items-center gap-2">
                        <span className="text-xl font-bold text-[#26134d]">{call_count_today}</span>
                    </div>
                </div>
                <div>
                    <p className="text-xs text-[#6e7680] mb-1">% of Total</p>
                    <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getPercentColor()}`}>
                            {call_percent_today}%
                        </span>
                        <span className="text-sm text-[#6e7680]">of {totalCallsToday}</span>
                    </div>
                </div>
                <div>
                    <p className="text-xs text-[#6e7680] mb-1">Trend</p>
                    <span className="text-xl font-bold text-[#bf0462]">↑ Rising</span>
                </div>
            </div>

            {/* Evidence - VWO Topics Covered Style */}
            {evidence_quotes && evidence_quotes.length > 0 && (
                <div className="px-6 py-4 border-b border-[#d9dde1]">
                    <p className="text-xs font-semibold text-[#6e7680] uppercase tracking-wide mb-3">
                        Customer Evidence
                    </p>
                    <div className="space-y-2">
                        {evidence_quotes.slice(0, 2).map((quote, i) => (
                            <p
                                key={i}
                                className="text-sm text-[#1c304b] italic bg-[#f4f8fd] px-3 py-2 rounded"
                            >
                                "{quote}"
                            </p>
                        ))}
                    </div>
                </div>
            )}

            {/* Footer - VWO Style */}
            <div className="px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-4 text-xs text-[#6e7680]">
                    <span className="flex items-center gap-1">
                        <span>📊</span> {call_count_today} call{call_count_today !== 1 ? "s" : ""}
                    </span>
                    <span className="flex items-center gap-1">
                        <span>⏱️</span> Last hour
                    </span>
                </div>
                <button className="px-4 py-2 text-xs font-semibold text-white bg-[#bf0462] rounded hover:bg-[#e20072] transition-colors flex items-center gap-1.5">
                    <span>▶</span> Take Action
                </button>
            </div>
        </div>
    );
}
