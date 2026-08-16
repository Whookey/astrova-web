import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagesShell } from "@/components/messages/messages-shell";
import {
  getInboxConversations,
  getMessagingCapabilities,
  getPendingMessageRequests,
  getViewerForMessaging,
} from "@/lib/queries/messages";
import { isUuid } from "@/lib/safety/validation";

type PageProps = {
  searchParams: Promise<{ hedef?: string }>;
};

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function MessagesPage({ searchParams }: PageProps) {
  const { supabase, viewerId } = await getViewerForMessaging();
  if (!viewerId) redirect("/giris?next=/mesajlar");
  const rawTarget = ((await searchParams).hedef ?? "").trim().toLowerCase();
  const targetUserId = isUuid(rawTarget) ? rawTarget : "";

  const capabilities = await getMessagingCapabilities();
  let initialSearchQuery = "";

  if (supabase && targetUserId && targetUserId !== viewerId) {
    const [{ data: existingConversationId }, { data: friendship }, { data: targetProfile }] = await Promise.all([
      supabase.rpc("find_conversation_between", { user_a: viewerId, user_b: targetUserId }),
      supabase
        .from("friendships")
        .select("id")
        .eq("status", "accepted")
        .or(`and(requester_id.eq.${viewerId},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${viewerId})`)
        .limit(1)
        .maybeSingle(),
      supabase.from("profiles").select("username").eq("id", targetUserId).limit(1).maybeSingle(),
    ]);

    if (existingConversationId) {
      redirect(`/mesajlar/${existingConversationId}`);
    }

    if (friendship?.id) {
      const { data: conversationId } = await supabase.rpc("create_direct_conversation", {
        p_other_user_id: targetUserId,
      });
      if (conversationId) {
        redirect(`/mesajlar/${conversationId}`);
      }
    }

    initialSearchQuery = String(targetProfile?.username ?? "");
  }

  const [conversations, requests] = await Promise.all([
    getInboxConversations(),
    capabilities.requestsEnabled ? getPendingMessageRequests() : Promise.resolve([]),
  ]);

  return (
    <MessagesShell
      initialConversations={conversations}
      initialActiveConversation={null}
      initialRequests={requests}
      initialMessages={[]}
      initialOtherLastReadAt={null}
      initialRequestsEnabled={capabilities.requestsEnabled}
      receiptsEnabled={capabilities.receiptsEnabled}
      initialSearchQuery={initialSearchQuery}
      viewerId={viewerId}
    />
  );
}
