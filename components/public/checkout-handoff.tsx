"use client";

import { useEffect, useRef } from "react";

// Ödeme sayfasına devir ekranları.
//
// İki ürün de aynı sağlayıcıya, aynı iki yoldan çıkıyor — imzalı form ya da düz
// ürün bağlantısı — ve ikisinin de zor kısmı görsel değil, davranışsal: alıcı
// parasını vermeye çoktan karar vermişken ekranın ona ne söylediği. Bu yüzden
// bileşenler paylaşımda: ilişki raporunda kopyalansalardı, birinde düzeltilen
// bir kenar durum diğerinde durmaya devam ederdi.

export type Checkout = { action: string; fields: Record<string, string> };

export const CURRENCY_SYMBOL: Record<string, string> = { TRY: "₺", USD: "$", EUR: "€" };

// Sunucudaki parseNatalRequest ile aynı kural: burada geçen bir adres orada
// da geçsin, kullanıcı "sipariş başlatılamadı" diye anlamsız bir hata görmesin.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * The hand-off to Shopier.
 *
 * A real form, rendered into the page and submitted — not a redirect. The
 * fields are signed as a set and have to arrive as a set, and a GET could not
 * carry them without putting the signature in a URL, where it would be written
 * into history, server logs and the referrer header.
 *
 * It submits itself on mount, and it also has a button. The button is the point:
 * auto-submission fails quietly in more situations than it should — an extension
 * that blocks scripted navigation, a back-button restore, a browser that refuses
 * a submit it did not connect to a gesture — and a buyer who has already agreed
 * to pay must never be left looking at a page that has stopped explaining
 * itself. Without the button that failure is invisible and looks like the site
 * is broken; with it, the worst case costs one click.
 */
export function CheckoutForm({ checkout }: Readonly<{ checkout: Checkout }>) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.submit();
  }, []);

  return (
    <form
      ref={formRef}
      method="POST"
      action={checkout.action}
      acceptCharset="UTF-8"
      className="offer-card__handoff"
    >
      {Object.entries(checkout.fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <p className="message" role="status">
        Shopier&apos;in güvenli ödeme sayfasına yönlendiriliyorsun. Birkaç saniye içinde
        açılmazsa aşağıdaki düğmeye bas.
      </p>
      <div className="button-row">
        <button className="button" type="submit">
          Ödeme sayfasını aç
        </button>
      </div>
    </form>
  );
}

/**
 * Ödeme sekmesi açıldıktan sonra bu sayfada kalan ekran.
 *
 * Ödeme artık yeni bir sekmede açılıyor ve bu ekranın işi ondan sonra
 * başlıyor. Sebebi sağlayıcıda: iyzico'nun link yönteminde ödeme sonrası
 * alıcıyı bize geri döndüren bir adres yok. Aynı sekmede gidilseydi
 * ödemesini yapan alıcı sağlayıcının teşekkür sayfasında kalırdı — siteye,
 * siparişine ya da raporuna dönecek hiçbir bağlantısı olmadan. Sekme burada
 * durunca dönüş yolu da duruyor.
 *
 * İki hâli var ve ikisi birbirinin yerine geçmiyor. Sekme açıldıysa ekran
 * "işin bitince buraya dön" diyor. Açılamadıysa (açılır pencere engeli) bu
 * sayfa birazdan ödeme sayfasına gidiyor demektir ve aynı cümle alıcıyı
 * olmayan bir sekmeyi aramaya gönderirdi; orada ekran yalnızca yedek düğmeyi
 * gösteriyor.
 *
 * Eskiden burada iki şey daha vardı ve ikisi de kaldırıldı: "ödemeyi şu adresle
 * yap" uyarısı ve not edilecek bir sipariş numarası. Adres artık yalnızca
 * ödeme sayfasında bir kez yazılıyor; numara ise tarayıcıda duruyor, alıcı geri
 * döndüğünde siparişi kendiliğinden bulunuyor.
 */
export function LinkHandoff({
  url,
  yeniSekme = false,
}: Readonly<{ url: string; yeniSekme?: boolean }>) {
  return (
    <div className="offer-card__handoff">
      <p className="message" role="status">
        {yeniSekme
          ? `Ödeme sayfası yeni bir sekmede açıldı. Ödemeni tamamlayınca bu sekmeye dönebilirsin — raporun e-posta adresine gelecek.`
          : "Ödeme sayfası açılmadıysa aşağıdaki düğmeye bas."}
      </p>
      <div className="button-row">
        <a className="button" href={url} target="_blank" rel="noopener noreferrer">
          {yeniSekme ? "Ödeme sekmesini yeniden aç" : "Ödeme sayfasına git"}
        </a>
      </div>
      {yeniSekme ? (
        <p className="tiny-copy">
          Ödemeni yaptıysan yapman gereken başka bir şey yok. Siparişin tarayıcında
          saklanıyor; dilediğin zaman{" "}
          <a href="/raporumu-bul">raporumu bul</a> sayfasından durumuna bakabilirsin.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Mesafeli satış onayı.
 *
 * Ön işaretli kutu olumlu bir irade beyanı değil, o yüzden her iki üründe de
 * boş başlıyor ve satın alma onaylanana kadar geçmiyor.
 *
 * Kutunun işaretlenmesi gerektiğini alıcıya SÖYLEMEK ayrı bir iş. Sönük bir
 * düğme "burada bir şey eksik" demiyor, "bu sayfa bozuk" diyor. Bu yüzden kutu
 * üç hâlde çiziliyor:
 *
 *   · bekliyor — işaretlenmemiş, henüz denenmemiş. Amber kenarlık ve altında
 *     tek satır: "Devam etmek için bu kutuyu işaretle". Alıcı düğmeye basmadan
 *     önce ne gerektiğini görüyor.
 *   · uyarı — alıcı onaylamadan satın almaya çalıştı. Kenarlık kırmızıya
 *     dönüyor, kutu bir kez sallanıyor ve odak kutunun kendisine gidiyor.
 *   · onaylı — sakin yeşil kenarlık, uyarı satırı yok.
 *
 * `uyariSayaci` sayı, boolean değil: ikinci kez denenen bir alıcıya animasyonun
 * yeniden oynaması gerekiyor ve `true` -> `true` geçişi hiçbir şey tetiklemez.
 */
export function ContractConsent({
  accepted,
  onChange,
  uyariSayaci = 0,
}: Readonly<{
  accepted: boolean;
  onChange: (next: boolean) => void;
  uyariSayaci?: number;
}>) {
  const kutuRef = useRef<HTMLLabelElement>(null);
  const girdiRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function dikkatCek() {
      if (uyariSayaci === 0 || accepted) return;
      const kutu = kutuRef.current;
      if (!kutu) return;
      // Sınıfı söküp yeniden takmak animasyonu baştan başlatmıyor; arada bir
      // yeniden akış (reflow) okumak gerekiyor. Bu sınıf React'in yönettiği
      // className dizesinin parçası değil, o yüzden çakışmıyor.
      kutu.classList.remove("offer-card__consent--sallan");
      void kutu.offsetWidth;
      kutu.classList.add("offer-card__consent--sallan");
      girdiRef.current?.focus();
    }

    dikkatCek();
  }, [uyariSayaci, accepted]);

  const uyariyor = uyariSayaci > 0 && !accepted;
  const durumSinifi = accepted
    ? "offer-card__consent--onayli"
    : uyariyor
      ? "offer-card__consent--uyari"
      : "offer-card__consent--bekliyor";

  return (
    <label ref={kutuRef} className={`offer-card__consent ${durumSinifi}`}>
      <input
        ref={girdiRef}
        type="checkbox"
        checked={accepted}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="offer-card__consent-govde">
        <span className="tiny-copy">
          <a href="/mesafeli-satis-sozlesmesi" target="_blank" rel="noopener noreferrer">
            Mesafeli satış sözleşmesini
          </a>{" "}
          ve{" "}
          <a href="/teslimat-ve-iade" target="_blank" rel="noopener noreferrer">
            teslimat ve iade koşullarını
          </a>{" "}
          okudum, onaylıyorum. Raporum teslim edildikten sonra cayma hakkımın bulunmadığını
          biliyorum.
        </span>
        {accepted ? null : (
          /* Bekleyen hâlde ikon yok: gerçek onay kutusunun yanına bir de
             çizilmiş kutu koymak neyin tıklanacağını bulanıklaştırıyor.
             Uyarı hâlinde ünlem var, çünkü orada renk tek başına taşımamalı. */
          <span className="offer-card__consent-ipucu">
            {uyariyor ? (
              <>
                <span aria-hidden="true">⚠</span> Bu kutu işaretlenmeden satın alma
                başlamıyor.
              </>
            ) : (
              "Devam etmek için bu kutuyu işaretle."
            )}
          </span>
        )}
      </span>
    </label>
  );
}
