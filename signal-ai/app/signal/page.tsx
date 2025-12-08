"use client";

import { useState, useEffect, useCallback } from "react";
import { NavHeader } from "@/components/NavHeader";
import { DailySignalCard } from "@/components/DailySignalCard";
import { TrendChart } from "@/components/TrendChart";
import { ClusterViz } from "@/components/ClusterViz";
import { InsightCard } from "@/components/InsightCard";
import { filterVisibleClusters, errorLog } from "@/lib/helpers";
import type { ThemeCluster } from "@/types/themes";

interface CallPoint {
    id: string;
    x: number;
    y: number;
    summary: string;
    sentiment_score: number;
    bug?: string;
    feature?: string;
    competitor?: string;
    created_at: string;
}

interface InsightsData {
    stats: {
        sampleSize: number;
        confidence: number;
        periodStart: string;
        periodEnd: string;
        frequencies: {
            bugs: number;
            features: number;
            competitors: number;
            total: number;
        };
    };
    insights: {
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
            direction: "up" | "down" | "stable";
            change: string;
            interpretation: string;
        }>;
        competitors: Array<{
            name: string;
            mentions: number;
            threatLevel: "High" | "Medium" | "Low";
            context: string;
        }>;
        executiveSummary: string;
    };
    generatedAt: string;
    processingTimeMs: number;
}

export default function DailySignalPage() {
    const [themeClusters, setThemeClusters] = useState<ThemeCluster[]>([]);
    const [totalCallsToday, setTotalCallsToday] = useState(0);
    const [insightsData, setInsightsData] = useState<InsightsData | null>(null);
    const [clusterPoints, setClusterPoints] = useState<CallPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [slackPushing, setSlackPushing] = useState(false);
    const [slackMessage, setSlackMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const fetchAllData = useCallback(async () => {
        setLoading(true);
        try {
            const [signalRes, insightsRes, embeddingsRes] = await Promise.all([
                fetch("/api/daily-signal", { method: "POST" }),
                fetch("/api/insights"),
                fetch("/api/embeddings"),
            ]);

            if (signalRes.ok) {
                const clusters: ThemeCluster[] = await signalRes.json();
                setThemeClusters(clusters);
                const total = clusters.reduce((sum, c) => sum + c.call_count_today, 0);
                setTotalCallsToday(total > 0 ? total : 0);
            }

            if (insightsRes.ok) {
                const data = await insightsRes.json();
                setInsightsData(data);
            }

            if (embeddingsRes.ok) {
                const data = await embeddingsRes.json();
                setClusterPoints(data.points ?? []);
            }
        } catch (err) {
            errorLog("Failed to fetch daily signal data:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAllData();
    }, [fetchAllData]);

    const handleSlackPush = async () => {
        setSlackPushing(true);
        setSlackMessage(null);
        try {
            const response = await fetch("/api/slack/push-daily", { method: "POST" });
            const data = await response.json();
            if (data.success) {
                setSlackMessage({ type: "success", text: `Sent to Slack! ${data.stats?.callsAnalyzed || 0} calls analyzed.` });
            } else {
                setSlackMessage({ type: "error", text: data.error || "Failed to push to Slack" });
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error";
            setSlackMessage({ type: "error", text: message });
        } finally {
            setSlackPushing(false);
            setTimeout(() => setSlackMessage(null), 5000);
        }
    };

    const visibleClusters = filterVisibleClusters(themeClusters);
    const stats = insightsData?.stats;

    return (
        <div className="min-h-screen bg-[#f4f8fd]">
            <NavHeader />

            {/* Page Header - VWO Dashboard Style */}
            <div className="bg-white border-b border-[#d9dde1] pt-20">
                <div className="max-w-6xl mx-auto px-6 py-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-xl font-bold text-[#1c304b]">Daily Signal</h1>
                            <p className="text-sm text-[#6e7680]">Full overview of today's customer conversations</p>
                        </div>
                        <div className="flex items-center gap-3">
                            <select className="px-4 py-2 text-sm text-[#1c304b] bg-white border border-[#d9dde1] rounded-md">
                                <option>Last 24 hours</option>
                                <option>Last 7 days</option>
                                <option>Last 30 days</option>
                            </select>
                            <button
                                onClick={fetchAllData}
                                disabled={loading}
                                className="px-4 py-2 text-sm font-medium text-[#26134d] bg-white border-2 border-[#26134d] rounded-md hover:bg-[#26134d] hover:text-white transition-all disabled:opacity-50"
                            >
                                {loading ? "Loading..." : "Refresh"}
                            </button>
                            <button
                                onClick={handleSlackPush}
                                disabled={slackPushing || loading}
                                className="px-4 py-2 text-sm font-semibold text-white bg-[#bf0462] rounded-md hover:bg-[#e20072] transition-all disabled:opacity-50 flex items-center gap-2"
                            >
                                {slackPushing ? (
                                    "Sending..."
                                ) : (
                                    <>
                                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.527 2.527 0 0 1 2.521 2.521 2.527 2.527 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.527 2.527 0 0 1-2.521 2.521 2.527 2.527 0 0 1-2.521-2.521V2.522A2.528 2.528 0 0 1 15.167 0a2.528 2.528 0 0 1 2.521 2.522v6.312zM15.167 18.956a2.528 2.528 0 0 1 2.521 2.522A2.528 2.528 0 0 1 15.167 24a2.527 2.527 0 0 1-2.521-2.522v-2.522h2.521zM15.167 17.688a2.527 2.527 0 0 1-2.521-2.521 2.526 2.526 0 0 1 2.521-2.521h6.312A2.527 2.527 0 0 1 24 15.167a2.528 2.528 0 0 1-2.521 2.521h-6.312z" />
                                        </svg>
                                        Push to Slack
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {slackMessage && (
                        <div className={`mt-3 px-4 py-2 rounded text-sm ${slackMessage.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                            }`}>
                            {slackMessage.text}
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-6xl mx-auto px-6 py-8">
                {loading ? (
                    <div className="py-24 text-center">
                        <div className="w-10 h-10 mx-auto mb-4 border-4 border-[#bf0462]/20 border-t-[#bf0462] rounded-full animate-spin" />
                        <p className="text-[#6e7680]">Loading daily signal...</p>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {/* Stats Row - VWO Dashboard Style */}
                        <section className="bg-white rounded-lg border border-[#d9dde1]" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
                            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-[#d9dde1]">
                                <StatCard
                                    label="Calls Analyzed"
                                    value={stats?.sampleSize ?? 0}
                                />
                                <StatCard
                                    label="Bugs Found"
                                    value={stats?.frequencies.bugs ?? 0}
                                    badge={stats?.sampleSize ? `${Math.round(((stats?.frequencies.bugs ?? 0) / stats.sampleSize) * 100)}%` : undefined}
                                    badgeColor="bg-red-100 text-red-600"
                                />
                                <StatCard
                                    label="Feature Requests"
                                    value={stats?.frequencies.features ?? 0}
                                    badge={stats?.sampleSize ? `${Math.round(((stats?.frequencies.features ?? 0) / stats.sampleSize) * 100)}%` : undefined}
                                    badgeColor="bg-blue-100 text-blue-600"
                                />
                                <StatCard
                                    label="Competitor Mentions"
                                    value={stats?.frequencies.competitors ?? 0}
                                    badge={stats?.sampleSize ? `${Math.round(((stats?.frequencies.competitors ?? 0) / stats.sampleSize) * 100)}%` : undefined}
                                    badgeColor="bg-amber-100 text-amber-600"
                                />
                            </div>
                        </section>

                        {/* Executive Summary */}
                        {insightsData?.insights.executiveSummary && (
                            <section className="bg-white rounded-lg border border-[#d9dde1] p-6" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
                                <h2 className="text-sm font-bold text-[#6e7680] uppercase tracking-wide mb-3">
                                    Executive Summary
                                </h2>
                                <p className="text-[#1c304b] leading-relaxed">
                                    {insightsData.insights.executiveSummary}
                                </p>
                            </section>
                        )}

                        {/* Critical Themes */}
                        <section>
                            <h2 className="text-lg font-bold text-[#1c304b] mb-4">
                                Critical Themes
                            </h2>
                            {visibleClusters.length > 0 ? (
                                <div className="space-y-4">
                                    {visibleClusters.map((cluster) => (
                                        <DailySignalCard
                                            key={cluster.theme_name}
                                            cluster={cluster}
                                            totalCallsToday={totalCallsToday}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <EmptyCard
                                    title="No Critical Themes"
                                    description="No themes have reached the critical threshold yet. Add more call data to detect patterns."
                                />
                            )}
                        </section>

                        {/* Top Insights - Dynamic Grid */}
                        {insightsData?.insights.topInsights && insightsData.insights.topInsights.length > 0 && (
                            <section>
                                <h2 className="text-lg font-bold text-[#1c304b] mb-4">
                                    Top Insights
                                </h2>
                                <div className={`grid gap-4 ${insightsData.insights.topInsights.length === 1 ? 'grid-cols-1' :
                                    insightsData.insights.topInsights.length === 2 ? 'md:grid-cols-2' :
                                        insightsData.insights.topInsights.length === 3 ? 'md:grid-cols-3' :
                                            'md:grid-cols-2'
                                    }`}>
                                    {insightsData.insights.topInsights.slice(0, 4).map((insight, i) => (
                                        <InsightCard
                                            key={i}
                                            rank={insight.rank}
                                            title={insight.title}
                                            summary={insight.summary}
                                            math={insight.math}
                                            reasoning={insight.reasoning}
                                            evidence={insight.evidence}
                                            severity={insight.severity}
                                            confidence={insight.confidence}
                                        />
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Two Column Grid - Equal Heights */}
                        <div className="grid md:grid-cols-2 gap-6">
                            <section className="flex flex-col">
                                <h2 className="text-lg font-bold text-[#1c304b] mb-4">
                                    Trend Analysis
                                </h2>
                                {insightsData?.insights.trends && insightsData.insights.trends.length > 0 ? (
                                    <div className="bg-white border border-[#d9dde1] rounded-lg p-6 flex-1 min-h-[320px] border-l-4 border-l-transparent hover:border-l-[#bf0462] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
                                        <TrendChart
                                            trends={insightsData.insights.trends}
                                            title="24h Change"
                                        />
                                    </div>
                                ) : (
                                    <div className="flex-1 min-h-[320px]">
                                        <EmptyCard
                                            title="No Trends Yet"
                                            description="Need more data to calculate trends."
                                        />
                                    </div>
                                )}
                            </section>

                            <section className="flex flex-col">
                                <h2 className="text-lg font-bold text-[#1c304b] mb-4">
                                    Call Clusters
                                </h2>
                                {clusterPoints.length > 0 ? (
                                    <div className="bg-white border border-[#d9dde1] rounded-lg p-6 flex-1 min-h-[320px] border-l-4 border-l-transparent hover:border-l-[#bf0462] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
                                        <ClusterViz points={clusterPoints} />
                                    </div>
                                ) : (
                                    <div className="flex-1 min-h-[320px]">
                                        <EmptyCard
                                            title="No Clusters"
                                            description="Need more call data for clustering visualization."
                                        />
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Competitor Intelligence */}
                        {insightsData?.insights.competitors && insightsData.insights.competitors.length > 0 && (
                            <section>
                                <h2 className="text-lg font-bold text-[#1c304b] mb-4">
                                    Competitor Intelligence
                                </h2>
                                <div className="grid md:grid-cols-3 gap-4">
                                    {insightsData.insights.competitors.map((c, i) => (
                                        <div key={i} className="bg-white border border-[#d9dde1] rounded-lg p-5 border-l-4 border-l-transparent hover:border-l-[#bf0462] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
                                            <div className="flex items-center justify-between mb-3">
                                                <span className="font-bold text-[#1c304b]">{c.name}</span>
                                                <span className={`px-2 py-1 rounded text-xs font-semibold ${c.threatLevel === "High"
                                                    ? "bg-red-100 text-red-700"
                                                    : c.threatLevel === "Medium"
                                                        ? "bg-amber-100 text-amber-700"
                                                        : "bg-green-100 text-green-700"
                                                    }`}>
                                                    {c.threatLevel}
                                                </span>
                                            </div>
                                            <p className="text-2xl font-bold text-[#26134d]">{c.mentions}</p>
                                            <p className="text-xs text-[#6e7680] mb-3">mentions today</p>
                                            <p className="text-sm text-[#6e7680]">{c.context}</p>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="border-t border-[#d9dde1] bg-white mt-8">
                <div className="max-w-6xl mx-auto px-6 py-6 text-center">
                    <p className="text-xs text-[#6e7680]">
                        Signal AI • Evidence + Volume = Action
                    </p>
                </div>
            </footer>
        </div>
    );
}

// VWO-style Stat Card
function StatCard({
    label,
    value,
    badge,
    badgeColor = "bg-gray-100 text-gray-600",
}: {
    label: string;
    value: string | number;
    badge?: string;
    badgeColor?: string;
}) {
    return (
        <div className="px-6 py-5">
            <p className="text-sm text-[#6e7680] mb-2">{label}</p>
            <div className="flex items-center gap-3">
                {badge && (
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${badgeColor}`}>
                        {badge}
                    </span>
                )}
                <span className="text-2xl font-bold text-[#26134d]">{value}</span>
            </div>
        </div>
    );
}

// Empty state card
function EmptyCard({
    title,
    description,
}: {
    title: string;
    description: string;
}) {
    return (
        <div className="bg-white rounded-lg border border-[#d9dde1] p-8 text-center" style={{ boxShadow: '0 1px 12px #d4e0ec' }}>
            <h3 className="text-base font-bold text-[#1c304b] mb-2">{title}</h3>
            <p className="text-sm text-[#6e7680]">{description}</p>
        </div>
    );
}
