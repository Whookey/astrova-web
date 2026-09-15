"use client";

import { useCallback, useRef, useState } from "react";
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

/**
 * Ödeme sayfası için boş bir sekme açar — tıklamanın kendi anında.
 *
 * Sıra kritik. Adres ancak `fetch` döndükten sonra biliniyor, ama o noktada
 * tıklama çoktan bitmiş sayılıyor ve tarayıcılar kullanıcı hareketine
 * bağlanamayan `window.open` çağrılarını engelliyor. Bu yüzden sekme boş
 * açılıyor ve adresi sonra yazılıyor: engellenen bir açılış değil, bekleyen
 * bir sekme.
 *
 * Neden yeni sekme: iyzico'nun link yönteminde ödeme sonrası alıcıyı bize geri
 * döndüren bir adres yok (bkz. lib/config/env.ts). Aynı sekmede gidilseydi
 * ödeme biter bitmez alıcı iyzico'nun teşekkür sayfasında kalırdı -- ne
 * siparişine, ne raporuna, ne de siteye dönecek bir bağlantısı olurdu. Sekme
 * bizde kalınca dönüş yolu da bizde kalıyor.
 *
 * `noopener` bilerek verilmiyor: özellik dizesine yazıldığında tarayıcı null
 * döndürüyor ve sekmeye adres yazmak imkânsızlaşıyor. Aynı koruma bir satır
 * aşağıda, `opener` elle koparılarak sağlanıyor.
 */
function odemeSekmesiAc(): Window | null {
  if (typeof window === "undefined") return null;

  const sekme = window.open("about:blank", "_blank");
  if (sekme) {
    try {
      sekme.opener = null;
    } catch {
      // Bazı tarayıcılar yazmaya izin vermiyor; o hâlde zaten koparılmış.
    }
  }
  return sekme;
}

export function useSatinAlma({ urun, fiyat, currency }: Girdi) {
  const [busy, setBusy] = useState(false);
  /**
   * Ayni tiklamanin iki siparise donusmesini engelleyen kilit.
   *
   * `busy` bunu tek basina yapamiyor cunku o bir state: setBusy(true)
   * cagrildiktan sonra bile, React yeniden cizene kadar olay isleyicisi
   * kapanisindaki `busy` hala false. Hizli iki tiklama (ya da dokunmatikte
   * tek bir dokunusun uretebildigi cift olay) ikisi de o eski degeri okuyor
   * ve /api/natal/order iki kez cagriliyor: veritabaninda iki 'pending'
   * satir, saticiya iki bildirim, aliciya iki ayri odeme sekmesi.
   *
   * Ref ayni anda degisiyor, yani ikinci tiklama ilkinin actigi kilidi
   * gercekten goruyor. Cagiran taraflardaki `if (busy) return` kontrolu
   * kaliyor -- o dugmenin gorunumunu yonetiyor; bu ise dogruluk kontrolu.
   */
  const kilit = useRef(false);
  const [error, setError] = useState<string | null>(null);
  // İmzalı form yolu (Ödeme API'si). Ürün bağlantısı yolunda hiç oluşmuyor.
  const [checkout, setCheckout] = useState<Checkout | null>(null);
  // Yedek ekran: doğrudan gidiş gerçekleşmezse görünür.
  const [handoffUrl, setHandoffUrl] = useState<string | null>(null);
  // Ödeme yeni bir sekmede mi açıldı, yoksa bu sekme mi devredildi.
  //
  // Devir ekranının söyleyeceği şey buna bağlı ve ikisi birbirinin yerine
  // geçmiyor: sekme açıldıysa alıcıya "işin bitince buraya dön" denmeli,
  // açılamadıysa (engelleyici eklenti) bu sayfa birazdan gidecek demektir ve
  // aynı cümle onu olmayan bir sekmeyi aramaya gönderir.
  const [yeniSekme, setYeniSekme] = useState(false);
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
      // Kilit sekme acilmadan once: engellenen ikinci tiklama bos bir sekme
      // bile actirmamali.
      if (kilit.current) return;
      kilit.current = true;

      // İlk iş, hâlâ tıklamanın içindeyken: ödeme sekmesini aç. Aşağıdaki
      // `fetch` beklendikten sonra açmaya çalışmak, engellenmeyi garantiler.
      const odemeSekmesi = odemeSekmesiAc();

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
          // Boş sekme kapanıyor: ekranda about:blank bırakmak, alıcıya ödeme
          // sayfasının açılıp bozulduğunu düşündürür.
          odemeSekmesi?.close();
          setError(data.error?.message ?? "Sipariş başlatılamadı. Birazdan tekrar dene.");
          setBusy(false);
          // Sipariş alınamadı: alıcı tekrar deneyebilmeli.
          kilit.current = false;
          return;
        }

        if (nextCheckout?.action && nextCheckout.fields) {
          // İmzalı form bu sekmede gönderiliyor -- alanlar bir POST gövdesi ve
          // açılmış boş sekmeye taşınamaz. `busy` bilerek açık kalıyor ki düğme
          // ikinci bir siparişe izin vermesin.
          odemeSekmesi?.close();
          setCheckout({ action: nextCheckout.action, fields: nextCheckout.fields });
          return;
        }

        // Ödeme sayfası bekleyen sekmeye yazılıyor. Yedek ekran her hâlde
        // çiziliyor: sekme açılamadıysa bu sayfa birazdan gidiyor, açıldıysa
        // burada kalıp alıcıya ne olduğunu anlatıyor.
        setHandoffUrl(checkoutUrl as string);
        setYeniSekme(odemeSekmesi !== null);

        if (odemeSekmesi) {
          // `replace`, `assign` değil: boş sekmenin geçmişinde about:blank
          // bırakmıyor, yani alıcının geri tuşu ödeme sayfasından boş bir
          // sayfaya değil doğrudan kapanışa gidiyor.
          odemeSekmesi.location.replace(checkoutUrl as string);
        } else {
          window.location.assign(checkoutUrl as string);
        }
      } catch {
        odemeSekmesi?.close();
        setError("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.");
        setBusy(false);
        kilit.current = false;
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
    yeniSekme,
    devrediliyor,
    satinAl,
  };
}
