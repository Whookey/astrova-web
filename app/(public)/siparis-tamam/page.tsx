import Link from "next/link";
import { OrderStatusWatcher } from "@/components/public/order-status-watcher";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { PurchaseSuccessBeacon } from "@/components/public/track-events";
import { sellerEmail } from "@/lib/config/env";
import { siparisKoduOku, siparisKoduGecerli } from "@/lib/orders/siparis-kurabiyesi";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Where the buyer lands after Shopier.
//
// Its job is to answer one question — "did that work, and what now?" — for
// every outcome, including the ones that are our problem rather than theirs.
// A payment that went through but could not be matched to a chart still shows
// a calm page with a way to reach a human, because from the buyer's side the
// money left their account either way.

export const metadata = withPublicMetadata({
  pathname: "/siparis-tamam",
  title: "Siparişin alındı",
  description: "Detaylı doğum haritası raporu siparişinin durumu.",
  noindex: true,
});

type Outcome = {
  heading: string;
  body: string[];
  tone: "success" | "pending" | "error";
};

const OUTCOMES: Record<string, Outcome> = {
  tamam: {
    tone: "success",
    heading: "Ödemen alındı — raporun yazılıyor",
    body: [
      "Haritan şu anda hazırlanıyor. On gezegenin tamamı kendi burcu, evi ve açılarıyla tek tek ele alınıyor; bu birkaç dakika sürer.",
      "Rapor hazır olduğunda PDF olarak e-posta adresine gelecek. Bu sayfayı kapatabilirsin — işlem arka planda devam ediyor.",
      "Rapor genellikle birkaç dakika içinde gelir. Bir saat içinde ulaşmazsa önce spam klasörüne bak, sonra bize yaz; siparişini referans kodunla bulabiliyoruz.",
    ],
  },
  beklemede: {
    tone: "pending",
    heading: "Ödemen alındı, kaydı tamamlıyoruz",
    body: [
      "Ödemen başarıyla gerçekleşti. Siparişini sistemimize işlerken geçici bir aksaklık oldu.",
      "Bu bizim tarafımızda çözülür ve raporun yine hazırlanır — tekrar ödeme yapman gerekmiyor.",
      "Raporun genellikle birkaç dakika içinde gelir; en geç 24 saat içinde gelmezse aşağıdaki adresten bize ulaş.",
    ],
  },
  eslesmedi: {
    tone: "pending",
    heading: "Ödemen alındı, haritanı eşleştiriyoruz",
    body: [
      "Ödemen başarıyla gerçekleşti; ancak hangi doğum haritasına ait olduğunu otomatik olarak eşleştiremedik.",
      "Bu genellikle ödemenin, harita hesaplattığın e-postadan farklı bir adresle yapılmasından kaynaklanır.",
      "Endişelenme — siparişini elle eşleştireceğiz. Hızlandırmak istersen aşağıdaki adrese doğum tarihini ve saatini yazman yeterli.",
    ],
  },
  dogrulanamadi: {
    tone: "error",
    heading: "Ödeme doğrulanamadı",
    body: [
      "Ödeme bildirimini doğrulayamadık, bu yüzden siparişini otomatik olarak işleme alamadık.",
      "Kartından para çekildiyse endişelenme: ödeme sağlayıcısında kaydı var ve siparişin elle tamamlanacak.",
      "Emin olmak için aşağıdaki adresten bize ulaşabilirsin.",
    ],
  },
  basarisiz: {
    tone: "error",
    heading: "Ödeme tamamlanmadı",
    body: [
      "Ödeme işlemi tamamlanmadı, bu yüzden kartından bir tahsilat yapılmadı.",
      "Tekrar denemek istersen doğum haritası sayfasından siparişini yeniden başlatabilirsin.",
    ],
  },
  yapilandirilmadi: {
    tone: "error",
    heading: "Ödeme sistemi henüz hazır değil",
    body: [
      "Ödeme doğrulaması bu sitede henüz yapılandırılmamış.",
      "Kartından para çekildiyse lütfen aşağıdaki adresten bize ulaş; siparişin elle tamamlanacaktır.",
    ],
  },
};

const DEFAULT_OUTCOME: Outcome = {
  tone: "pending",
  heading: "Siparişin alındı",
  body: [
    "Siparişinin durumu birazdan netleşecek. Ödemen tamamlandıysa raporun e-posta adresine PDF olarak gelecek.",
  ],
};

const TONE_CLASS: Record<Outcome["tone"], string> = {
  success: "message--success",
  pending: "message",
  error: "message--error",
};

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<{ durum?: string; kod?: string }> }>) {
  const { durum, kod } = await searchParams;
  const outcome = (durum && OUTCOMES[durum]) || DEFAULT_OUTCOME;
  const contact = sellerEmail || "iletisim@emoftware.com";
  // Sipariş numarası iki yoldan gelebiliyor ve ikisinde de alıcı bir şey
  // yazmıyor: ödeme dönüşündeki adres parametresi, ya da sipariş verilirken
  // tarayıcıya yazılan kurabiye. İkincisi eklendiğinden beri, ödeme sağlayıcısı
  // numarayı geri vermese bile sipariş bulunuyor — eskiden bu durumda alıcıdan
  // numarayı elle girmesi isteniyordu.
  const adresteki =
    typeof kod === "string" && siparisKoduGecerli(kod.toUpperCase()) ? kod.toUpperCase() : null;
  const referenceCode = adresteki ?? (await siparisKoduOku());

  return (
    <div className="page-stack">
      <PurchaseSuccessBeacon />
      <PublicBreadcrumbs
        crumbs={[
          { label: "Ana Sayfa", href: "/" },
          { label: "Siparişin", href: "/siparis-tamam" },
        ]}
      />

      <article className="card page-stack">
        <h1 className="page-title">{outcome.heading}</h1>

        <p className={TONE_CLASS[outcome.tone]} role="status">
          {outcome.body[0]}
        </p>

        {outcome.body.slice(1).map((paragraph) => (
          <p key={paragraph} className="page-copy">
            {paragraph}
          </p>
        ))}

        {referenceCode ? <OrderStatusWatcher referenceCode={referenceCode} /> : null}

        <p className="tiny-copy">
          Sorun olursa: <a href={`mailto:${contact}`}>{contact}</a>
        </p>

        <div className="inline-actions">
          <Link
            className="button--ghost"
            href={referenceCode ? `/raporumu-bul?kod=${referenceCode}` : "/raporumu-bul"}
          >
            Raporumu bul
          </Link>
          <Link className="button--ghost" href="/dogum-haritasi">
            Doğum haritası sayfası
          </Link>
          <Link className="button--ghost" href="/horoscope">
            Günlük burç yorumları
          </Link>
        </div>
      </article>
    </div>
  );
}
