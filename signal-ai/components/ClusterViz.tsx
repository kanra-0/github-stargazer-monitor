"use client";

import { useState, useCallback } from "react";
import {
    ScatterChart,
    Scatter,
    XAxis,
    YAxis,
    ZAxis,
    Tooltip,
    ResponsiveContainer,
    Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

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

interface ClusterVizProps {
    points: CallPoint[];
    onPointClick?: (point: CallPoint) => void;
}

// Color based on what the call is about
const getPointColor = (point: CallPoint): string => {
    if (point.bug) return "#ef4444"; // red for bugs
    if (point.competitor) return "#f97316"; // orange for competitors
    if (point.feature) return "#22c55e"; // green for features
    return "#6b7280"; // gray for neutral
};

// Size based on sentiment (larger = more urgent)
const getPointSize = (sentiment: number): number => {
    // Invert: lower sentiment = larger point (more attention needed)
    return Math.max(50, (11 - sentiment) * 20);
};

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: CallPoint }> }) => {
    if (!active || !payload?.[0]) return null;

    const point = payload[0].payload;

    return (
        <div className="bg-popover border rounded-lg p-3 shadow-lg max-w-xs">
            <p className="text-sm font-semibold mb-1">{point.summary.slice(0, 100)}...</p>
            <div className="flex flex-wrap gap-2 text-xs">
                {point.bug && (
                    <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded">
                        🐛 {point.bug}
                    </span>
                )}
                {point.feature && (
                    <span className="bg-green-500/20 text-green-400 px-2 py-0.5 rounded">
                        ✨ {point.feature}
                    </span>
                )}
                {point.competitor && (
                    <span className="bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded">
                        ⚔️ {point.competitor}
                    </span>
                )}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
                Sentiment: {point.sentiment_score}/10 | {new Date(point.created_at).toLocaleDateString()}
            </p>
        </div>
    );
};

export function ClusterViz({ points, onPointClick }: ClusterVizProps) {
    const [selectedPoint, setSelectedPoint] = useState<CallPoint | null>(null);

    const handleClick = useCallback((data: { payload: CallPoint }) => {
        const point = data.payload;
        setSelectedPoint(point);
        onPointClick?.(point);
    }, [onPointClick]);

    // Need at least 15 points for meaningful clustering
    const MIN_POINTS_FOR_CLUSTERING = 15;
    const hasEnoughData = points.length >= MIN_POINTS_FOR_CLUSTERING;

    if (points.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>📍 Call Clustering</CardTitle>
                </CardHeader>
                <CardContent className="h-64 flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                        <p className="text-lg mb-2">No data available</p>
                        <p className="text-sm">Analyze calls to see clustering visualization</p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    <span>📍 Call Clustering (UMAP 2D)</span>
                    <span className="text-sm font-normal text-muted-foreground">
                        {points.length} calls
                    </span>
                </CardTitle>
            </CardHeader>
            <CardContent>
                {/* Warning for insufficient data */}
                {!hasEnoughData && (
                    <div className="bg-yellow-500/10 text-yellow-500 border border-yellow-500/30 rounded-lg p-3 mb-4 text-sm">
                        ⚠️ <strong>Limited accuracy:</strong> Clustering works best with {MIN_POINTS_FOR_CLUSTERING}+ calls.
                        Currently showing {points.length} calls - patterns may not be meaningful yet.
                    </div>
                )}
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                            <XAxis
                                type="number"
                                dataKey="x"
                                tick={false}
                                axisLine={false}
                            />
                            <YAxis
                                type="number"
                                dataKey="y"
                                tick={false}
                                axisLine={false}
                            />
                            <ZAxis
                                type="number"
                                dataKey="sentiment_score"
                                range={[50, 200]}
                            />
                            <Tooltip content={<CustomTooltip />} />
                            <Scatter
                                data={points}
                                onClick={handleClick}
                                cursor="pointer"
                            >
                                {points.map((point, index) => (
                                    <Cell
                                        key={index}
                                        fill={getPointColor(point)}
                                        fillOpacity={selectedPoint?.id === point.id ? 1 : 0.7}
                                        stroke={selectedPoint?.id === point.id ? "#fff" : "transparent"}
                                        strokeWidth={2}
                                    />
                                ))}
                            </Scatter>
                        </ScatterChart>
                    </ResponsiveContainer>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap justify-center gap-4 mt-4 text-xs">
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-red-500"></span> Bugs
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-orange-500"></span> Competitors
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-green-500"></span> Features
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-full bg-gray-500"></span> Other
                    </span>
                </div>

                {/* Selected point detail */}
                {selectedPoint && (
                    <div className="mt-4 p-4 bg-accent/30 rounded-lg border">
                        <h4 className="font-semibold mb-2">Selected Call</h4>
                        <p className="text-sm">{selectedPoint.summary}</p>
                        <div className="flex gap-2 mt-2">
                            {selectedPoint.bug && (
                                <span className="text-xs bg-red-500/20 px-2 py-1 rounded">
                                    🐛 {selectedPoint.bug}
                                </span>
                            )}
                            {selectedPoint.feature && (
                                <span className="text-xs bg-green-500/20 px-2 py-1 rounded">
                                    ✨ {selectedPoint.feature}
                                </span>
                            )}
                            {selectedPoint.competitor && (
                                <span className="text-xs bg-orange-500/20 px-2 py-1 rounded">
                                    ⚔️ {selectedPoint.competitor}
                                </span>
                            )}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
