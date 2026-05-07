import { NextResponse } from "next/server";
import { getInboxConversations, getInboxUnreadTotal } from "@/lib/queries/messages";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? 40);
  const offset = Number(url.searchParams.get("offset") ?? 0);
  const [conversations, unreadTotal] = await Promise.all([
    getInboxConversations(limit, offset),
    getInboxUnreadTotal(),
  ]);
  return NextResponse.json({ conversations, unreadTotal });
}
