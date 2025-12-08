import { NextResponse } from "next/server";
import { analyzeTranscript, generateEmbedding } from "@/lib/gemini";
import { supabase } from "@/lib/supabase";
import { debugLog, errorLog } from "@/lib/helpers";

/**
 * Sample sales call transcripts for seeding the database.
 * These are designed to demonstrate various themes for Daily Signal.
 */
const SEED_TRANSCRIPTS = [
    // SSO Theme (3 calls)
    `Hi, this is Sarah from TechCorp. We're having major issues with SSO login since last week's update. 
  Our team can't sign in using their enterprise credentials. We've lost 2 days of productivity already.
  If this isn't fixed by Friday, we'll need to reconsider our contract.`,

    `This is Mike from DataFlow Inc. Just wanted to report that the SSO integration is completely broken.
  Our clients can't sign in since the update. We've had to manually reset passwords for 50+ users.
  This is a critical blocker for our enterprise rollout.`,

    `Called to report SSO issues again. This is the third time this month. 
  We lost 3 deals due to SSO issues during demos. The authentication just fails randomly.
  Our security team is concerned about the reliability.`,

    // Dashboard Performance Theme (2 calls)
    `The dashboard takes forever to load - sometimes up to 30 seconds. 
  Our team is frustrated with the performance. It used to be fast but now it's unusable.
  We're looking at alternatives if this doesn't improve.`,

    `Hi, I'm calling about the slow dashboard. My team wastes 20 minutes every morning 
  just waiting for reports to load. The charts take ages to render.
  Mixpanel dashboards load in 2 seconds - why can't yours?`,

    // Export Feature Bug (2 calls)
    `The export PDF button is broken again. Every time I click export, nothing happens.
  We need this for our monthly board reports. This is the second month in a row.
  Please escalate this to engineering.`,

    `Our finance team can't export any reports. The CSV export times out after 5 minutes.
  We've been copy-pasting data manually which is not sustainable.
  This feature used to work perfectly.`,

    // Mobile App Issues (2 calls)
    `The mobile app crashes when I try to view reports. 
  It happens every single time on iOS. Android seems fine.
  We bought the mobile add-on specifically for field sales.`,

    `Just wanted to report the mobile app is crashing constantly.
  My sales team can't access data on the go anymore.
  This is affecting our ability to close deals on-site.`,

    // Competitor Mentions (2 calls)
    `I've been demoing Amplitude and their features are impressive.
  They have real-time analytics that you don't offer.
  What's your roadmap for catching up?`,

    `Optimizely is undercutting your price by 40%. 
  They're offering the same features for much less.
  We might switch if this isn't fixed. Can you match their pricing?`,

    // Feature Requests (2 calls)
    `We really need bulk export functionality. 
  Exporting reports one by one takes hours.
  This would save us so much time every week.`,

    `Is there a way to schedule automated reports?
  We need daily exports sent to our Slack channel.
  This is a must-have for our workflow.`,
];

export async function POST() {
    try {
        debugLog("Starting seed process...");

        const results = [];
        let successCount = 0;
        let errorCount = 0;

        for (let i = 0; i < SEED_TRANSCRIPTS.length; i++) {
            const transcript = SEED_TRANSCRIPTS[i];
            debugLog(`Processing seed transcript ${i + 1}/${SEED_TRANSCRIPTS.length}...`);

            try {
                // Analyze transcript
                const insight = await analyzeTranscript(transcript);

                // Generate embedding
                const embedding = await generateEmbedding(insight.summary);

                // Insert into database
                const { data, error } = await supabase
                    .from("calls")
                    .insert({
                        transcript,
                        summary: insight.summary,
                        sentiment_score: insight.sentiment_score,
                        bug: insight.bug,
                        feature_request: insight.feature_request,
                        competitor: insight.competitor,
                        embedding,
                    })
                    .select("id")
                    .single();

                if (error) {
                    errorLog(`Failed to insert seed ${i + 1}:`, error);
                    errorCount++;
                    results.push({ index: i + 1, status: "db_error", error: error.message });
                } else {
                    successCount++;
                    results.push({ index: i + 1, status: "success", id: data.id, summary: insight.summary });
                }

                // Small delay to avoid rate limiting
                await new Promise((resolve) => setTimeout(resolve, 1000));
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                errorLog(`Failed to process seed ${i + 1}:`, message);
                errorCount++;
                results.push({ index: i + 1, status: "error", error: message });
            }
        }

        debugLog(`Seed complete. Success: ${successCount}, Errors: ${errorCount}`);

        return NextResponse.json({
            message: "Seed completed",
            total: SEED_TRANSCRIPTS.length,
            success: successCount,
            errors: errorCount,
            results,
        });
    } catch (error) {
        errorLog("Seed API error:", error);
        return NextResponse.json(
            { error: "Seed failed" },
            { status: 500 }
        );
    }
}
