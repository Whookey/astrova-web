import { apiFailure, apiSuccess } from "@/lib/api/response";
import { verifyAdminApiAccess } from "@/lib/admin/guards";
import { writeAuditLog } from "@/lib/admin/audit";
import { planDay } from "@/lib/social/planner";
import {
  enqueuePosts,
  listRecentPosts,
  setPostStatus,
  updatePostBody,
} from "@/lib/social/queue";
import { socialAutoApprove } from "@/lib/config/env";
import { getDateKey } from "@/lib/time/date-key";
import type { SocialStatus } from "@/lib/social/types";

const mutableStatuses: SocialStatus[] = ["draft", "approved", "skipped"];

export async function GET() {
  const admin = await verifyAdminApiAccess("admin");
  if (!admin) return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);

  const posts = await listRecentPosts(80);
  return apiSuccess({ posts });
}

// Approve / skip / re-draft a queued post, edit its copy, or generate a day's
// plan on demand from the panel.
export async function POST(request: Request) {
  const admin = await verifyAdminApiAccess("admin");
  if (!admin) return apiFailure("UNAUTHORIZED", "Yetkisiz erişim.", 401);

  const body = (await request.json().catch(() => null)) as {
    action?: string;
    id?: string;
    status?: string;
    text?: string;
    date?: string;
  } | null;

  const action = body?.action ?? "";

  try {
    if (action === "set-status") {
      const id = String(body?.id ?? "");
      const status = String(body?.status ?? "") as SocialStatus;
      if (!id || !mutableStatuses.includes(status)) {
        return apiFailure("INVALID_INPUT", "Geçersiz istek.", 400);
      }

      await setPostStatus(id, status);
      await writeAuditLog({
        adminId: admin.userId,
        adminUsername: admin.userId.slice(0, 8),
        action: `social_${status}`,
        targetType: "social_post",
        targetId: id,
      });
      return apiSuccess({ id, status });
    }

    if (action === "edit") {
      const id = String(body?.id ?? "");
      const text = String(body?.text ?? "").trim();
      if (!id || text.length === 0 || text.length > 4000) {
        return apiFailure("INVALID_INPUT", "Metin boş veya çok uzun.", 400);
      }

      await updatePostBody(id, text);
      await writeAuditLog({
        adminId: admin.userId,
        adminUsername: admin.userId.slice(0, 8),
        action: "social_edit",
        targetType: "social_post",
        targetId: id,
      });
      return apiSuccess({ id });
    }

    if (action === "plan") {
      const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(body?.date ?? "")
        ? (body?.date as string)
        : getDateKey();

      const planned = planDay(dateKey);
      const { inserted, skipped } = await enqueuePosts(
        planned,
        socialAutoApprove ? "approved" : "draft",
      );

      await writeAuditLog({
        adminId: admin.userId,
        adminUsername: admin.userId.slice(0, 8),
        action: "social_plan",
        targetType: "social_day",
        targetId: dateKey,
        details: { planned: planned.length, inserted },
      });

      return apiSuccess({ dateKey, planned: planned.length, inserted, skipped });
    }

    return apiFailure("INVALID_ACTION", "Geçersiz eylem.", 400);
  } catch (error) {
    console.error("admin social action failed", {
      scope: "api_admin_social",
      action,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return apiFailure("ACTION_FAILED", "İşlem başarısız.", 500);
  }
}
