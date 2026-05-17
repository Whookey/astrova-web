import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { getInboxUnreadTotal } from "@/lib/queries/messages";

export async function MessagesLink() {
  const unread = await getInboxUnreadTotal();
  return (
    <Link className="header-icon-button" href="/mesajlar" aria-label="Mesajlar">
      <MessageCircle size={18} strokeWidth={2} />
      {unread > 0 ? <span className="header-icon-dot" /> : null}
    </Link>
  );
}

