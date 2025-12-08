/**
 * Job Status API
 * Returns the current status and progress of a bulk upload job
 */

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { errorLog } from "@/lib/helpers";

interface JobRecord {
    id: string;
    type: string;
    status: string;
    total_items: number;
    processed_items: number;
    failed_items: number;
    results: Record<string, unknown>;
    errors: string[];
    created_at: string;
    updated_at: string;
}

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        if (!id) {
            return NextResponse.json(
                { error: "Job ID is required" },
                { status: 400 }
            );
        }

        const { data: job, error } = await supabase
            .from("jobs")
            .select("*")
            .eq("id", id)
            .single();

        if (error || !job) {
            return NextResponse.json(
                { error: "Job not found" },
                { status: 404 }
            );
        }

        const typedJob = job as JobRecord;

        // Calculate progress percentage
        const progress = typedJob.total_items > 0
            ? Math.round((typedJob.processed_items / typedJob.total_items) * 100)
            : 0;

        // Estimate time remaining
        const elapsedMs = new Date().getTime() - new Date(typedJob.created_at).getTime();
        const msPerItem = typedJob.processed_items > 0
            ? elapsedMs / typedJob.processed_items
            : 30000; // Default 30s per item
        const remainingItems = typedJob.total_items - typedJob.processed_items;
        const estimatedRemainingMs = remainingItems * msPerItem;
        const estimatedRemainingMinutes = Math.ceil(estimatedRemainingMs / 60000);

        return NextResponse.json({
            id: typedJob.id,
            type: typedJob.type,
            status: typedJob.status,
            progress: {
                total: typedJob.total_items,
                completed: typedJob.processed_items,
                failed: typedJob.failed_items,
                percent: progress,
            },
            estimatedRemainingMinutes: typedJob.status === "processing" ? estimatedRemainingMinutes : 0,
            results: typedJob.status === "complete" ? typedJob.results : null,
            errors: typedJob.errors.length > 0 ? typedJob.errors : null,
            createdAt: typedJob.created_at,
            updatedAt: typedJob.updated_at,
        }, { status: 200 });

    } catch (error) {
        errorLog("Job status API error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
