import { createAdminSupabaseClient } from "@/lib/admin/client";

export async function writeAuditLog(entry: {
  adminId: string;
  adminUsername: string;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  details?: Record<string, unknown>;
}) {
  const adminClient = createAdminSupabaseClient();
  if (!adminClient) return;

  await adminClient.from("admin_audit_log").insert({
    admin_id: entry.adminId,
    admin_username: entry.adminUsername,
    action: entry.action,
    target_type: entry.targetType ?? null,
    target_id: entry.targetId ?? null,
    details: entry.details ?? {},
  });
}
