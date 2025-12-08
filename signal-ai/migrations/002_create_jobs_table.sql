-- Run this in Supabase SQL Editor if the migration didn't apply
-- Jobs table for tracking bulk upload processing

CREATE TABLE IF NOT EXISTS jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL, -- 'bulk_transcript' or 'bulk_audio'
    status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, complete, failed
    total_items INTEGER NOT NULL DEFAULT 0,
    processed_items INTEGER NOT NULL DEFAULT 0,
    failed_items INTEGER NOT NULL DEFAULT 0,
    results JSONB DEFAULT '{}',
    errors JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs(created_at DESC);

-- Enable RLS and allow anonymous access
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon_jobs_insert" ON jobs FOR INSERT WITH CHECK (true);
CREATE POLICY "anon_jobs_select" ON jobs FOR SELECT USING (true);
CREATE POLICY "anon_jobs_update" ON jobs FOR UPDATE USING (true);
