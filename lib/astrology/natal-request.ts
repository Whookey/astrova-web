import { findCity, type CityOption } from "./cities";

// Shared parsing for the two endpoints that accept birth data.
//
// Everything is recomputed server-side from these primitives. The browser also
// computes the chart — that is what makes the on-screen result instant — but the
// emailed chart and the stored order are built here, from validated input,
// because a client can post anything it likes.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{1,2}):(\d{2})$/;

const MONTHS_TR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

export type ParsedNatalRequest = {
  email: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  city: CityOption;
  hasBirthTime: boolean;
  /** "15 Haziran 1990, 14:30" — for email subjects and order records. */
  birthLabel: string;
  /** Original ISO strings, kept for the date/time columns on natal_orders. */
  birthDate: string;
  birthTime: string | null;
};

export type ParseResult =
  | { ok: true; value: ParsedNatalRequest }
  | { ok: false; message: string };

export function parseNatalRequest(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, message: "İstek okunamadı." };
  }

  const raw = body as Record<string, unknown>;

  const email = String(raw.email ?? "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return { ok: false, message: "Geçerli bir e-posta adresi gir." };
  }

  const birthDate = String(raw.birthDate ?? "").trim();
  const dateMatch = DATE_PATTERN.exec(birthDate);
  if (!dateMatch) {
    return { ok: false, message: "Doğum tarihini gir." };
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  // Reject dates the calendar itself rejects — 31 February parses fine against
  // the pattern above but is not a date. Round-tripping through Date is the
  // shortest correct check.
  const asDate = new Date(Date.UTC(year, month - 1, day));
  if (
    asDate.getUTCFullYear() !== year ||
    asDate.getUTCMonth() !== month - 1 ||
    asDate.getUTCDate() !== day
  ) {
    return { ok: false, message: "Geçerli bir doğum tarihi gir." };
  }

  // The planetary elements are fitted for 1800–2050; outside that the answer
  // silently degrades, so the range is enforced rather than clamped. The lower
  // bound is 1900 because nobody alive was born before it and it keeps obvious
  // typos ("0990") out.
  const currentYear = new Date().getUTCFullYear();
  if (year < 1900 || year > currentYear) {
    return { ok: false, message: `Doğum yılı 1900 ile ${currentYear} arasında olmalı.` };
  }

  const hasBirthTime = raw.hasBirthTime !== false;

  let hour = 12;
  let minute = 0;
  let birthTime: string | null = null;

  if (hasBirthTime) {
    const timeMatch = TIME_PATTERN.exec(String(raw.birthTime ?? "").trim());
    if (!timeMatch) {
      return { ok: false, message: "Doğum saatini gir veya bilmiyorum kutusunu işaretle." };
    }
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2]);
    if (hour > 23 || minute > 59) {
      return { ok: false, message: "Geçerli bir doğum saati gir." };
    }
    birthTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }

  // findCity falls back to the default rather than erroring: an unknown city
  // name means a stale or tampered client, and İstanbul is a better answer than
  // a 400 on the one field the visitor cannot mistype through a select.
  const city = findCity(String(raw.cityName ?? "").trim());

  const birthLabel =
    `${day} ${MONTHS_TR[month - 1]} ${year}` + (hasBirthTime ? `, ${birthTime}` : "");

  return {
    ok: true,
    value: {
      email,
      year,
      month,
      day,
      hour,
      minute,
      city,
      hasBirthTime,
      birthLabel,
      birthDate,
      birthTime,
    },
  };
}
