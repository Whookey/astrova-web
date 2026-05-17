const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidRegex.test(value);
}

const reportReasons = ["spam", "harassment", "impersonation", "abuse", "other"] as const;

export type ReportReason = (typeof reportReasons)[number];

export function isReportReason(value: string): value is ReportReason {
  return reportReasons.includes(value as ReportReason);
}

export function sanitizeReportDetails(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[^\S\n]+$/gm, "")
    .replace(/[^\P{Cc}\n\t]+/gu, "")
    .trim();
}

export function validateReportInput(input: {
  targetType: string;
  targetId: string;
  reason: string;
  details?: string;
}) {
  const targetType = String(input.targetType ?? "").trim();
  const targetId = String(input.targetId ?? "").trim();
  const reason = String(input.reason ?? "").trim().toLowerCase();
  const details = sanitizeReportDetails(String(input.details ?? ""));

  if (!["post", "comment", "profile"].includes(targetType)) {
    throw new Error("Şikayet hedefi geçersiz.");
  }

  if (!targetId) {
    throw new Error("Şikayet edilecek içerik bulunamadı.");
  }

  if (!isReportReason(reason)) {
    throw new Error("Şikayet nedeni geçersiz.");
  }

  if (details.length > 500) {
    throw new Error("Açıklama en fazla 500 karakter olabilir.");
  }

  return {
    targetType,
    targetId,
    reason,
    details,
  };
}
