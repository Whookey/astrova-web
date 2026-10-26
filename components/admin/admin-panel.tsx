"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cityOptions, DEFAULT_CITY_NAME } from "@/lib/astrology/cities";
import {
  DogumSaatiSecici,
  DogumTarihiSecici,
  SAAT_TAM,
  TARIH_TAM,
} from "@/components/public/dogum-secici";

// Satıcının paneli: doğum bilgisini gir, analizi ücretsiz hazırla, bağlantısını
// Instagram mesajından gönder.
//
// Üretim yarım dakika kadar sürüyor ve sunucuda kendi çağrısı olarak
// çalışıyor; panel birkaç saniyede bir durumu soruyor. Sayfa kapansa bile
// kayıt duruyor — alttaki listeden hazır olduğunda alınabilir.

type Urun = "natal" | "synastry";

type Kayit = {
  id: string;
  kod: string;
  ad: string;
  partner: string;
  urun: Urun;
  dogum: string;
  sehir: string;
  hazir: boolean;
  kaldi: boolean;
  hata: string | null;
  deneme: number;
  adres: string | null;
  tarih: string;
};

type Kisi = {
  ad: string;
  tarih: string;
  saat: string;
  saatYok: boolean;
  sehir: string;
};

const BOS_KISI: Kisi = { ad: "", tarih: "", saat: "", saatYok: false, sehir: DEFAULT_CITY_NAME };

const kisiTamam = (k: Kisi) => TARIH_TAM.test(k.tarih) && (k.saatYok || SAAT_TAM.test(k.saat));

function mesajMetni(kayit: Kayit) {
  const ne = kayit.urun === "synastry" ? "İlişki analiziniz" : "Doğum haritası analizin";
  return `Merhaba! ${ne} hazır 🌟\n\nBuradan okuyabilirsin:\n${kayit.adres}`;
}

async function oku<T>(cevap: Response): Promise<T> {
  const veri = (await cevap.json()) as { success?: boolean; data?: T; error?: { message?: string } };
  if (!cevap.ok || !veri.success || !veri.data) {
    throw new Error(veri.error?.message ?? "İşlem yapılamadı.");
  }
  return veri.data;
}

function KisiAlanlari({
  onEk,
  baslik,
  kisi,
  degistir,
  adZorunlu,
}: {
  onEk: string;
  baslik: string;
  kisi: Kisi;
  degistir: (k: Kisi) => void;
  adZorunlu: boolean;
}) {
  return (
    <fieldset className="admin-kisi">
      <legend>{baslik}</legend>
      <div className="field">
        <label htmlFor={`${onEk}-ad`}>Adı{adZorunlu ? "" : " (isteğe bağlı)"}</label>
        <input
          id={`${onEk}-ad`}
          type="text"
          maxLength={80}
          value={kisi.ad}
          onChange={(e) => degistir({ ...kisi, ad: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${onEk}-tarih`}>Doğum günü</label>
        <DogumTarihiSecici
          id={`${onEk}-tarih`}
          value={kisi.tarih}
          onChange={(tarih) => degistir({ ...kisi, tarih })}
        />
      </div>
      <div className="field">
        <label htmlFor={`${onEk}-saat`}>Doğum saati</label>
        <DogumSaatiSecici
          id={`${onEk}-saat`}
          value={kisi.saat}
          disabled={kisi.saatYok}
          onChange={(saat) => degistir({ ...kisi, saat })}
        />
      </div>
      <label className="checkbox-row" htmlFor={`${onEk}-saatyok`}>
        <input
          id={`${onEk}-saatyok`}
          type="checkbox"
          checked={kisi.saatYok}
          onChange={(e) => degistir({ ...kisi, saatYok: e.target.checked })}
        />
        <span>Doğum saati bilinmiyor</span>
      </label>
      <div className="field">
        <label htmlFor={`${onEk}-sehir`}>Doğduğu şehir</label>
        <select
          id={`${onEk}-sehir`}
          value={kisi.sehir}
          onChange={(e) => degistir({ ...kisi, sehir: e.target.value })}
        >
          {cityOptions.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

function SonucKarti({ kayit, tekrarDene }: { kayit: Kayit; tekrarDene: (id: string) => void }) {
  const [kopyalandi, setKopyalandi] = useState<string | null>(null);

  async function kopyala(metin: string, ne: string) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalandi(ne);
    } catch {
      window.prompt("Kopyala:", metin);
    }
  }

  const kim = kayit.partner ? `${kayit.ad} & ${kayit.partner}` : kayit.ad || kayit.kod;

  if (!kayit.hazir) {
    return (
      <div className="admin-sonuc">
        <p className="admin-sonuc__baslik">
          {kim} · <span className="tiny-copy">{kayit.kod}</span>
        </p>
        {kayit.kaldi ? (
          <p className="message--error">Analiz yazılamadı{kayit.hata ? `: ${kayit.hata}` : "."}</p>
        ) : (
          <p className="message" role="status">
            Hazırlanıyor… Genelde 30–60 saniye sürüyor, bu sayfa kendiliğinden güncellenir.
          </p>
        )}
        <button type="button" className="button--ghost" onClick={() => tekrarDene(kayit.id)}>
          Tekrar dene
        </button>
      </div>
    );
  }

  return (
    <div className="admin-sonuc admin-sonuc--hazir">
      <p className="admin-sonuc__baslik">
        ✅ {kim} · <span className="tiny-copy">{kayit.kod}</span>
      </p>
      {kayit.adres ? (
        <>
          <p className="admin-sonuc__adres">{kayit.adres}</p>
          <div className="inline-actions">
            <button
              type="button"
              className="button"
              onClick={() => kopyala(mesajMetni(kayit), "mesaj")}
            >
              Mesajı Kopyala
            </button>
            <button
              type="button"
              className="button--ghost"
              onClick={() => kopyala(kayit.adres ?? "", "bağlantı")}
            >
              Yalnızca bağlantı
            </button>
            <a className="button--ghost" href={kayit.adres} target="_blank" rel="noopener noreferrer">
              Aç
            </a>
            <a className="button--ghost" href={`/api/admin/pdf?id=${kayit.id}`}>
              PDF indir
            </a>
          </div>
          {kopyalandi ? (
            <p className="tiny-copy">
              {kopyalandi === "mesaj"
                ? "Kopyalandı — Instagram mesajına yapıştırıp gönder."
                : "Bağlantı kopyalandı."}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export function AdminPanel() {
  const [urun, setUrun] = useState<Urun>("natal");
  const [kisi, setKisi] = useState<Kisi>(BOS_KISI);
  const [partner, setPartner] = useState<Kisi>(BOS_KISI);
  const [email, setEmail] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  const zamanlayici = useRef<ReturnType<typeof setInterval> | null>(null);

  const listeyiYenile = useCallback(async () => {
    try {
      const veri = await oku<{ kayitlar: Kayit[] }>(await fetch("/api/admin/rapor"));
      setKayitlar(veri.kayitlar);
      return veri.kayitlar;
    } catch {
      return null;
    }
  }, []);

  // Hazırlanan bir kayıt varken birkaç saniyede bir liste yenileniyor; hepsi
  // hazırsa duruyor.
  const izle = useCallback(() => {
    if (zamanlayici.current) return;
    zamanlayici.current = setInterval(async () => {
      const liste = await listeyiYenile();
      if (liste && liste.every((k) => k.hazir || k.kaldi) && zamanlayici.current) {
        clearInterval(zamanlayici.current);
        zamanlayici.current = null;
      }
    }, 4000);
  }, [listeyiYenile]);

  useEffect(() => {
    const ilk = setTimeout(async () => {
      const liste = await listeyiYenile();
      if (liste?.some((k) => !k.hazir && !k.kaldi)) izle();
    }, 0);
    return () => {
      clearTimeout(ilk);
      if (zamanlayici.current) clearInterval(zamanlayici.current);
      zamanlayici.current = null;
    };
  }, [listeyiYenile, izle]);

  const iliski = urun === "synastry";
  const hazir =
    kisiTamam(kisi) &&
    (!iliski || (kisiTamam(partner) && kisi.ad.trim().length >= 2 && partner.ad.trim().length >= 2));

  async function gonder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mesgul || !hazir) return;
    setMesgul(true);
    setHata(null);
    try {
      await oku<{ id: string }>(
        await fetch("/api/admin/rapor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            urun,
            ad: kisi.ad,
            email: email.trim(),
            birthDate: kisi.tarih,
            birthTime: kisi.saatYok ? "" : kisi.saat,
            hasBirthTime: !kisi.saatYok,
            cityName: kisi.sehir,
            ...(iliski
              ? {
                  partnerName: partner.ad,
                  partnerBirthDate: partner.tarih,
                  partnerBirthTime: partner.saatYok ? "" : partner.saat,
                  partnerHasBirthTime: !partner.saatYok,
                  partnerCityName: partner.sehir,
                }
              : {}),
          }),
        }),
      );
      setKisi(BOS_KISI);
      setPartner(BOS_KISI);
      setEmail("");
      await listeyiYenile();
      izle();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setHata(e instanceof Error ? e.message : "İşlem yapılamadı.");
    } finally {
      setMesgul(false);
    }
  }

  async function tekrarDene(id: string) {
    try {
      await fetch(`/api/admin/rapor?id=${encodeURIComponent(id)}&tekrar=1`);
    } finally {
      await listeyiYenile();
      izle();
    }
  }

  async function cik() {
    await fetch("/api/admin/giris", { method: "DELETE" });
    window.location.reload();
  }

  const sonKayit = kayitlar[0];

  return (
    <div className="page-stack admin-panel">
      <header className="admin-ust">
        <h1 className="section-title">Astrova Yönetim</h1>
        <button type="button" className="button--ghost" onClick={cik}>
          Çıkış
        </button>
      </header>

      {sonKayit ? <SonucKarti kayit={sonKayit} tekrarDene={tekrarDene} /> : null}

      <form className="card form-grid buyuk-form" onSubmit={gonder}>
        <div className="admin-sekmeler" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={!iliski}
            className={!iliski ? "admin-sekme admin-sekme--secili" : "admin-sekme"}
            onClick={() => setUrun("natal")}
          >
            Doğum Haritası Analizi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={iliski}
            className={iliski ? "admin-sekme admin-sekme--secili" : "admin-sekme"}
            onClick={() => setUrun("synastry")}
          >
            İlişki Analizi
          </button>
        </div>

        <KisiAlanlari
          onEk="a"
          baslik={iliski ? "Birinci kişi" : "Kişi"}
          kisi={kisi}
          degistir={setKisi}
          adZorunlu={iliski}
        />

        {iliski ? (
          <KisiAlanlari
            onEk="b"
            baslik="İkinci kişi"
            kisi={partner}
            degistir={setPartner}
            adZorunlu
          />
        ) : null}

        <div className="field">
          <label htmlFor="admin-email">Müşterinin e-postası (isteğe bağlı)</label>
          <input
            id="admin-email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Boş bırakırsan PDF senin adresine gelir"
          />
        </div>

        {hata ? (
          <p className="message--error" role="alert">
            {hata}
          </p>
        ) : null}

        <button className="button button--block" type="submit" disabled={mesgul || !hazir}>
          {mesgul ? "Kaydediliyor…" : "Analizi Ücretsiz Hazırla"}
        </button>
      </form>

      {kayitlar.length > 1 ? (
        <section className="card page-stack">
          <h2 className="section-title">Önceki analizler</h2>
          {kayitlar.slice(1).map((k) => (
            <SonucKarti key={k.id} kayit={k} tekrarDene={tekrarDene} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
