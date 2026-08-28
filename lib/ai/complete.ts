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
  /**
   * Which chain to walk. "quality" reaches for the reasoning models first.
   *
   * Only worth asking for when someone paid: the report is the one output a
   * customer holds against the price, a wrong placement there is a refund, and
   * the model bill is a fraction of a percent of the sale. Free pages stay on
   * "fast" — there are thousands of those a year and nobody is owed anything
   * for them.
   */
  tier?: "fast" | "quality";
  /**
   * Absolute epoch-ms after which no new model call may start.
   *
   * The caller usually knows something this module cannot: how much of the
   * surrounding request budget is left. Without it a chain that walks three
   * models twice will happily start a call it has no time to finish, and the
   * platform kills the process mid-flight -- no result, no reason recorded,
   * and from the outside an attempt that simply vanished.
   */
  deadline?: number;
};

export type CompletionResult =
  | { ok: true; text: string; provider: AiProvider; model: string }
  | { ok: false; reason: string };

// Fallback chains: a model id that no longer exists simply falls through to the
// next rather than taking the whole provider down with it.
//
// This is not hypothetical. Both Google ids first shipped here (gemini-2.5-flash
// and gemini-2.0-flash) were retired for new API keys within months, and a fresh
// key could not call either — the report generator was dead on arrival for any
// new account. Model ids rot, so each chain ends on a provider-maintained
// "-latest" alias that keeps working after the pinned ids are withdrawn.
// gemini-2.5-pro bilerek listede yok: yeni hesaplara 404 donuyor
// ("no longer available to new users"), yani zincirde bir tur bosa
// harcanan denemeden ibaret olurdu.
// Reasoning-first chain, used when tier is "quality". Each ends on the same
// flash id the fast chain starts with: if every pro model is busy or withheld
// (they are not served on Google's free tier at all — the call comes back 429),
// the report still gets written rather than failing outright.
const QUALITY_MODELS: Record<AiProvider, string[]> = {
  anthropic: ["claude-opus-5", "claude-sonnet-5"],
  openai: ["gpt-4.1", "gpt-4.1-mini"],
  google: ["gemini-3.1-pro-preview", "gemini-pro-latest", "gemini-flash-latest"],
};

const MODELS: Record<AiProvider, string[]> = {
  anthropic: ["claude-sonnet-5", "claude-haiku-4-5-20251001"],
  openai: ["gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"],
  // No "-lite" model here. Tested against real charts it repeatedly placed
  // planets in the wrong signs; the verifier caught every one, but a model that
  // fails verification burns all three attempts and leaves a paid order marked
  // failed. Waiting out a busy flash model beats generating something wrong.
  // Olculdu ( Agustos 2026, bu hesabin anahtariyla): 3.5-flash ~28s icinde
  // yaniti veriyor; 3.7-flash 60s asili kalip 503 donuyor, flash-latest
  // 153s. Once denenen model cevap vermiyor ama zaman harciyor, ve
  // calisan modele sira gelmeden islev butcesi bitiyordu -- siparis
  // deneme hakkini yakip hatasiz oluyordu. Calisan model basa alindi;
  // digerleri yedek olarak arkada duruyor.
  google: ["gemini-3.5-flash", "gemini-3.7-flash", "gemini-flash-latest"],
};

type CallResult = { ok: true; text: string } | { ok: false; reason: string };

const RETRY_DELAY_MS = 4_000;

/** Overload, rate limit or timeout — worth one more pass. 404 and 401 are not. */
export function isTransient(reason: string): boolean {
  return /HTTP (429|500|502|503|504)|timed? ?out|timeout|aborted|fetch failed|ECONN/i.test(reason);
}

/** Turns a failed HTTP response into a reason a human can act on. */
async function httpFailure(provider: AiProvider, model: string, response: Response): Promise<CallResult> {
  const detail = (await response.text().catch(() => "")).slice(0, 300);
  let message = detail;
  try {
    const parsed = JSON.parse(detail) as { error?: { message?: string } };
    if (parsed.error?.message) message = parsed.error.message;
  } catch {
    // Not JSON — the raw body is the best detail available.
  }

  console.error("ai call failed", {
    scope: "lib_ai_complete",
    provider,
    model,
    status: response.status,
    detail: message.slice(0, 200),
  });

  return { ok: false, reason: `${provider}/${model} HTTP ${response.status}: ${message.slice(0, 160)}` };
}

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
): Promise<CallResult> {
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

  if (!response.ok) return httpFailure("anthropic", model, response);

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
    stop_reason?: string;
  };
  const text = data.content?.find((part) => part.type === "text")?.text;
  if (!text) {
    return { ok: false, reason: `anthropic/${model} metin döndürmedi (stop_reason=${data.stop_reason ?? "?"})` };
  }
  return { ok: true, text: `{${text}` };
}

async function callOpenAi(
  model: string,
  req: CompletionRequest,
  signal: AbortSignal,
): Promise<CallResult> {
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

  if (!response.ok) return httpFailure("openai", model, response);

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    return {
      ok: false,
      reason: `openai/${model} metin döndürmedi (finish_reason=${data.choices?.[0]?.finish_reason ?? "?"})`,
    };
  }
  return { ok: true, text };
}

async function callGoogle(
  model: string,
  req: CompletionRequest,
  signal: AbortSignal,
): Promise<CallResult> {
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
          // Latency here is a delivery problem, not a comfort one.
          //
          // On the paid tier these models started spending more time thinking
          // than writing: measured on this prompt, gemini-3.5-flash went from
          // ~15s to 28s with 1,540 thinking tokens, which no longer fits the
          // ~30s the platform gives the request. Capped at 256 the same call
          // came back in 19.8s and still produced a 4,828-character report --
          // the thinking was buying latency, not length.
          //
          // Budget 0 is rejected by the reasoning models ("Budget 0 is
          // invalid"), so this is the floor that works everywhere.
          thinkingConfig: { thinkingBudget: 256 },
        },
      }),
      signal,
    },
  );

  if (!response.ok) return httpFailure("google", model, response);

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
    promptFeedback?: { blockReason?: string };
  };

  const candidate = data.candidates?.[0];
  const text = candidate?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";

  if (!text.trim()) {
    // MAX_TOKENS here means the budget went on reasoning before any answer was
    // written — worth naming, because the fix is a bigger budget, not a retry.
    const why = data.promptFeedback?.blockReason ?? candidate?.finishReason ?? "?";
    return { ok: false, reason: `google/${model} metin döndürmedi (${why})` };
  }

  return { ok: true, text };
}

function dispatch(
  provider: AiProvider,
  model: string,
  req: CompletionRequest,
  signal: AbortSignal,
): Promise<CallResult> {
  if (provider === "anthropic") return callAnthropic(model, req, signal);
  if (provider === "openai") return callOpenAi(model, req, signal);
  return callGoogle(model, req, signal);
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
  let sawTransient = false;

  const chain = req.tier === "quality" ? QUALITY_MODELS : MODELS;

  // ── Once paralel: iki saglayici varsa ikisini ayni anda ara ──────────────
  //
  // Yedeklilik sirali zincirde kagit uzerinde vardi, pratikte yoktu. Butce 24
  // saniye; asili kalan bir model 22 saniyeyi yiyor ve sira ikinci
  // saglayiciya geldiginde baslatilacak vakit kalmiyor. Olculdu (28.08.2026):
  // Google flash uc denemede de zaman asimina dustu, OpenAI hicbirinde
  // denenmedi bile -- musteri odemesini yapmis, rapor bir sonraki supurgeye
  // kalmisti.
  //
  // Paralel cagride sagliksiz saglayici artik kimseyi bekletmiyor: ilk gecerli
  // yanit kazaniyor, kalanlar iptal ediliyor. Maliyeti bir raporda bir kurusun
  // altinda; karsiligi, tek saglayicinin kotu gununde satisin ayakta kalmasi.
  if (providers.length > 1) {
    const budget = req.timeoutMs ?? 45_000;
    const allowed = req.deadline
      ? Math.min(budget, req.deadline - Date.now())
      : budget;

    if (allowed >= 3_000) {
      const controllers = providers.map(() => new AbortController());
      const attempts = providers.map(async (provider, index) => {
        const model = chain[provider][0];
        const signal = AbortSignal.any([
          controllers[index].signal,
          AbortSignal.timeout(allowed),
        ]);

        let result: CallResult;
        try {
          result = await dispatch(provider, model, req, signal);
        } catch (error) {
          result = {
            ok: false,
            reason:
              error instanceof Error ? `${provider}/${model}: ${error.message}` : "istek başarısız",
          };
        }

        if (result.ok && result.text.trim().length > 0) {
          return { provider, model, text: result.text };
        }
        // Promise.any yalnizca reddedilenleri toplar; basarisiz cagri burada
        // reddederek yerini calisana birakiyor.
        throw new Error(result.ok ? `${provider}/${model} boş yanıt döndü` : result.reason);
      });

      try {
        const winner = await Promise.any(attempts);
        return { ok: true, text: winner.text, provider: winner.provider, model: winner.model };
      } catch (error) {
        const reasons =
          error instanceof AggregateError
            ? error.errors.map((item) => (item instanceof Error ? item.message : String(item)))
            : [];
        // Gecici olani one al. Paralel turda hizli bir 401 ile yavas bir zaman
        // asimi ayni anda donuyor; sonuncuyu almak, "Google asili kaldi"yi
        // "anahtar gecersiz" diye rapor etmek olur. Cagiran taraf bu ayrimla
        // siparisi tekrar denenir mi yoksa kalici hata mi diye karar veriyor.
        const transient = reasons.find(isTransient);
        if (transient) {
          lastReason = transient;
          sawTransient = true;
        } else if (reasons.length > 0) {
          lastReason = reasons[reasons.length - 1];
        }
        console.warn("ai parallel pass failed", {
          scope: "lib_ai_complete",
          reasons: reasons.slice(0, 4),
        });
      } finally {
        // Kazanan cikinca digerleri bosuna calisip fatura yazmasin.
        for (const controller of controllers) controller.abort();
      }
    }
  }

  // Two passes over the whole chain. Free-tier flash models answer 503 "high
  // demand" often enough that a single pass regularly fails for a reason that
  // has nothing to do with the request — and the customer has already paid.
  // The second pass only happens if something looked temporary; a withdrawn
  // model id or a bad key is not worth waiting on.
  for (let pass = 0; pass < 2; pass += 1) {
    if (pass > 0) {
      if (!sawTransient) break;
      // Sleeping four seconds out of a budget that no longer has room for a
      // call afterwards spends the caller's remaining time on nothing.
      if (req.deadline && req.deadline - Date.now() < RETRY_DELAY_MS + 5_000) break;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }

    for (const provider of providers) {
      for (const model of chain[provider]) {
        // Refuse to start what cannot finish: a killed process records
        // nothing, while a refusal here is a reason the caller can store.
        //
        // The deadline also has to bound the call itself, not just its start.
        // Without that a 22s timeout begun with 5s of budget left runs 17s past
        // the platform's limit: the function is killed mid-flight, so the order
        // keeps its incremented attempt count with no error written and no
        // report -- the one failure shape nothing downstream can act on. A
        // clamped abort turns the same situation into a recorded, sweepable
        // "timed out".
        const budget = req.timeoutMs ?? 45_000;
        let allowed = budget;
        if (req.deadline) {
          allowed = Math.min(budget, req.deadline - Date.now());
          // Under this there is no point starting: no provider answers a report
          // prompt in three seconds, and the refusal is a reason we can store.
          if (allowed < 3_000) {
            return { ok: false, reason: `${lastReason} (sure butcesi doldu)` };
          }
        }
        const controller = AbortSignal.timeout(allowed);
        try {
          const result = await dispatch(provider, model, req, controller);

          if (result.ok && result.text.trim().length > 0) {
            return { ok: true, text: result.text, provider, model };
          }
          // Carries the provider's own words forward. The previous version
          // reported every failure as "empty response", which described a 404
          // for a withdrawn model as a model that had nothing to say.
          lastReason = result.ok ? `${provider}/${model} boş yanıt döndü` : result.reason;
          if (!result.ok && isTransient(result.reason)) sawTransient = true;
        } catch (error) {
          lastReason =
            error instanceof Error ? `${provider}/${model}: ${error.message}` : "istek başarısız";
          sawTransient = true;
        }
      }
    }
  }

  return { ok: false, reason: lastReason };
}
