"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

// Şifre sıfırlama.
//
// Mobil uygulama "şifremi unuttum" dediğinde Supabase bir e-posta gönderiyor ve
// o e-postadaki bağlantı buraya düşüyor. Sayfanın web'de olmasının sebebi
// pratik: kişi şifresini genellikle telefonunda değil, e-postasını açtığı
// yerde sıfırlıyor ve uygulamayı silmiş bile olabilir. Bir web sayfası her
// koşulda açılıyor.
//
// Bağlantı, oturumu URL'in fragment kısmında taşıyor. `@supabase/ssr`
// istemcisi bunu kendi yakalıyor; bizim işimiz oturumun gerçekten kurulup
// kurulmadığını beklemek — kurulmadan `updateUser` çağırmak "Auth session
// missing" hatası veriyor ve kullanıcı bunu "bağlantı bozuk" diye okuyor.

type Durum = "bekleniyor" | "hazir" | "gecersiz" | "kaydediliyor" | "tamam";

const EN_AZ = 8;

export function PasswordReset() {
  // Baslangic durumu render sirasinda hesaplaniyor, effect icinde degil:
  // effect govdesinde senkron setState cagirmak React'in kendi kuralini
  // (set-state-in-effect) ihlal ediyor ve fazladan bir cizim yaratiyor.
  const [durum, setDurum] = useState<Durum>(() =>
    createBrowserSupabaseClient() ? "bekleniyor" : "gecersiz",
  );
  const [sifre, setSifre] = useState("");
  const [tekrar, setTekrar] = useState("");
  const [hata, setHata] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    let iptal = false;

    // Oturum ya bağlantıdaki jetondan kuruluyor ya da hiç kurulmuyor.
    // `onAuthStateChange` PASSWORD_RECOVERY olayını veriyor; ama sayfa
    // olaydan sonra açılmışsa olay hiç gelmiyor, o yüzden mevcut oturuma da
    // ayrıca bakılıyor.
    const { data: abone } = supabase.auth.onAuthStateChange((_olay, oturum) => {
      if (!iptal && oturum) setDurum("hazir");
    });

    supabase.auth.getSession().then(({ data }) => {
      if (iptal) return;
      setDurum(data.session ? "hazir" : "gecersiz");
    });

    return () => {
      iptal = true;
      abone.subscription.unsubscribe();
    };
  }, []);

  async function kaydet() {
    setHata(null);

    if (sifre.length < EN_AZ) {
      setHata(`Şifre en az ${EN_AZ} karakter olmalı.`);
      return;
    }
    if (sifre !== tekrar) {
      setHata("İki şifre birbirini tutmuyor.");
      return;
    }

    const supabase = createBrowserSupabaseClient();
    if (!supabase) {
      setHata("Şu anda bağlanılamıyor. Birazdan tekrar dene.");
      return;
    }

    setDurum("kaydediliyor");
    const { error } = await supabase.auth.updateUser({ password: sifre });

    if (error) {
      setDurum("hazir");
      // Supabase'in kendi metni İngilizce ve çoğu zaman "New password should
      // be different from the old password" gibi kullanışlı bir şey söylüyor;
      // ama tahmin edilemediği için genel metne düşülüyor.
      setHata("Şifre değiştirilemedi. Bağlantı zaman aşımına uğramış olabilir.");
      return;
    }

    setDurum("tamam");
  }

  if (durum === "bekleniyor") {
    return (
      <p className="message" role="status">
        Bağlantın kontrol ediliyor…
      </p>
    );
  }

  if (durum === "gecersiz") {
    return (
      <div className="page-stack">
        <p className="message--error" role="alert">
          Bu bağlantı geçersiz ya da süresi dolmuş.
        </p>
        <p className="page-copy">
          Şifre sıfırlama bağlantıları bir saat geçerli ve yalnızca bir kez
          kullanılabiliyor. Uygulamadan yeni bir bağlantı isteyebilirsin:
          giriş ekranında <strong>Şifreni mi unuttun?</strong>
        </p>
      </div>
    );
  }

  if (durum === "tamam") {
    return (
      <div className="page-stack">
        <p className="message--success" role="status">
          Şifren değiştirildi.
        </p>
        <p className="page-copy">
          Artık Astrova uygulamasına yeni şifrenle giriş yapabilirsin. Bu sayfayı
          kapatabilirsin.
        </p>
      </div>
    );
  }

  const kaydediliyor = durum === "kaydediliyor";

  return (
    <div className="page-stack">
      <div className="field">
        <label htmlFor="yeni-sifre">Yeni şifren</label>
        <input
          id="yeni-sifre"
          type="password"
          autoComplete="new-password"
          value={sifre}
          onChange={(olay) => {
            setSifre(olay.target.value);
            setHata(null);
          }}
          placeholder="En az 8 karakter"
        />
      </div>

      <div className="field">
        <label htmlFor="yeni-sifre-tekrar">Yeni şifren (tekrar)</label>
        <input
          id="yeni-sifre-tekrar"
          type="password"
          autoComplete="new-password"
          value={tekrar}
          onChange={(olay) => {
            setTekrar(olay.target.value);
            setHata(null);
          }}
          placeholder="Aynısını bir kez daha yaz"
        />
      </div>

      {hata ? (
        <p className="message--error" role="alert">
          {hata}
        </p>
      ) : null}

      <div className="button-row">
        <button className="button" type="button" onClick={kaydet} disabled={kaydediliyor}>
          {kaydediliyor ? "Kaydediliyor…" : "Şifremi değiştir"}
        </button>
      </div>
    </div>
  );
}
