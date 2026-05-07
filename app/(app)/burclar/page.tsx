import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { formatZodiacSign } from "@/lib/format/astrova";

type ZodiacQuickInfo = {
  sign: ZodiacSign;
  dateRange: string;
  element: string;
  modality: string;
  traits: string;
  shortInfo: string;
};

const zodiacInfo: ZodiacQuickInfo[] = [
  { sign: "aries", dateRange: "21 Mart - 19 Nisan", element: "Ates", modality: "Oncu", traits: "Enerjik, cesur, durtusel", shortInfo: "Hizli baslar, rekabeti sever, hareketle motive olur." },
  { sign: "taurus", dateRange: "20 Nisan - 20 Mayis", element: "Toprak", modality: "Sabit", traits: "Guvenilir, pratik, inatci", shortInfo: "Konforu ve istikrari sever; adimlarini yavas ama saglam atar." },
  { sign: "gemini", dateRange: "21 Mayis - 21 Haziran", element: "Hava", modality: "Degisken", traits: "Merakli, hizli dusunen, degisken", shortInfo: "Iletisim ve ogrenme odaklidir; yeni fikirlere kolay uyum saglar." },
  { sign: "cancer", dateRange: "22 Haziran - 22 Temmuz", element: "Su", modality: "Oncu", traits: "Sadik, koruyucu, duygusal", shortInfo: "Guven duygusu ve aidiyet onun icin onceliklidir." },
  { sign: "leo", dateRange: "23 Temmuz - 22 Agustos", element: "Ates", modality: "Sabit", traits: "Yaratici, comert, baskin", shortInfo: "Kendini ifade etmeyi sever; gorunur oldugunda parlayabilir." },
  { sign: "virgo", dateRange: "23 Agustos - 22 Eylul", element: "Toprak", modality: "Degisken", traits: "Analitik, caliskan, elestirel", shortInfo: "Detay odaklidir; sistemi duzeltmek ve iyilestirmek ister." },
  { sign: "libra", dateRange: "23 Eylul - 23 Ekim", element: "Hava", modality: "Oncu", traits: "Diplomatik, uyumlu, kararsiz", shortInfo: "Iliskilerde denge ve nezaketi korumaya calisir." },
  { sign: "scorpio", dateRange: "24 Ekim - 21 Kasim", element: "Su", modality: "Sabit", traits: "Tutkulu, becerikli, kiskanc", shortInfo: "Derinlik arar; guvenince son derece bagli olur." },
  { sign: "sagittarius", dateRange: "22 Kasim - 21 Aralik", element: "Ates", modality: "Degisken", traits: "Maceraci, dogrudan, patavatsiz", shortInfo: "Ozgunluk ve kesif istegi yuksektir; ufkunu genisletmek ister." },
  { sign: "capricorn", dateRange: "22 Aralik - 19 Ocak", element: "Toprak", modality: "Oncu", traits: "Disiplinli, sorumlu, kati", shortInfo: "Hedefe odakli ve dayaniklidir; uzun vadeli ilerlemeyi sever." },
  { sign: "aquarius", dateRange: "20 Ocak - 18 Subat", element: "Hava", modality: "Sabit", traits: "Bagimsiz, entelektuel, mesafeli", shortInfo: "Farkli dusunur; toplumsal fayda ve yenilikle ilgilenir." },
  { sign: "pisces", dateRange: "19 Subat - 20 Mart", element: "Su", modality: "Degisken", traits: "Sanatsal, merhametli, kacisci", shortInfo: "Sezgisel ve empatik yapisiyla duygulara hizli baglanir." },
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
            <p className="page-copy">{item.shortInfo}</p>
            <div className="meta-row">
              <span className="meta-chip">Element: {item.element}</span>
              <span className="meta-chip">Modalite: {item.modality}</span>
            </div>
            <p className="tiny-copy">Anahtar: {item.traits}</p>
            <div className="inline-actions inline-actions--tight">
              <Link className="button--ghost" href={`/odalar/${item.sign}`}>
                {formatZodiacSign(item.sign)} Odası
              </Link>
            </div>
          </Card>
        ))}
      </section>

      <Card className="page-stack">
        <h2 className="section-title">Kaynak</h2>
        <p className="page-copy">Veriler internetten derlendi ve Türkçeye kısaltılarak uyarlandı.</p>
        <a className="button--muted" href="https://www.britannica.com/topic/zodiac" target="_blank" rel="noreferrer">
          Britannica - Zodiac (dates, elements, modalities, traits)
        </a>
      </Card>
    </div>
  );
}

