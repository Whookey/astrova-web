import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";

// Public sayfalardan gelen 404'ler.
//
// Kok dizindeki not-found.tsx hicbir rotayla eslesmeyen adresler icin
// calisiyor ve (public) duzeninin disinda kaldigi icin basliksiz, altbilgisiz
// bir sayfa ciziyor. Bu dosya ise gruba ait: burcu, konusu ya da terimi
// gecersiz bir adres -- ornegin /zodiac/olmayan-burc -- artik sitenin kendi
// basligi ve altbilgisiyle birlikte gercek bir 404 olarak aciliyor.
//
// Ziyaretcinin cikmaz sokakta birakilmamasi bir nezaket degil, 404'un isi:
// buraya cogunlukla eski bir paylasim baglantisindan dusuluyor ve gelen kisi
// bir sey aramaya gelmisti.
export default function PublicNotFound() {
  return (
    <div className="page-stack">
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
        <div className="inline-actions">
          <Link className="button--ghost" href="/horoscope">Günlük Burç Yorumları</Link>
          <Link className="button--ghost" href="/zodiac">Burç Rehberi</Link>
          <Link className="button--ghost" href="/compatibility">Burç Uyumu</Link>
          <Link className="button--ghost" href="/yukselen-burc-hesaplama">Yükselen Burç Hesaplama</Link>
          <Link className="button--ghost" href="/burc-hesaplama">Burç Hesaplama</Link>
          <Link className="button--ghost" href="/glossary">Astroloji Sözlüğü</Link>
          <Link className="button--ghost" href="/ornek-rapor">Örnek Rapor</Link>
        </div>
      </section>
    </div>
  );
}
