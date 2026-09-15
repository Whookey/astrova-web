import Link from "next/link";

// İçerik sayfasının ilk ekranındaki tek eylem.
//
// Ölçüm şunu söyledi: Instagram'dan en çok trafik getiren dört sayfada
// (günlük burç yorumu, çiftin uyum sayfası, burcun uyum sayfası, burç
// yorumları girişi) 390×844'lük bir telefonda ilk ekranda **hiçbir eylem
// yoktu**. Sayfalar 4.4-6.9 ekran uzunluğundaydı ve ilk düğme 1564-2963
// piksel aşağıdaydı — yani ziyaretçinin bir şey yapabilmesi için iki ile üç
// buçuk ekran kaydırması gerekiyordu.
//
// Reels izleyicisi oraya bir soruyla geliyor ve cevabı alınca çıkıyor. Aşağıda
// bir köprü olması, o köprünün görüldüğü anlamına gelmiyor.
//
// Bu şerit o boşluğu kapatıyor ve `ReportCta`'nın yerine geçmiyor: aşağıdaki
// kart argümanı kuruyor (neden harita, neden bu sayfadaki yorum yetmiyor),
// bu şerit ise yalnızca kapıyı gösteriyor. İkisi **aynı yere** gidiyor —
// sayfanın iki ayrı şey istemesi, ziyaretçinin ikisini de yapmaması demek.
//
// Bilerek ince: başlık yok, paragraf yok, fiyat yok. Bir cümle ve bir düğme.
// Kalın bir kart olsaydı ziyaretçinin okumaya geldiği metni ilk ekrandan
// aşağı iterdi ve sayfa, içeriğin önüne reklam koyan bir sayfaya benzerdi —
// ki bu hem okuyucuyu hem reklam politikasını karşıya alır.

type Props = {
  /** Tek cümlelik bağlam: bu sayfanın anlattığı şeyin sınırı. */
  cumle: string;
  /** Tek eylem. */
  eylem: string;
  href: string;
};

export function HizliBaslangic({ cumle, eylem, href }: Readonly<Props>) {
  return (
    <aside className="hizli-baslangic">
      <p className="hizli-baslangic__cumle">{cumle}</p>
      <Link className="button hizli-baslangic__dugme" href={href}>
        {eylem}
      </Link>
    </aside>
  );
}
