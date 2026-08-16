import { telegramBotToken, telegramChatId } from "@/lib/config/env";
import type { PublishResult, SocialPost } from "../types";

// Telegram channel posting. The cheapest, most reliable channel of the four:
// no review process, no rate-limit tier, and link previews render the story
// card automatically from the page's Open Graph tags.

export async function publishToTelegram(post: SocialPost): Promise<PublishResult> {
  const usePhoto = post.mediaKind === "image" && Boolean(post.mediaUrl);
  const method = usePhoto ? "sendPhoto" : "sendMessage";

  const body: Record<string, string | boolean> = {
    chat_id: telegramChatId,
    parse_mode: "HTML",
  };

  if (usePhoto) {
    body.photo = post.mediaUrl as string;
    // Telegram caps photo captions at 1024 characters.
    body.caption = post.body.slice(0, 1024);
  } else {
    body.text = post.body.slice(0, 4096);
    body.disable_web_page_preview = false;
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${telegramBotToken}/${method}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      },
    );

    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    } | null;

    if (!response.ok || !payload?.ok) {
      return {
        ok: false,
        error: `telegram: ${payload?.description ?? `http_${response.status}`}`,
        retryable: response.status === 429 || response.status >= 500,
      };
    }

    const messageId = payload.result?.message_id;
    const channel = telegramChatId.replace(/^@/, "");
    return {
      ok: true,
      externalId: messageId ? String(messageId) : null,
      externalUrl:
        messageId && telegramChatId.startsWith("@")
          ? `https://t.me/${channel}/${messageId}`
          : null,
    };
  } catch (error) {
    return {
      ok: false,
      error: `telegram: ${error instanceof Error ? error.message : "unknown_error"}`,
      retryable: true,
    };
  }
}
