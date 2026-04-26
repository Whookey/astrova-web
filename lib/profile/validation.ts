import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { getZodiacSignFromBirthDate } from "@/lib/supabase/auth";

export type SanitizedProfileInput = {
  username: string;
  displayName: string;
  bio: string;
  birthDate: string;
  zodiacSign: ZodiacSign;
};

export function sanitizeUsername(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_");
}

export function sanitizeDisplayName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function sanitizeBio(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function validateAndSanitizeProfileInput(input: {
  username: string;
  displayName: string;
  bio: string;
  birthDate: string;
}) {
  const username = sanitizeUsername(input.username);
  const displayName = sanitizeDisplayName(input.displayName);
  const bio = sanitizeBio(input.bio);
  const birthDate = String(input.birthDate ?? "").trim();

  if (!/^[a-z0-9_]{3,32}$/.test(username)) {
    throw new Error("Kullanıcı adı 3-32 karakter arasında olmalı ve yalnızca küçük harf, sayı veya alt çizgi içermeli.");
  }

  if (displayName.length < 2 || displayName.length > 64) {
    throw new Error("Görünen ad 2 ile 64 karakter arasında olmalı.");
  }

  if (bio.length > 140) {
    throw new Error("Biyografi en fazla 140 karakter olabilir.");
  }

  const parsedBirthDate = new Date(`${birthDate}T00:00:00.000Z`);
  if (
    !birthDate ||
    Number.isNaN(parsedBirthDate.getTime()) ||
    parsedBirthDate > new Date() ||
    parsedBirthDate.getUTCFullYear() < 1940
  ) {
    throw new Error("Doğum tarihi geçerli değil.");
  }

  const zodiacSign = getZodiacSignFromBirthDate(birthDate);
  if (!zodiacSigns.includes(zodiacSign)) {
    throw new Error("Burç bilgisi geçerli değil.");
  }

  return {
    username,
    displayName,
    bio,
    birthDate,
    zodiacSign,
  } satisfies SanitizedProfileInput;
}

export function assertAvatarFile(file: File) {
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (!allowedTypes.has(file.type)) {
    throw new Error("Profil fotoğrafı JPG, PNG veya WebP olmalı.");
  }

  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Profil fotoğrafı 5 MB'den küçük olmalı.");
  }
}
