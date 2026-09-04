import Link from "next/link";
import { OrderStatusWatcher } from "@/components/public/order-status-watcher";
import { PublicBreadcrumbs } from "@/components/public/public-breadcrumbs";
import { PurchaseSuccessBeacon } from "@/components/public/track-events";
import { elleOnayGerekiyor, supportEmail, teslimatSozu } from "@/lib/config/env";
import { siparisKoduGecerli } from "@/lib/orders/siparis-kodu";
import { siparisKoduOku } from "@/lib/orders/siparis-kurabiyesi";
import { withPublicMetadata } from "@/lib/seo/public-seo";

// Ödemeden sonra alıcının geldiği sayfa.
//
// Its job is to answer one question — "did that work, and what now?" — for
// every outcome, including the ones that are our problem rather than theirs.
// A payment that went through but could not be matched to a chart still shows
// a calm page with a way to reach a human, because from the buyer's side the
// money left their account either way.
//
// Buraya nasıl gelindiği sağlayıcıya göre değişiyor ve bu, sayfanın hangi
// metninin asıl metin olduğunu belirliyor. Shopier'in barındırdığı ödeme
// yolunda alıcı buraya kendiliğinden dönüyordu ve adres `durum` parametresini
// taşıyordu -- aşağıdaki adlandırılmış sonuçlar o yolun cevapları ve o yol
// hâlâ yapılandırılabilir olduğu için duruyorlar.
//
// iyzico'nun link yönteminde ödeme sonrası geri dönüş yok: alıcı ödeme
// sekmesinde kalıyor ve buraya ancak kendi gelirse geliyor -- devir
// ekranındaki bağlantıdan ya da "raporumu bul" üzerinden. Yani orada
// `durum` hiç gelmiyor ve karşılanan metin DEFAULT_OUTCOME oluyor. Bu yüzden
// o varsayılan bir yedek değil, asıl metin; ona göre yazılı.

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
      "Haritan şu anda hazırlanıyor. On gezegenin tamamı kendi burcu, evi ve açılarıyla tek tek ele alınıyor.",
      "Rapor hazır olduğunda PDF olarak e-posta adresine gelecek. Bu sayfayı kapatabilirsin — işlem arka planda devam ediyor.",
      `Rapor ${teslimatSozu} gelir. Gelmezse önce spam klasörüne bak, sonra bize yaz; siparişini referans kodunla bulabiliyoruz.`,
    ],
  },
  beklemede: {
    tone: "pending",
    heading: "Ödemen alındı, kaydı tamamlıyoruz",
    body: [
      "Ödemen başarıyla gerçekleşti. Siparişini sistemimize işlerken geçici bir aksaklık oldu.",
      "Bu bizim tarafımızda çözülür ve raporun yine hazırlanır — tekrar ödeme yapman gerekmiyor.",
      `Raporun ${teslimatSozu} gelir; gelmezse aşağıdaki adresten bize ulaş.`,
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

// Adressiz gelen ziyaretçinin gördüğü metin — ve iyzico yolunda görülen tek
// metin. Bu yüzden "birazdan netleşecek" demiyor: alıcının ödemeyi yapıp
// yapmadığını bu sayfa bilmiyor ve ikisini de kapsayan dürüst cümle,
// yapılacak bir şey kalmadığını söylemek.
const DEFAULT_OUTCOME: Outcome = elleOnayGerekiyor
  ? {
      tone: "pending",
      heading: "Siparişin alındı",
      body: [
        "Ödemeni tamamladıysan senin tarafında yapılacak bir şey kalmadı.",
        `Siparişin doğrulandıktan sonra raporun yazılır ve PDF olarak e-posta adresine gelir — ${teslimatSozu}. Bu sayfayı kapatabilirsin; teslimat e-postayla yapılıyor.`,
        "Ödemeni henüz yapmadıysan bir şey kaybolmadı: haritan kayıtlı, aşağıdaki bağlantıdan kaldığın yerden devam edebilirsin.",
      ],
    }
  : {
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
  const contact = supportEmail;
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
