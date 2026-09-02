import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { orderNotifyEmail, sellerEmail } from "@/lib/config/env";
import { escapeHtml, renderEmailDocument, sendEmail } from "@/lib/email/resend";

/**
 * "Ödendi ama teslim edilmedi" alarmı.
 *
 * Teslimat hattı kendi kendini onarıyor: süpürge beş dakikada bir dönüyor,
 * yazılmamış raporu yazıyor, gönderilememiş e-postayı tekrar deniyor. Bu dosya
 * o hattın *başaramadığı* durumu haber veriyor.
 *
 * Neden gerekli: `listOrdersAwaitingReport` ve `listOrdersAwaitingDelivery`
 * sorgularının ikisi de `report_attempts < MAX_ATTEMPTS` filtresi taşıyor. On
 * ikinci deneme de tuttuğunda satır iki sorgudan da düşüyor. Sipariş `paid`,
 * `delivered_at` boş, ve artık onu kimse aramıyor. Müşteri parasını ödemiş,
 * elinde bir şey yok, sistemin ise hiçbir yerinde alarm çalmıyor.
 *
 * Bu tarama bilerek süpürgenin *içinde* çalışıyor: ayrı bir zamanlanmış
 * fonksiyon, ayrı bir gizli anahtar, ayrı bir hata yüzeyi eklemeye değmez.
 * Bunun bir sınırı var ve saklanmıyor: süpürgenin kendisi hiç çalışmazsa bu
 * alarm da çalmaz. O katmanı içeriden izlemek zaten mümkün değil; onu dışarıdan
 * bakan Kokpit yakalıyor (bkz. app/api/durum/route.ts).
 */

/** Süpürgenin bir siparişi işlemesi için tanınan süre. */
const SIKISMA_ESIGI_DK = 20;

/** Süpürgedeki MAX_ATTEMPTS ile aynı; hakkın dolduğunu mesajda söyleyebilmek için. */
const MAX_ATTEMPTS = 12;

/** Tek bir e-postada anlatılacak en fazla sipariş. */
const EN_FAZLA_SIPARIS = 20;

type SikisanSiparis = {
  id: string;
  reference_code: string;
  product: string;
  status: string;
  report_attempts: number;
  report_generated_at: string | null;
  report_error: string | null;
  updated_at: string;
  created_at: string;
};

export type AlarmSonucu = {
  /** Bu turda sıkışmış bulunan sipariş sayısı. */
  bulunan: number;
  /** Uyarısı gönderilen sipariş sayısı. */
  uyarilan: number;
  /** Gönderilemediyse sebebi. */
  hata?: string;
};

/** Alarmın gideceği adres. Ayrı bir kutu tanımlanmadıysa satıcı adresine düşer. */
function alarmAdresi(): string {
  return orderNotifyEmail || sellerEmail;
}

/**
 * Sıkışmış siparişleri bulur, bir e-posta gönderir ve onları işaretler.
 *
 * Süpürgenin sonunda çağrılır. Hiçbir zaman istisna fırlatmaz: alarmın
 * kendisinin patlaması, asıl işi -- rapor teslimini -- durdurmamalı.
 */
export async function sikisanSiparisleriBildir(): Promise<AlarmSonucu> {
  const db = createAdminSupabaseClient();
  if (!db) return { bulunan: 0, uyarilan: 0, hata: "supabase yapılandırılmamış" };

  const adres = alarmAdresi();
  if (!adres) {
    // Yapılandırma eksik. Sessizce geçmek, alarmın var olduğunu sanıp
    // olmadığını fark etmemek demek -- en azından günlüğe düşsün.
    console.error("sipariş alarmı gönderilemiyor: hedef adres tanımsız", {
      scope: "lib_report_alarm",
      ipucu: "ORDER_NOTIFY_EMAIL veya SELLER_EMAIL tanımlayın",
    });
    return { bulunan: 0, uyarilan: 0, hata: "hedef adres tanımsız" };
  }

  const esik = new Date(Date.now() - SIKISMA_ESIGI_DK * 60_000).toISOString();

  const { data, error } = await db
    .from("natal_orders")
    .select(
      "id,reference_code,product,status,report_attempts,report_generated_at,report_error,updated_at,created_at",
    )
    .eq("status", "paid")
    .is("delivered_at", null)
    .is("alarm_sent_at", null)
    .lt("updated_at", esik)
    .order("created_at", { ascending: true })
    .limit(EN_FAZLA_SIPARIS);

  if (error) {
    console.error("sıkışan sipariş sorgusu başarısız", {
      scope: "lib_report_alarm",
      error: error.message,
    });
    return { bulunan: 0, uyarilan: 0, hata: error.message };
  }

  const siparisler = (data ?? []) as SikisanSiparis[];
  if (siparisler.length === 0) return { bulunan: 0, uyarilan: 0 };

  const { html, text, konu } = uyariyiYaz(siparisler);
  const gonderim = await sendEmail({ to: adres, subject: konu, html, text });

  if (!gonderim.ok) {
    // İşaretlemiyoruz: gönderilemeyen bir uyarı gönderilmiş sayılmamalı,
    // yoksa sipariş hem teslim edilmemiş hem de bir daha hiç haber verilmemiş
    // olur -- düzeltmeye çalıştığımız sessizliğin aynısı.
    console.error("sipariş alarmı gönderilemedi", {
      scope: "lib_report_alarm",
      reason: gonderim.reason,
      siparis: siparisler.length,
    });
    return { bulunan: siparisler.length, uyarilan: 0, hata: gonderim.reason };
  }

  const simdi = new Date().toISOString();
  const { error: isaretHatasi } = await db
    .from("natal_orders")
    .update({ alarm_sent_at: simdi })
    .in(
      "id",
      siparisler.map((s) => s.id),
    );

  if (isaretHatasi) {
    // Uyarı gitti ama işaret düşmedi: bir sonraki turda aynı e-posta tekrar
    // gelir. Rahatsız edici ama tehlikeli değil; tersi tehlikeli olurdu.
    console.error("alarm işareti yazılamadı", {
      scope: "lib_report_alarm",
      error: isaretHatasi.message,
    });
  }

  return { bulunan: siparisler.length, uyarilan: siparisler.length };
}

/** Kaç dakikadır beklediğini insan diliyle söyler. */
function bekleyenSure(iso: string): string {
  const dakika = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (dakika < 90) return `${dakika} dakikadır`;
  const saat = Math.round(dakika / 60);
  if (saat < 48) return `${saat} saattir`;
  return `${Math.round(saat / 24)} gündür`;
}

/** Siparişin hangi aşamada takıldığı — e-postanın en işe yarar satırı. */
function asama(s: SikisanSiparis): string {
  if (s.report_attempts >= MAX_ATTEMPTS) {
    return s.report_generated_at
      ? "rapor yazıldı, e-posta gönderilemedi — DENEME HAKKI DOLDU, otomatik tekrar YOK"
      : "rapor yazılamadı — DENEME HAKKI DOLDU, otomatik tekrar YOK";
  }
  return s.report_generated_at
    ? `rapor yazıldı, e-posta bekliyor (${s.report_attempts}/${MAX_ATTEMPTS} deneme)`
    : `rapor bekleniyor (${s.report_attempts}/${MAX_ATTEMPTS} deneme)`;
}

function uyariyiYaz(siparisler: SikisanSiparis[]) {
  const hakkiDolan = siparisler.filter((s) => s.report_attempts >= MAX_ATTEMPTS).length;
  const adet = siparisler.length;

  const konu =
    hakkiDolan > 0
      ? `⛔ Astrova: ${hakkiDolan} sipariş kalıcı olarak takıldı`
      : `⚠️ Astrova: ${adet} sipariş ${SIKISMA_ESIGI_DK} dakikadır teslim edilmedi`;

  const satirlar = siparisler.map((s) => ({
    kod: s.reference_code,
    urun: s.product === "synastry" ? "İlişki raporu" : "Doğum haritası",
    sure: bekleyenSure(s.created_at),
    asama: asama(s),
    hata: s.report_error ?? "",
  }));

  const text = [
    hakkiDolan > 0
      ? `${hakkiDolan} siparişin deneme hakkı doldu. Bunlar bir daha otomatik denenmeyecek.`
      : `${adet} sipariş ödendi ama hâlâ teslim edilmedi.`,
    "",
    ...satirlar.flatMap((r) => [
      `${r.kod} — ${r.urun}`,
      `  ${r.sure} bekliyor · ${r.asama}`,
      ...(r.hata ? [`  Son hata: ${r.hata}`] : []),
      "",
    ]),
    "Bu uyarı sipariş başına bir kez gönderilir.",
    "Astrova",
  ].join("\n");

  const contentHtml = `
          <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#cfc9e6;">
            ${
              hakkiDolan > 0
                ? `<strong style="color:#ff8f8f;">${hakkiDolan} siparişin deneme hakkı doldu.</strong> Bunlar bir daha otomatik denenmeyecek.`
                : `<strong>${adet} sipariş</strong> ödendi ama hâlâ teslim edilmedi.`
            }
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
            ${satirlar
              .map(
                (r) => `
            <tr>
              <td style="padding:12px 0;border-top:1px solid #2a2d48;">
                <p style="margin:0 0 4px;font-size:15px;color:#f5f2ff;">
                  <strong>${escapeHtml(r.kod)}</strong>
                  <span style="color:#8b86a6;"> · ${escapeHtml(r.urun)}</span>
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#cfc9e6;">
                  ${escapeHtml(r.sure)} bekliyor · ${escapeHtml(r.asama)}
                </p>
                ${
                  r.hata
                    ? `<p style="margin:4px 0 0;font-size:12px;line-height:1.5;color:#ff8f8f;">Son hata: ${escapeHtml(r.hata)}</p>`
                    : ""
                }
              </td>
            </tr>`,
              )
              .join("")}
          </table>`;

  const html = renderEmailDocument({
    heading: hakkiDolan > 0 ? "Sipariş kalıcı olarak takıldı" : "Teslim edilmemiş sipariş",
    previewText: konu,
    contentHtml,
    footnote: "Bu uyarı sipariş başına yalnızca bir kez gönderilir.",
  });

  return { html, text, konu };
}
