1️⃣ Tech Stack (Non-Negotiable)

Frontend

Next.js 16 (App Router) + React + TypeScript + Tailwind 4 + shadcn/ui

Backend

Next.js API Routes under /app/api/*

TypeScript async/await

AI

Google Gemini Flash (analysis)

Gemini Pro (theme naming)

Gemini Embedding (768-d vectors)

Data

Supabase MCP

Supabase Postgres + pgvector

Supabase Storage (public bucket sales-calls)

Deployment

Vercel

2️⃣ Folder Structure (Authoritative)
/app
  page.tsx                     // Main UI
  /api
    analyze-text/route.ts      // Multi-agent transcript analysis
    analyze-audio/route.ts
    daily-signal/route.ts
    seed/route.ts
    bulk-upload/route.ts       // NEW: Bulk transcript upload
    jobs/[id]/route.ts         // NEW: Job status polling
    stats/route.ts
    insights/route.ts
    embeddings/route.ts
    slack/route.ts
  /dashboard
    page.tsx                   // Analytics dashboard

/components
  FastLaneInput.tsx
  InsightReceipt.tsx
  DailySignalCard.tsx
  AudioUpload.tsx
  BulkUpload.tsx               // NEW: Multi-transcript upload UI
  NavHeader.tsx
  TrendChart.tsx
  InsightCard.tsx
  ClusterViz.tsx
  StatsOverview.tsx

/lib
  supabase.ts                  // DB client
  gemini.ts                    // AI helpers (legacy analysis)
  similarity.ts                // pgvector ops
  statistics.ts                // Z-scores, trends, anomaly detection
  agents.ts                    // Multi-agent orchestration (Layer 3)
  extraction-agents.ts         // NEW: 5-agent extraction + scoring (Layer 1)
  helpers.ts                   // Shared utilities

/types
  insights.ts
  themes.ts
  extraction.ts                // NEW: Strict JSON schemas for 5 agents

/migrations
  002_create_jobs_table.sql    // NEW: Jobs table for bulk uploads


📌 Cursor: Always follow this tree
📌 Claude: Never create new folders

3️⃣ Type Definitions (Canonical – Must Match)
Insight (Fast Lane)
export interface Insight {
  summary: string;
  sentiment_score: number; // 1–10
  bug: { title: string; quote: string | null };
  feature_request: { title: string; quote: string | null };
  competitor: { name: string; quote: string | null };
  created_at: string; // ISO timestamp
}

Theme Cluster (Daily Signal)
export interface ThemeCluster {
  theme_name: string;
  call_count_today: number;
  call_percent_today: number; // 0–100
  spike_vs_threshold: number; // count_today - threshold
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  evidence_quotes: string[];
  created_at: string; // ISO timestamp
}


📌 All API responses must use these exact shapes.

4️⃣ API Contracts (Input → Output)
POST /api/analyze-text

Input:

{ "transcript": "..." }


Output (200 OK):
Insight object

row inserted into DB

POST /api/analyze-audio

Input:

{ "audioUrl": "https://..." }


Behavior: Gemini Flash → transcript → insight → embedding
Output: Same shape as /analyze-text

POST /api/daily-signal

Behavior:

Fetch today's calls

Find similarity neighbors via pgvector

Cluster when ≥2 calls share theme

Compute:

call_count_today

call_percent_today

spike_vs_threshold (vs threshold=2)

Gemini Pro names theme

Output (200 OK):
Array of ThemeCluster

POST /api/seed

Loads seed dataset → embeddings → DB insert
📌 Only for dev/demo — not shown to judges

5️⃣ Database Schema 
📌 ThemeCluster fields (call_count_today, call_percent_today, spike_vs_threshold, severity, evidence_quotes)
are computed at request time in /api/daily-signal and are NOT stored in the database.

Table: calls
Column	Type	Notes
id	uuid	PK
audio_url	text	Nullable
transcript	text	Raw text
summary	text	AI summary
sentiment_score	int	1–10
bug	jsonb	{ title, quote }
feature_request	jsonb	{ title, quote }
competitor	jsonb	{ name, quote }
embedding	vector(768)	semantic positioning
created_at	timestamp	default now()
6️⃣ Analysis Logic & Rules
Fast Lane

Always return valid Insight

If Gemini fails transcription → return fallback UI state

Generate embedding after summary generated

Daily Signal

Only consider calls from today 
Definition of "today":
- Filter calls where created_at is within the last 24 hours based on UTC
  (or use project timezone if we decide later).


Threshold = 2

Severity mapping:

≥25% → Critical

15–25% → High

5–15% → Medium

<5% → Low

If spike_vs_threshold < 1 → do not show card

7️⃣ UI Requirements (Locked — No Changes Without Spec Update)
Implementation notes:
- DailyThemeCard component must be driven ONLY by ThemeCluster props.
- Text like "9 of 22 calls today (41%)" must be derived from:
  - call_count_today
  - call_percent_today
- Text "Spike: +9 vs normal" must be derived from spike_vs_threshold.
- No additional fields may be added to ThemeCluster for UI copy. (Unless discussed)

🟥 Daily Theme Card (CEO Language)
🚨 Critical Theme: SSO Login Failure
📊 9 of 22 calls today (41%)
🔺 Spike: +9 vs normal
🗣 Evidence:
• "Our clients can't sign in since the update"
• "We lost 3 deals due to SSO issues"
📌 Recommendation:
Escalate to Engineering — Blocker for Enterprise Deals
[Push to Jira]


Psychology: Shows scale + urgency + consequence + action

🟦 Insight Receipt Card (Fast Lane)
Call with Acme Corp — Sentiment 4/10 🔴
🪲 Export PDF button failing
⚔️ Optimizely undercutting price
💬 "We might switch if this isn't fixed"
[Respond to Objection]

8️⃣ Development Phases (Cursor Execution Order)
Phase	What to Build	Acceptance Criteria
1	Static UI	Cards render with mock data
2	/analyze-text	Paste transcript → real insight
3	/seed	Seed DB → calls visible in logs
4	/daily-signal	Show at least 1 theme card
5	/analyze-audio	Upload → storage → insight

📌 Deliver demo value ASAP
📌 Text flow must be 100% before audio

9️⃣ AI Coding Rules

Always read SPEC.md

Follow folder structure exactly

Do not:

invent fields

add dependencies

change schema

Prefer minimal working version

Leave TODO on ambiguous logic

Log errors clearly (no silent failures)

Do not rename, move, or merge components or API routes without updating SPEC.md.
Public props of components (e.g., DailySignalCard) must remain stable unless this file changes.


🔟 Demo QA Checklist

Paste transcript → insight appears in <10s

Theme card displays real counts & quotes

Data in Supabase matches JSON types

No console errors

No layout shifts during demo

1️⃣1️⃣ Narrative (For Demo Only — Ignore For Coding)

"Fast Lane prevents lost deals today.
Daily Signal prevents churn tomorrow.
Evidence + volume = action."

---

## 1️⃣2️⃣ Implementation Status (Updated: 2025-12-08 11:09 IST)

### ✅ All Development Phases Complete

| Phase | Feature | Status | Verified |
|-------|---------|--------|----------|
| 1 | Static UI | ✅ | Cards render with mock data |
| 2 | /analyze-text | ✅ | Paste transcript → real insight in ~5s |
| 3 | /seed | ✅ | Seed DB → calls visible in logs |
| 4 | /daily-signal | ✅ | Theme cards with clustering working |
| 5 | /analyze-audio | ✅ | Upload → storage → transcribe → insight |

### ✅ Folder Structure

| Path | Status | Notes |
|------|--------|-------|
| `app/page.tsx` | ✅ | Main UI with Fast Lane + Daily Signal |
| `app/api/analyze-text/route.ts` | ✅ | Transcript → Insight → Embed → DB |
| `app/api/analyze-audio/route.ts` | ✅ | Audio → Transcribe → Insight → Embed → DB |
| `app/api/daily-signal/route.ts` | ✅ | Cluster → Theme → Severity |
| `app/api/seed/route.ts` | ✅ | 13 sample transcripts |
| `components/FastLaneInput.tsx` | ✅ | Form with keyboard submit (Ctrl+Enter) |
| `components/InsightReceipt.tsx` | ✅ | Displays Insight data with sentiment colors |
| `components/DailySignalCard.tsx` | ✅ | Displays ThemeCluster with severity badges |
| `components/AudioUpload.tsx` | ✅ | Audio file upload to Supabase Storage |
| `lib/supabase.ts` | ✅ | Supabase client |
| `lib/gemini.ts` | ✅ | analyzeTranscript, generateEmbedding, transcribeAudio, generateThemeName |
| `lib/similarity.ts` | ✅ | fetchTodaysCalls, clusterCalls, cosineSimilarity, extractEvidenceQuotes |
| `lib/helpers.ts` | ✅ | computeSeverity, filterVisibleClusters, debugLog, errorLog |
| `types/insights.ts` | ✅ | Insight interface |
| `types/themes.ts` | ✅ | ThemeCluster interface |

### ✅ Database (Supabase)

| Item | Status | Notes |
|------|--------|-------|
| `calls` table | ✅ | All columns per spec |
| `vector(768)` column | ✅ | pgvector enabled |
| `ivfflat` index | ✅ | Similarity search optimization |
| RLS policies | ✅ | Anonymous INSERT/SELECT |
| `sales-calls` Storage bucket | ✅ | Public, audio file uploads |

### ✅ AI Integration

| Model | Usage | Status |
|-------|-------|--------|
| `gemini-2.5-flash` | Transcript analysis | ✅ Working |
| `gemini-2.5-flash` | Theme naming | ✅ Working |
| `gemini-2.5-flash` | Audio transcription | ✅ Working |
| `gemini-embedding-001` | 768-dim embeddings | ✅ Working |

### ✅ API Endpoints

| Endpoint | Status | Notes |
|----------|--------|-------|
| `POST /api/analyze-text` | ✅ | ~5s response time |
| `POST /api/analyze-audio` | ✅ | Local + external URLs supported |
| `POST /api/daily-signal` | ✅ | Clustering threshold: 0.5 |
| `POST /api/seed` | ✅ | 13 sample transcripts ready |

### ✅ Demo QA Checklist

| Check | Status |
|-------|--------|
| Paste transcript → insight appears in <10s | ✅ Verified |
| Theme card displays real counts & quotes | ✅ Verified |
| Data in Supabase matches JSON types | ✅ Verified |
| No console errors | ✅ Verified |
| No layout shifts during demo | ✅ Verified |

### 🔧 Bug Fixes Applied

| Issue | Solution |
|-------|----------|
| Supabase returns embeddings as strings | Added JSON.parse in fetchTodaysCalls() |
| Clustering threshold too high (0.7) | Lowered to 0.5 for better theme detection |
| External audio URL fetch failing | Added User-Agent header + timeout handling |

### ⏳ Remaining Items

| Item | Priority | Status |
|------|----------|--------|
| `ToastProvider.tsx` | Low | Optional polish |
| Vercel deployment | 🔥 Critical | Ready when needed |

---

## 1️⃣3️⃣ Features Built Beyond Spec (Updated: 2025-12-08 15:20 IST)

### Additional API Endpoints

| Endpoint | Purpose | Status |
|----------|---------|--------|
| `GET /api/stats` | Statistical frequency analysis | ✅ Working |
| `GET /api/insights` | Multi-agent synthesized insights | ✅ Working |
| `GET /api/embeddings` | UMAP 2D projection for clustering viz | ✅ Working |
| `POST /api/slack` | Slack bot with 5 commands | ✅ Working (needs deploy) |
| `GET/POST /api/slack/push-daily` | Proactive daily Slack digest at 9am IST | ✅ Working |
| `POST /api/bulk-upload` | Bulk transcript upload with job tracking | ✅ Working |
| `GET /api/jobs/[id]` | Job status polling endpoint | ✅ Working |

### Additional Libraries

| File | Purpose | Status |
|------|---------|--------|
| `lib/statistics.ts` | Z-scores, trends, anomaly detection | ✅ Working |
| `lib/agents.ts` | Multi-agent AI orchestration | ✅ Working |
| `lib/extraction-agents.ts` | 5-agent transcript extraction + deterministic scoring | ✅ Working |
| `lib/slack-messages.ts` | Slack Block Kit message builder for daily digest | ✅ Working |

### Additional Types

| File | Purpose | Status |
|------|---------|--------|
| `types/extraction.ts` | Strict JSON schemas for 5 extraction agents | ✅ Working |

### Additional Components

| Component | Purpose | Status |
|-----------|---------|--------|
| `NavHeader.tsx` | Navigation between pages | ✅ Working |
| `TrendChart.tsx` | Bar chart with trend visualization | ✅ Working |
| `InsightCard.tsx` | Math + Reasoning + Evidence cards | ✅ Working |
| `ClusterViz.tsx` | Interactive UMAP scatter plot | ✅ Working |
| `StatsOverview.tsx` | Key metrics dashboard cards | ✅ Working |
| `BulkUpload.tsx` | Multi-transcript upload with progress tracking | ✅ Working |

### Additional Pages

| Page | Purpose | Status |
|------|---------|--------|
| `/dashboard` | Full analytics dashboard | ✅ Working |

### Additional Database Tables

| Table | Purpose | Status |
|-------|---------|--------|
| `jobs` | Track bulk upload job status and progress | ✅ Working |

---

## 1️⃣4️⃣ Multi-Agent Transcript Analysis (NEW)

### Architecture

```
Raw Transcript
      ↓
[5 Specialized Agents in Sequence] → Strict JSON Output
  • Bug Hunter         → { id, title, severity_raw, quote, impact, frequency, confidence }
  • Feature Finder     → { id, title, priority_raw, quote, use_case, competitor_has_it }
  • Competitor Intel   → { id, name, context, threat_raw, quote, confidence }
  • Case Study Spotter → { potential, strength_raw, quotable_quotes, metrics, would_recommend }
  • General Signals    → { sentiment_raw, urgency_raw, churn_risk_raw, upsell, timeline, stakeholders }
      ↓
[Deterministic Score Aggregator] (NO LLM)
  • Bug Score = Σ(severity × frequency × confidence) × 3.0
  • Feature Score = Σ(priority × competitor_boost × confidence) × 2.0
  • Competitor Threat = Σ(threat × confidence) × 2.5
  • Final Score = (bugScore + featureScore + competitorThreat + caseStudy) × urgencyMultiplier
      ↓
[LLM Renderer] → 3-sentence executive summary (formatting only)
      ↓
Auditable CallAnalysis with scores + breakdown + evidence
```

### Key Design Principles

1. **Strict JSON schemas** - No free text in agent outputs
2. **Deterministic scoring** - Pure math, no LLM reasoning
3. **Auditable trail** - Every score shows its calculation string
4. **Graceful fallback** - Falls back to legacy single-LLM if multi-agent fails

---

## 1️⃣5️⃣ Bulk Upload System (NEW)

### Supported Input Types

| Mode | Input Method | Processing |
|------|--------------|------------|
| **Transcripts** | Paste text separated by `---` | Direct analysis |
| **Audio Files** | Upload files (.mp3, .wav, .m4a) | Transcribe → Analyze |
| **Audio URLs** | Paste URLs (one per line) | Fetch → Transcribe → Analyze |

### Flow

```
User selects mode: [📝 Transcripts] or [🎤 Audio Files]
      ↓
POST /api/bulk-upload { type: "transcript" | "audio", items: [...] }
      ↓
Creates job record, returns jobId immediately (202 Accepted)
      ↓
Background: Process each item (2s delay between to avoid rate limits)
  - Transcript mode: analyze directly
  - Audio mode: transcribe → then analyze
      ↓
User polls GET /api/jobs/{id} every 3 seconds
      ↓
UI shows: [████████░░░░] 8/20 complete (40%)
      ↓
When done: "✅ 18 calls analyzed - View Dashboard →"
```

### Job Status Object

```json
{
  "id": "uuid",
  "status": "pending | processing | complete | failed",
  "progress": {
    "total": 20,
    "completed": 18,
    "failed": 2,
    "percent": 90
  },
  "estimatedRemainingMinutes": 3,
  "results": { "callIds": [...], "successCount": 18, "failureCount": 2 },
  "errors": ["Item 5: Rate limit exceeded", "..."]
}
```

---

## 🔴 Hackathon Topic Gaps (CRITICAL)

| Requirement | Status | Priority |
|-------------|--------|----------|
| Case Study Detection | ✅ Implemented (via Case Study Spotter agent) | ✅ Done |
| Slack Daily Push (proactive) | ✅ Implemented (`/api/slack/push-daily` + Vercel Cron at 9am IST) | ✅ Done |
| Vercel Deployment | ⏳ Ready | 🔥 Critical |

---

## 1️⃣6️⃣ Proactive Slack Daily Push (NEW)

### Architecture

```
Vercel Cron (9am IST = 3:30 UTC daily)
        ↓
GET /api/slack/push-daily
        ↓
┌───────────────────────────────────────┐
│ 1. runStatisticalAnalysis(24h)        │
│ 2. getTopBugs(), getTopFeatures()     │
│ 3. getTopCompetitors(), getCaseStudy()│
│ 4. buildDailyDigestMessage()          │
│ 5. POST → Slack Webhook               │
└───────────────────────────────────────┘
        ↓
Slack Channel receives rich Block Kit message
```

### Slack Message Format

```
📡 Signal AI Daily Digest
━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 22 calls analyzed | 85% confidence

🐛 TOP BUGS
1. SSO Login Failure — 9 mentions 🔴
2. Export PDF broken — 4 mentions

✨ FEATURE REQUESTS
1. Dark mode — 6 requests 🔥
2. Bulk export — 3 requests

⚔️ COMPETITOR INTEL
• Optimizely: 5 mentions (+200%) 🔴

📊 NOTABLE TRENDS
📈 SSO Login Failure (+150%)
🆕 Mobile App Crash (NEW)

📖 CASE STUDY OPPORTUNITIES
🌟 Customer: "saved 20 hours/week"

[📊 View Dashboard] button
```

### Configuration

| Variable | Purpose |
|----------|--------|
| `SLACK_WEBHOOK_URL` | Incoming Webhook URL from Slack |
| `NEXT_PUBLIC_APP_URL` | App URL for dashboard link in message |

### Vercel Cron

`vercel.json`:
```json
{
  "crons": [{
    "path": "/api/slack/push-daily",
    "schedule": "30 3 * * *"
  }]
}
```

> Note: `30 3 * * *` = 3:30 AM UTC = 9:00 AM IST
