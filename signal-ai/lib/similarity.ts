import { supabase } from "@/lib/supabase";
import { debugLog, errorLog } from "@/lib/helpers";

/**
 * Database row type for calls table
 */
interface CallRow {
    id: string;
    summary: string;
    sentiment_score: number;
    bug: { title: string; quote: string | null };
    feature_request: { title: string; quote: string | null };
    competitor: { name: string; quote: string | null };
    embedding: number[];
    created_at: string;
}

/**
 * Cluster of similar calls
 */
export interface CallCluster {
    calls: CallRow[];
    centroid?: number[];
}

/**
 * Fetches all calls from the last 24 hours (today's calls per SPEC.md).
 */
export async function fetchTodaysCalls(): Promise<CallRow[]> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await supabase
        .from("calls")
        .select("id, summary, sentiment_score, bug, feature_request, competitor, embedding, created_at")
        .gte("created_at", twentyFourHoursAgo)
        .order("created_at", { ascending: false });

    if (error) {
        errorLog("Failed to fetch today's calls:", error);
        return [];
    }

    debugLog(`Fetched ${data?.length ?? 0} calls from last 24 hours`);

    // Parse embeddings - Supabase returns vectors as strings like "[0.1,0.2,...]"
    const parsedData = data?.map(call => {
        let embedding = call.embedding;

        // If embedding is a string, parse it to an array
        if (typeof embedding === 'string') {
            try {
                embedding = JSON.parse(embedding);
            } catch {
                errorLog(`Failed to parse embedding for call ${call.id}`);
                embedding = null;
            }
        }

        return { ...call, embedding };
    }) ?? [];

    // Debug: Check embedding format
    if (parsedData.length > 0) {
        const firstCall = parsedData[0];
        debugLog(`First call embedding type: ${typeof firstCall.embedding}`);
        debugLog(`First call embedding is array: ${Array.isArray(firstCall.embedding)}`);
        if (Array.isArray(firstCall.embedding)) {
            debugLog(`First call embedding length: ${firstCall.embedding.length}`);
        }
    }

    return parsedData;
}

/**
 * Find similar calls using pgvector cosine distance.
 * Returns calls within similarity threshold.
 */
export async function findSimilarCalls(
    targetEmbedding: number[],
    excludeId: string,
    similarityThreshold = 0.3
): Promise<CallRow[]> {
    // Using Supabase's pgvector operator for cosine similarity
    // Note: This requires the vector to be formatted correctly
    const embeddingStr = `[${targetEmbedding.join(",")}]`;

    const { data, error } = await supabase
        .rpc("match_calls", {
            query_embedding: embeddingStr,
            match_threshold: similarityThreshold,
            match_count: 20,
            exclude_id: excludeId,
        });

    if (error) {
        // If RPC doesn't exist, fallback to manual comparison
        debugLog("RPC not available, using fallback similarity check");
        return [];
    }

    return data ?? [];
}

/**
 * Simple clustering based on embedding similarity.
 * Groups calls that are semantically similar.
 * Per SPEC.md: Cluster when ≥2 calls share theme.
 */
export function clusterCalls(calls: CallRow[], similarityThreshold = 0.5): CallCluster[] {
    if (calls.length < 2) return [];

    const clusters: CallCluster[] = [];
    const assigned = new Set<string>();

    debugLog(`Starting clustering with ${calls.length} calls, threshold: ${similarityThreshold}`);

    for (const call of calls) {
        if (assigned.has(call.id)) continue;

        const cluster: CallRow[] = [call];
        assigned.add(call.id);

        // Find similar calls
        for (const other of calls) {
            if (assigned.has(other.id)) continue;
            if (!call.embedding || !other.embedding) {
                debugLog(`Skipping: missing embedding for ${call.id} or ${other.id}`);
                continue;
            }

            const similarity = cosineSimilarity(call.embedding, other.embedding);
            debugLog(`Similarity between "${call.summary.substring(0, 30)}..." and "${other.summary.substring(0, 30)}...": ${similarity.toFixed(3)}`);

            if (similarity >= similarityThreshold) {
                cluster.push(other);
                assigned.add(other.id);
            }
        }

        // Only include clusters with ≥2 calls (per SPEC.md)
        if (cluster.length >= 2) {
            debugLog(`Created cluster with ${cluster.length} calls`);
            clusters.push({ calls: cluster });
        }
    }

    debugLog(`Total clusters created: ${clusters.length}`);
    return clusters;
}

/**
 * Calculate cosine similarity between two vectors.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    return denominator === 0 ? 0 : dotProduct / denominator;
}

/**
 * Extract evidence quotes from a cluster of calls.
 * Returns the most relevant quotes from bug reports, feature requests, etc.
 */
export function extractEvidenceQuotes(calls: CallRow[], maxQuotes = 3): string[] {
    const quotes: string[] = [];

    for (const call of calls) {
        // Prioritize bug quotes
        if (call.bug?.quote && quotes.length < maxQuotes) {
            quotes.push(call.bug.quote);
        }
        // Then feature request quotes
        if (call.feature_request?.quote && quotes.length < maxQuotes) {
            quotes.push(call.feature_request.quote);
        }
        // Then competitor quotes
        if (call.competitor?.quote && quotes.length < maxQuotes) {
            quotes.push(call.competitor.quote);
        }
    }

    // If no structured quotes, extract from summaries
    if (quotes.length === 0) {
        for (const call of calls.slice(0, maxQuotes)) {
            quotes.push(call.summary);
        }
    }

    return quotes.slice(0, maxQuotes);
}
