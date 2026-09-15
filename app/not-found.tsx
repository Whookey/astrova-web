import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";

// Hicbir rotayla eslesmeyen adresler.
//
// Bu dosya (public) grubunun disinda, dogrudan kok duzenin icinde cizilir --
// yani sitenin basligi, gezinmesi ve altbilgisi burada YOK. Onceki hali bunu
// hesaba katmiyordu: iki dugme disinda hicbir baglanti tasimiyordu, dolayisiyla
// eski bir paylasim baglantisindan dusen ziyaretci pratikte bos bir sayfaya
// variyordu. Gezinme olmadigi icin, kendi basina tasimasi gerekiyor.
//
// Grup icindeki notFound() cagrilarinin (gecersiz burc, konu, terim) karsiligi
// ayri bir dosya: app/(public)/not-found.tsx -- orasi tam kabugu aliyor.
export default function NotFound() {
  return (
    <div className="public-shell">
      <main className="public-main">
        <div className="public-container page-stack">
          <Link href="/" className="brand" aria-label="Astrova ana sayfa">
            <span className="brand__copy">
              <span className="brand__eyebrow">Astroloji</span>
              <span className="brand__title">Astrova</span>
            </span>
          </Link>

          <EmptyState
            titleAs="h1"
            icon="🔍"
            title="Bu sayfa bulunamadı."
            description="Bağlantı eski olabilir ya da içerik taşınmış olabilir. Aradığın şey büyük ihtimalle aşağıdakilerden biri."
            action={
              <div className="inline-actions">
                <ButtonLink href="/dogum-haritasi">Doğum haritamı hesapla</ButtonLink>
                <ButtonLink href="/" variant="ghost">
                  Ana sayfa
                </ButtonLink>
              </div>
            }
          />

          <section className="card page-stack">
            <h2 className="section-title">En çok gezilen sayfalar</h2>
            <nav className="inline-actions" aria-label="Site içi kısayollar">
              <Link className="button--ghost" href="/horoscope">Günlük Burç Yorumları</Link>
              <Link className="button--ghost" href="/zodiac">Burç Rehberi</Link>
              <Link className="button--ghost" href="/compatibility">Burç Uyumu</Link>
              <Link className="button--ghost" href="/yukselen-burc-hesaplama">Yükselen Burç Hesaplama</Link>
              <Link className="button--ghost" href="/burc-hesaplama">Burç Hesaplama</Link>
              <Link className="button--ghost" href="/glossary">Astroloji Sözlüğü</Link>
              <Link className="button--ghost" href="/ornek-rapor">Örnek Rapor</Link>
              <Link className="button--ghost" href="/contact">İletişim</Link>
            </nav>
          </section>
        </div>
      </main>
    </div>
  );
}
