import { redirect } from "next/navigation";
import { MessagesShell } from "@/components/messages/messages-shell";
import {
  getConversationMessages,
  getInboxConversations,
  getOtherParticipantLastReadAt,
  getPendingMessageRequests,
  getViewerForMessaging,
} from "@/lib/queries/messages";

type PageProps = { params: Promise<{ conversationId: string }> };

export default async function ConversationPage({ params }: PageProps) {
  const { conversationId } = await params;
  const { viewerId } = await getViewerForMessaging();
  if (!viewerId) redirect(`/giris?next=/mesajlar/${conversationId}`);
  const [conversations, messages, requests, otherLastReadAt] = await Promise.all([
    getInboxConversations(),
    getConversationMessages(conversationId),
    getPendingMessageRequests(),
    getOtherParticipantLastReadAt(conversationId),
  ]);
  return (
    <MessagesShell
      initialConversations={conversations}
      initialRequests={requests}
      initialMessages={messages}
      initialOtherLastReadAt={otherLastReadAt}
      viewerId={viewerId}
      activeConversationId={conversationId}
    />
  );
}
