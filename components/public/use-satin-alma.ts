"use client";

import { useCallback, useState } from "react";
import { track } from "@/lib/analytics/track";
import type { Checkout } from "./checkout-handoff";

// Sipariş oluşturup ödeme sayfasına çıkan tek yol.
//
// Aynı satın alma artık sayfanın üç yerinden başlatılabiliyor: sonucun
// başındaki hızlı satın alma kutusu, telefondaki sabit şerit ve aşağıdaki
// tam teklif kartı. Üçü de kendi `fetch`'ini yazsaydı, birinde düzeltilen bir
// kenar durum — imzalı form dalı, iki kez tıklama, hata metni — diğer ikisinde
// durmaya devam ederdi. Karar burada bir kez veriliyor.
//
// Ölçüm de buradan çıkıyor: `placement` hangi yüzeyin sattığını ayırıyor, yani
// üstteki kutunun gerçekten işe yarayıp yaramadığı ölçülebilir bir şey.

type Girdi = {
  /** Ölçümde ve hata metinlerinde hangi ürün. */
  urun: "natal" | "synastry";
  /** "249,99" — GA'ya sayı olarak gidiyor. */
  fiyat: string;
  currency: string;
};

export type SatinAlmaDurumu = ReturnType<typeof useSatinAlma>;

export function useSatinAlma({ urun, fiyat, currency }: Girdi) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // İmzalı form yolu (Ödeme API'si). Ürün bağlantısı yolunda hiç oluşmuyor.
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  // Yedek ekran: doğrudan gidiş gerçekleşmezse görünür.
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  // Eksik bir şeyle satın almaya çalışan alıcının deneme sayısı.
  //
  // Boolean olmuyor: ikinci kez deneyen birine onay kutusunun animasyonu
  // yeniden oynamalı ve `true` -> `true` geçişi hiçbir şey tetiklemez. Sayaç
  // her denemede artıyor, kutu da her artışta kendine dikkat çekiyor.
  const [uyariSayaci, setUyariSayaci] = useState(0);

  /** Alan eksik: hata metnini yaz ve ilgili alanı kendine dikkat çektir. */
  const uyar = useCallback((mesaj: string) => {
    setError(mesaj);
    setUyariSayaci((n) => n + 1);
  }, []);

  const satinAl = useCallback(
    async (placement: string, govde: Record<string, unknown>) => {
      setBusy(true);
      setError(null);

      // Ödemeye geçiş niyeti burada oluşuyor: sözleşme onaylanmış, alan
      // doğrulamaları geçilmiş, sipariş kaydı istenmek üzere. Düğmeye her
      // basışta değil, gerçekten ilerleyende sayılması kasıtlı.
      track("checkout_clicked", {
        calculator: urun,
        value: Number(fiyat.replace(/\./g, "").replace(",", ".")) || undefined,
        currency,
        placement,
      });

      try {
        const response = await fetch("/api/natal/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(govde),
        });
        const data = (await response.json()) as {
          success?: boolean;
          data?: {
            referenceCode?: string;
            checkoutUrl?: string;
            checkout?: { action?: string; fields?: Record<string, string> };
          };
          error?: { message?: string };
        };

        const nextCheckout = data.data?.checkout;
        const checkoutUrl = data.data?.checkoutUrl;

        if (!response.ok || !data.success || (!checkoutUrl && !nextCheckout?.action)) {
          setError(data.error?.message ?? "Sipariş başlatılamadı. Birazdan tekrar dene.");
          setBusy(false);
          return;
        }

        if (nextCheckout?.action && nextCheckout.fields) {
          // Form kendini gönderiyor; `busy` bilerek açık kalıyor ki düğme
          // ikinci bir siparişe izin vermesin.
          setCheckout({ action: nextCheckout.action, fields: nextCheckout.fields });
          return;
        }

        // Doğrudan ödeme sayfasına. Yedek ekran yine de yerinde duruyor:
        // gidiş gerçekleşmezse (eklenti engeli, geri tuşu) görünür hale gelir.
        setHandoffUrl(checkoutUrl as string);
        window.location.assign(checkoutUrl as string);
      } catch {
        setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
        setBusy(false);
      }
    },
    [urun, fiyat, currency],
  );

  /** Devir ekranlarından biri açıksa satın alma denetimleri çizilmemeli. */
  const devrediliyor = checkout !== null || handoffUrl !== null;

  return {
    busy,
    error,
    setError,
    uyariSayaci,
    uyar,
    checkout,
    handoffUrl,
    devrediliyor,
    satinAl,
  };
}
