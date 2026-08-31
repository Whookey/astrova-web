// Expo Push API istemcisi.
//
// Expo'nun gonderim ucu, Apple ve Google'a giden iki ayri protokolu tek bir
// HTTP cagrisinin arkasina koyuyor. Kendi APNs/FCM baglantimizi kurmak, iki
// sertifika dongusunu ve iki ayri hata dilini yonetmek demekti; uygulama zaten
// Expo ile kuruldugu ve jetonlar Expo formatinda geldigi icin bu ucu kullanmak
// tek tutarli secim.
//
// Kimlik dogrulama gerektirmiyor: jeton, kendisi sirdir. Bu yuzden jetonun
// hicbir yerde loglanmamasi gerekiyor -- eline gecen biri o cihaza bildirim
// gonderebiliyor.

const ENDPOINT = "https://exp.host/--/api/v2/push/send";

// Expo tek istekte en fazla 100 mesaj kabul ediyor.
const CHUNK = 100;

const TIMEOUT_MS = 10_000;

export type PushMessage = {
  to: string;
  title: string;
  body: string;
  /** Uygulama acildiginda nereye gidilecegi. */
  data?: Record<string, string>;
};

export type PushOutcome = {
  token: string;
  ok: boolean;
  /** Expo'nun verdigi hata anahtari — 'DeviceNotRegistered' gibi. */
  error?: string;
};

type ExpoTicket = {
  status?: string;
  message?: string;
  details?: { error?: string };
};

/** Expo jetonu bicimsel olarak gecerli mi. */
export function isExpoPushToken(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^Expo(nent)?PushToken\[[^\]]{1,200}\]$/.test(value.trim())
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Mesajlari gonderir ve her jeton icin sonucu dondurur.
 *
 * Tek bir mesajin reddedilmesi digerlerini durdurmuyor: Expo her mesaj icin
 * ayri bir "ticket" donduruyor ve sirasi girdi sirasiyla ayni. Bir parca
 * tamamen basarisiz olursa (ag hatasi, 5xx) o parcadaki jetonlarin hepsi
 * basarisiz isaretleniyor ama digerleri gonderilmeye devam ediyor -- bir
 * kisinin cihazi yuzunden herkesin bildirimi kaybolmuyor.
 */
export async function sendExpoPush(messages: PushMessage[]): Promise<PushOutcome[]> {
  const sonuc: PushOutcome[] = [];

  for (const parca of chunk(messages, CHUNK)) {
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
          "accept-encoding": "gzip, deflate",
        },
        body: JSON.stringify(parca),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!response.ok) {
        for (const mesaj of parca) {
          sonuc.push({ token: mesaj.to, ok: false, error: `http_${response.status}` });
        }
        continue;
      }

      const payload = (await response.json()) as { data?: ExpoTicket[] };
      const tickets = payload.data ?? [];

      parca.forEach((mesaj, index) => {
        const ticket = tickets[index];
        if (!ticket) {
          sonuc.push({ token: mesaj.to, ok: false, error: "ticket_yok" });
          return;
        }
        if (ticket.status === "ok") {
          sonuc.push({ token: mesaj.to, ok: true });
          return;
        }
        sonuc.push({
          token: mesaj.to,
          ok: false,
          error: ticket.details?.error ?? ticket.message ?? "bilinmeyen",
        });
      });
    } catch (error) {
      const ad = error instanceof Error ? error.name : "bilinmeyen";
      for (const mesaj of parca) {
        sonuc.push({ token: mesaj.to, ok: false, error: ad });
      }
    }
  }

  return sonuc;
}

/**
 * Jeton kalici olarak olu mu.
 *
 * Yalnizca bu durumda jeton devre disi birakiliyor. Gecici hatalarda
 * (zaman asimi, 5xx) jetonu kapatmak, bir Expo kesintisinde butun
 * kullanicilarin bildirimlerini kalici olarak kesmek demek olurdu.
 */
export function isDeadToken(error: string | undefined): boolean {
  return error === "DeviceNotRegistered" || error === "InvalidCredentials";
}
