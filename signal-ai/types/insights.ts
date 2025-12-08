export interface Insight {
    summary: string;
    sentiment_score: number; // 1–10
    bug: { title: string; quote: string | null };
    feature_request: { title: string; quote: string | null };
    competitor: { name: string; quote: string | null };
    created_at: string; // ISO timestamp
}
