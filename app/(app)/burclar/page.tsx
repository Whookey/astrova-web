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
  { sign: "aries", dateRange: "21 Mart - 19 Nisan", characteristics: "Klasik Bati astrolojisinde enerjik, cesur ve durtusel kabul edilir; hizli karar alip hizli hareket etme egilimi vardir.", compatibleSigns: ["aries", "leo", "sagittarius", "gemini", "libra", "aquarius"] },
  { sign: "taurus", dateRange: "20 Nisan - 20 Mayis", characteristics: "Guvenilir, pratik ve sabit fikirli yonleriyle bilinir; istikrar, guven ve somut ilerleme odagi yuksektir.", compatibleSigns: ["taurus", "virgo", "capricorn", "cancer", "scorpio", "pisces"] },
  { sign: "gemini", dateRange: "21 Mayis - 21 Haziran", characteristics: "Merakli, hizli dusunen ve degisken bir karakterle anilir; iletisim, ogrenme ve farkli bakis acilarini birlestirme egilimi gucludur.", compatibleSigns: ["gemini", "libra", "aquarius", "aries", "leo", "sagittarius"] },
  { sign: "cancer", dateRange: "22 Haziran - 22 Temmuz", characteristics: "Sadik, koruyucu ve duygusal bir burc olarak ele alinir; aidiyet, guven ve duygusal baglar onceliklidir.", compatibleSigns: ["cancer", "scorpio", "pisces", "taurus", "virgo", "capricorn"] },
  { sign: "leo", dateRange: "23 Temmuz - 22 Agustos", characteristics: "Yaratici, comert ve baskin tarafiyla one cikar; kendini ifade etme, sahnede olma ve ilham verme motivasyonu gucludur.", compatibleSigns: ["leo", "aries", "sagittarius", "gemini", "libra", "aquarius"] },
  { sign: "virgo", dateRange: "23 Agustos - 22 Eylul", characteristics: "Analitik, caliskan ve elestirel yonleriyle tanimlanir; duzen kurma, detay yakalama ve surec iyilestirme guclu taraflaridir.", compatibleSigns: ["virgo", "taurus", "capricorn", "cancer", "scorpio", "pisces"] },
  { sign: "libra", dateRange: "23 Eylul - 23 Ekim", characteristics: "Diplomatik, is birlikci ve zaman zaman kararsiz kabul edilir; denge, adalet ve iliski yonetimi odak noktasi olur.", compatibleSigns: ["libra", "gemini", "aquarius", "aries", "leo", "sagittarius"] },
  { sign: "scorpio", dateRange: "24 Ekim - 21 Kasim", characteristics: "Tutkulu, becerikli ve yogun duygusal derinlige sahip olarak yorumlanir; guven, baglilik ve donusum temalari belirgindir.", compatibleSigns: ["scorpio", "cancer", "pisces", "taurus", "virgo", "capricorn"] },
  { sign: "sagittarius", dateRange: "22 Kasim - 21 Aralik", characteristics: "Maceraci, dogrudan ve kesif odakli bir burc sayilir; ozgurluk, deneyim ve ufuk genisletme motivasyonu yuksektir.", compatibleSigns: ["sagittarius", "aries", "leo", "gemini", "libra", "aquarius"] },
  { sign: "capricorn", dateRange: "22 Aralik - 19 Ocak", characteristics: "Disiplinli, sorumluluk sahibi ve hedef odakli yonleriyle bilinir; uzun vadeli plan, dayaniklilik ve sonuc alma gucludur.", compatibleSigns: ["capricorn", "taurus", "virgo", "cancer", "scorpio", "pisces"] },
  { sign: "aquarius", dateRange: "20 Ocak - 18 Subat", characteristics: "Bagimsiz, entelektuel ve mesafeli gorunebilen bir profile sahiptir; yenilik, fikir uretimi ve toplumsal bakis one cikar.", compatibleSigns: ["aquarius", "gemini", "libra", "aries", "leo", "sagittarius"] },
  { sign: "pisces", dateRange: "19 Subat - 20 Mart", characteristics: "Sanatsal, sefkatli ve kacisa yatkin yonleriyle anilir; sezgi, empati ve hayal gucu belirgin ozellikleridir.", compatibleSigns: ["pisces", "cancer", "scorpio", "taurus", "virgo", "capricorn"] },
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
        <span className="eyebrow">Burclar</span>
        <h1 className="page-title">12 burç için hızlı rehber</h1>
        <p className="page-copy">
          Burcunu seç, odaya geç ve paylaşımlara katıl. Tarih aralıkları ve özetler klasik Batı astrolojisi referansına göre derlenmiştir.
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
              Uyumlu burclar:{" "}
              {item.compatibleSigns.map((sign) => formatZodiacSign(sign)).join(", ")}
            </p>
            <div className="inline-actions inline-actions--tight">
              <Link className="button" href={`/analiz?sign=${item.sign}`}>
                Detay gor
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
        <p className="page-copy">Karakteristikler klasik Bati astrolojisi kaynaklarindan derlenmistir.</p>
        <div className="inline-actions inline-actions--tight">
          <a className="button--muted" href="https://www.britannica.com/topic/zodiac" target="_blank" rel="noreferrer">
            Britannica - zodiac tablosu
          </a>
          <a className="button--muted" href="https://www.astrology.com/us/editorial/editorial-article-amp.aspx?slug=zodiac-signs-aries" target="_blank" rel="noreferrer">
            Astrology.com - uyum yaklasimi (ates + hava)
          </a>
          <a className="button--muted" href="https://www.astrology.com/zodiac-signs/cancer" target="_blank" rel="noreferrer">
            Astrology.com - uyum yaklasimi (su + toprak)
          </a>
        </div>
      </Card>
    </div>
  );
}

