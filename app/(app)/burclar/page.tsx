import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

type ZodiacQuickInfo = {
  sign: ZodiacSign;
  dateRange: string;
  characteristics: string;
  compatibleSigns: ZodiacSign[];
};

const zodiacInfo: ZodiacQuickInfo[] = [
  {
    sign: "aries",
    dateRange: "21 Mart – 19 Nisan",
    characteristics: "Klasik Batı astrolojisinde enerjik, cesur ve dürtüsel kabul edilir; hızlı karar alıp hızlı hareket etme eğilimi vardır.",
    compatibleSigns: ["aries", "leo", "sagittarius", "gemini", "libra", "aquarius"],
  },
  {
    sign: "taurus",
    dateRange: "20 Nisan – 20 Mayıs",
    characteristics: "Güvenilir, pratik ve sabit fikirli yönleriyle bilinir; istikrar, güven ve somut ilerleme odağı yüksektir.",
    compatibleSigns: ["taurus", "virgo", "capricorn", "cancer", "scorpio", "pisces"],
  },
  {
    sign: "gemini",
    dateRange: "21 Mayıs – 21 Haziran",
    characteristics: "Meraklı, hızlı düşünen ve değişken bir karakterle anılır; iletişim, öğrenme ve farklı bakış açılarını birleştirme eğilimi güçlüdür.",
    compatibleSigns: ["gemini", "libra", "aquarius", "aries", "leo", "sagittarius"],
  },
  {
    sign: "cancer",
    dateRange: "22 Haziran – 22 Temmuz",
    characteristics: "Sadık, koruyucu ve duygusal bir burç olarak ele alınır; aidiyet, güven ve duygusal bağlar önceliklidir.",
    compatibleSigns: ["cancer", "scorpio", "pisces", "taurus", "virgo", "capricorn"],
  },
  {
    sign: "leo",
    dateRange: "23 Temmuz – 22 Ağustos",
    characteristics: "Yaratıcı, cömert ve baskın tarafıyla öne çıkar; kendini ifade etme, sahnede olma ve ilham verme motivasyonu güçlüdür.",
    compatibleSigns: ["leo", "aries", "sagittarius", "gemini", "libra", "aquarius"],
  },
  {
    sign: "virgo",
    dateRange: "23 Ağustos – 22 Eylül",
    characteristics: "Analitik, çalışkan ve eleştirel yönleriyle tanımlanır; düzen kurma, detay yakalama ve süreç iyileştirme güçlü taraflarıdır.",
    compatibleSigns: ["virgo", "taurus", "capricorn", "cancer", "scorpio", "pisces"],
  },
  {
    sign: "libra",
    dateRange: "23 Eylül – 23 Ekim",
    characteristics: "Diplomatik, iş birlikçi ve zaman zaman kararsız kabul edilir; denge, adalet ve ilişki yönetimi odak noktası olur.",
    compatibleSigns: ["libra", "gemini", "aquarius", "aries", "leo", "sagittarius"],
  },
  {
    sign: "scorpio",
    dateRange: "24 Ekim – 21 Kasım",
    characteristics: "Tutkulu, becerikli ve yoğun duygusal derinliğe sahip olarak yorumlanır; güven, bağlılık ve dönüşüm temaları belirgindir.",
    compatibleSigns: ["scorpio", "cancer", "pisces", "taurus", "virgo", "capricorn"],
  },
  {
    sign: "sagittarius",
    dateRange: "22 Kasım – 21 Aralık",
    characteristics: "Maceracı, doğrudan ve keşif odaklı bir burç sayılır; özgürlük, deneyim ve ufuk genişletme motivasyonu yüksektir.",
    compatibleSigns: ["sagittarius", "aries", "leo", "gemini", "libra", "aquarius"],
  },
  {
    sign: "capricorn",
    dateRange: "22 Aralık – 19 Ocak",
    characteristics: "Disiplinli, sorumluluk sahibi ve hedef odaklı yönleriyle bilinir; uzun vadeli plan, dayanıklılık ve sonuç alma güçlüdür.",
    compatibleSigns: ["capricorn", "taurus", "virgo", "cancer", "scorpio", "pisces"],
  },
  {
    sign: "aquarius",
    dateRange: "20 Ocak – 18 Şubat",
    characteristics: "Bağımsız, entelektüel ve mesafeli görünebilen bir profile sahiptir; yenilik, fikir üretimi ve toplumsal bakış öne çıkar.",
    compatibleSigns: ["aquarius", "gemini", "libra", "aries", "leo", "sagittarius"],
  },
  {
    sign: "pisces",
    dateRange: "19 Şubat – 20 Mart",
    characteristics: "Sanatsal, şefkatli ve kaçışa yatkın yönleriyle anılır; sezgi, empati ve hayal gücü belirgin özellikleridir.",
    compatibleSigns: ["pisces", "cancer", "scorpio", "taurus", "virgo", "capricorn"],
  },
];

export const metadata: Metadata = {
  title: "Burçlar",
  description: "12 burcun tarih aralıkları ve kısa karakter özetleri.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function BurclarPage() {
  const order = new Map(zodiacSigns.map((item, index) => [item, index]));
  const sorted = [...zodiacInfo].sort((a, b) => (order.get(a.sign) ?? 0) - (order.get(b.sign) ?? 0));

  return (
    <div className="page-stack">
      <header className="page-header">
        <span className="eyebrow">Burçlar</span>
        <h1 className="page-title">12 burç için hızlı rehber</h1>
        <p className="page-copy">
          Burcunu seç, odaya geç ve paylaşımlara katıl. Tarih aralıkları ve özetler
          klasik Batı astrolojisi referansına göre derlenmiştir.
        </p>
      </header>

      <section className="zodiac-quick-grid" aria-label="Burç kartları">
        {sorted.map((item) => (
          <Card key={item.sign} className="zodiac-quick-card page-stack">
            <div className="section-row">
              <h2 className="section-title">{formatZodiacSign(item.sign)}</h2>
              <span className="meta-chip">{item.dateRange}</span>
            </div>
            <p className="page-copy">{item.characteristics}</p>
            <p className="tiny-copy">
              Uyumlu burçlar:{" "}
              {item.compatibleSigns.map((sign) => formatZodiacSign(sign)).join(", ")}
            </p>
            <div className="inline-actions inline-actions--tight">
              <Link className="button" href={`/analiz?sign=${item.sign}`}>
                Analizi gör
              </Link>
              <Link className="button--ghost" href={`/odalar/${item.sign}`}>
                {formatZodiacSign(item.sign)} Odası
              </Link>
            </div>
          </Card>
        ))}
      </section>

      <Card className="page-stack">
        <h2 className="section-title">Kaynak</h2>
        <p className="page-copy">
          Karakteristikler klasik Batı astrolojisi kaynaklarından derlenmiştir.
        </p>
        <div className="inline-actions inline-actions--tight">
          <a
            className="button--muted"
            href="https://www.britannica.com/topic/zodiac"
            target="_blank"
            rel="noreferrer"
          >
            Britannica — burç tablosu
          </a>
          <a
            className="button--muted"
            href="https://www.astrology.com/us/editorial/editorial-article-amp.aspx?slug=zodiac-signs-aries"
            target="_blank"
            rel="noreferrer"
          >
            Astrology.com — uyum yaklaşımı (ateş + hava)
          </a>
          <a
            className="button--muted"
            href="https://www.astrology.com/zodiac-signs/cancer"
            target="_blank"
            rel="noreferrer"
          >
            Astrology.com — uyum yaklaşımı (su + toprak)
          </a>
        </div>
      </Card>
    </div>
  );
}
