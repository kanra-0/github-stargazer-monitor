"use client";

interface InsightCardProps {
    rank: number;
    title: string;
    summary: string;
    math: string;
    reasoning: string;
    evidence: string[];
    severity: "Critical" | "High" | "Medium" | "Low";
    confidence: number;
}

const severityStyles = {
    Critical: {
        badge: "bg-[#bf0462] text-white",
    },
    High: {
        badge: "bg-[#fde9f7] text-[#bf0462]",
    },
    Medium: {
        badge: "bg-[#f6f0ff] text-[#26134d]",
    },
    Low: {
        badge: "bg-[#e6f5ee] text-[#089d52]",
    },
};

export function InsightCard({
    rank,
    title,
    summary,
    math,
    reasoning,
    evidence,
    severity,
    confidence,
}: InsightCardProps) {
    const styles = severityStyles[severity];

    return (
        <div className="insight-card p-5 h-full flex flex-col">
            {/* Header: Rank, Title, Badge, Confidence */}
            <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="text-xl font-bold text-[#6e7680] shrink-0">#{rank}</span>
                    <h3 className="text-base font-bold text-[#1c304b] truncate">{title}</h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${styles.badge}`}>
                        {severity}
                    </span>
                    <span className="text-xs text-[#6e7680] font-medium">
                        {Math.round(confidence * 100)}% conf
                    </span>
                </div>
            </div>

            {/* Summary */}
            <p className="text-sm text-[#6e7680] mb-4">{summary}</p>

            {/* Statistical Proof Section */}
            <div className="bg-[#faf6f4] rounded-md p-3 mb-3">
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm">📊</span>
                    <span className="text-xs font-semibold uppercase text-[#6e7680] tracking-wide">
                        Statistical Proof
                    </span>
                </div>
                <p className="font-mono text-sm font-bold text-[#1c304b]">{math}</p>
            </div>

            {/* AI Reasoning Section */}
            <div className="bg-[#faf6f4] rounded-md p-3 mb-3 flex-1">
                <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm">🧠</span>
                    <span className="text-xs font-semibold uppercase text-[#6e7680] tracking-wide">
                        AI Reasoning
                    </span>
                </div>
                <p className="text-sm text-[#2b3945]">{reasoning}</p>
            </div>

            {/* Evidence Section */}
            {evidence.length > 0 && (
                <div className="border-t border-[#e1e1e1] pt-3 mt-auto">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-sm">💬</span>
                        <span className="text-xs font-semibold uppercase text-[#6e7680] tracking-wide">
                            Evidence
                        </span>
                    </div>
                    <ul className="space-y-1">
                        {evidence.slice(0, 2).map((quote, i) => (
                            <li key={i} className="text-sm italic text-[#6e7680] line-clamp-2">
                                "{quote}"
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
