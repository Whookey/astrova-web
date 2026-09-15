"use client";

import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";

// Beklenmeyen bir hatada cizilen sinir.
//
// Kok duzenin icinde, (public) grubunun disinda calisir: sitenin basligi ve
// altbilgisi burada yok, o yuzden cikis baglantilarini kendisi tasimak
// zorunda. "Tekrar dene" tek basina yeterli degildi -- hata kalici ise (bozuk
// bir veri, dusmus bir servis) o dugme ayni ekrani tekrar ciziyor ve ziyaretci
// sayfada kilitleniyordu.
export default function GlobalError({
  reset,
}: Readonly<{
  error?: Error & { digest?: string };
  reset: () => void;
}>) {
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
            icon="⚠️"
            title="Bir şeyler ters gitti."
            description="Sayfa açılamadı. Tekrar deneyebilir ya da aşağıdaki sayfalardan devam edebilirsin."
            action={
              <div className="inline-actions">
                <button className="button" type="button" onClick={reset}>
                  Tekrar dene
                </button>
                <Link className="button--ghost" href="/">
                  Ana sayfa
                </Link>
              </div>
            }
          />

          <section className="card page-stack">
            <h2 className="section-title">Buradan devam edebilirsin</h2>
            <nav className="inline-actions" aria-label="Site içi kısayollar">
              <Link className="button--ghost" href="/dogum-haritasi">Doğum Haritası</Link>
              <Link className="button--ghost" href="/horoscope">Günlük Burç</Link>
              <Link className="button--ghost" href="/zodiac">Burç Rehberi</Link>
              <Link className="button--ghost" href="/contact">İletişim</Link>
            </nav>
          </section>
        </div>
      </main>
    </div>
  );
}
