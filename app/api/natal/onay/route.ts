import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isMissingColumnError, isMissingTableError } from "@/lib/api/db-errors";
import { odemeSaglayici } from "@/lib/config/env";
import { claimPaidOrder } from "@/lib/orders/claim";
import { teslimOnayImzasiGecerli } from "@/lib/orders/teslim-onayi";
import { escapeHtml } from "@/lib/email/resend";

// Satıcının "bu ödeme geldi" dediği yer.
//
// iyzico'nun link yöntemi bize hiçbir bildirim göndermiyor (gerekçesi
// lib/config/env.ts içinde), yani teslimatı başlatacak imzalı bir olay yok.
// Olan tek şey satıcının gelen kutusuna düşen iyzico bildirimi; bu uç da onun
// karşılığı. Yönetim paneli kaldırıldığı için giriş ekranı yok: yetki, e-posta
// ile gelen bağlantının içindeki imzada.
//
// İki adım, ve ikincisi bilerek POST:
//
//   GET  — siparişi gösterir, hiçbir şeyi değiştirmez.
//   POST — teslimatı başlatır.
//
// Tek adımlık bir GET daha kısa olurdu ve yanlış olurdu. Kurumsal posta
// süzgeçleri ve bağlantı tarayıcıları gelen postadaki adresleri kendiliğinden
// açıyor; teslimat GET'e bağlı olsaydı, satıcı postayı görmeden önce bir
// tarayıcı robotu ödenmemiş siparişin raporunu yazdırabilirdi. Ödemesi
// yapılmamış bir siparişin ücretli raporunu göndermek, geri alınamayan türden
// bir hata.
//
// Teslimatın kendisi burada yazılmıyor: doğrulama biçimi ne olursa olsun,
// ödendi işaretlemesi, iki kez tıklamaya karşı koruma ve rapor tetiği tek
// yerde -- lib/orders/claim.ts.

// Sipariş durumu her açılışta yeniden okunmalı: önbelleğe alınmış bir onay
// ekranı, satıcıya çoktan teslim edilmiş bir siparişi hâlâ bekliyormuş gibi
// gösterirdi.
export const dynamic = "force-dynamic";

const URUN_ADI: Record<string, string> = {
  natal: "Doğum haritası analizi",
  synastry: "İlişki analizi",
};

type Siparis = {
  reference_code: string;
  status: string;
  email: string | null;
  amount: number | null;
  currency: string | null;
  created_at: string | null;
  // Sonradan gelen sütunlar: migration'ı çalışmamış bir veritabanında hiç
  // okunmuyorlar, o yüzden tipte de yoklukları mümkün.
  product?: string | null;
  buyer_name?: string | null;
};

/**
 * Satıcının göreceği tek sayfalık ekran.
 *
 * Site düzenini kullanmıyor: bu sayfa alıcıya hiç gösterilmiyor ve bir
 * `app/(public)` sayfası olsaydı yönlendirme ağacına, site haritasına ve
 * çerez/analitik katmanına da girerdi. Karşılığında biçimlendirme burada
 * elle yazılıyor -- kısa tutulmasının sebebi bu.
 */
function sayfa(baslik: string, govde: string, durum = 200): Response {
  const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${escapeHtml(baslik)} — Astrova</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; padding:32px 20px; background:#120f1f; color:#f5f2ff;
         font:15px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif; }
  main { max-width:520px; margin:0 auto; }
  h1 { font-size:20px; margin:0 0 18px; }
  table { width:100%; border-collapse:collapse; margin:0 0 22px; }
  td { padding:7px 10px; border-bottom:1px solid rgba(206,196,255,0.14); }
  td:first-child { color:#aea8c8; width:120px; }
  p { color:#cfc9e6; }
  .not { color:#8b86a6; font-size:13px; }
  button { padding:13px 24px; border:0; border-radius:999px; background:#8465ff;
           color:#fff; font-size:15px; font-weight:600; cursor:pointer; }
</style>
</head>
<body><main><h1>${escapeHtml(baslik)}</h1>${govde}</main></body>
</html>`;

  return new Response(html, {
    status: durum,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

function satirlar(siparis: Siparis): string {
  const tutar =
    siparis.amount === null
      ? "—"
      : `${siparis.amount} ${siparis.currency ?? ""}`.trim();

  const rows: Array<[string, string]> = [
    ["Referans", siparis.reference_code],
    ["Ürün", URUN_ADI[siparis.product ?? "natal"] ?? (siparis.product ?? "—")],
    ["Alıcı", siparis.buyer_name || "—"],
    ["E-posta", siparis.email || "— (ödeme sayfasında yazılmış olabilir)"],
    ["Tutar", tutar],
    ["Sipariş", siparis.created_at ? new Date(siparis.created_at).toLocaleString("tr-TR") : "—"],
    ["Durum", siparis.status],
  ];

  return `<table>${rows
    .map(
      ([ad, deger]) =>
        `<tr><td>${escapeHtml(ad)}</td><td>${escapeHtml(deger)}</td></tr>`,
    )
    .join("")}</table>`;
}

/**
 * İmzayı doğrular ve siparişi okur.
 *
 * İmza siparişten önce bakılıyor: geçersiz imzayla gelen birine "böyle bir
 * sipariş yok" ile "sipariş var ama yetkin yok" arasındaki farkı söylemek,
 * kod tahmin eden birine sipariş kodlarını tek tek doğrulatmak olurdu.
 */
async function siparisiCoz(
  request: Request,
): Promise<{ kod: string; siparis: Siparis } | Response> {
  const adres = new URL(request.url);
  const kod = (adres.searchParams.get("kod") ?? "").trim().toUpperCase();
  const imza = adres.searchParams.get("imza") ?? "";

  if (!teslimOnayImzasiGecerli(kod, imza)) {
    return sayfa(
      "Bağlantı geçersiz",
      `<p>Bu onay bağlantısı doğrulanamadı. Bağlantının tamamını kopyaladığından emin ol;
       bazı posta uygulamaları uzun adresleri satır sonunda kesiyor.</p>`,
      403,
    );
  }

  const db = createAdminSupabaseClient();
  if (!db) {
    return sayfa(
      "Veritabanına ulaşılamadı",
      `<p>Sipariş okunamadı. Birazdan tekrar dene.</p>`,
      503,
    );
  }

  const CEKIRDEK = "reference_code,status,email,amount,currency,created_at";

  let { data, error } = await db
    .from("natal_orders")
    .select(`${CEKIRDEK},product,buyer_name`)
    .eq("reference_code", kod)
    .maybeSingle();

  // `product` ve `buyer_name` sonradan gelen sütunlar. Migration'ı çalışmamış
  // bir veritabanında bu select hata veriyor ve `data` boş dönüyor -- yani
  // ekran, var olan bir siparişe "bulunamadı" diyor ve satıcı ödemesi alınmış
  // bir siparişi teslim edemiyor. İki alan da ekranı zenginleştiriyor, teslimatı
  // belirlemiyor: onlarsız okumak, siparişi hiç okumamaktan iyidir.
  if (error && isMissingColumnError(error)) {
    console.warn("elle onay: sipariş sütunları eksik, çekirdek alanlarla okunuyor", {
      scope: "api_natal_onay",
      hint: "20260822_natal_order_buyer.sql / 20260828_synastry_orders.sql çalıştırılmalı",
    });
    ({ data, error } = await db
      .from("natal_orders")
      .select(CEKIRDEK)
      .eq("reference_code", kod)
      .maybeSingle());
  }

  if (error && isMissingTableError(error)) {
    return sayfa("Sipariş tablosu yok", `<p>20260817_natal_orders.sql çalıştırılmalı.</p>`, 503);
  }

  if (!data) {
    return sayfa("Sipariş bulunamadı", `<p><code>${escapeHtml(kod)}</code> kayıtlarda yok.</p>`, 404);
  }

  return { kod, siparis: data as unknown as Siparis };
}

export async function GET(request: Request) {
  const cozum = await siparisiCoz(request);
  if (cozum instanceof Response) return cozum;

  const { siparis } = cozum;
  const adres = new URL(request.url);

  if (siparis.status !== "pending") {
    return sayfa(
      "Bu sipariş zaten işlendi",
      `${satirlar(siparis)}
       <p>Durumu <strong>${escapeHtml(siparis.status)}</strong>; teslimat zaten başlamış.
       Tekrar onaylamana gerek yok.</p>`,
    );
  }

  // Form aynı adrese gidiyor: imza sorgu dizesinde duruyor ve POST'ta da
  // yeniden doğrulanıyor. Gizli bir alanda taşınsaydı imza sayfa kaynağında
  // ikinci bir kopya bırakırdı, hiçbir şey kazandırmadan.
  return sayfa(
    "Ödeme geldi mi?",
    `${satirlar(siparis)}
     <p>${escapeHtml(odemeSaglayici)} panelinde ya da bildirim postanda bu tutarda bir
     tahsilat görüyorsan onayla. Onayladığın anda rapor yazılmaya başlar ve alıcının
     adresine gider — geri alınamaz.</p>
     <form method="POST" action="${escapeHtml(adres.pathname + adres.search)}">
       <button type="submit">Ödeme geldi — raporu gönder</button>
     </form>
     <p class="not">Ödemeyi göremiyorsan hiçbir şey yapma. Sipariş beklemede kalır ve
     alıcıya iki saat sonra kaldığı yerden devam bağlantısı gider.</p>`,
  );
}

export async function POST(request: Request) {
  const cozum = await siparisiCoz(request);
  if (cozum instanceof Response) return cozum;

  const { kod, siparis } = cozum;

  // Ödeme numarası siparişin kendisinden türetiliyor, rastgele değil.
  //
  // claim.ts aynı ödemenin iki kez işlenmesini bu numaraya bakarak eliyor;
  // her tıklamada yeni bir numara üretilseydi o eleme çalışmaz ve ikinci
  // tıklama yalnızca 'pending' kontrolüne kalırdı. iyzico'nun kendi işlem
  // numarası burada bilinmiyor -- bildirim gelmiyor, panelde duruyor.
  const sonuc = await claimPaidOrder({
    referenceCode: kod,
    email: siparis.email ?? "",
    paymentRef: `${odemeSaglayici}/${kod}`,
    product: siparis.product === "synastry" ? "synastry" : "natal",
    requestUrl: request.url,
    scope: "elle_onay",
    saglayici: odemeSaglayici,
    // Satıcı bu satışı zaten biliyor; düğmeye bastığı için buradayız.
    bildir: false,
  });

  if (sonuc === "delivered") {
    return sayfa(
      "Onaylandı — rapor yazılıyor",
      `<p><strong>${escapeHtml(kod)}</strong> ödendi olarak işaretlendi. Rapor birkaç dakika
       içinde yazılıp alıcının adresine gidiyor. Bir aksilik çıkarsa ayrıca uyarı postası
       gelir; senin yapman gereken bir şey yok.</p>`,
    );
  }

  if (sonuc === "already") {
    return sayfa(
      "Zaten onaylanmış",
      `<p><strong>${escapeHtml(kod)}</strong> daha önce işlenmiş. İkinci bir rapor
       yazılmadı ve ikinci bir ücret oluşmadı.</p>`,
    );
  }

  return sayfa(
    "Onaylanamadı",
    `<p><strong>${escapeHtml(kod)}</strong> işaretlenemedi (<code>${escapeHtml(sonuc)}</code>).
     Sipariş beklemede kaldı, ödeme kaybolmadı. Birazdan tekrar dene.</p>`,
    503,
  );
}
