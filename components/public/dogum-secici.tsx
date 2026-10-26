"use client";

// Doğum tarihi ve saati, açılır listelerle.
//
// <input type="date"> telefonda bir takvim açıyor ve 1958 doğumlu birinin
// yılına ulaşması için ay ay geri gitmesi gerekiyor; <input type="time">
// Android'de saat kadranı çiziyor. İkisi de sitenin asıl kitlesi için
// formun bittiği yerdi. Gün / Ay / Yıl ve Saat / Dakika listeleri herkesin
// tanıdığı bir şey: dokun, seç.
//
// Değer yine tek bir dize olarak tutuluyor ("1960-03-07", "14:30") ki formun
// geri kalanı ve köprüden gelen dolu adres aynı biçimi konuşsun. Yarım seçim
// boş parçalarla taşınıyor ("1960--07"); tamam olup olmadığına çağıran bakar.

const AYLAR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

const iki = (n: number) => String(n).padStart(2, "0");

const GUNLER = Array.from({ length: 31 }, (_, i) => iki(i + 1));
const SAATLER = Array.from({ length: 24 }, (_, i) => iki(i));
const DAKIKALAR = Array.from({ length: 60 }, (_, i) => iki(i));

function yillar() {
  const bu = new Date().getFullYear();
  return Array.from({ length: bu - 1920 + 1 }, (_, i) => String(bu - i));
}

export const TARIH_TAM = /^\d{4}-\d{2}-\d{2}$/;
export const SAAT_TAM = /^\d{2}:\d{2}$/;

/** Takvimde gerçekten olan bir gün mü (31 Şubat değil). */
export function tarihGecerli(deger: string) {
  if (!TARIH_TAM.test(deger)) return false;
  const [y, m, d] = deger.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

type Props = {
  id: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
};

export function DogumTarihiSecici({ id, value, onChange, disabled }: Props) {
  const [y = "", m = "", d = ""] = value.split("-");
  const yaz = (yy: string, mm: string, dd: string) => onChange(`${yy}-${mm}-${dd}`);

  return (
    <div className="secici-satir secici-satir--uc">
      <select
        id={id}
        aria-label="Gün"
        value={d}
        disabled={disabled}
        onChange={(e) => yaz(y, m, e.target.value)}
      >
        <option value="">Gün</option>
        {GUNLER.map((g) => (
          <option key={g} value={g}>
            {Number(g)}
          </option>
        ))}
      </select>
      <select
        aria-label="Ay"
        value={m}
        disabled={disabled}
        onChange={(e) => yaz(y, e.target.value, d)}
      >
        <option value="">Ay</option>
        {AYLAR.map((ad, i) => (
          <option key={ad} value={iki(i + 1)}>
            {ad}
          </option>
        ))}
      </select>
      <select
        aria-label="Yıl"
        value={y}
        disabled={disabled}
        onChange={(e) => yaz(e.target.value, m, d)}
      >
        <option value="">Yıl</option>
        {yillar().map((yil) => (
          <option key={yil} value={yil}>
            {yil}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DogumSaatiSecici({ id, value, onChange, disabled }: Props) {
  const [h = "", dk = ""] = value.split(":");

  return (
    <div className="secici-satir">
      <select
        id={id}
        aria-label="Saat"
        value={h}
        disabled={disabled}
        // Saat seçilip dakika boş bırakıldığında "00" saymak, nüfus
        // kâğıdında yalnızca saati yazan çoğu kişinin gerçek cevabı.
        onChange={(e) => onChange(`${e.target.value}:${dk || (e.target.value ? "00" : "")}`)}
      >
        <option value="">Saat</option>
        {SAATLER.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <select
        aria-label="Dakika"
        value={dk}
        disabled={disabled}
        onChange={(e) => onChange(`${h}:${e.target.value}`)}
      >
        <option value="">Dakika</option>
        {DAKIKALAR.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </div>
  );
}
