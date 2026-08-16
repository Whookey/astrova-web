"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MoreVertical } from "lucide-react";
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
  reply_to_id?: string | null;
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
    reply_to_id: row.reply_to_id ?? null,
    // Realtime INSERT payload doesn't include the parent — leave reply_to null
    // and let the next debounced refreshConversation fetch backfill the
    // preview. The bubble degrades to "↩ Yanıtlandı" until then.
    reply_to: null,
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
  const router = useRouter();
  const listRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingClearRef = useRef<number | null>(null);
  const typingStopRef = useRef<number | null>(null);
  const stickToBottomRef = useRef(true);
  const previousMessageCountRef = useRef(initialMessages.length);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  // Per-message DOM refs so the reply-quote click can scroll the parent
  // message into view. Map cleared on conversation change in the effect below.
  const bubbleRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  // Debounce timers for realtime-driven refresh fan-out. Without these, a
  // burst of inserts (e.g. a long paste being delivered as multiple rows)
  // would trigger N round-trips to /api/messages/inbox in quick succession.
  const refreshInboxTimerRef = useRef<number | null>(null);
  const refreshConvTimerRef = useRef<number | null>(null);
  const refreshRequestsTimerRef = useRef<number | null>(null);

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
  // Reply-to state
  const [replyTo, setReplyTo] = useState<DMMessage | null>(null);
  // Image preview before send
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewCaption, setPreviewCaption] = useState("");
  // Fullscreen lightbox
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  // Edit / unsend
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [bubbleMenuMessageId, setBubbleMenuMessageId] = useState<string | null>(null);
  // Reaction picker
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Map<string, Array<{ emoji: string; count: number; reactedByViewer: boolean }>>>(new Map());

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
    type DateItem = { type: "date"; id: string; label: string };
    type MsgItem = {
      type: "message";
      message: DMMessage;
      isGroupStart: boolean;
      isGroupEnd: boolean;
    };
    const items: Array<DateItem | MsgItem> = [];
    let currentDay = "";

    for (let i = 0; i < messages.length; i++) {
      const message = messages[i];
      const label = formatDayLabel(message.created_at);
      if (label !== currentDay) {
        currentDay = label;
        items.push({ type: "date", id: `${label}-${message.created_at}`, label });
      }

      const prev = messages[i - 1];
      const next = messages[i + 1];
      const GAP_MS = 5 * 60 * 1000;

      const isGroupStart =
        !prev ||
        prev.sender_id !== message.sender_id ||
        new Date(message.created_at).getTime() - new Date(prev.created_at).getTime() > GAP_MS ||
        formatDayLabel(prev.created_at) !== label;

      const isGroupEnd =
        !next ||
        next.sender_id !== message.sender_id ||
        new Date(next.created_at).getTime() - new Date(message.created_at).getTime() > GAP_MS ||
        formatDayLabel(next.created_at) !== label;

      items.push({ type: "message", message, isGroupStart, isGroupEnd });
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

  // 250 ms debounce. Burst-collapses realtime fan-out from /api/messages/inbox.
  const scheduleRefreshInbox = useCallback(() => {
    if (refreshInboxTimerRef.current) window.clearTimeout(refreshInboxTimerRef.current);
    refreshInboxTimerRef.current = window.setTimeout(() => {
      refreshInboxTimerRef.current = null;
      void refreshInbox();
    }, 250);
  }, [refreshInbox]);

  const refreshRequests = useCallback(async () => {
    const response = await fetch("/api/messages/requests", { cache: "no-store" });
    const payload = (await response.json().catch(() => ({}))) as { requests?: MessageRequest[]; enabled?: boolean };
    if (response.ok) {
      setRequests(payload.requests ?? []);
      setRequestsEnabled(payload.enabled !== false);
    }
  }, []);

  const scheduleRefreshRequests = useCallback(() => {
    if (refreshRequestsTimerRef.current) window.clearTimeout(refreshRequestsTimerRef.current);
    refreshRequestsTimerRef.current = window.setTimeout(() => {
      refreshRequestsTimerRef.current = null;
      void refreshRequests();
    }, 250);
  }, [refreshRequests]);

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

  // 200 ms debounce for the active conversation. Lower than inbox because
  // chat-room responsiveness matters more; high enough to coalesce rapid
  // realtime events.
  const scheduleRefreshConversation = useCallback(() => {
    if (refreshConvTimerRef.current) window.clearTimeout(refreshConvTimerRef.current);
    refreshConvTimerRef.current = window.setTimeout(() => {
      refreshConvTimerRef.current = null;
      void refreshConversation();
    }, 200);
  }, [refreshConversation]);

  const markConversationRead = useCallback(async () => {
    if (!activeConversationId || activeRequest || !active?.can_send) return;
    await fetch(`/api/messages/${activeConversationId}/read`, { method: "POST" });
  }, [active?.can_send, activeConversationId, activeRequest]);

  // Scroll a parent message into view and flash a highlight when the user
  // clicks a reply quote. If the parent has scrolled out of the loaded
  // window (loaded older pages do exist), we still render — the next
  // older-page load will surface it; for now we just stay put.
  const scrollToMessage = useCallback((messageId: string) => {
    const node = bubbleRefs.current.get(messageId);
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(messageId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMessageId(null);
      highlightTimerRef.current = null;
    }, 1400);
  }, []);

  // Note: bubbleRefs are pruned automatically because each <div ref={...}>
  // callback deletes its entry on unmount. We do NOT clear inside an effect
  // here to keep the conversation-switch render cheap (and to avoid the
  // react-hooks/set-state-in-effect rule). The highlight timer is cancelled
  // explicitly in the message-list useEffect cleanup chain.
  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, []);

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
    // Presence only means anything for a visible tab; a backgrounded one was
    // still posting every 45 s for as long as it stayed open.
    function ping() {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/messages/presence", { method: "POST" });
    }

    const intervalId = window.setInterval(ping, 45000);
    ping();
    document.addEventListener("visibilitychange", ping);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", ping);
    };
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

    // 300 ms debounce — without it every keystroke fired a profile-search RPC.
    const timerId = window.setTimeout(() => void loadRecipients(), 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [searchQuery]);

  // Safety-net polling. Realtime is the primary transport; this is a backstop
  // for missed events (network blip, channel re-auth, etc.). 30 s + visibility
  // gating is dramatically less load than the old 4 s cadence and indistinguishable
  // to the user when realtime is healthy.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      scheduleRefreshInbox();
      if (requestsEnabled) {
        scheduleRefreshRequests();
      }
      if (activeConversationId) {
        scheduleRefreshConversation();
      }
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, [
    activeConversationId,
    requestsEnabled,
    scheduleRefreshConversation,
    scheduleRefreshInbox,
    scheduleRefreshRequests,
  ]);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    const inboxChannel = supabase
      .channel(`dm-inbox:${viewerId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        scheduleRefreshInbox();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_requests" }, () => {
        scheduleRefreshInbox();
        scheduleRefreshRequests();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_participants" }, () => {
        scheduleRefreshInbox();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(inboxChannel);
    };
  }, [scheduleRefreshInbox, scheduleRefreshRequests, viewerId]);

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
            scheduleRefreshConversation();
            scheduleRefreshInbox();
          },
        )
        .on("postgres_changes", { event: "*", schema: "public", table: "message_receipts" }, () => {
          scheduleRefreshConversation();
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
            scheduleRefreshConversation();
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
      // Cancel pending debounced refreshes so we don't fire one after the
      // user has navigated away from this conversation.
      if (refreshConvTimerRef.current) window.clearTimeout(refreshConvTimerRef.current);
      if (refreshInboxTimerRef.current) window.clearTimeout(refreshInboxTimerRef.current);
      if (refreshRequestsTimerRef.current) window.clearTimeout(refreshRequestsTimerRef.current);
      setOtherTyping(false);
      setOtherPresent(false);
      void supabase.removeChannel(channel);
    };
  }, [activeConversationId, scheduleRefreshConversation, scheduleRefreshInbox, viewerId]);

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
    // Use the router so we don't drop our realtime channels and re-do SSR
    // just to switch conversations. Replace, not push, so the half-empty
    // "compose" state doesn't appear in browser history.
    router.replace(`/mesajlar/${payload.conversationId}`);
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
      router.push(`/mesajlar/${payload.conversationId}`);
      return;
    }

    if (action === "delete" && activeConversationId && activeRequest?.id === requestId) {
      router.push("/mesajlar");
      return;
    }

    setBusy(false);
  }

  async function sendTextMessage(existing?: DMMessage) {
    const draft = (existing?.body ?? text).trim();
    if (!activeConversationId || !draft || busy || !active?.can_send) return;

    // Relational reply: pass reply_to_id to the API, never embed the quote
    // in the body. The bubble renders the parent via message.reply_to.
    // For a retry of an existing message that already had reply_to_id, reuse it.
    const currentReply = replyTo;
    const replyToId = existing?.reply_to_id ?? currentReply?.id ?? null;
    const optimisticReplyPreview = existing?.reply_to ?? (currentReply
      ? {
          id: currentReply.id,
          sender_id: currentReply.sender_id,
          sender_username: currentReply.sender?.username ?? "kullanici",
          body: currentReply.body,
          message_type: currentReply.message_type ?? "text",
        }
      : null);

    setReplyTo(null);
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
      reply_to_id: replyToId,
      reply_to: optimisticReplyPreview,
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
      body: JSON.stringify({ text: draft, clientMessageId, replyToId }),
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

    // Preserve the optimistic reply preview — the server returns the bare row
    // and doesn't re-fetch the parent. The next refreshConversation will
    // overwrite with the canonical preview that includes any edits to the parent.
    setMessages((prev) =>
      prev.map((item) =>
        item.id === optimisticId
          ? {
              ...payload.message!,
              reply_to: payload.message?.reply_to ?? item.reply_to ?? null,
              reply_to_id: payload.message?.reply_to_id ?? item.reply_to_id ?? null,
              client_status: "sent",
            }
          : item,
      ),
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

  // Compress image via Canvas before upload (client-side)
  async function compressImage(file: File, maxPx = 1280, quality = 0.82): Promise<File> {
    return new Promise((resolve) => {
      const img = new window.Image();
      const blobUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(blobUrl);
        const ratio = Math.min(1, maxPx / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(file); return; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) { resolve(file); return; }
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
          },
          "image/jpeg",
          quality,
        );
      };
      img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(file); };
      img.src = blobUrl;
    });
  }

  function openImagePreview(file: File) {
    const url = URL.createObjectURL(file);
    setPreviewFile(file);
    setPreviewBlobUrl(url);
    setPreviewCaption("");
  }

  function closeImagePreview() {
    if (previewBlobUrl) URL.revokeObjectURL(previewBlobUrl);
    setPreviewFile(null);
    setPreviewBlobUrl(null);
    setPreviewCaption("");
  }

  async function sendImageMessage(file: File, caption = "") {
    if (!activeConversationId || busy || !active?.can_send) return;

    // Compress before upload
    const compressed = await compressImage(file);

    // Create an optimistic bubble with the local blob URL
    const localBlobUrl = URL.createObjectURL(compressed);
    const optimisticId = `img-temp-${crypto.randomUUID()}`;
    const clientMessageId = crypto.randomUUID();
    const optimisticMsg: DMMessage = {
      id: optimisticId,
      conversation_id: activeConversationId,
      sender_id: viewerId,
      body: caption.trim(),
      message_type: "image",
      post_id: null,
      storage_path: null,
      media_mime_type: compressed.type,
      media_url: localBlobUrl,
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
    closeImagePreview();
    setMessages((prev) => [...prev, optimisticMsg]);
    stickToBottomRef.current = true;

    try {
      const form = new FormData();
      form.set("file", compressed);
      if (caption.trim()) form.set("caption", caption.trim());

      const response = await fetch(`/api/messages/${activeConversationId}/media`, {
        method: "POST",
        body: form,
      });
      const payload = (await response.json().catch(() => ({}))) as { message?: DMMessage; error?: string };

      URL.revokeObjectURL(localBlobUrl);

      if (!response.ok || !payload.message) {
        const failMsg = payload.error ?? "Fotoğraf gönderilemedi.";
        setMessages((prev) =>
          prev.map((item) =>
            item.id === optimisticId ? { ...item, client_status: "failed", error_message: failMsg } : item,
          ),
        );
        setError(failMsg);
        return;
      }

      // Replace optimistic message with real one (has signed media_url from API)
      setMessages((prev) =>
        prev.map((item) =>
          item.id === optimisticId ? { ...payload.message!, client_status: "sent" } : item,
        ),
      );
      await refreshInbox();
    } finally {
      setBusy(false);
    }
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
    router.push("/mesajlar");
  }

  function handleComposerKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendTextMessage();
    }
  }

  useEffect(() => {
    if (!bubbleMenuMessageId && !reactionPickerMessageId) return;
    function handleOutsideClick() {
      setBubbleMenuMessageId(null);
      setReactionPickerMessageId(null);
    }
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [bubbleMenuMessageId, reactionPickerMessageId]);

  function startEdit(message: DMMessage) {
    setBubbleMenuMessageId(null);
    setEditingMessageId(message.id);
    setEditText(message.body);
  }

  async function saveEdit() {
    if (!activeConversationId || !editingMessageId || !editText.trim()) return;
    setEditBusy(true);
    try {
      const response = await fetch(
        `/api/messages/${activeConversationId}/messages/${editingMessageId}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body: editText.trim() }),
        },
      );
      const payload = (await response.json().catch(() => ({}))) as { message?: DMMessage; error?: string };
      if (!response.ok) {
        setError(payload.error ?? "Düzenlenemedi.");
        return;
      }
      if (payload.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === editingMessageId ? { ...m, body: payload.message!.body } : m)),
        );
      }
      setEditingMessageId(null);
    } catch {
      setError("Düzenlenemedi.");
    } finally {
      setEditBusy(false);
    }
  }

  async function unsendMessage(messageId: string) {
    if (!activeConversationId) return;
    const confirmed = window.confirm("Bu mesajı geri almak istediğine emin misin?");
    if (!confirmed) return;
    setBubbleMenuMessageId(null);
    const response = await fetch(
      `/api/messages/${activeConversationId}/messages/${messageId}`,
      { method: "DELETE" },
    );
    if (response.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    } else {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      setError(payload.error ?? "Mesaj silinemedi.");
    }
  }

  async function toggleReaction(messageId: string, emoji: string) {
    if (!activeConversationId) return;
    setReactionPickerMessageId(null);

    setReactions((prev) => {
      const next = new Map(prev);
      const list = next.get(messageId) ?? [];
      const existing = list.find((r) => r.emoji === emoji);
      if (existing) {
        next.set(
          messageId,
          existing.reactedByViewer
            ? list.map((r) => r.emoji === emoji ? { ...r, count: r.count - 1, reactedByViewer: false } : r).filter((r) => r.count > 0)
            : list.map((r) => r.emoji === emoji ? { ...r, count: r.count + 1, reactedByViewer: true } : r),
        );
      } else {
        next.set(messageId, [...list, { emoji, count: 1, reactedByViewer: true }]);
      }
      return next;
    });

    const current = reactions.get(messageId)?.find((r) => r.emoji === emoji);
    const removing = current?.reactedByViewer ?? false;

    await fetch(`/api/messages/${activeConversationId}/reactions`, {
      method: removing ? "DELETE" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    }).catch(() => null);
  }

  return (
  <>
    <div className={`dm-layout${activeConversationId ? " dm-layout--has-active" : ""}`}>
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
              {/* Back button — only visible on mobile (CSS hides on desktop) */}
              <Link
                href="/mesajlar"
                className="dm-back-btn"
                aria-label="Mesajlar listesine dön"
              >
                <ArrowLeft size={20} strokeWidth={2} />
              </Link>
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
                      <MoreVertical size={18} strokeWidth={2} />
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
                  <div
                    key={item.message.id}
                    ref={(node) => {
                      if (node) {
                        bubbleRefs.current.set(item.message.id, node);
                      } else {
                        bubbleRefs.current.delete(item.message.id);
                      }
                    }}
                    className={[
                      "dm-bubble-row",
                      item.message.sender_id === viewerId ? "dm-bubble-row--me" : "dm-bubble-row--other",
                      item.isGroupStart ? "dm-bubble-row--group-start" : "",
                      item.isGroupEnd ? "dm-bubble-row--group-end" : "dm-bubble-row--grouped",
                      highlightedMessageId === item.message.id ? "dm-bubble-row--highlight" : "",
                    ].join(" ")}
                  >
                    <div className={[
                      "dm-bubble",
                      item.message.sender_id === viewerId ? "dm-bubble--me" : "dm-bubble--other",
                      item.message.message_type === "image" && item.message.media_url ? "dm-bubble--image" : "",
                      item.isGroupStart && !item.isGroupEnd ? "dm-bubble--group-first" : "",
                      !item.isGroupStart && item.isGroupEnd ? "dm-bubble--group-last" : "",
                      !item.isGroupStart && !item.isGroupEnd ? "dm-bubble--group-mid" : "",
                    ].join(" ")}>
                      {/* Reply quote (relational — preferred) */}
                      {item.message.reply_to ? (
                        <button
                          type="button"
                          className="dm-reply-quote dm-reply-quote--clickable"
                          onClick={() => scrollToMessage(item.message.reply_to!.id)}
                          aria-label="Yanıtlanan mesaja git"
                        >
                          <span className="dm-reply-quote__author">
                            @{item.message.reply_to.sender_username}
                          </span>
                          <span className="dm-reply-quote__preview">
                            {item.message.reply_to.message_type === "image"
                              ? "📷 Fotoğraf"
                              : item.message.reply_to.body || "(boş mesaj)"}
                          </span>
                        </button>
                      ) : item.message.reply_to_id ? (
                        // Server has reply_to_id but couldn't load the parent
                        // (deleted, RLS denied). Show a soft placeholder so
                        // the thread still reads cleanly.
                        <div className="dm-reply-quote dm-reply-quote--unavailable">
                          ↩ Yanıtlandı (mesaj artık görünmüyor)
                        </div>
                      ) : item.message.body.startsWith("↩ ") ? (() => {
                        // Legacy text-quote fallback for messages sent before
                        // the relational reply migration. Renders the inline
                        // "↩ @user: ..." prefix as a non-clickable quote and
                        // shows the rest as body text.
                        const nlIdx = item.message.body.indexOf("\n");
                        const quoteLine = nlIdx > 0 ? item.message.body.slice(0, nlIdx) : item.message.body;
                        const restBody = nlIdx > 0 ? item.message.body.slice(nlIdx + 1) : "";
                        return (
                          <>
                            <div className="dm-reply-quote dm-reply-quote--legacy">{quoteLine.slice(2)}</div>
                            {restBody ? <p>{restBody}</p> : null}
                          </>
                        );
                      })() : null}

                      {/* Image */}
                      {item.message.media_url && item.message.message_type === "image" ? (
                        <div className={`dm-media-wrapper ${item.message.client_status === "sending" ? "dm-media-wrapper--sending" : ""}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.message.media_url}
                            alt="Paylaşılan görsel"
                            className="dm-media-image"
                            loading="lazy"
                            onClick={() => {
                              if (item.message.media_url && item.message.client_status !== "sending") {
                                setLightboxUrl(item.message.media_url);
                              }
                            }}
                          />
                          {item.message.client_status === "sending" ? (
                            <div className="dm-media-overlay"><span className="dm-media-spinner" /></div>
                          ) : null}
                        </div>
                      ) : null}

                      {/* Text body (edit mode or read mode) */}
                      {editingMessageId === item.message.id ? (
                        <div className="dm-edit-form">
                          <input
                            className="dm-input dm-edit-input"
                            value={editText}
                            autoFocus
                            maxLength={2000}
                            onChange={(e) => setEditText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void saveEdit(); }
                              if (e.key === "Escape") setEditingMessageId(null);
                            }}
                          />
                          <div className="dm-edit-form__actions">
                            <button className="button--ghost" type="button" onClick={() => setEditingMessageId(null)}>
                              İptal
                            </button>
                            <button className="button" type="button" disabled={editBusy || !editText.trim()} onClick={() => void saveEdit()}>
                              {editBusy ? "Kaydediliyor…" : "Kaydet"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {item.message.body && item.message.message_type !== "image" && !item.message.body.startsWith("↩ ") ? (
                            <p>{item.message.body}</p>
                          ) : null}
                          {item.message.body && item.message.message_type === "image" && item.message.body !== "Fotoğraf gönderdi." && item.message.body !== "" ? (
                            <p className="dm-image-caption">{item.message.body}</p>
                          ) : null}
                        </>
                      )}

                      {/* Meta (time + status) — only on group-end messages */}
                      {item.isGroupEnd ? (
                        <div className="dm-bubble__meta">
                          <span className="tiny-copy">{formatClockTime(item.message.created_at)}</span>
                          {item.message.sender_id === viewerId && item.message.id === lastOwnMessageId ? (
                            <span className={`tiny-copy dm-status dm-status--${bubbleStatus(item.message, otherLastReadAt, receiptsEnabled)}`}>
                              {bubbleStatusLabel(bubbleStatus(item.message, otherLastReadAt, receiptsEnabled))}
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      {item.message.sender_id === viewerId && item.message.client_status === "failed" ? (
                        <button className="dm-retry-button" type="button" onClick={() => void retryMessage(item.message.id)}>
                          Tekrar dene
                        </button>
                      ) : null}

                      {/* Reactions */}
                      {(reactions.get(item.message.id) ?? []).length > 0 ? (
                        <div className="dm-bubble__reactions">
                          {(reactions.get(item.message.id) ?? []).map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              className={`dm-reaction ${r.reactedByViewer ? "dm-reaction--active" : ""}`}
                              onClick={() => void toggleReaction(item.message.id, r.emoji)}
                              aria-label={`${r.emoji} tepkisi — ${r.count}`}
                            >
                              {r.emoji} {r.count > 1 ? r.count : null}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {/* Bubble action row: reply + react + kebab (own msgs) */}
                    <div className="dm-bubble-actions" onClick={(e) => e.stopPropagation()} role="group" aria-label="Mesaj işlemleri">
                      {/* Reaction picker button */}
                      <div className="dm-bubble-actions__picker-wrap">
                        <button
                          className="dm-reply-btn"
                          type="button"
                          aria-label="Tepki ver"
                          onClick={() =>
                            setReactionPickerMessageId((prev) =>
                              prev === item.message.id ? null : item.message.id,
                            )
                          }
                        >
                          😊
                        </button>
                        {reactionPickerMessageId === item.message.id ? (
                          <div className="dm-reaction-picker">
                            {["❤️", "😂", "😮", "😢", "😡", "👍"].map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                className="dm-reaction-picker__btn"
                                onClick={() => void toggleReaction(item.message.id, emoji)}
                                aria-label={emoji}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      {/* Reply button */}
                      {active?.can_send && !activeRequest ? (
                        <button
                          className="dm-reply-btn"
                          type="button"
                          aria-label="Yanıtla"
                          onClick={() => setReplyTo(item.message)}
                        >
                          ↩
                        </button>
                      ) : null}

                      {/* Kebab (own messages only, not optimistic) */}
                      {item.message.sender_id === viewerId && !item.message.is_optimistic ? (
                        <div className="dm-bubble-actions__kebab-wrap">
                          <button
                            className="dm-reply-btn"
                            type="button"
                            aria-label="Mesaj seçenekleri"
                            onClick={() =>
                              setBubbleMenuMessageId((prev) =>
                                prev === item.message.id ? null : item.message.id,
                              )
                            }
                          >
                            ⋯
                          </button>
                          {bubbleMenuMessageId === item.message.id ? (
                            <div className="dm-bubble-menu">
                              {item.message.message_type !== "image" ? (
                                <button
                                  className="dm-bubble-menu__item"
                                  type="button"
                                  onClick={() => startEdit(item.message)}
                                >
                                  Düzenle
                                </button>
                              ) : null}
                              <button
                                className="dm-bubble-menu__item dm-bubble-menu__item--danger"
                                type="button"
                                onClick={() => void unsendMessage(item.message.id)}
                              >
                                Geri al
                              </button>
                            </div>
                          ) : null}
                        </div>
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

            {/* Reply-to bar */}
            {replyTo ? (
              <div className="dm-reply-bar">
                <div className="dm-reply-bar__content">
                  <span className="dm-reply-bar__label">
                    ↩ @{replyTo.sender?.username ?? "kullanici"} kullanıcısına yanıt
                  </span>
                  <span className="dm-reply-bar__preview">
                    {replyTo.message_type === "image"
                      ? "📷 Fotoğraf"
                      : `${replyTo.body.slice(0, 80)}${replyTo.body.length > 80 ? "…" : ""}`}
                  </span>
                </div>
                <button
                  className="dm-reply-bar__close"
                  type="button"
                  aria-label="Yanıtı iptal et"
                  onClick={() => setReplyTo(null)}
                >
                  ✕
                </button>
              </div>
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
                  if (file) openImagePreview(file);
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
    </div> {/* end dm-layout */}

    {/* ── Pre-send image preview modal ──────────────────────────── */}
    {previewBlobUrl ? (
      <div className="dm-preview-modal" role="dialog" aria-modal="true" aria-label="Fotoğraf önizleme">
        <div className="dm-preview-modal__backdrop" onClick={closeImagePreview} />
        <div className="dm-preview-modal__inner">
          <button className="dm-preview-modal__close" type="button" onClick={closeImagePreview} aria-label="Kapat">
            ✕
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewBlobUrl} alt="Göndermek istediğin fotoğraf" className="dm-preview-modal__img" />
          <div className="dm-preview-modal__actions">
            <input
              className="dm-input dm-preview-modal__caption"
              type="text"
              placeholder="Açıklama ekle (isteğe bağlı)..."
              value={previewCaption}
              maxLength={300}
              onChange={(e) => setPreviewCaption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && previewFile) {
                  e.preventDefault();
                  void sendImageMessage(previewFile, previewCaption);
                }
              }}
            />
            <div className="dm-preview-modal__buttons">
              <button type="button" className="button--muted" onClick={closeImagePreview}>
                İptal
              </button>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => {
                  if (previewFile) void sendImageMessage(previewFile, previewCaption);
                }}
              >
                {busy ? "Gönderiliyor…" : "Gönder"}
              </button>
            </div>
          </div>
        </div>
      </div>
    ) : null}

    {/* ── Fullscreen lightbox ────────────────────────────────────── */}
    {lightboxUrl ? (
      <div
        className="dm-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="Tam ekran görsel"
        onClick={() => setLightboxUrl(null)}
        onKeyDown={(e) => { if (e.key === "Escape") setLightboxUrl(null); }}
        tabIndex={0}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lightboxUrl} alt="Tam ekran görsel" className="dm-lightbox__img" onClick={(e) => e.stopPropagation()} />
        <button className="dm-lightbox__close" type="button" onClick={() => setLightboxUrl(null)} aria-label="Kapat">
          ✕
        </button>
      </div>
    ) : null}
  </>
  );
}

