"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { StatsOverview } from "@/components/StatsOverview";
import { TrendChart } from "@/components/TrendChart";
import { InsightCard } from "@/components/InsightCard";
import { ClusterViz } from "@/components/ClusterViz";
import { debugLog, errorLog } from "@/lib/helpers";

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
        anomalies: Array<{
            type: string;
            description: string;
            significance: string;
        }>;
        executiveSummary: string;
    };
    generatedAt: string;
    processingTimeMs: number;
}

export default function DashboardPage() {
    const [data, setData] = useState<InsightsData | null>(null);
    const [clusterPoints, setClusterPoints] = useState<CallPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchInsights = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            debugLog("Fetching insights...");

            const response = await fetch("/api/insights");
            if (!response.ok) {
                throw new Error("Failed to fetch insights");
            }

            const result = await response.json();
            debugLog("Insights received:", result);
            setData(result);
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error";
            errorLog("Insights fetch error:", message);
            setError(message);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchEmbeddings = useCallback(async () => {
        try {
            debugLog("Fetching embeddings...");
            const response = await fetch("/api/embeddings");
            if (response.ok) {
                const result = await response.json();
                setClusterPoints(result.points ?? []);
                debugLog("Embeddings received:", result.points?.length ?? 0);
            }
        } catch (err) {
            errorLog("Embeddings fetch error:", err);
        }
    }, []);

    useEffect(() => {
        fetchInsights();
        fetchEmbeddings();
    }, [fetchInsights, fetchEmbeddings]);

    if (loading) {
        return (
            <div className="min-h-screen bg-background p-8">
                <div className="max-w-7xl mx-auto">
                    <h1 className="text-4xl font-bold mb-8">Signal AI Dashboard</h1>
                    <div className="flex items-center justify-center h-64">
                        <div className="animate-pulse text-xl text-muted-foreground">
                            Loading insights...
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-background p-8">
                <div className="max-w-7xl mx-auto">
                    <h1 className="text-4xl font-bold mb-8">Signal AI Dashboard</h1>
                    <div className="bg-red-500/10 border border-red-500 rounded-lg p-6">
                        <p className="text-red-400">Error: {error}</p>
                        <Button onClick={fetchInsights} className="mt-4">
                            Retry
                        </Button>
                    </div>
                </div>
            </div>
        );
    }

    if (!data) return null;

    return (
        <div className="min-h-screen bg-background p-8">
            <div className="max-w-7xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-4xl font-bold bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                            Signal AI Dashboard
                        </h1>
                        <p className="text-muted-foreground mt-1">
                            Last updated: {new Date(data.generatedAt).toLocaleString()} ({data.processingTimeMs}ms)
                        </p>
                    </div>
                    <Button onClick={fetchInsights} variant="outline">
                        ↻ Refresh
                    </Button>
                </div>

                {/* Stats Overview */}
                <section>
                    <h2 className="text-xl font-semibold mb-4">📊 Overview</h2>
                    <StatsOverview
                        sampleSize={data.stats.sampleSize}
                        confidence={data.stats.confidence}
                        bugs={data.stats.frequencies.bugs}
                        features={data.stats.frequencies.features}
                        competitors={data.stats.frequencies.competitors}
                    />
                </section>

                {/* Executive Summary */}
                <section className="bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10 border border-violet-500/30 rounded-lg p-6">
                    <h2 className="text-xl font-semibold mb-2 flex items-center gap-2">
                        📋 Executive Summary
                    </h2>
                    <p className="text-lg">{data.insights.executiveSummary}</p>
                </section>

                {/* Two Column Layout */}
                <div className="grid md:grid-cols-2 gap-8">
                    {/* Left: Trend Chart */}
                    <section>
                        <h2 className="text-xl font-semibold mb-4">📈 Trend Analysis</h2>
                        <TrendChart trends={data.insights.trends} title="Change % (24h vs Previous)" />
                    </section>

                    {/* Right: Anomalies */}
                    <section>
                        <h2 className="text-xl font-semibold mb-4">⚠️ Anomalies Detected</h2>
                        <div className="space-y-3">
                            {data.insights.anomalies.length > 0 ? (
                                data.insights.anomalies.map((a, i) => (
                                    <div
                                        key={i}
                                        className="bg-card border rounded-lg p-4 hover:bg-accent/20 transition"
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-yellow-500">⚠️</span>
                                            <span className="text-sm font-semibold uppercase text-muted-foreground">
                                                {a.type.replace("_", " ")}
                                            </span>
                                            <span className="text-xs text-muted-foreground ml-auto">
                                                {a.significance}
                                            </span>
                                        </div>
                                        <p className="text-sm">{a.description}</p>
                                    </div>
                                ))
                            ) : (
                                <div className="bg-card border rounded-lg p-4 text-center text-muted-foreground">
                                    No anomalies detected
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                {/* Cluster Visualization */}
                <section>
                    <h2 className="text-xl font-semibold mb-4">📍 Visual Clustering (UMAP 2D)</h2>
                    <ClusterViz points={clusterPoints} />
                </section>

                {/* Top Insights */}
                <section>
                    <h2 className="text-xl font-semibold mb-4">🎯 Top Insights (Math + AI Reasoning)</h2>
                    <div className="space-y-4">
                        {data.insights.topInsights.length > 0 ? (
                            data.insights.topInsights.map((insight, i) => (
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
                            ))
                        ) : (
                            <div className="bg-card border rounded-lg p-6 text-center text-muted-foreground">
                                No significant insights. Add more call data.
                            </div>
                        )}
                    </div>
                </section>

                {/* Competitor Intel */}
                {data.insights.competitors.length > 0 && (
                    <section>
                        <h2 className="text-xl font-semibold mb-4">⚔️ Competitor Intelligence</h2>
                        <div className="grid md:grid-cols-3 gap-4">
                            {data.insights.competitors.map((c, i) => (
                                <div
                                    key={i}
                                    className="bg-card border rounded-lg p-4"
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="font-semibold">{c.name}</span>
                                        <span
                                            className={`px-2 py-1 rounded text-xs font-bold ${c.threatLevel === "High"
                                                ? "bg-red-500 text-white"
                                                : c.threatLevel === "Medium"
                                                    ? "bg-yellow-500 text-black"
                                                    : "bg-green-500 text-white"
                                                }`}
                                        >
                                            {c.threatLevel}
                                        </span>
                                    </div>
                                    <p className="text-2xl font-bold">{c.mentions}</p>
                                    <p className="text-xs text-muted-foreground">mentions</p>
                                    <p className="text-sm mt-2 text-muted-foreground">{c.context}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
