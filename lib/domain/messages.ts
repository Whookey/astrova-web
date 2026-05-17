export type InboxConversation = {
  conversation_id: string;
  updated_at: string;
  other_user_id: string;
  other_username: string;
  other_display_name: string;
  other_zodiac_sign: string;
  other_avatar_url: string | null;
  other_last_seen_at: string | null;
  last_message: string;
  last_message_at: string | null;
  unread_count: number;
  request_status: "pending" | "accepted" | "deleted" | null;
  requested_by: string | null;
  can_send: boolean;
};

// Compact preview of the parent message a reply points at. We keep the parent
// inlined (instead of asking the client to look it up in the local cache) so
// replies still render correctly when the parent has scrolled out of the
// loaded window or lives on a paginated older page. Body is truncated
// server-side to keep the payload tight.
export type ReplyPreview = {
  id: string;
  sender_id: string;
  sender_username: string;
  body: string;
  message_type: string;
};

export type DMMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  message_type: string;
  post_id: string | null;
  storage_path?: string | null;
  media_mime_type?: string | null;
  media_url?: string | null;
  client_message_id: string | null;
  created_at: string;
  reply_to_id?: string | null;
  reply_to?: ReplyPreview | null;
  sender: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
  delivery: {
    recipient_id: string;
    delivered_at: string | null;
    read_at: string | null;
  } | null;
  client_status?: "sending" | "sent" | "delivered" | "seen" | "failed";
  error_message?: string | null;
  is_optimistic?: boolean;
};

export type MessageRequest = {
  id: string;
  conversation_id: string;
  requester_id: string;
  recipient_id: string;
  status: "pending" | "accepted" | "deleted";
  created_at: string;
  requester: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    last_seen_at: string | null;
  } | null;
  latest_message: string | null;
  latest_message_at: string | null;
};

export type MessagingCapabilities = {
  requestsEnabled: boolean;
  receiptsEnabled: boolean;
};
