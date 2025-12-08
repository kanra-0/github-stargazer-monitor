import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { debugLog, errorLog } from "@/lib/helpers";
import { UMAP } from "umap-js";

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

/**
 * GET /api/embeddings
 * Returns 2D-reduced embeddings for visualization
 */
export async function GET() {
    try {
        debugLog("Fetching embeddings for visualization...");

        // Get calls with embeddings from last 7 days
        const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

        const { data, error } = await supabase
            .from("calls")
            .select("id, summary, sentiment_score, bug, feature_request, competitor, embedding, created_at")
            .gte("created_at", cutoff)
            .order("created_at", { ascending: false });

        if (error) {
            throw new Error(`Supabase error: ${error.message}`);
        }

        if (!data || data.length < 2) {
            return NextResponse.json({
                points: [],
                message: "Not enough data points for visualization (need at least 2)"
            });
        }

        debugLog(`Processing ${data.length} embeddings...`);

        // Parse embeddings (Supabase returns them as strings)
        const validPoints: Array<{
            id: string;
            summary: string;
            sentiment_score: number;
            bug?: string;
            feature?: string;
            competitor?: string;
            created_at: string;
            embedding: number[];
        }> = [];

        for (const call of data) {
            let embedding = call.embedding;

            // Parse string to array if needed
            if (typeof embedding === "string") {
                try {
                    embedding = JSON.parse(embedding);
                } catch {
                    continue;
                }
            }

            if (Array.isArray(embedding) && embedding.length > 0) {
                validPoints.push({
                    id: call.id,
                    summary: call.summary,
                    sentiment_score: call.sentiment_score,
                    bug: call.bug?.title,
                    feature: call.feature_request?.title,
                    competitor: call.competitor?.name,
                    created_at: call.created_at,
                    embedding,
                });
            }
        }

        if (validPoints.length < 2) {
            return NextResponse.json({
                points: [],
                message: "Not enough valid embeddings for visualization"
            });
        }

        debugLog(`Valid embeddings: ${validPoints.length}`);

        // Reduce dimensionality using UMAP
        const embeddings = validPoints.map(p => p.embedding);

        const umap = new UMAP({
            nNeighbors: Math.min(15, validPoints.length - 1),
            minDist: 0.1,
            nComponents: 2,
        });

        const reduced = umap.fit(embeddings);

        // Build response
        const points: CallPoint[] = validPoints.map((p, i) => ({
            id: p.id,
            x: reduced[i][0],
            y: reduced[i][1],
            summary: p.summary,
            sentiment_score: p.sentiment_score,
            bug: p.bug,
            feature: p.feature,
            competitor: p.competitor,
            created_at: p.created_at,
        }));

        debugLog(`UMAP complete. Returning ${points.length} points.`);

        return NextResponse.json({ points });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        errorLog("Embeddings API error:", message);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
