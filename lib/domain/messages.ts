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
