import { cache } from "react";
import type { DMMessage, InboxConversation, MessageRequest, MessagingCapabilities } from "@/lib/domain/messages";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type RecordRow = Record<string, unknown>;
type RequestStatus = "pending" | "accepted" | "deleted";
type ConversationDetailsRow = RecordRow & { other_last_read_at?: string | null };

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function toNullableString(value: unknown) {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function isMissingRelationError(error: { message?: string | null; code?: string | null } | null | undefined) {
  if (!error) return false;
  const message = String(error.message ?? "").toLowerCase();
  return (
    error.code === "PGRST205" ||
    message.includes("schema cache") ||
    message.includes("does not exist") ||
    message.includes("could not find the table") ||
    message.includes("could not find the function")
  );
}

function mapConversation(
  row: RecordRow,
  profileById: Map<string, RecordRow>,
  requestByConversationId: Map<string, { status: RequestStatus; requester_id: string; recipient_id: string }>,
  viewerId: string,
): InboxConversation {
  const conversationId = asString(row.conversation_id || row.id);
  const otherId = asString(row.other_user_id);
  const profile = profileById.get(otherId);
  const request = requestByConversationId.get(conversationId);

  return {
    conversation_id: conversationId,
    updated_at: asString(row.updated_at),
    other_user_id: otherId,
    other_username: asString(row.other_username, asString(profile?.username, "kullanici")),
    other_display_name: asString(row.other_display_name, asString(profile?.display_name, "Kullanıcı")),
    other_zodiac_sign: asString(row.other_zodiac_sign, asString(profile?.zodiac_sign, "leo")),
    other_avatar_url: toNullableString(row.other_avatar_url ?? profile?.avatar_url),
    other_last_seen_at: toNullableString(row.other_last_seen_at ?? profile?.last_seen_at),
    last_message: asString(row.last_message),
    last_message_at: toNullableString(row.last_message_at),
    unread_count: Number(row.unread_count ?? 0),
    request_status: request?.status ?? null,
    requested_by: request?.requester_id ?? null,
    can_send: !(request?.status === "pending" && request.recipient_id === viewerId),
  };
}

// Truncate reply previews to keep wire size sane even if the parent body is
// very long. The full body is still in messages if the user clicks through.
const REPLY_PREVIEW_MAX = 160;

function mapMessageRecord(row: RecordRow): DMMessage {
  const replyToId = toNullableString(row.reply_to_id);
  // The reply_to columns are flattened onto the row by attachReplyPreviews
  // below — we then bundle them into a ReplyPreview here. If the parent
  // wasn't loadable (deleted, RLS denied), reply_to stays null but
  // reply_to_id remains so the bubble can still render a "deleted message"
  // placeholder.
  const replyToBody = toNullableString(row.reply_to_body);
  const replyTo = replyToId && replyToBody !== null
    ? {
        id: replyToId,
        sender_id: asString(row.reply_to_sender_id),
        sender_username: asString(row.reply_to_sender_username, "kullanici"),
        body: replyToBody.length > REPLY_PREVIEW_MAX
          ? `${replyToBody.slice(0, REPLY_PREVIEW_MAX)}…`
          : replyToBody,
        message_type: asString(row.reply_to_message_type, "text"),
      }
    : null;

  return {
    id: asString(row.id),
    conversation_id: asString(row.conversation_id),
    sender_id: asString(row.sender_id),
    body: asString(row.body),
    message_type: asString(row.message_type, "text"),
    post_id: toNullableString(row.post_id),
    storage_path: toNullableString(row.storage_path),
    media_mime_type: toNullableString(row.media_mime_type),
    media_url: toNullableString(row.media_url),
    client_message_id: toNullableString(row.client_message_id),
    created_at: asString(row.created_at),
    reply_to_id: replyToId,
    reply_to: replyTo,
    sender: row.sender_id
      ? {
          id: asString(row.sender_profile_id ?? row.sender_id),
          username: asString(row.sender_username, "kullanici"),
          display_name: asString(row.sender_display_name, "Kullanıcı"),
          avatar_url: toNullableString(row.sender_avatar_url),
        }
      : null,
    delivery: row.delivery_recipient_id
      ? {
          recipient_id: asString(row.delivery_recipient_id),
          delivered_at: toNullableString(row.delivery_delivered_at),
          read_at: toNullableString(row.delivery_read_at),
        }
      : null,
  } satisfies DMMessage;
}

// Given a set of rows, fetch the reply parents in one batched query and flatten
// reply_to_* fields onto each row. Safe when the reply_to_id column doesn't
// exist yet (migration not applied) — we detect the missing-column error and
// return rows untouched so the page still renders.
async function attachReplyPreviews(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  rows: RecordRow[],
): Promise<RecordRow[]> {
  const parentIds = Array.from(
    new Set(
      rows
        .map((row) => toNullableString(row.reply_to_id))
        .filter((value): value is string => Boolean(value)),
    ),
  );
  if (parentIds.length === 0) return rows;

  const { data, error } = await supabase
    .from("messages")
    .select("id,sender_id,body,message_type,sender:profiles!messages_sender_id_fkey(username)")
    .in("id", parentIds);

  if (error) {
    // reply_to_id column not present yet (migration pending) or join failed —
    // fall through without preview data. The bubble will show no quote, which
    // is the correct degraded behavior.
    return rows;
  }

  const parentById = new Map<string, RecordRow>();
  for (const parent of (data ?? []) as RecordRow[]) {
    parentById.set(String(parent.id), parent);
  }

  return rows.map((row) => {
    const replyToId = toNullableString(row.reply_to_id);
    if (!replyToId) return row;
    const parent = parentById.get(replyToId);
    if (!parent) return row;
    const senderRaw = Array.isArray(parent.sender) ? parent.sender[0] : parent.sender;
    return {
      ...row,
      reply_to_body: asString(parent.body),
      reply_to_sender_id: asString(parent.sender_id),
      reply_to_sender_username: asString((senderRaw as RecordRow | undefined)?.username, "kullanici"),
      reply_to_message_type: asString(parent.message_type, "text"),
    };
  });
}

async function detectMessagingCapabilities(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
): Promise<MessagingCapabilities> {
  const [requestsProbe, receiptsProbe] = await Promise.all([
    supabase.from("message_requests").select("id", { head: true, count: "exact" }).limit(1),
    supabase.from("message_receipts").select("message_id", { head: true, count: "exact" }).limit(1),
  ]);

  return {
    requestsEnabled: !isMissingRelationError(requestsProbe.error),
    receiptsEnabled: !isMissingRelationError(receiptsProbe.error),
  };
}

// cache() ensures the 2 DB probes above run at most once per request, even if
// getConversationById / getConversationMessages / getOtherParticipantLastReadAt
// all call this internally on the same page load.
const getCachedMessagingCapabilities = cache(async (): Promise<MessagingCapabilities> => {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { requestsEnabled: false, receiptsEnabled: false };
  return detectMessagingCapabilities(supabase);
});

export async function getViewerForMessaging() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, viewerId: null as string | null };
  const { data } = await supabase.auth.getUser();
  return { supabase, viewerId: data.user?.id ?? null };
}

export async function getMessagingCapabilities(): Promise<MessagingCapabilities> {
  const { viewerId } = await getViewerForMessaging();
  if (!viewerId) return { requestsEnabled: false, receiptsEnabled: false };
  return getCachedMessagingCapabilities();
}

async function getProfileMap(supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>, ids: string[]) {
  const uniqueIds = Array.from(new Set(ids)).filter(Boolean);
  if (uniqueIds.length === 0) return new Map<string, RecordRow>();

  const { data } = await supabase
    .from("profiles")
    .select("id,username,display_name,avatar_url,zodiac_sign,last_seen_at")
    .in("id", uniqueIds);

  return new Map((data ?? []).map((profile) => [String(profile.id), profile as RecordRow]));
}

async function getPendingRequestMap(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  conversationIds: string[],
  requestsEnabled = true,
) {
  const uniqueIds = Array.from(new Set(conversationIds)).filter(Boolean);
  if (!requestsEnabled || uniqueIds.length === 0) {
    return new Map<string, { status: RequestStatus; requester_id: string; recipient_id: string }>();
  }

  const { data, error } = await supabase
    .from("message_requests")
    .select("conversation_id,requester_id,recipient_id,status")
    .in("conversation_id", uniqueIds)
    .in("status", ["pending", "accepted"]);

  if (isMissingRelationError(error)) {
    return new Map<string, { status: RequestStatus; requester_id: string; recipient_id: string }>();
  }

  return new Map(
    (data ?? []).map((item) => [
      String(item.conversation_id),
      {
        status: String(item.status) as RequestStatus,
        requester_id: String(item.requester_id),
        recipient_id: String(item.recipient_id),
      },
    ]),
  );
}

async function getConversationDetailsRecord(
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  viewerId: string,
  conversationId: string,
  capabilities: MessagingCapabilities,
): Promise<ConversationDetailsRow | null> {
  const rpcResult = await supabase.rpc("get_conversation_details_secure", {
    p_conversation_id: conversationId,
  });
  const rpcRow = Array.isArray(rpcResult.data) ? rpcResult.data[0] : rpcResult.data;
  if (!rpcResult.error && rpcRow) {
    return rpcRow as ConversationDetailsRow;
  }

  const [{ data: conversation }, { data: participants }] = await Promise.all([
    supabase.from("conversations").select("id,updated_at").eq("id", conversationId).limit(1).maybeSingle(),
    supabase.from("conversation_participants").select("user_id,last_read_at").eq("conversation_id", conversationId),
  ]);

  if (!conversation || !Array.isArray(participants) || participants.length < 2) {
    return null;
  }

  const otherParticipant = participants.find((item) => String(item.user_id) !== viewerId);
  const selfParticipant = participants.find((item) => String(item.user_id) === viewerId);
  if (!otherParticipant || !selfParticipant) return null;

  const otherUserId = String(otherParticipant.user_id);
  const [profileById, requestByConversationId, lastMessageResult, unreadResult] = await Promise.all([
    getProfileMap(supabase, [otherUserId]),
    getPendingRequestMap(supabase, [conversationId], capabilities.requestsEnabled),
    supabase
      .from("messages")
      .select("body,created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", conversationId)
      .neq("sender_id", viewerId)
      .gt("created_at", selfParticipant.last_read_at ?? new Date(0).toISOString()),
  ]);

  return {
    conversation_id: String(conversation.id),
    updated_at: String(conversation.updated_at),
    other_user_id: otherUserId,
    other_username: asString(profileById.get(otherUserId)?.username, "kullanici"),
    other_display_name: asString(profileById.get(otherUserId)?.display_name, "Kullanıcı"),
    other_zodiac_sign: asString(profileById.get(otherUserId)?.zodiac_sign, "leo"),
    other_avatar_url: toNullableString(profileById.get(otherUserId)?.avatar_url),
    other_last_seen_at: toNullableString(profileById.get(otherUserId)?.last_seen_at),
    last_message: asString(lastMessageResult.data?.body),
    last_message_at: toNullableString(lastMessageResult.data?.created_at),
    unread_count: unreadResult.count ?? 0,
    other_last_read_at: toNullableString(otherParticipant.last_read_at),
    request_status: requestByConversationId.get(conversationId)?.status ?? null,
    requested_by: requestByConversationId.get(conversationId)?.requester_id ?? null,
  };
}

export async function getInboxConversations(limit = 40, offset = 0): Promise<InboxConversation[]> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return [];

  const [capabilities, conversationResult] = await Promise.all([
    getCachedMessagingCapabilities(),
    supabase.rpc("list_conversations_with_unread", {
      p_limit: limit,
      p_offset: offset,
    }),
  ]);

  const data = Array.isArray(conversationResult.data) ? conversationResult.data : [];
  if (data.length === 0) return [];

  const ids = data.map((row) => String(row.other_user_id)).filter(Boolean);
  const conversationIds = data.map((row) => String(row.conversation_id)).filter(Boolean);
  const [profileById, requestByConversationId] = await Promise.all([
    getProfileMap(supabase, ids),
    getPendingRequestMap(supabase, conversationIds, capabilities.requestsEnabled),
  ]);

  return data
    .filter((row) => {
      const request = requestByConversationId.get(String(row.conversation_id));
      return !(request?.status === "pending" && request.recipient_id === viewerId);
    })
    .map((row) => mapConversation(row as RecordRow, profileById, requestByConversationId, viewerId));
}

export async function getConversationById(conversationId: string): Promise<InboxConversation | null> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId || !conversationId) return null;

  const capabilities = await getCachedMessagingCapabilities();
  const detail = await getConversationDetailsRecord(supabase, viewerId, conversationId, capabilities);
  if (!detail) return null;

  const otherUserId = asString(detail.other_user_id);
  const [profileById, requestByConversationId] = await Promise.all([
    getProfileMap(supabase, otherUserId ? [otherUserId] : []),
    getPendingRequestMap(supabase, [conversationId], capabilities.requestsEnabled),
  ]);

  return mapConversation(detail, profileById, requestByConversationId, viewerId);
}

export async function getConversationMessages(
  conversationId: string,
  limit = 40,
  before?: string,
): Promise<DMMessage[]> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return [];

  const capabilities = await getCachedMessagingCapabilities();
  const rpcResult = await supabase.rpc("get_conversation_messages_secure", {
    p_conversation_id: conversationId,
    p_limit: limit,
    p_before: before ?? null,
  });

  if (!rpcResult.error && Array.isArray(rpcResult.data)) {
    const rpcRows = await attachReplyPreviews(supabase, rpcResult.data as RecordRow[]);
    return rpcRows.map((row) => mapMessageRecord(row)).reverse();
  }

  let query = supabase
    .from("messages")
    .select(
      "id,conversation_id,sender_id,body,message_type,post_id,storage_path,media_mime_type,client_message_id,created_at,reply_to_id,sender:profiles!messages_sender_id_fkey(id,username,display_name,avatar_url)",
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (before) query = query.lt("created_at", before);

  let rows: RecordRow[] = [];
  const { data, error } = await query;
  if (error) {
    let fallbackQuery = supabase
      .from("messages")
      .select("id,conversation_id,sender_id,body,message_type,post_id,created_at,reply_to_id")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (before) fallbackQuery = fallbackQuery.lt("created_at", before);

    const { data: fallbackData, error: fallbackError } = await fallbackQuery;
    if (fallbackError) {
      console.error("getConversationMessages failed", {
        conversationId,
        error: fallbackError.message,
      });
      return [];
    }

    const senderIds = Array.from(
      new Set((fallbackData ?? []).map((row) => String(row.sender_id ?? "")).filter(Boolean)),
    );
    const { data: senderProfiles } = senderIds.length
      ? await supabase.from("profiles").select("id,username,display_name,avatar_url").in("id", senderIds)
      : { data: [] as Array<RecordRow> };
    const senderById = new Map((senderProfiles ?? []).map((profile) => [String(profile.id), profile]));

    rows = (fallbackData ?? []).map((row) => {
      const sender = senderById.get(String(row.sender_id ?? "")) as RecordRow | undefined;
      return {
        ...row,
        sender_profile_id: toNullableString(sender?.id) ?? toNullableString(row.sender_id),
        sender_username: asString(sender?.username, "kullanici"),
        sender_display_name: asString(sender?.display_name, "Kullanıcı"),
        sender_avatar_url: toNullableString(sender?.avatar_url),
        storage_path: null,
        media_mime_type: null,
        client_message_id: null,
        media_url: null,
      };
    });
  } else {
    rows = ((data ?? []) as RecordRow[]).map((row) => {
      const senderRaw = Array.isArray(row.sender) ? row.sender[0] : row.sender;
      return {
        ...row,
        sender_profile_id: asString((senderRaw as RecordRow | undefined)?.id, asString(row.sender_id)),
        sender_username: asString((senderRaw as RecordRow | undefined)?.username, "kullanici"),
        sender_display_name: asString((senderRaw as RecordRow | undefined)?.display_name, "Kullanıcı"),
        sender_avatar_url: toNullableString((senderRaw as RecordRow | undefined)?.avatar_url),
        media_url: null,
      };
    });
  }

  rows = await attachReplyPreviews(supabase, rows);

  const messageIds = rows.map((row) => asString(row.id)).filter(Boolean);
  const paths = rows.map((row) => asString(row.storage_path)).filter(Boolean);

  const [receiptResult, signedUrlsResult] = await Promise.all([
    capabilities.receiptsEnabled && messageIds.length
      ? supabase
          .from("message_receipts")
          .select("message_id,user_id,delivered_at,read_at")
          .in("message_id", messageIds)
      : Promise.resolve({ data: [] as Array<RecordRow> }),
    paths.length
      ? supabase.storage.from("message-media").createSignedUrls(paths, 60 * 60)
      : Promise.resolve({ data: [] as Array<{ path: string; signedUrl: string | null }> }),
  ]);

  const receiptByMessageId = new Map<string, { recipient_id: string; delivered_at: string | null; read_at: string | null }>();
  for (const row of receiptResult.data ?? []) {
    const messageId = asString(row.message_id);
    if (!messageId || receiptByMessageId.has(messageId)) continue;
    receiptByMessageId.set(messageId, {
      recipient_id: asString(row.user_id),
      delivered_at: toNullableString(row.delivered_at),
      read_at: toNullableString(row.read_at),
    });
  }

  const mediaUrlByPath = new Map<string, string | null>();
  for (const item of signedUrlsResult.data ?? []) {
    mediaUrlByPath.set(String(item.path), item.signedUrl ?? null);
  }

  return rows
    .map((row) => {
      const storagePath = toNullableString(row.storage_path);
      return mapMessageRecord({
        ...row,
        media_url: storagePath ? mediaUrlByPath.get(storagePath) ?? null : null,
        delivery_recipient_id: receiptByMessageId.get(asString(row.id))?.recipient_id ?? null,
        delivery_delivered_at: receiptByMessageId.get(asString(row.id))?.delivered_at ?? null,
        delivery_read_at: receiptByMessageId.get(asString(row.id))?.read_at ?? null,
      });
    })
    .reverse();
}

export async function getInboxUnreadTotal(): Promise<number> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return 0;
  const { data } = await supabase.rpc("inbox_unread_total");
  return Number(data ?? 0);
}

export async function getOtherParticipantLastReadAt(conversationId: string): Promise<string | null> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return null;

  const capabilities = await getCachedMessagingCapabilities();
  const detail = await getConversationDetailsRecord(supabase, viewerId, conversationId, capabilities);
  if (detail?.other_last_read_at) {
    return toNullableString(detail.other_last_read_at);
  }

  const { data } = await supabase
    .from("conversation_participants")
    .select("last_read_at")
    .eq("conversation_id", conversationId)
    .neq("user_id", viewerId)
    .limit(1)
    .maybeSingle();
  return toNullableString(data?.last_read_at);
}

export async function getPendingMessageRequests(limit = 20): Promise<MessageRequest[]> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return [];

  const capabilities = await getCachedMessagingCapabilities();
  if (!capabilities.requestsEnabled) return [];

  const { data, error } = await supabase
    .from("message_requests")
    .select("id,conversation_id,requester_id,recipient_id,status,created_at")
    .eq("recipient_id", viewerId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !Array.isArray(data) || data.length === 0) return [];

  const requesterIds = Array.from(new Set(data.map((item) => String(item.requester_id)).filter(Boolean)));
  const conversationIds = data.map((item) => String(item.conversation_id)).filter(Boolean);

  const [{ data: requesterProfiles }, { data: latestMessages }] = await Promise.all([
    supabase.from("profiles").select("id,username,display_name,avatar_url,last_seen_at").in("id", requesterIds),
    supabase
      .from("messages")
      .select("conversation_id,body,created_at")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: false }),
  ]);

  const profileById = new Map((requesterProfiles ?? []).map((profile) => [String(profile.id), profile as RecordRow]));
  const latestByConversation = new Map<string, { body: string | null; created_at: string | null }>();
  for (const message of latestMessages ?? []) {
    const messageConversationId = String(message.conversation_id ?? "");
    if (!messageConversationId || latestByConversation.has(messageConversationId)) continue;
    latestByConversation.set(messageConversationId, {
      body: toNullableString(message.body),
      created_at: toNullableString(message.created_at),
    });
  }

  return data.map((row) => {
    const requester = profileById.get(String(row.requester_id));
    const latest = latestByConversation.get(String(row.conversation_id));
    return {
      id: String(row.id),
      conversation_id: String(row.conversation_id),
      requester_id: String(row.requester_id),
      recipient_id: String(row.recipient_id),
      status: "pending",
      created_at: String(row.created_at),
      requester: requester
        ? {
            id: asString(requester.id),
            username: asString(requester.username, "kullanici"),
            display_name: asString(requester.display_name, "Kullanıcı"),
            avatar_url: toNullableString(requester.avatar_url),
            last_seen_at: toNullableString(requester.last_seen_at),
          }
        : null,
      latest_message: latest?.body ?? null,
      latest_message_at: latest?.created_at ?? null,
    } satisfies MessageRequest;
  });
}
