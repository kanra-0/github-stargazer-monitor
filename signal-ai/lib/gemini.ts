import { GoogleGenAI } from "@google/genai";
import type { Insight } from "@/types/insights";
import { errorLog, debugLog } from "@/lib/helpers";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
}

const ai = new GoogleGenAI({ apiKey });

console.log(`[GEMINI] API key loaded (starts with: ${apiKey.substring(0, 8)}...)`);

/**
 * Analyzes a sales call transcript and extracts insights.
 * Uses Gemini 2.0 Flash for fast analysis.
 */
export async function analyzeTranscript(transcript: string): Promise<Insight> {
    const prompt = `You are an expert sales call analyst. Analyze this sales call transcript and extract the following information in JSON format:

{
  "summary": "A brief 1-sentence summary of the call (include customer name if mentioned)",
  "sentiment_score": <number 1-10 where 1 is very negative and 10 is very positive>,
  "bug": {
    "title": "Brief title of any bug/issue mentioned (empty string if none)",
    "quote": "Direct quote from transcript about the bug (null if none)"
  },
  "feature_request": {
    "title": "Brief title of any feature request (empty string if none)",
    "quote": "Direct quote from transcript (null if none)"
  },
  "competitor": {
    "name": "Name of any competitor mentioned (empty string if none)",
    "quote": "Direct quote mentioning competitor (null if none)"
  }
}

TRANSCRIPT:
${transcript}

Respond ONLY with valid JSON, no markdown, no explanation.`;

    try {
        debugLog("Calling Gemini 2.0 Flash for analysis...");
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const text = response.text ?? "";
        debugLog("Gemini response received, parsing...");

        // Clean potential markdown code blocks
        const cleanedText = text
            .replace(/```json\n?/g, "")
            .replace(/```\n?/g, "")
            .trim();

        const parsed = JSON.parse(cleanedText);

        // Validate and normalize the response
        const insight: Insight = {
            summary: parsed.summary || "Call analysis complete",
            sentiment_score: Math.max(1, Math.min(10, Number(parsed.sentiment_score) || 5)),
            bug: {
                title: parsed.bug?.title || "",
                quote: parsed.bug?.quote || null,
            },
            feature_request: {
                title: parsed.feature_request?.title || "",
                quote: parsed.feature_request?.quote || null,
            },
            competitor: {
                name: parsed.competitor?.name || "",
                quote: parsed.competitor?.quote || null,
            },
            created_at: new Date().toISOString(),
        };

        debugLog("Analysis complete:", insight.summary);
        return insight;
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const errorStack = error instanceof Error ? error.stack : undefined;
        errorLog("Gemini analysis failed:", errorMessage);
        if (errorStack) {
            errorLog("Stack trace:", errorStack);
        }

        // Return fallback insight with error message for debugging
        return {
            summary: `Analysis failed: ${errorMessage.substring(0, 50)}`,
            sentiment_score: 5,
            bug: { title: "", quote: null },
            feature_request: { title: "", quote: null },
            competitor: { name: "", quote: null },
            created_at: new Date().toISOString(),
        };
    }
}

/**
 * Generates a 768-dimensional embedding for the given text.
 * Uses gemini-embedding-001 model with outputDimensionality=768 per SPEC.md.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
    try {
        debugLog("Generating embedding for:", text.substring(0, 50) + "...");
        const result = await ai.models.embedContent({
            model: "gemini-embedding-001",
            contents: text,
            config: {
                outputDimensionality: 768,
            },
        });

        const values = result.embeddings?.[0]?.values ?? [];
        debugLog("Embedding generated, length:", values.length);
        return values;
    } catch (error) {
        errorLog("Embedding generation failed:", error);
        // Return zero vector as fallback (768 dimensions per SPEC.md)
        return new Array(768).fill(0);
    }
}

/**
 * Generates a concise theme name for a cluster of call summaries.
 * Uses Gemini Pro for theme naming per SPEC.md.
 */
export async function generateThemeName(summaries: string[]): Promise<string> {
    const prompt = `You are analyzing a cluster of similar customer support/sales calls. 
Based on these call summaries, generate a SHORT (2-4 words) theme name that captures the common issue.
The name should be suitable for a CEO dashboard - clear, actionable, and professional.

Examples of good theme names:
- "SSO Login Failure"
- "Slow Dashboard Loading"
- "Export Feature Broken"
- "Mobile App Crashes"
- "Pricing Concerns"

Call summaries:
${summaries.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Respond with ONLY the theme name, nothing else.`;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });

        const themeName = response.text?.trim() ?? "Unnamed Theme";
        debugLog("Generated theme name:", themeName);
        return themeName;
    } catch (error) {
        errorLog("Theme naming failed:", error);
        // Fallback: Use first summary keywords
        const firstSummary = summaries[0] ?? "Unknown Issue";
        return firstSummary.split(" ").slice(0, 4).join(" ");
    }
}

/**
 * Transcribes audio from a URL using Gemini Flash.
 * Per SPEC.md: Gemini Flash → transcript
 */
export async function transcribeAudio(audioUrl: string): Promise<string> {
    const prompt = `You are transcribing a sales call audio. 
Listen to this audio and provide a complete, accurate transcript of the conversation.
Include speaker labels if you can distinguish different voices (e.g., "Sales Rep:", "Customer:").
If the audio quality is poor or unclear, note it but still provide the best possible transcription.

Respond ONLY with the transcript text, no additional commentary.`;

    try {
        debugLog("Transcribing audio from:", audioUrl);

        // Fetch the audio file with proper headers for external URLs
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout

        const audioResponse = await fetch(audioUrl, {
            method: "GET",
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Accept": "audio/*,*/*",
            },
            signal: controller.signal,
            // @ts-expect-error - Node.js fetch supports this
            rejectUnauthorized: false, // Allow self-signed certs
        });

        clearTimeout(timeoutId);

        if (!audioResponse.ok) {
            throw new Error(`Failed to fetch audio: HTTP ${audioResponse.status} ${audioResponse.statusText}`);
        }

        const audioBuffer = await audioResponse.arrayBuffer();
        debugLog("Audio fetched, size:", audioBuffer.byteLength, "bytes");

        if (audioBuffer.byteLength === 0) {
            throw new Error("Empty audio file received");
        }

        const base64Audio = Buffer.from(audioBuffer).toString("base64");

        // Determine mime type from URL, content-type header, or default
        const contentType = audioResponse.headers.get("content-type") ?? "";
        let mimeType = "audio/mpeg"; // default

        if (contentType.includes("audio/")) {
            mimeType = contentType.split(";")[0].trim();
        } else if (audioUrl.endsWith(".mp3")) {
            mimeType = "audio/mp3";
        } else if (audioUrl.endsWith(".wav")) {
            mimeType = "audio/wav";
        } else if (audioUrl.endsWith(".m4a")) {
            mimeType = "audio/mp4";
        } else if (audioUrl.endsWith(".ogg")) {
            mimeType = "audio/ogg";
        } else if (audioUrl.endsWith(".webm")) {
            mimeType = "audio/webm";
        }

        debugLog("Audio mime type:", mimeType);

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                {
                    role: "user",
                    parts: [
                        {
                            inlineData: {
                                mimeType,
                                data: base64Audio,
                            },
                        },
                        { text: prompt },
                    ],
                },
            ],
        });

        const transcript = response.text?.trim() ?? "";
        debugLog("Transcription complete, length:", transcript.length);

        if (!transcript) {
            throw new Error("Empty transcription received");
        }

        return transcript;
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        errorLog("Audio transcription failed:", errorMessage);
        throw new Error(`Transcription failed: ${errorMessage}`);
    }
}
