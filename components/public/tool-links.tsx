import Link from "next/link";

// Hesaplama araçlarına giden iç bağlantılar, her içerik sayfasında.
//
// Sitenin 285 programatik sayfası var ve neredeyse tamamı "günlük burç
// yorumu", "burç özellikleri" gibi aramalarda yarışıyor — Türkiye'de o
// aramalar büyük yayıncıların elinde ve oradan kazanç çıkmıyor. Kazanılabilir
// olan aramalar araç aramaları: "doğum haritası hesaplama", "yükselen burç
// hesaplama", "burç uyumu hesaplama". Hem rekabeti daha düşük hem de satın
// alma niyetine çok daha yakın: birisi yükselenini hesaplatıyorsa haritasıyla
// zaten ilgileniyor demektir.
//
// Bu blok o dört sayfaya, 285 sayfadan tam eşleşen bağlantı metniyle bağ
// veriyor. Daha önce bu sayfalara yalnızca menüden, alt bilgiden ve bağlam
// köprüsündeki tek düğmeden bağ gidiyordu; içerik sayfaları da birbirine
// bağlanıyor ama araçlara bağlanmıyordu. Uzun kuyruğun toplanan ağırlığı
// böylece kazanılabilir dört sayfaya akıyor.
//
// Bağlantı metinleri bilerek aranan kelimenin kendisi. Süslemek ("Haritanı
// keşfet") burada bir şey kazandırmıyor: okuyucu da arama motoru da bağlantının
// nereye gittiğini bağlantının kendisinden anlamalı.

const TOOLS: ReadonlyArray<{ href: string; label: string }> = [
  { href: "/dogum-haritasi", label: "Doğum haritası hesaplama" },
  { href: "/yukselen-burc-hesaplama", label: "Yükselen burç hesaplama" },
  { href: "/iliski-raporu", label: "Burç uyumu hesaplama" },
  { href: "/burc-hesaplama", label: "Burç hesaplama" },
];

type Props = {
  /** Hangi araç sayfasındaysak onu listeden çıkarmak için. */
  omit?: string;
  title?: string;
};

export function ToolLinks({ omit, title = "Ücretsiz hesaplama araçları" }: Readonly<Props>) {
  const tools = TOOLS.filter((tool) => tool.href !== omit);
  if (tools.length === 0) return null;

  return (
    <section className="pub-section">
      <h2 className="section-title">{title}</h2>
      <p className="pub-section__copy">
        Hepsi ücretsiz, kayıt istemez ve sonucu aynı anda ekranda verir.
      </p>
      <div className="chip-grid">
        {tools.map((tool) => (
          <Link key={tool.href} className="chip-link" href={tool.href}>
            {tool.label}
          </Link>
        ))}
      </div>
    </section>
  );
}
