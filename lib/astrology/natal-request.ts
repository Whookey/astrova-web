import { findCity, type CityOption } from "./cities";

// Shared parsing for the endpoints that accept birth data.
//
// Everything is recomputed server-side from these primitives. The browser also
// computes the chart — that is what makes the on-screen result instant — but the
// emailed chart and the stored order are built here, from validated input,
// because a client can post anything it likes.
//
// İlişki raporu ikinci bir kişi getirdi ve o kişinin e-postası yok. Bu yüzden
// doğum verisinin ayrıştırılması e-postadan ayrıldı: aynı kurallar, aynı hata
// mesajları, iki farklı alan adı takımı. Kuralların ikinci bir yere
// kopyalanması, ikisinin zamanla ayrışması demek olurdu — ve ayrıştığında
// hangisinin doğru olduğunu kimse bilmezdi.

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

export type ParsedBirth = {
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

export type ParsedNatalRequest = ParsedBirth & { email: string | null };

export type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string };

type FieldNames = {
  date: string;
  time: string;
  hasTime: string;
  city: string;
};

const OWN_FIELDS: FieldNames = {
  date: "birthDate",
  time: "birthTime",
  hasTime: "hasBirthTime",
  city: "cityName",
};

const PARTNER_FIELDS: FieldNames = {
  date: "partnerBirthDate",
  time: "partnerBirthTime",
  hasTime: "partnerHasBirthTime",
  city: "partnerCityName",
};

/**
 * Hata mesajlarının kime ait olduğunu söyleyen ekler.
 *
 * Doğum haritası formunda tek kişi var ve "Doğum tarihini gir." doğru cümle;
 * ilişki formunda iki tarih alanı var ve aynı cümle hangisinin eksik olduğunu
 * söylemiyor. Ekler boş geçildiğinde eski metinler harfi harfine korunuyor.
 */
type WhoLabels = {
  /** "ikinci kişinin " — iyelik gerektiren cümleler için. */
  possessive: string;
  /** "ikinci kişi için " — "geçerli bir ... gir" kalıbı için. */
  subject: string;
};

const SELF: WhoLabels = { possessive: "", subject: "" };
const PARTNER: WhoLabels = { possessive: "ikinci kişinin ", subject: "ikinci kişi için " };

/** Cümlenin ilk harfini büyütür; ek boşken metin eskisiyle birebir aynı kalır. */
function sentence(text: string) {
  return text.charAt(0).toLocaleUpperCase("tr") + text.slice(1);
}

function parseBirth(
  raw: Record<string, unknown>,
  fields: FieldNames,
  who: WhoLabels,
): ParseResult<ParsedBirth> {
  const birthDate = String(raw[fields.date] ?? "").trim();
  const dateMatch = DATE_PATTERN.exec(birthDate);
  if (!dateMatch) {
    return { ok: false, message: sentence(`${who.possessive}doğum tarihini gir.`) };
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
    return { ok: false, message: sentence(`${who.subject}geçerli bir doğum tarihi gir.`) };
  }

  // The planetary elements are fitted for 1800–2050; outside that the answer
  // silently degrades, so the range is enforced rather than clamped. The lower
  // bound is 1900 because nobody alive was born before it and it keeps obvious
  // typos ("0990") out.
  const currentYear = new Date().getUTCFullYear();
  if (year < 1900 || year > currentYear) {
    return {
      ok: false,
      message: sentence(
        `${who.possessive}doğum yılı 1900 ile ${currentYear} arasında olmalı.`,
      ),
    };
  }

  const hasBirthTime = raw[fields.hasTime] !== false;

  let hour = 12;
  let minute = 0;
  let birthTime: string | null = null;

  if (hasBirthTime) {
    const timeMatch = TIME_PATTERN.exec(String(raw[fields.time] ?? "").trim());
    if (!timeMatch) {
      return {
        ok: false,
        message: sentence(
          `${who.possessive}doğum saatini gir veya bilmiyorum kutusunu işaretle.`,
        ),
      };
    }
    hour = Number(timeMatch[1]);
    minute = Number(timeMatch[2]);
    if (hour > 23 || minute > 59) {
      return { ok: false, message: sentence(`${who.subject}geçerli bir doğum saati gir.`) };
    }
    birthTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }

  // findCity falls back to the default rather than erroring: an unknown city
  // name means a stale or tampered client, and İstanbul is a better answer than
  // a 400 on the one field the visitor cannot mistype through a select.
  const city = findCity(String(raw[fields.city] ?? "").trim());

  const birthLabel =
    `${day} ${MONTHS_TR[month - 1]} ${year}` + (hasBirthTime ? `, ${birthTime}` : "");

  return {
    ok: true,
    value: { year, month, day, hour, minute, city, hasBirthTime, birthLabel, birthDate, birthTime },
  };
}

export function parseNatalRequest(body: unknown): ParseResult<ParsedNatalRequest> {
  if (typeof body !== "object" || body === null) {
    return { ok: false, message: "İstek okunamadı." };
  }

  const raw = body as Record<string, unknown>;

  // E-posta artık isteğe bağlı.
  //
  // Alıcı adresini sağlayıcının ödeme sayfasında zaten yazıyor; aynı bilgiyi bir
  // de burada istemek, iki adresin birbirini tutması şartını doğuruyordu ve
  // tutmadığında sipariş haritayla eşleşmiyordu. Adres artık ödeme bildirimiyle
  // geliyor. Yazılmışsa yine de alınıyor: haritanın ücretsiz kopyasını isteyen
  // ziyaretçi için hâlâ tek kanal o.
  //
  // Yazılan ama bozuk olan adres sessizce atılmıyor — sessizce atmak, kopyasını
  // bekleyen kişiyi hiç gelmeyecek bir postayı beklemeye bırakıyor.
  const rawEmail = String(raw.email ?? "").trim().toLowerCase();
  let email: string | null = null;
  if (rawEmail.length > 0) {
    if (!EMAIL_PATTERN.test(rawEmail) || rawEmail.length > 254) {
      return { ok: false, message: "Geçerli bir e-posta adresi gir." };
    }
    email = rawEmail;
  }

  const birth = parseBirth(raw, OWN_FIELDS, SELF);
  if (!birth.ok) return birth;

  return { ok: true, value: { ...birth.value, email } };
}

/** İlişki raporundaki ikinci kişi. E-postası yok; her şeyi aynı kurallardan geçiyor. */
export function parsePartnerRequest(body: unknown): ParseResult<ParsedBirth> {
  if (typeof body !== "object" || body === null) {
    return { ok: false, message: "İstek okunamadı." };
  }
  return parseBirth(body as Record<string, unknown>, PARTNER_FIELDS, PARTNER);
}

export { EMAIL_PATTERN };
