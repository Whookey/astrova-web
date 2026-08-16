import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagesShell } from "@/components/messages/messages-shell";
import {
  getConversationById,
  getConversationMessages,
  getInboxConversations,
  getMessagingCapabilities,
  getOtherParticipantLastReadAt,
  getPendingMessageRequests,
  getViewerForMessaging,
} from "@/lib/queries/messages";

type PageProps = { params: Promise<{ conversationId: string }> };

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function ConversationPage({ params }: PageProps) {
  const { conversationId } = await params;
  const { viewerId } = await getViewerForMessaging();
  if (!viewerId) redirect(`/giris?next=/mesajlar/${conversationId}`);

  const capabilities = await getMessagingCapabilities();
  const [conversations, activeConversation, messages, requests, otherLastReadAt] = await Promise.all([
    getInboxConversations(),
    getConversationById(conversationId),
    getConversationMessages(conversationId),
    capabilities.requestsEnabled ? getPendingMessageRequests() : Promise.resolve([]),
    getOtherParticipantLastReadAt(conversationId),
  ]);

  return (
    <MessagesShell
      initialConversations={conversations}
      initialActiveConversation={activeConversation}
      initialRequests={requests}
      initialMessages={messages}
      initialOtherLastReadAt={otherLastReadAt}
      initialRequestsEnabled={capabilities.requestsEnabled}
      receiptsEnabled={capabilities.receiptsEnabled}
      viewerId={viewerId}
      activeConversationId={conversationId}
    />
  );
}
