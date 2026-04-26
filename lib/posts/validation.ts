export const postPageSize = 10;

const postImageMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export type SanitizedPostInput = {
  body: string;
  hasImage: boolean;
};

export function sanitizePostBody(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[^\S\n]+$/gm, "")
    .replace(/[^\P{Cc}\n\t]+/gu, "")
    .trim();
}

export function validateAndSanitizePostInput(input: {
  body: string;
  hasImage: boolean;
}) {
  const body = sanitizePostBody(input.body ?? "");
  const hasImage = Boolean(input.hasImage);

  if (!hasImage && (body.length < 8 || body.length > 500)) {
    throw new Error("Görsel eklemediğinde gönderin 8 ile 500 karakter arasında olmalı.");
  }

  if (hasImage && body.length > 500) {
    throw new Error("Görselli gönderi açıklaması en fazla 500 karakter olabilir.");
  }

  if (!hasImage && body.length === 0) {
    throw new Error("Boş gönderi paylaşamazsın.");
  }

  return {
    body,
    hasImage,
  } satisfies SanitizedPostInput;
}

export function assertPostImageFile(file: File) {
  if (!postImageMimeTypes.has(file.type)) {
    throw new Error("Gönderi görseli JPG, PNG veya WebP olmalı.");
  }

  if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
    throw new Error("Gönderi görseli 8 MB'den küçük olmalı.");
  }
}

export function extractHashtags(body: string) {
  return Array.from(body.matchAll(/#([A-Za-z0-9_ğüşıöçĞÜŞİÖÇ]+)/g))
    .map((match) => match[1]?.trim().toLowerCase() ?? "")
    .filter((tag) => tag.length > 0)
    .slice(0, 24);
}
