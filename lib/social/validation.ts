export const commentPageSize = 20;

export function sanitizeCommentBody(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[^\S\n]+$/gm, "")
    .replace(/[^\P{Cc}\n\t]+/gu, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function validateAndSanitizeCommentBody(value: string) {
  const body = sanitizeCommentBody(value);

  if (body.length < 2 || body.length > 180) {
    throw new Error("Yorum 2 ile 180 karakter arasında olmalı.");
  }

  return body;
}
