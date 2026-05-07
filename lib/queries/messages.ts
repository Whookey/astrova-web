import type { DMMessage, InboxConversation, MessageRequest } from "@/lib/domain/messages";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function getViewerForMessaging() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { supabase: null, viewerId: null as string | null };
  const { data } = await supabase.auth.getUser();
  return { supabase, viewerId: data.user?.id ?? null };
}

export async function getInboxConversations(limit = 40, offset = 0): Promise<InboxConversation[]> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return [];
  const { data } = await supabase.rpc("list_conversations_with_unread", {
    p_limit: limit,
    p_offset: offset,
  });
  if (!Array.isArray(data) || data.length === 0) return [];
  const ids = data.map((row) => String(row.other_user_id)).filter(Boolean);
  const { data: profiles } = await supabase.from("profiles").select("id,avatar_url,star_level").in("id", ids);
  const byId = new Map((profiles ?? []).map((p) => [String(p.id), p]));
  const conversationIds = data.map((row) => String(row.conversation_id)).filter(Boolean);
  const { data: pendingRequests } = conversationIds.length
    ? await supabase
        .from("message_requests")
        .select("conversation_id,requester_id,recipient_id,status")
        .in("conversation_id", conversationIds)
        .eq("status", "pending")
    : { data: [] as Array<{ conversation_id: string; requester_id: string; recipient_id: string; status: string }> };

  const blockedConversationIds = new Set(
    (pendingRequests ?? [])
      .filter((item) => String(item.recipient_id) === viewerId && String(item.requester_id) !== viewerId)
      .map((item) => String(item.conversation_id)),
  );

  return data
    .filter((row) => !blockedConversationIds.has(String(row.conversation_id)))
    .map((row) => {
    const otherId = String(row.other_user_id ?? "");
    const profile = byId.get(otherId);
    return {
      conversation_id: String(row.conversation_id),
      updated_at: String(row.updated_at),
      other_user_id: otherId,
      other_username: String(row.other_username ?? "kullanici"),
      other_display_name: String(row.other_display_name ?? "Kullanıcı"),
      other_zodiac_sign: String(row.other_zodiac_sign ?? "leo"),
      other_avatar_url: profile?.avatar_url ?? null,
      other_star_level: Number(profile?.star_level ?? 1),
      last_message: String(row.last_message ?? ""),
      last_message_at: row.last_message_at ? String(row.last_message_at) : null,
      unread_count: Number(row.unread_count ?? 0),
    } satisfies InboxConversation;
    });
}

export async function getConversationMessages(
  conversationId: string,
  limit = 40,
  before?: string,
): Promise<DMMessage[]> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return [];

  let query = supabase
    .from("messages")
    .select(
      "id,conversation_id,sender_id,body,message_type,post_id,storage_path,media_mime_type,client_message_id,created_at,sender:profiles!messages_sender_id_fkey(id,username,display_name,avatar_url)",
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (before) query = query.lt("created_at", before);

  const { data } = await query;
  const rows = data ?? [];

  const paths = rows
    .map((row) => String(row.storage_path ?? ""))
    .filter((value) => value.length > 0);
  const mediaUrlByPath = new Map<string, string | null>();
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage.from("message-media").createSignedUrls(paths, 60 * 60);
    (signed ?? []).forEach((item) => {
      mediaUrlByPath.set(String(item.path), item.signedUrl ?? null);
    });
  }

  return rows
    .map((row) => {
      const senderRaw = Array.isArray(row.sender) ? row.sender[0] : row.sender;
      const storagePath = row.storage_path ? String(row.storage_path) : null;
      return {
        id: String(row.id),
        conversation_id: String(row.conversation_id),
        sender_id: String(row.sender_id),
        body: String(row.body ?? ""),
        message_type: String(row.message_type ?? "text"),
        post_id: row.post_id ? String(row.post_id) : null,
        storage_path: storagePath,
        media_mime_type: row.media_mime_type ? String(row.media_mime_type) : null,
        media_url: storagePath ? mediaUrlByPath.get(storagePath) ?? null : null,
        client_message_id: row.client_message_id ? String(row.client_message_id) : null,
        created_at: String(row.created_at),
        sender: senderRaw
          ? {
              id: String(senderRaw.id),
              username: String(senderRaw.username ?? "kullanici"),
              display_name: String(senderRaw.display_name ?? "Kullanıcı"),
              avatar_url: senderRaw.avatar_url ? String(senderRaw.avatar_url) : null,
            }
          : null,
      } satisfies DMMessage;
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
  const { data } = await supabase
    .from("conversation_participants")
    .select("last_read_at")
    .eq("conversation_id", conversationId)
    .neq("user_id", viewerId)
    .limit(1)
    .maybeSingle();
  return (data?.last_read_at as string | null | undefined) ?? null;
}

export async function getPendingMessageRequests(limit = 20): Promise<MessageRequest[]> {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!supabase || !viewerId) return [];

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
    supabase
      .from("profiles")
      .select("id,username,display_name,avatar_url")
      .in("id", requesterIds),
    supabase
      .from("messages")
      .select("conversation_id,body,created_at")
      .in("conversation_id", conversationIds)
      .order("created_at", { ascending: false }),
  ]);

  const profileById = new Map((requesterProfiles ?? []).map((profile) => [String(profile.id), profile]));
  const latestByConversation = new Map<string, string>();
  for (const message of latestMessages ?? []) {
    const conversationId = String(message.conversation_id ?? "");
    if (!conversationId || latestByConversation.has(conversationId)) continue;
    latestByConversation.set(conversationId, String(message.body ?? ""));
  }

  return data.map((row) => {
    const requester = profileById.get(String(row.requester_id));
    return {
      id: String(row.id),
      conversation_id: String(row.conversation_id),
      requester_id: String(row.requester_id),
      recipient_id: String(row.recipient_id),
      status: "pending",
      created_at: String(row.created_at),
      requester: requester
        ? {
            id: String(requester.id),
            username: String(requester.username ?? "kullanici"),
            display_name: String(requester.display_name ?? "Kullanici"),
            avatar_url: requester.avatar_url ? String(requester.avatar_url) : null,
          }
        : null,
      latest_message: latestByConversation.get(String(row.conversation_id)) ?? null,
    } satisfies MessageRequest;
  });
}
