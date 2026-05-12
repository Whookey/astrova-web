"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { DMMessage, InboxConversation, MessageRequest } from "@/lib/domain/messages";
import { formatClockTime, formatRelativeDate } from "@/lib/format/date";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type Recipient = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  zodiac_sign: string;
};

type ConversationPayload = {
  messages?: DMMessage[];
  otherLastReadAt?: string | null;
  hasMore?: boolean;
  conversation?: InboxConversation | null;
};

type MessageInsertRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  message_type?: string | null;
  post_id?: string | null;
  storage_path?: string | null;
  media_mime_type?: string | null;
  client_message_id?: string | null;
  created_at: string;
};

function isNearBottom(element: HTMLDivElement | null) {
  if (!element) return true;
  return element.scrollHeight - element.scrollTop - element.clientHeight < 120;
}

function formatDayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Bilinmeyen tarih";

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);

  if (diffDays === 0) return "Bugün";
  if (diffDays === 1) return "Dün";

  return date.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

function formatLastSeen(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  if (Date.now() - date.getTime() < 120000) return "Aktif şimdi";
  return `Son görülme: ${formatRelativeDate(value)}`;
}

function bubbleStatus(message: DMMessage, otherLastReadAt: string | null, receiptsEnabled: boolean) {
  if (message.client_status) return message.client_status;
  if (receiptsEnabled && message.delivery?.read_at) return "seen" as const;
  if (receiptsEnabled && message.delivery?.delivered_at) return "delivered" as const;
  if (
    otherLastReadAt &&
    !Number.isNaN(new Date(otherLastReadAt).getTime()) &&
    new Date(message.created_at).getTime() <= new Date(otherLastReadAt).getTime()
  ) {
    return "seen" as const;
  }
  return "sent" as const;
}

function bubbleStatusLabel(status: ReturnType<typeof bubbleStatus>) {
  switch (status) {
    case "sending":
      return "Gönderiliyor...";
    case "failed":
      return "Başarısız";
    case "seen":
      return "Görüldü";
    case "delivered":
      return "İletildi";
    default:
      return "Gönderildi";
  }
}

function mapInsertedMessage(row: MessageInsertRow): DMMessage {
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    sender_id: row.sender_id,
    body: row.body ?? "",
    message_type: row.message_type ?? "text",
    post_id: row.post_id ?? null,
    storage_path: row.storage_path ?? null,
    media_mime_type: row.media_mime_type ?? null,
    media_url: null,
    client_message_id: row.client_message_id ?? null,
    created_at: row.created_at,
    sender: null,
    delivery: null,
  };
}

export function MessagesShell({
  initialConversations,
  initialActiveConversation,
  initialRequests,
  initialMessages,
  initialOtherLastReadAt,
  initialRequestsEnabled,
  receiptsEnabled,
  viewerId,
  activeConversationId,
  initialSearchQuery = "",
}: {
  initialConversations: InboxConversation[];
  initialActiveConversation: InboxConversation | null;
  initialRequests: MessageRequest[];
  initialMessages: DMMessage[];
  initialOtherLastReadAt: string | null;
  initialRequestsEnabled: boolean;
  receiptsEnabled: boolean;
  viewerId: string;
  activeConversationId?: string;
  initialSearchQuery?: string;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingClearRef = useRef<number | null>(null);
  const typingStopRef = useRef<number | null>(null);
  const stickToBottomRef = useRef(true);
  const previousMessageCountRef = useRef(initialMessages.length);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);

  const [conversations, setConversations] = useState(initialConversations);
  const [activeConversation, setActiveConversation] = useState<InboxConversation | null>(initialActiveConversation);
  const [requests, setRequests] = useState(initialRequests);
  const [requestsEnabled, setRequestsEnabled] = useState(initialRequestsEnabled);
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otherLastReadAt, setOtherLastReadAt] = useState<string | null>(initialOtherLastReadAt);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [recipientBusy, setRecipientBusy] = useState(false);
  const [activeSidebarTab, setActiveSidebarTab] = useState<"conversations" | "requests">(
    initialRequestsEnabled && initialRequests.length > 0 ? "requests" : "conversations",
  );
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherPresent, setOtherPresent] = useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);

  const activeRequest = useMemo(
    () => (requestsEnabled ? requests.find((item) => item.conversation_id === activeConversationId) ?? null : null),
    [requests, activeConversationId, requestsEnabled],
  );

  const active = useMemo(() => {
    if (!activeConversationId) return null;
    return conversations.find((item) => item.conversation_id === activeConversationId) ?? activeConversation;
  }, [activeConversation, activeConversationId, conversations]);

  const visibleConversations = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase("tr-TR");
    if (!query) return conversations;
    return conversations.filter((conv) => {
      const haystack =
        `${conv.other_display_name} ${conv.other_username} ${conv.last_message}`.toLocaleLowerCase("tr-TR");
      return haystack.includes(query);
    });
  }, [conversations, searchQuery]);

  const lastOwnMessageId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender_id === viewerId) return messages[i].id;
    }
    return null;
  }, [messages, viewerId]);

  const timeline = useMemo(() => {
    const items: Array<{ type: "date"; id: string; label: string } | { type: "message"; message: DMMessage }> = [];
    let currentDay = "";

    for (const message of messages) {
      const label = formatDayLabel(message.created_at);
      if (label !== currentDay) {
        currentDay = label;
        items.push({ type: "date", id: `${label}-${message.created_at}`, label });
      }
      items.push({ type: "message", message });
    }

    return items;
  }, [messages]);

  const headerStatus = useMemo(() => {
    if (otherTyping) return "yazıyor...";
    if (otherPresent) return "Aktif şimdi";
    return formatLastSeen(active?.other_last_seen_at ?? activeRequest?.requester?.last_seen_at ?? null);
  }, [active?.other_last_seen_at, activeRequest?.requester?.last_seen_at, otherPresent, otherTyping]);

  const sidebarTab = requestsEnabled ? activeSidebarTab : "conversations";

  const refreshInbox = useCallback(async () => {
    const response = await fetch("/api/messages/inbox", { cache: "no-store" });
    const payload = (await response.json().catch(() => ({}))) as { conversations?: InboxConversation[] };
    if (response.ok) {
      setConversations(payload.conversations ?? []);
    }
  }, []);

  const refreshRequests = useCallback(async () => {
    const response = await fetch("/api/messages/requests", { cache: "no-store" });
    const payload = (await response.json().catch(() => ({}))) as { requests?: MessageRequest[]; enabled?: boolean };
    if (response.ok) {
      setRequests(payload.requests ?? []);
      setRequestsEnabled(payload.enabled !== false);
    }
  }, []);

  const refreshConversation = useCallback(
    async (before?: string) => {
      if (!activeConversationId) return;
      const limit = before ? 20 : 30;
      const params = new URLSearchParams({ limit: String(limit) });
      if (before) params.set("before", before);
      const response = await fetch(`/api/messages/${activeConversationId}?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as ConversationPayload;
      if (!response.ok) return;

      setOtherLastReadAt(payload.otherLastReadAt ?? null);
      setActiveConversation(payload.conversation ?? null);
      setHasMoreMessages(Boolean(payload.hasMore));
      if (before) {
        setMessages((prev) => [...(payload.messages ?? []), ...prev]);
      } else {
        setMessages((prev) => {
          if ((payload.messages?.length ?? 0) > 0) return payload.messages ?? [];
          return prev;
        });
      }
    },
    [activeConversationId],
  );

  const markConversationRead = useCallback(async () => {
    if (!activeConversationId || activeRequest || !active?.can_send) return;
    await fetch(`/api/messages/${activeConversationId}/read`, { method: "POST" });
  }, [active?.can_send, activeConversationId, activeRequest]);

  useEffect(() => {
    if (!activeConversationId) return;
    const timerId = window.setTimeout(() => {
      void refreshConversation();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [activeConversationId, refreshConversation]);

  useEffect(() => {
    if (!activeConversationId || activeRequest || !active?.can_send) return;
    void markConversationRead();
  }, [active?.can_send, activeConversationId, activeRequest, markConversationRead, messages.length]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void fetch("/api/messages/presence", { method: "POST" });
    }, 45000);
    void fetch("/api/messages/presence", { method: "POST" });
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const q = searchQuery.trim();
    if (q.length < 2) {
      return;
    }

    async function loadRecipients() {
      setRecipientBusy(true);
      const response = await fetch(`/api/messages/users-search?q=${encodeURIComponent(q)}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as { users?: Recipient[] };
      if (!cancelled) {
        setRecipients(payload.users ?? []);
        setRecipientBusy(false);
      }
    }

    void loadRecipients();
    return () => {
      cancelled = true;
    };
  }, [searchQuery]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refreshInbox();
      if (requestsEnabled) {
        void refreshRequests();
      }
      if (activeConversationId) {
        void refreshConversation();
      }
    }, 4000);

    return () => window.clearInterval(intervalId);
  }, [activeConversationId, refreshConversation, refreshInbox, refreshRequests, requestsEnabled]);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    const inboxChannel = supabase
      .channel(`dm-inbox:${viewerId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void refreshInbox();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_requests" }, () => {
        void refreshInbox();
        void refreshRequests();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_participants" }, () => {
        void refreshInbox();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(inboxChannel);
    };
  }, [refreshInbox, refreshRequests, viewerId]);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase || !activeConversationId) return;

    let disposed = false;
    const channel = supabase.channel(`dm-room:${activeConversationId}`, {
      config: { private: true, presence: { key: viewerId } },
    });
    roomChannelRef.current = channel;

    const setupRoomChannel = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (accessToken) {
        await supabase.realtime.setAuth(accessToken);
      } else {
        await supabase.realtime.setAuth();
      }
      if (disposed) return;

      channel
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "messages", filter: `conversation_id=eq.${activeConversationId}` },
          (payload) => {
            stickToBottomRef.current = isNearBottom(listRef.current);
            if (payload.eventType === "INSERT" && payload.new) {
              const inserted = mapInsertedMessage(payload.new as unknown as MessageInsertRow);
              setMessages((prev) => {
                if (prev.some((item) => item.id === inserted.id || item.client_message_id === inserted.client_message_id)) {
                  return prev.map((item) => (item.client_message_id && item.client_message_id === inserted.client_message_id ? { ...inserted, client_status: item.client_status } : item));
                }
                return [...prev, inserted];
              });
            }
            void refreshConversation();
            void refreshInbox();
          },
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "message_receipts" }, () => {
          void refreshConversation();
        })
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "conversation_participants",
            filter: `conversation_id=eq.${activeConversationId}`,
          },
          () => {
            void refreshConversation();
          },
        )
        .on("broadcast", { event: "typing" }, ({ payload }) => {
          if (payload?.userId === viewerId) return;
          setOtherTyping(Boolean(payload?.isTyping));
          if (typingClearRef.current) window.clearTimeout(typingClearRef.current);
          typingClearRef.current = window.setTimeout(() => setOtherTyping(false), 3200);
        })
        .on("presence", { event: "sync" }, () => {
          const state = channel.presenceState<Record<string, unknown>>();
          const someoneElsePresent = Object.values(state).some((entry) => {
            const metas = Array.isArray(entry)
              ? entry
              : Array.isArray((entry as { metas?: unknown[] } | null)?.metas)
                ? (entry as { metas: Array<Record<string, unknown>> }).metas
                : [];
            return metas.some((meta) => String(meta.userId ?? "") !== viewerId);
          });
          setOtherPresent(someoneElsePresent);
        });

      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ userId: viewerId, conversationId: activeConversationId, at: new Date().toISOString() });
        }
      });
    };

    void setupRoomChannel();

    return () => {
      disposed = true;
      roomChannelRef.current = null;
      if (typingClearRef.current) window.clearTimeout(typingClearRef.current);
      setOtherTyping(false);
      setOtherPresent(false);
      void supabase.removeChannel(channel);
    };
  }, [activeConversationId, refreshConversation, refreshInbox, viewerId]);

  useEffect(() => {
    const listElement = listRef.current;
    if (!listElement) return;

    const receivedNewMessage = messages.length > previousMessageCountRef.current;
    if (stickToBottomRef.current) {
      listElement.scrollTop = listElement.scrollHeight;
      setShowJumpToLatest(false);
    } else if (receivedNewMessage) {
      setShowJumpToLatest(true);
    }

    previousMessageCountRef.current = messages.length;
  }, [messages]);

  function handleListScroll() {
    const nearBottom = isNearBottom(listRef.current);
    stickToBottomRef.current = nearBottom;
    if (nearBottom) {
      setShowJumpToLatest(false);
      if (activeConversationId && !activeRequest) {
        void markConversationRead();
      }
    }
  }

  function broadcastTyping(isTyping: boolean) {
    const channel = roomChannelRef.current;
    if (!channel) return;
    void channel.send({
      type: "broadcast",
      event: "typing",
      payload: { userId: viewerId, isTyping },
    });
  }

  function handleInputChange(value: string) {
    setText(value);
    if (!activeConversationId || !active?.can_send) return;
    broadcastTyping(Boolean(value.trim()));
    if (typingStopRef.current) window.clearTimeout(typingStopRef.current);
    typingStopRef.current = window.setTimeout(() => broadcastTyping(false), 1800);
  }

  async function loadOlderMessages() {
    if (!messages.length || loadingOlder) return;
    setLoadingOlder(true);
    await refreshConversation(messages[0]?.created_at);
    setLoadingOlder(false);
  }

  async function startConversation(targetUserId: string) {
    if (!targetUserId || busy) return;
    setBusy(true);
    setError(null);
    const response = await fetch("/api/messages/direct", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ targetUserId }),
    });
    const payload = (await response.json().catch(() => ({}))) as { conversationId?: string; error?: string };
    if (!response.ok || !payload.conversationId) {
      setError(payload.error ?? "Sohbet başlatılamadı. Tekrar dene.");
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
    const payload = (await response.json().catch(() => ({}))) as { ok?: boolean; conversationId?: string; error?: string };
    if (!response.ok || !payload.ok) {
      setError(payload.error ?? "İstek işlenemedi.");
      setBusy(false);
      return;
    }

    setRequests((prev) => prev.filter((item) => item.id !== requestId));
    await refreshInbox();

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

  async function sendTextMessage(existing?: DMMessage) {
    const draft = (existing?.body ?? text).trim();
    if (!activeConversationId || !draft || busy || !active?.can_send) return;

    const clientMessageId = existing?.client_message_id ?? crypto.randomUUID();
    const optimisticId = existing?.id ?? `temp-${clientMessageId}`;
    const optimisticMessage: DMMessage = {
      id: optimisticId,
      conversation_id: activeConversationId,
      sender_id: viewerId,
      body: draft,
      message_type: "text",
      post_id: null,
      client_message_id: clientMessageId,
      created_at: new Date().toISOString(),
      sender: null,
      delivery: null,
      client_status: "sending",
      error_message: null,
      is_optimistic: true,
    };

    setBusy(true);
    setError(null);
    setText("");
    setMessages((prev) => [...prev.filter((item) => item.id !== optimisticId), optimisticMessage]);
    stickToBottomRef.current = true;

    const response = await fetch(`/api/messages/${activeConversationId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: draft, clientMessageId }),
    });
    const payload = (await response.json().catch(() => ({}))) as { message?: DMMessage; error?: string };

    if (!response.ok || !payload.message) {
      const failureMessage = payload.error ?? "Mesaj gönderilemedi. Tekrar dene.";
      setMessages((prev) =>
        prev.map((item) =>
          item.id === optimisticId
            ? {
                ...item,
                client_status: "failed",
                error_message: failureMessage,
              }
            : item,
        ),
      );
      setError(failureMessage);
      setBusy(false);
      return;
    }

    setMessages((prev) =>
      prev.map((item) => (item.id === optimisticId ? { ...payload.message!, client_status: "sent" } : item)),
    );
    setBusy(false);
    await refreshInbox();
    await refreshConversation();
  }

  async function retryMessage(messageId: string) {
    const failed = messages.find((item) => item.id === messageId);
    if (!failed) return;
    await sendTextMessage(failed);
  }

  async function sendImageMessage(file: File) {
    if (!activeConversationId || busy || !active?.can_send) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("file", file);
    const response = await fetch(`/api/messages/${activeConversationId}/media`, {
      method: "POST",
      body: form,
    });
    const payload = (await response.json().catch(() => ({}))) as { message?: DMMessage; error?: string };
    if (!response.ok || !payload.message) {
      setError(payload.error ?? "Fotoğraf gönderilemedi.");
      setBusy(false);
      return;
    }
    setMessages((prev) => [...prev, { ...payload.message!, client_status: "sent" }]);
    setBusy(false);
    stickToBottomRef.current = true;
    await refreshInbox();
    await refreshConversation();
  }

  async function runConversationAction(action: "hide" | "block") {
    if (!activeConversationId || !active) return;
    if (action === "block") {
      const confirmed = window.confirm("Bu kullanıcıyı engellemek istediğine emin misin?");
      if (!confirmed) return;
    }

    setMenuOpen(false);
    const response = await fetch(`/api/messages/${activeConversationId}/actions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, targetUserId: active.other_user_id }),
    });
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      setError(payload.error ?? "İşlem tamamlanamadı.");
      return;
    }
    window.location.assign("/mesajlar");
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

        <div className="page-stack dm-search-block">
          <div className="field">
            <label htmlFor="recipient-search">Yeni sohbet başlat</label>
            <input
              id="recipient-search"
              value={searchQuery}
              onChange={(event) => {
                const nextValue = event.target.value;
                setSearchQuery(nextValue);
                if (nextValue.trim().length < 2) {
                  setRecipients([]);
                  setRecipientBusy(false);
                }
              }}
              placeholder="Kullanıcı ara..."
            />
          </div>

          {searchQuery.trim().length >= 2 ? (
            <div className="sidebar-list dm-search-results">
              {recipientBusy ? <p className="tiny-copy">Aranıyor...</p> : null}
              {!recipientBusy && recipients.length === 0 ? <p className="tiny-copy">Kullanıcı bulunamadı.</p> : null}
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
          ) : null}
        </div>

        <div className="dm-tabs">
          <button
            type="button"
            className="dm-tab"
            data-active={sidebarTab === "conversations"}
            onClick={() => setActiveSidebarTab("conversations")}
          >
            Sohbetler
          </button>
          {requestsEnabled ? (
            <button
              type="button"
              className="dm-tab dm-tab--small"
              data-active={sidebarTab === "requests"}
              onClick={() => setActiveSidebarTab("requests")}
            >
              İstekler{requests.length > 0 ? ` (${requests.length})` : ""}
            </button>
          ) : null}
        </div>

        {requestsEnabled && sidebarTab === "requests" ? (
          <div className="sidebar-list">
            {requests.length === 0 ? <p className="tiny-copy">Şimdilik yeni istek yok.</p> : null}
            {requests.map((request) => (
              <div key={request.id} className="sidebar-sign">
                <div className="sidebar-row sidebar-row--compact">
                  <div className="avatar">{request.requester?.display_name?.slice(0, 1) ?? "A"}</div>
                  <div className="sidebar-row__copy">
                    <strong className="author-name">{request.requester?.display_name ?? "Kullanıcı"}</strong>
                    <span className="author-handle">@{request.requester?.username ?? "kullanici"}</span>
                    <span className="tiny-copy">{request.latest_message ?? "Mesaj isteği"}</span>
                  </div>
                </div>
                <div className="inline-actions inline-actions--tight">
                  <button
                    className="button"
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRequestAction(request.id, "accept")}
                  >
                    Kabul et
                  </button>
                  <button
                    className="button--muted"
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRequestAction(request.id, "delete")}
                  >
                    Reddet
                  </button>
                  <Link className="button--ghost" href={`/mesajlar/${request.conversation_id}`}>
                    Aç
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="sidebar-list">
            {visibleConversations.length === 0 ? <p className="tiny-copy">Henüz sohbetin yok.</p> : null}
            {visibleConversations.map((conv) => (
              <Link
                key={conv.conversation_id}
                href={`/mesajlar/${conv.conversation_id}`}
                className="sidebar-row"
                data-selected={conv.conversation_id === activeConversationId}
              >
                <div className="avatar">{conv.other_display_name.slice(0, 1)}</div>
                <div className="sidebar-row__copy">
                  <strong className="author-name">{conv.other_display_name}</strong>
                  <span className="author-handle">@{conv.other_username}</span>
                  <span className="tiny-copy dm-preview-text">{conv.last_message || "Henüz mesaj yok."}</span>
                </div>
                <div className="dm-row-meta">
                  {conv.last_message_at ? <span className="tiny-copy">{formatRelativeDate(conv.last_message_at)}</span> : null}
                  {conv.unread_count > 0 ? <span className="meta-chip">{conv.unread_count}</span> : null}
                </div>
              </Link>
            ))}
          </div>
        )}
      </aside>

      <section className="dm-main card">
        {!activeConversationId ? (
          <div className="dm-empty-state">
            <p className="page-copy">
              {visibleConversations.length > 0
                ? "Bir sohbet seçerek mesajlarını görüntüleyebilirsin."
                : "Henüz sohbetin yok. İlk sohbetini başlatmak için yukarıdan bir kullanıcı ara."}
            </p>
          </div>
        ) : !active && !activeRequest ? (
          <div className="dm-empty-state">
            <p className="page-copy">Bu kullanıcıya mesaj gönderemezsin.</p>
          </div>
        ) : (
          <>
            <header className="dm-chat-header">
              <div className="dm-chat-header__identity">
                <Link href={`/u/${active?.other_username ?? activeRequest?.requester?.username ?? "unknown"}`}>
                  <strong>{active?.other_display_name ?? activeRequest?.requester?.display_name ?? "Kullanıcı"}</strong>
                </Link>
                <p className="tiny-copy">@{active?.other_username ?? activeRequest?.requester?.username ?? "unknown"}</p>
                {headerStatus ? <p className="tiny-copy dm-header-status">{headerStatus}</p> : null}
              </div>
              <div className="dm-header-menu">
                {active ? (
                  <>
                    <button className="kebab-button" type="button" onClick={() => setMenuOpen((v) => !v)} aria-label="Sohbet menüsü">
                      ...
                    </button>
                    {menuOpen ? (
                      <div className="header-dropdown">
                        <Link className="header-dropdown__item" href={`/u/${active.other_username}`} onClick={() => setMenuOpen(false)}>
                          Profili görüntüle
                        </Link>
                        <button className="header-dropdown__item header-dropdown__item--button" type="button" onClick={() => void runConversationAction("hide")}>
                          Sohbeti gizle
                        </button>
                        <button className="header-dropdown__item header-dropdown__item--button" type="button" onClick={() => void runConversationAction("block")}>
                          Kullanıcıyı engelle
                        </button>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </header>

            {activeRequest ? (
              <div className="message dm-inline-notice">
                <p className="tiny-copy">Bu sohbet bir mesaj isteği. Yanıt vermeden önce isteği kabul etmelisin.</p>
                <div className="inline-actions inline-actions--tight">
                  <button className="button" type="button" disabled={busy} onClick={() => void handleRequestAction(activeRequest.id, "accept")}>
                    Kabul et
                  </button>
                  <button className="button--muted" type="button" disabled={busy} onClick={() => void handleRequestAction(activeRequest.id, "delete")}>
                    Reddet
                  </button>
                </div>
              </div>
            ) : null}

            <div ref={listRef} className="dm-message-list" onScroll={handleListScroll}>
              {hasMoreMessages ? (
                <button className="button--ghost dm-load-older" type="button" disabled={loadingOlder} onClick={() => void loadOlderMessages()}>
                  {loadingOlder ? "Yükleniyor..." : "Daha eski mesajları yükle"}
                </button>
              ) : null}

              {!hasMoreMessages && messages.length === 0 ? <p className="tiny-copy dm-no-messages">Henüz mesaj yok. İlk mesajı sen yaz.</p> : null}

              {timeline.map((item) =>
                item.type === "date" ? (
                  <div key={item.id} className="dm-date-separator">
                    <span>{item.label}</span>
                  </div>
                ) : (
                  <div key={item.message.id} className={`dm-bubble-row ${item.message.sender_id === viewerId ? "dm-bubble-row--me" : "dm-bubble-row--other"}`}>
                    <div className={`dm-bubble ${item.message.sender_id === viewerId ? "dm-bubble--me" : "dm-bubble--other"}`}>
                      {item.message.media_url && item.message.message_type === "image" ? (
                        <Image src={item.message.media_url} alt="Paylaşılan görsel" className="dm-media-image" width={420} height={420} />
                      ) : null}
                      {item.message.body ? <p>{item.message.body}</p> : null}
                      <div className="dm-bubble__meta">
                        <span className="tiny-copy">{formatClockTime(item.message.created_at)}</span>
                        {item.message.sender_id === viewerId && item.message.id === lastOwnMessageId ? (
                          <span className={`tiny-copy dm-status dm-status--${bubbleStatus(item.message, otherLastReadAt, receiptsEnabled)}`}>
                            {bubbleStatusLabel(bubbleStatus(item.message, otherLastReadAt, receiptsEnabled))}
                          </span>
                        ) : null}
                      </div>
                      {item.message.sender_id === viewerId && item.message.client_status === "failed" ? (
                        <button className="dm-retry-button" type="button" onClick={() => void retryMessage(item.message.id)}>
                          Tekrar dene
                        </button>
                      ) : null}
                    </div>
                  </div>
                ),
              )}
            </div>

            {showJumpToLatest ? (
              <button
                className="button dm-jump-button"
                type="button"
                onClick={() => {
                  const element = listRef.current;
                  if (!element) return;
                  element.scrollTop = element.scrollHeight;
                  stickToBottomRef.current = true;
                  setShowJumpToLatest(false);
                  void markConversationRead();
                }}
              >
                Yeni mesaj
              </button>
            ) : null}

            <div className="dm-composer dm-composer--compact">
              <button
                className="icon-action-button"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Fotoğraf ekle"
                disabled={busy || !active?.can_send || Boolean(activeRequest)}
              >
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
                onChange={(event) => handleInputChange(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder={active?.can_send === false ? "Bu kullanıcıya mesaj gönderemezsin." : "Mesaj yaz..."}
                disabled={busy || !active?.can_send || Boolean(activeRequest)}
              />
              <button
                className="icon-action-button is-active"
                type="button"
                onClick={() => void sendTextMessage()}
                disabled={busy || !text.trim() || !active?.can_send || Boolean(activeRequest)}
                aria-label="Mesaj gönder"
              >
                {">"}
              </button>
            </div>
            {error ? <p className="message--error">{error}</p> : null}
          </>
        )}
      </section>
    </div>
  );
}

