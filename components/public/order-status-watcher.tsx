"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

// Ödemeden sonraki bekleyişi görünür kılar.
//
// Sayfanın kendisi tek bir cümleyi sabit gösteriyordu: "birkaç dakika içinde
// gelecek". Rapor gerçekten birkaç dakika sürüyor, ama müşteri o süre boyunca
// bir şeyin ilerlediğini göremiyor. Burası her beş saniyede bir durumu sorar ve
// ne olduğunu yazar.
//
// Bağlantıyı vermez: uç yalnızca durum döndürüyor (bkz. app/api/natal/status).
// Rapor hazır olduğunda müşteriyi doğum tarihini de soran /raporumu-bul'a
// gönderiyoruz — numara zaten dolu geliyor.

type State = "unknown" | "unpaid" | "preparing" | "sending" | "ready" | "failed";

const YAZI: Record<State, { baslik: string; metin: string }> = {
  unknown: {
    baslik: "Siparişin aranıyor",
    metin: "Kaydın birkaç saniye içinde görünür olur.",
  },
  // Ödeme bildiriminin kendiliğinden gelmediği kurulumda (iyzico link yöntemi)
  // bu hâl saatlerce sürebiliyor ve "birkaç dakika içinde eşleşir" cümlesi o
  // alıcıya yalan söylüyordu: beşinci dakikada sayfayı yenileyip hâlâ aynı
  // yazıyı gören kişi, ödemesinin kaybolduğunu düşünüyor. Metin artık süre
  // vermiyor, ne olduğunu söylüyor -- kesin süre zaten teslimat sözünde var.
  unpaid: {
    baslik: "Ödemen bekleniyor",
    metin:
      "Ödemeni yaptıysan yapman gereken bir şey yok: siparişin doğrulanınca raporun " +
      "yazılmaya başlar ve e-postana gelir.",
  },
  preparing: {
    baslik: "Raporun yazılıyor",
    metin:
      "Doğum haritan hesaplandı; on gezegenin tamamı tek tek yorumlanıyor. Bu adım " +
      "genellikle yarım dakika sürer.",
  },
  sending: {
    baslik: "Raporun hazır, e-postan yola çıkıyor",
    metin: "Yorum yazıldı, PDF hazırlanıyor ve adresine gönderiliyor.",
  },
  ready: {
    baslik: "Raporun hazır",
    metin: "PDF e-posta adresine gönderildi. Buradan da açabilirsin.",
  },
  failed: {
    baslik: "Raporun elle tamamlanacak",
    metin:
      "Yazım sırasında bir aksaklık oldu ve durum bize bildirildi. Tekrar ödeme yapman " +
      "gerekmiyor; raporun gün içinde e-postana gelecek.",
  },
};

const ARALIK_MS = 5000;
const EN_FAZLA_SORGU = 60; // ~5 dakika

export function OrderStatusWatcher({ referenceCode }: Readonly<{ referenceCode: string }>) {
  const [state, setState] = useState<State>("unknown");
  const [tukendi, setTukendi] = useState(false);

  useEffect(() => {
    let iptal = false;
    let sayac = 0;

    async function sor() {
      try {
        const response = await fetch(
          `/api/natal/status?kod=${encodeURIComponent(referenceCode)}`,
          { cache: "no-store" },
        );
        const payload = (await response.json()) as {
          success: boolean;
          data: { state: State } | null;
        };
        if (iptal || !payload.success || !payload.data) return;
        setState(payload.data.state);
        // Son durumların ötesinde sorulacak bir şey yok: sayacı orada bırakıyoruz.
        if (payload.data.state === "ready" || payload.data.state === "failed") {
          clearInterval(zamanlayici);
        }
      } catch {
        // Ağ hatası bekleyişi bozmasın: bir sonraki turda tekrar sorulur.
      }
    }

    const zamanlayici = setInterval(() => {
      sayac += 1;
      if (sayac > EN_FAZLA_SORGU) {
        clearInterval(zamanlayici);
        setTukendi(true);
        return;
      }
      void sor();
    }, ARALIK_MS);

    void sor();

    return () => {
      iptal = true;
      clearInterval(zamanlayici);
    };
  }, [referenceCode]);

  const yazi = YAZI[state];
  const bitti = state === "ready";
  const durdu = tukendi || bitti || state === "failed";

  return (
    <section className={bitti ? "result-card" : "card"} aria-live="polite">
      <span className="eyebrow">Sipariş {referenceCode}</span>
      <h2 className="section-title">{yazi.baslik}</h2>
      <p className="page-copy">{yazi.metin}</p>

      {bitti ? (
        <div className="inline-actions">
          <Link className="button" href={`/raporumu-bul?kod=${encodeURIComponent(referenceCode)}`}>
            Raporumu aç
          </Link>
        </div>
      ) : null}

      {!bitti && durdu ? (
        <p className="tiny-copy">
          Durum sorgusu durduruldu. Raporun hazır olduğunda e-postana gelecek; bu sayfayı
          yenileyerek tekrar bakabilirsin.
        </p>
      ) : null}
    </section>
  );
}
