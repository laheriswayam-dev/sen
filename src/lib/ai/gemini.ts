/**
 * Server-Side Google Gemini AI Service
 * Handles model invocation via official REST endpoint using 'x-goog-api-key' header authentication.
 * Never exposes the API key to client code or URLs.
 */

export interface GeminiGenerateOptions {
  systemInstruction?: string;
  prompt: string;
  contextData?: Record<string, any>;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  model?: string;
}

export interface GeminiResponse {
  success: boolean;
  content?: string;
  model: string;
  usage?: {
    promptTokens?: number;
    candidatesTokens?: number;
    totalTokens?: number;
    thoughtsTokens?: number;
  };
  error?: {
    code: "MISSING_KEY" | "TIMEOUT" | "QUOTA_EXCEEDED" | "INVALID_RESPONSE" | "PROVIDER_ERROR";
    message: string;
  };
  latencyMs: number;
}

export const DEFAULT_GEMINI_MODEL = "gemini-flash-lite-latest";
export const FALLBACK_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];
export const DEFAULT_TIMEOUT_MS = process.env.VERCEL ? 8_500 : 45_000; // 8.5s on Vercel Hobby (10s max limit) to guarantee graceful response

/**
 * Invokes the configured Google Gemini model with server-side authentication header.
 * Supports intelligent fallback on transient 503 high-demand spikes.
 */
export async function generateGeminiContent(
  options: GeminiGenerateOptions
): Promise<GeminiResponse> {
  const overallStartTime = Date.now();
  const apiKey = process.env.GEMINI_API_KEY;
  const rawModel = options.model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const configuredModel =
    rawModel === "gemini-3.8-flash" || rawModel.startsWith("gemini-1.5") || rawModel.startsWith("gemini-2.")
      ? DEFAULT_GEMINI_MODEL
      : rawModel;
  const totalTimeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const correlationId = `gemini-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  if (!apiKey || apiKey.trim() === "" || apiKey === "your_gemini_api_key_here") {
    return {
      success: false,
      model: configuredModel,
      latencyMs: Date.now() - overallStartTime,
      error: {
        code: "MISSING_KEY",
        message: "Google Gemini API key is not configured on the server. Please set GEMINI_API_KEY in the server environment.",
      },
    };
  }

  // Bounded input prompt (max 2,000 characters for user prompt)
  const boundedPrompt = options.prompt.trim().slice(0, 2000);

  // Construct request payload per Google Gemini REST specification
  let fullPrompt = "";
  if (options.contextData) {
    fullPrompt += `[INSTITUTIONAL EVIDENCE CONTEXT]\n${JSON.stringify(options.contextData, null, 2)}\n\n`;
  }
  fullPrompt += `[USER QUERY]\n${boundedPrompt}`;

  const requestBody: any = {
    contents: [
      {
        role: "user",
        parts: [{ text: fullPrompt }],
      },
    ],
    generationConfig: {
      temperature: options.temperature ?? 0.2,
      maxOutputTokens: Math.max(options.maxOutputTokens ?? 2500, 1024),
      topP: 0.8,
    },
  };

  if (options.systemInstruction) {
    requestBody.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  // Model cascade: try configured model first; fallback to high-speed tier if 503 high-demand
  const modelsToAttempt = [
    configuredModel,
    ...FALLBACK_GEMINI_MODELS.filter((m) => m !== configuredModel),
  ];

  let lastError: { code: any; message: string } | null = null;
  let activeAttemptModel = configuredModel;

  for (let attemptIdx = 0; attemptIdx < modelsToAttempt.length; attemptIdx++) {
    const currentModel = modelsToAttempt[attemptIdx];
    activeAttemptModel = currentModel;
    const elapsedSoFar = Date.now() - overallStartTime;
    const remainingTimeMs = totalTimeoutMs - elapsedSoFar;

    // Must have at least 2s remaining to attempt a request
    if (remainingTimeMs < 2000) {
      break;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent`;
    const perAttemptTimeoutMs = process.env.VERCEL ? Math.min(remainingTimeMs, 3800) : remainingTimeMs;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), perAttemptTimeoutMs);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const attemptLatency = Date.now() - overallStartTime;

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        const statusCode = res.status;
        const providerMsg = errJson?.error?.message || res.statusText;

        console.warn(
          `[GeminiClient] cid=${correlationId} model=${currentModel} status=${statusCode} latency=${attemptLatency}ms`
        );

        // 503 high-demand spike, 404 unavailable, or 429 per-model rate limit: try next model in cascade
        if (statusCode === 503 || statusCode === 404 || statusCode === 429) {
          lastError = {
            code: statusCode === 429 ? "QUOTA_EXCEEDED" : "PROVIDER_ERROR",
            message: statusCode === 429
              ? `Gemini rate limit (429) on ${currentModel}. Trying fallback model.`
              : `Gemini service notice (${statusCode}): ${providerMsg}`,
          };
          // Short backoff pause before attempting fallback model
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }

        return {
          success: false,
          model: currentModel,
          latencyMs: attemptLatency,
          error: {
            code: "PROVIDER_ERROR",
            message: `Gemini service error (${statusCode}): ${providerMsg}`,
          },
        };
      }

      const json = await res.json();
      const candidate = json.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const textParts = parts
        .filter((p: any) => typeof p.text === "string" && !p.thought)
        .map((p: any) => p.text)
        .join("\n")
        .trim();
      const textPart = textParts || parts?.[0]?.text?.trim();

      if (!textPart) {
        return {
          success: false,
          model: currentModel,
          latencyMs: attemptLatency,
          error: {
            code: "INVALID_RESPONSE",
            message: "Gemini returned an empty response or blocked candidate content.",
          },
        };
      }

      console.info(
        `[GeminiClient] cid=${correlationId} model=${currentModel} status=200 latency=${attemptLatency}ms promptTokens=${json.usageMetadata?.promptTokenCount || 0} candidateTokens=${json.usageMetadata?.candidatesTokenCount || 0}`
      );

      return {
        success: true,
        model: currentModel,
        content: textPart,
        usage: json.usageMetadata
          ? {
              promptTokens: json.usageMetadata.promptTokenCount,
              candidatesTokens: json.usageMetadata.candidatesTokenCount,
              totalTokens: json.usageMetadata.totalTokenCount,
              thoughtsTokens: json.usageMetadata.thoughtsTokenCount,
            }
          : undefined,
        latencyMs: attemptLatency,
      };
    } catch (err: any) {
      clearTimeout(timeoutId);
      const attemptLatency = Date.now() - overallStartTime;

      if (err.name === "AbortError") {
        console.warn(
          `[GeminiClient] cid=${correlationId} model=${currentModel} TIMEOUT after ${attemptLatency}ms`
        );
        lastError = {
          code: "TIMEOUT",
          message: `Gemini request timed out after ${Math.round(totalTimeoutMs / 1000)}s.`,
        };
        const remaining = totalTimeoutMs - (Date.now() - overallStartTime);
        if (remaining >= 2500) {
          continue;
        }
        break; // Overall deadline exceeded, stop retrying
      }

      lastError = {
        code: "PROVIDER_ERROR",
        message: "Failed to connect to Google Gemini API service.",
      };
    }
  }

  const finalLatency = Date.now() - overallStartTime;
  return {
    success: false,
    model: activeAttemptModel,
    latencyMs: finalLatency,
    error: lastError || {
      code: "TIMEOUT",
      message: `Gemini request timed out after ${Math.round(totalTimeoutMs / 1000)}s.`,
    },
  };
}
