"use client";

import { Card, CardContent } from "@/components/ui/card";

interface StatsOverviewProps {
    sampleSize: number;
    confidence: number;
    bugs: number;
    features: number;
    competitors: number;
}

export function StatsOverview({
    sampleSize,
    confidence,
    bugs,
    features,
    competitors,
}: StatsOverviewProps) {
    const total = bugs + features + competitors;

    return (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {/* Calls Analyzed */}
            <Card className="bg-gradient-to-br from-violet-500/10 to-purple-500/10 border-violet-500/30">
                <CardContent className="p-4 text-center">
                    <div className="text-3xl font-bold text-violet-400">{sampleSize}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">
                        Calls Analyzed
                    </div>
                </CardContent>
            </Card>

            {/* Confidence */}
            <Card className="bg-gradient-to-br from-emerald-500/10 to-green-500/10 border-emerald-500/30">
                <CardContent className="p-4 text-center">
                    <div className="text-3xl font-bold text-emerald-400">
                        {Math.round(confidence * 100)}%
                    </div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">
                        Confidence
                    </div>
                </CardContent>
            </Card>

            {/* Bugs */}
            <Card className="bg-gradient-to-br from-red-500/10 to-rose-500/10 border-red-500/30">
                <CardContent className="p-4 text-center">
                    <div className="text-3xl font-bold text-red-400">{bugs}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">
                        🐛 Bugs
                    </div>
                    <div className="text-xs text-muted-foreground">
                        {total > 0 ? Math.round((bugs / sampleSize) * 100) : 0}% of calls
                    </div>
                </CardContent>
            </Card>

            {/* Features */}
            <Card className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/30">
                <CardContent className="p-4 text-center">
                    <div className="text-3xl font-bold text-blue-400">{features}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">
                        ✨ Features
                    </div>
                    <div className="text-xs text-muted-foreground">
                        {total > 0 ? Math.round((features / sampleSize) * 100) : 0}% of calls
                    </div>
                </CardContent>
            </Card>

            {/* Competitors */}
            <Card className="bg-gradient-to-br from-orange-500/10 to-amber-500/10 border-orange-500/30">
                <CardContent className="p-4 text-center">
                    <div className="text-3xl font-bold text-orange-400">{competitors}</div>
                    <div className="text-xs text-muted-foreground uppercase tracking-wider">
                        ⚔️ Competitors
                    </div>
                    <div className="text-xs text-muted-foreground">
                        {total > 0 ? Math.round((competitors / sampleSize) * 100) : 0}% of calls
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
