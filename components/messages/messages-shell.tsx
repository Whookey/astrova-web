"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DMMessage, InboxConversation, MessageRequest } from "@/lib/domain/messages";
import { formatClockTime, formatRelativeDate } from "@/lib/format/date";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function MessagesShell({
  initialConversations,
  initialRequests,
  initialMessages,
  initialOtherLastReadAt,
  viewerId,
  activeConversationId,
}: {
  initialConversations: InboxConversation[];
  initialRequests: MessageRequest[];
  initialMessages: DMMessage[];
  initialOtherLastReadAt: string | null;
  viewerId: string;
  activeConversationId?: string;
}) {
  type Recipient = {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    zodiac_sign: string;
    star_level: number;
  };

  const [conversations, setConversations] = useState(initialConversations);
  const [requests, setRequests] = useState(initialRequests);
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otherLastReadAt, setOtherLastReadAt] = useState<string | null>(initialOtherLastReadAt);
  const [menuOpen, setMenuOpen] = useState(false);
  const [recipientQuery, setRecipientQuery] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientBusy, setRecipientBusy] = useState(false);
  const [activeSidebarTab, setActiveSidebarTab] = useState<"conversations" | "requests">("conversations");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const active = useMemo(
    () => conversations.find((c) => c.conversation_id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const activeRequest = useMemo(
    () => requests.find((item) => item.conversation_id === activeConversationId) ?? null,
    [requests, activeConversationId],
  );
  const lastOwnMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender_id === viewerId) return messages[i].id;
    }
    return null;
  }, [messages, viewerId]);

  const refreshConversation = useCallback(async () => {
    if (!activeConversationId) return;
    const response = await fetch(`/api/messages/${activeConversationId}?limit=50`, { cache: "no-store" });
    const payload = (await response.json()) as { messages?: DMMessage[]; otherLastReadAt?: string | null };
    if (response.ok) {
      setMessages(payload.messages ?? []);
      setOtherLastReadAt(payload.otherLastReadAt ?? null);
    }
  }, [activeConversationId]);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`dm:${activeConversationId ?? "inbox"}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        void refreshConversation();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeConversationId, refreshConversation]);

  useEffect(() => {
    if (!activeConversationId) return;
    void fetch(`/api/messages/${activeConversationId}/read`, { method: "POST" });
  }, [activeConversationId, messages.length]);

  useEffect(() => {
    let cancelled = false;

    async function loadRecipients() {
      setRecipientBusy(true);
      const response = await fetch(`/api/messages/recipients?q=${encodeURIComponent(recipientQuery)}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as { users?: Recipient[] };
      if (!cancelled) {
        setRecipients(payload.users ?? []);
        setRecipientBusy(false);
      }
    }

    void loadRecipients();
    return () => {
      cancelled = true;
    };
  }, [recipientQuery]);

  async function startConversation(targetUserId: string) {
    if (!targetUserId || busy) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/messages/direct", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ targetUserId }),
    });
    const payload = (await response.json()) as { conversationId?: string; error?: string; pendingApproval?: boolean };
    if (!response.ok || !payload.conversationId) {
      setError(payload.error ?? "Sohbet baslatilamadi. Lutfen tekrar dene.");
      setBusy(false);
      return;
    }
    window.location.assign(`/mesajlar/${payload.conversationId}`);
  }

  async function handleRequestAction(requestId: string, action: "accept" | "delete") {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/messages/requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requestId, action }),
    });
    const payload = (await response.json()) as { ok?: boolean; conversationId?: string; error?: string };
    if (!response.ok || !payload.ok) {
      setError(payload.error ?? "Istek islenemedi.");
      setBusy(false);
      return;
    }

    setRequests((prev) => prev.filter((item) => item.id !== requestId));
    if (action === "accept" && payload.conversationId) {
      window.location.assign(`/mesajlar/${payload.conversationId}`);
      return;
    }

    if (action === "delete" && activeConversationId && activeRequest?.id === requestId) {
      window.location.assign("/mesajlar");
      return;
    }

    setBusy(false);
  }

  async function sendTextMessage() {
    if (!activeConversationId || !text.trim() || busy) return;
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/messages/${activeConversationId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, clientMessageId: crypto.randomUUID() }),
    });
    const payload = (await response.json()) as { message?: DMMessage; error?: string };
    if (!response.ok || !payload.message) {
      setError(payload.error ?? "Mesaj gonderilemedi. Lutfen tekrar dene.");
      setBusy(false);
      return;
    }
    setText("");
    setMessages((prev) => [...prev, payload.message as DMMessage]);
    setConversations((prev) =>
      prev.map((item) =>
        item.conversation_id === activeConversationId
          ? {
              ...item,
              last_message: payload.message?.body ?? item.last_message,
              last_message_at: payload.message?.created_at ?? item.last_message_at,
            }
          : item,
      ),
    );
    setBusy(false);
  }

  async function sendImageMessage(file: File) {
    if (!activeConversationId || busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("file", file);
    const response = await fetch(`/api/messages/${activeConversationId}/media`, {
      method: "POST",
      body: form,
    });
    const payload = (await response.json()) as { message?: DMMessage; error?: string };
    if (!response.ok || !payload.message) {
      setError(payload.error ?? "Fotograf gonderilemedi.");
      setBusy(false);
      return;
    }
    setMessages((prev) => [...prev, payload.message as DMMessage]);
    setBusy(false);
  }

  async function runConversationAction(action: "hide" | "block") {
    if (!activeConversationId || !active) return;
    setMenuOpen(false);
    const response = await fetch(`/api/messages/${activeConversationId}/actions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action,
        targetUserId: active.other_user_id,
      }),
    });
    const payload = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "Islem tamamlanamadi.");
      return;
    }
    if (action === "hide" || action === "block") {
      window.location.assign("/mesajlar");
    }
  }

  function handleComposerKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendTextMessage();
    }
  }

  return (
    <div className="dm-layout">
      <aside className="dm-sidebar card">
        <div className="dm-title-row">
          <h1 className="page-title">Mesajlar</h1>
        </div>
        <div className="page-stack">
          <div className="field">
            <label htmlFor="recipient-search">Yeni sohbet baslat</label>
            <input
              id="recipient-search"
              value={recipientQuery}
              onChange={(event) => setRecipientQuery(event.target.value)}
              placeholder="Kullanici ara..."
            />
          </div>
          <div className="sidebar-list">
            {recipientBusy ? <p className="tiny-copy">Araniyor...</p> : null}
            {!recipientBusy &&
              recipients.slice(0, 6).map((user) => (
                <button
                  key={user.id}
                  className="sidebar-row sidebar-row--compact"
                  type="button"
                  onClick={() => {
                    void startConversation(user.id);
                  }}
                >
                  <div className="avatar">{user.display_name.slice(0, 1)}</div>
                  <div className="sidebar-row__copy">
                    <strong className="author-name">{user.display_name}</strong>
                    <span className="author-handle">@{user.username}</span>
                  </div>
                </button>
              ))}
          </div>
        </div>

        <div className="dm-tabs">
          <button
            type="button"
            className="dm-tab"
            data-active={activeSidebarTab === "conversations"}
            onClick={() => setActiveSidebarTab("conversations")}
          >
            Sohbetler
          </button>
          <button
            type="button"
            className="dm-tab dm-tab--small"
            data-active={activeSidebarTab === "requests"}
            onClick={() => setActiveSidebarTab("requests")}
          >
            İstekler{requests.length > 0 ? ` (${requests.length})` : ""}
          </button>
        </div>

        {activeSidebarTab === "requests" ? (
          <div className="sidebar-list">
            {requests.length === 0 ? <p className="tiny-copy">Bekleyen istek yok.</p> : null}
            {requests.map((request) => (
              <div key={request.id} className="sidebar-sign">
                <div className="sidebar-row sidebar-row--compact">
                  <div className="avatar">{request.requester?.display_name?.slice(0, 1) ?? "A"}</div>
                  <div className="sidebar-row__copy">
                    <strong className="author-name">{request.requester?.display_name ?? "Kullanici"}</strong>
                    <span className="author-handle">@{request.requester?.username ?? "kullanici"}</span>
                    <span className="tiny-copy">{request.latest_message ?? "Mesaj istegi"}</span>
                  </div>
                </div>
                <div className="inline-actions inline-actions--tight">
                  <button className="button" type="button" disabled={busy} onClick={() => void handleRequestAction(request.id, "accept")}>Kabul et</button>
                  <button className="button--muted" type="button" disabled={busy} onClick={() => void handleRequestAction(request.id, "delete")}>Sil</button>
                  <Link className="button--ghost" href={`/mesajlar/${request.conversation_id}`}>Gor</Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="sidebar-list">
            {conversations.map((conv) => (
              <Link key={conv.conversation_id} href={`/mesajlar/${conv.conversation_id}`} className="sidebar-row">
                <div className="avatar">{conv.other_display_name.slice(0, 1)}</div>
                <div className="sidebar-row__copy">
                  <strong className="author-name">{conv.other_display_name}</strong>
                  <span className="tiny-copy">{conv.last_message || "Henuz mesaj yok."}</span>
                  {conv.last_message_at ? (
                    <span className="tiny-copy">{formatRelativeDate(conv.last_message_at)}</span>
                  ) : null}
                </div>
                {conv.unread_count > 0 ? <span className="meta-chip">{conv.unread_count}</span> : null}
              </Link>
            ))}
          </div>
        )}
      </aside>

      <section className="dm-main card">
        {!activeConversationId || (!active && !activeRequest) ? (
          <p className="page-copy">Henuz mesajin yok. Bir profilden veya bu ekrandan sohbet baslatabilirsin.</p>
        ) : (
          <>
            <header className="dm-chat-header">
              <div>
                <Link href={`/u/${active?.other_username ?? activeRequest?.requester?.username ?? "unknown"}`}>
                  <strong>{active?.other_display_name ?? activeRequest?.requester?.display_name ?? "Kullanici"}</strong>
                </Link>
                <p className="tiny-copy">@{active?.other_username ?? activeRequest?.requester?.username ?? "unknown"}</p>
              </div>
              <div className="dm-header-menu">
                {active ? (
                  <>
                    <button className="kebab-button" type="button" onClick={() => setMenuOpen((v) => !v)} aria-label="Sohbet menusu">
                      ...
                    </button>
                    {menuOpen ? (
                      <div className="header-dropdown">
                        <button className="header-dropdown__item header-dropdown__item--button" type="button" onClick={() => runConversationAction("block")}>Kullaniciyi engelle</button>
                        <button className="header-dropdown__item header-dropdown__item--button" type="button" onClick={() => runConversationAction("hide")}>Sohbeti temizle</button>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </header>

            {activeRequest ? (
              <div className="message">
                <p className="tiny-copy">Bu sohbet bir mesaj istegi. Yanitlamak icin once kabul etmelisin.</p>
                <div className="inline-actions inline-actions--tight">
                  <button className="button" type="button" disabled={busy} onClick={() => void handleRequestAction(activeRequest.id, "accept")}>Kabul et</button>
                  <button className="button--muted" type="button" disabled={busy} onClick={() => void handleRequestAction(activeRequest.id, "delete")}>Sil</button>
                </div>
              </div>
            ) : null}

            <div className="dm-message-list">
              {messages.map((message) => (
                <div key={message.id} className={`dm-bubble ${message.sender_id === viewerId ? "dm-bubble--me" : "dm-bubble--other"}`}>
                  {message.media_url && message.message_type === "image" ? (
                    <Image src={message.media_url} alt="Paylasilan gorsel" className="dm-media-image" width={420} height={420} />
                  ) : null}
                  {message.body ? <p>{message.body}</p> : null}
                  <div className="dm-bubble__meta">
                    <span className="tiny-copy">{formatClockTime(message.created_at)}</span>
                    {message.sender_id === viewerId ? (
                      <span
                        className={`tiny-copy dm-status ${
                          otherLastReadAt &&
                          new Date(message.created_at).getTime() <= new Date(otherLastReadAt).getTime()
                            ? "dm-status--seen"
                            : message.id === lastOwnMessageId
                              ? "dm-status--sent"
                              : "dm-status--delivered"
                        }`}
                      >
                        {otherLastReadAt &&
                        new Date(message.created_at).getTime() <= new Date(otherLastReadAt).getTime()
                          ? "✓✓ "
                          : message.id === lastOwnMessageId
                            ? "✓"
                            : "✓✓"}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {!activeRequest ? (
              <div className="dm-composer dm-composer--compact">
                <button className="icon-action-button" type="button" onClick={() => fileInputRef.current?.click()} aria-label="Fotograf ekle" disabled={busy}>
                  +
                </button>
                <input
                  ref={fileInputRef}
                  className="sr-only"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void sendImageMessage(file);
                    event.currentTarget.value = "";
                  }}
                />
                <input
                  className="dm-input"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Mesaj yaz..."
                />
                <button className="icon-action-button is-active" type="button" onClick={sendTextMessage} disabled={busy || !text.trim()} aria-label="Mesaj gonder">
                  {">"}
                </button>
              </div>
            ) : null}
            {error ? <p className="message--error">{error}</p> : null}
          </>
        )}
      </section>
    </div>
  );
}
