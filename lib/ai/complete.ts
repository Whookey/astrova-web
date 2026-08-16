import {
  anthropicApiKey,
  googleAiApiKey,
  openaiApiKey,
  preferredAiProvider,
} from "@/lib/config/env";

// One JSON completion call, whichever provider has a key.
//
// Deliberately provider-agnostic. A paid report cannot fail because one vendor
// is down or a card expired, and the owner should be able to start on whatever
// key they can actually get — Google's free tier needs no card at all, which
// matters more than a benchmark when revenue is still zero.
//
// Providers are tried in preference order and fall through on failure, so
// holding two keys is a genuine redundancy rather than a setting.

export type AiProvider = "anthropic" | "openai" | "google";

export type CompletionRequest = {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
};

export type CompletionResult =
  | { ok: true; text: string; provider: AiProvider; model: string }
  | { ok: false; reason: string };

// Fallback chains: a model id that no longer exists simply falls through to the
// next rather than taking the whole provider down with it.
const MODELS: Record<AiProvider, string[]> = {
  anthropic: ["claude-sonnet-5", "claude-haiku-4-5-20251001"],
  openai: ["gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"],
  google: ["gemini-2.5-flash", "gemini-2.0-flash"],
};

function availableProviders(): AiProvider[] {
  const present: AiProvider[] = [];
  if (anthropicApiKey) present.push("anthropic");
  if (openaiApiKey) present.push("openai");
  if (googleAiApiKey) present.push("google");

  if (preferredAiProvider && present.includes(preferredAiProvider)) {
    return [preferredAiProvider, ...present.filter((p) => p !== preferredAiProvider)];
  }
  return present;
}

export function aiConfigured(): boolean {
  return availableProviders().length > 0;
}

export function aiStatus(): Array<{ provider: AiProvider; configured: boolean }> {
  return [
    { provider: "anthropic", configured: Boolean(anthropicApiKey) },
    { provider: "openai", configured: Boolean(openaiApiKey) },
    { provider: "google", configured: Boolean(googleAiApiKey) },
  ];
}

async function callAnthropic(
  model: string,
  req: CompletionRequest,
  signal: AbortSignal,
): Promise<string | null> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": anthropicApiKey,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: req.maxTokens ?? 4000,
      temperature: req.temperature ?? 0.75,
      system: req.system,
      messages: [
        { role: "user", content: req.user },
        // Prefilling the assistant turn with an opening brace is the reliable
        // way to get JSON out of a model with no JSON mode: it cannot start
        // with a preamble it has already been made to skip.
        { role: "assistant", content: "{" },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    console.error("anthropic call failed", {
      scope: "lib_ai_complete",
      model,
      status: response.status,
      detail: (await response.text().catch(() => "")).slice(0, 200),
    });
    return null;
  }

  const data = (await response.json()) as { content?: Array<{ type?: string; text?: string }> };
  const text = data.content?.find((part) => part.type === "text")?.text;
  return text ? `{${text}` : null;
}

async function callOpenAi(
  model: string,
  req: CompletionRequest,
  signal: AbortSignal,
): Promise<string | null> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openaiApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.user },
      ],
      temperature: req.temperature ?? 0.75,
      max_tokens: req.maxTokens ?? 4000,
      response_format: { type: "json_object" },
    }),
    signal,
  });

  if (!response.ok) {
    console.error("openai call failed", {
      scope: "lib_ai_complete",
      model,
      status: response.status,
      detail: (await response.text().catch(() => "")).slice(0, 200),
    });
    return null;
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? null;
}

async function callGoogle(
  model: string,
  req: CompletionRequest,
  signal: AbortSignal,
): Promise<string | null> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": googleAiApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: {
          temperature: req.temperature ?? 0.75,
          maxOutputTokens: req.maxTokens ?? 4000,
          responseMimeType: "application/json",
        },
      }),
      signal,
    },
  );

  if (!response.ok) {
    console.error("google ai call failed", {
      scope: "lib_ai_complete",
      model,
      status: response.status,
      detail: (await response.text().catch(() => "")).slice(0, 200),
    });
    return null;
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") || null;
}

export async function completeJson(req: CompletionRequest): Promise<CompletionResult> {
  const providers = availableProviders();
  if (providers.length === 0) {
    return {
      ok: false,
      reason:
        "Hiçbir yapay zeka anahtarı tanımlı değil (ANTHROPIC_API_KEY, OPENAI_API_KEY veya GOOGLE_AI_API_KEY)",
    };
  }

  let lastReason = "bilinmeyen hata";

  for (const provider of providers) {
    for (const model of MODELS[provider]) {
      const controller = AbortSignal.timeout(req.timeoutMs ?? 90_000);
      try {
        const text =
          provider === "anthropic"
            ? await callAnthropic(model, req, controller)
            : provider === "openai"
              ? await callOpenAi(model, req, controller)
              : await callGoogle(model, req, controller);

        if (text && text.trim().length > 0) {
          return { ok: true, text, provider, model };
        }
        lastReason = `${provider}/${model} boş yanıt döndü`;
      } catch (error) {
        lastReason =
          error instanceof Error ? `${provider}/${model}: ${error.message}` : "istek başarısız";
      }
    }
  }

  return { ok: false, reason: lastReason };
}
