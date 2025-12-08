"use client";

import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    Cell,
} from "recharts";

interface TrendData {
    entity: string;
    direction: "up" | "down" | "stable" | "new";
    change: string;
    interpretation: string;
    currentCount?: number;
    previousCount?: number;
    changePercent?: number;
    displayLabel?: string;
}

interface TrendChartProps {
    trends: TrendData[];
    title?: string;
}

const getBarColor = (direction: string, changePercent: number) => {
    if (direction === "new") return "#8b5cf6"; // purple - new items
    if (changePercent > 100) return "#ef4444"; // red - critical
    if (changePercent > 50) return "#f97316"; // orange - high
    if (changePercent > 0) return "#22c55e"; // green - growing
    if (changePercent < 0) return "#3b82f6"; // blue - declining
    return "#6b7280"; // gray - stable
};

export function TrendChart({ trends, title = "Trends" }: TrendChartProps) {
    // Filter out "new" items for the chart (they don't have meaningful %)
    // and show them separately
    const newItems = trends.filter(t => t.direction === "new");
    const trendItems = trends.filter(t => t.direction !== "new");

    // Transform data for the chart
    const chartData = trendItems.slice(0, 8).map((t) => {
        const changePercent = t.changePercent ?? (parseInt(t.change.replace(/[^-\d]/g, "")) || 0);
        const label = t.displayLabel ?? t.entity.replace(/^(bug|feature|competitor):/, "").slice(0, 20);
        return {
            name: label,
            change: changePercent,
            direction: t.direction,
            fullName: t.entity,
        };
    });

    if (chartData.length === 0 && newItems.length === 0) {
        return (
            <div className="bg-card border rounded-lg p-6 text-center text-muted-foreground">
                No trend data available
            </div>
        );
    }

    return (
        <div className="bg-card border rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-4">{title}</h3>

            {/* New Items Section */}
            {newItems.length > 0 && (
                <div className="mb-4">
                    <div className="text-xs text-muted-foreground uppercase mb-2">New This Period</div>
                    <div className="flex flex-wrap gap-2">
                        {newItems.slice(0, 5).map((item, i) => (
                            <span
                                key={i}
                                className="bg-violet-500/20 text-violet-400 px-3 py-1 rounded-full text-sm font-medium"
                            >
                                ✨ {item.displayLabel ?? item.entity.replace(/^(bug|feature|competitor):/, "")}
                                <span className="text-xs ml-1 opacity-70">({item.currentCount ?? 1})</span>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Bar Chart for existing trends */}
            {chartData.length > 0 && (
                <>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} layout="vertical">
                                <XAxis type="number" domain={["dataMin - 10", "dataMax + 20"]} />
                                <YAxis
                                    type="category"
                                    dataKey="name"
                                    width={120}
                                    tick={{ fontSize: 12 }}
                                />
                                <Tooltip
                                    formatter={(value: number) => [`${value > 0 ? "+" : ""}${value}%`, "Change"]}
                                    labelFormatter={(label) => `Topic: ${label}`}
                                />
                                <Bar dataKey="change" radius={[0, 4, 4, 0]}>
                                    {chartData.map((entry, index) => (
                                        <Cell key={index} fill={getBarColor(entry.direction, entry.change)} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center gap-4 mt-3 text-xs">
                        <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded bg-violet-500"></span> New
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded bg-red-500"></span> Critical (&gt;100%)
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded bg-orange-500"></span> High (&gt;50%)
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded bg-green-500"></span> Growing
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-3 h-3 rounded bg-blue-500"></span> Declining
                        </span>
                    </div>
                </>
            )}
        </div>
    );
}
