import { redirect } from "next/navigation";
import { MessagesShell } from "@/components/messages/messages-shell";
import { getInboxConversations, getPendingMessageRequests, getViewerForMessaging } from "@/lib/queries/messages";

type PageProps = {
  searchParams: Promise<{ hedef?: string }>;
};

export default async function MessagesPage({ searchParams }: PageProps) {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!viewerId) redirect("/giris?next=/mesajlar");
  const targetUserId = ((await searchParams).hedef ?? "").trim();

  if (supabase && targetUserId && targetUserId !== viewerId) {
    const { data: conversationId } = await supabase.rpc("create_direct_conversation", {
      p_other_user_id: targetUserId,
    });
    if (conversationId) {
      redirect(`/mesajlar/${conversationId}`);
    }
  }

  const [conversations, requests] = await Promise.all([
    getInboxConversations(),
    getPendingMessageRequests(),
  ]);
  return (
    <MessagesShell
      initialConversations={conversations}
      initialRequests={requests}
      initialMessages={[]}
      initialOtherLastReadAt={null}
      viewerId={viewerId}
    />
  );
}
