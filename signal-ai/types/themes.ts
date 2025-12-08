export interface ThemeCluster {
    theme_name: string;
    call_count_today: number;
    call_percent_today: number; // 0–100
    spike_vs_threshold: number; // count_today - threshold
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    evidence_quotes: string[];
    created_at: string; // ISO timestamp
}
