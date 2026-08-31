import { cookies } from "next/headers";

// Alıcının siparişini, hiçbir şey yazdırmadan geri bulmak.
//
// Ödeme Shopier'in sayfasında yapılıyor ve alıcı oradan siteye dönüyor. Dönen
// isteğin içinde siparişin kim olduğuna dair bir iz yok: Shopier'in bildirimi
// ayrı bir kanaldan, sunucuya geliyor. Eskiden bu boşluk alıcıya sipariş kodunu
// ezberleterek kapatılıyordu — kod ekranda gösteriliyor, e-postayla gönderiliyor
// ve raporunu isteyen kişiden geri isteniyordu.
//
// Kodu tarayıcıda tutmak aynı işi kullanıcıya hiçbir şey yaptırmadan yapıyor.
// Sipariş oluşturulurken yazılıyor, dönüşte okunuyor; alıcı yalnızca ödeme
// yapıyor ve raporunu buluyor.
//
// Kod hâlâ üretiliyor ve kayıtlarda duruyor: destek yazışmasında siparişi
// aramanın yolu o. Değişen tek şey, kullanıcının onu görmek zorunda olmaması.

const AD = "astrova_siparis";
const OMUR = 60 * 60 * 24 * 30; // 30 gün

/**
 * Kod biçimi sabit: AST- ve altı büyük harf/rakam.
 *
 * Kurabiye kullanıcının değiştirebildiği bir alan. Okunan değer doğrudan
 * sorguya girmeden önce biçimi denetleniyor — kod yalnızca bir arama anahtarı
 * olsa bile, denetlenmemiş bir girdiyi sorguya taşımak alışkanlık haline
 * gelecek bir şey değil.
 */
const BICIM = /^AST-[A-Z0-9]{6}$/;

export function siparisKoduGecerli(kod: string): boolean {
  return BICIM.test(kod);
}

export async function siparisKoduYaz(referenceCode: string): Promise<void> {
  if (!siparisKoduGecerli(referenceCode)) return;

  const kavanoz = await cookies();
  kavanoz.set(AD, referenceCode, {
    maxAge: OMUR,
    path: "/",
    sameSite: "lax", // Shopier'den dönüşte de gönderilmesi gerekiyor.
    httpOnly: false, // Sipariş durumunu tarayıcıdaki bileşen de okuyor.
    secure: process.env.NODE_ENV === "production",
  });
}

export async function siparisKoduOku(): Promise<string | null> {
  const kavanoz = await cookies();
  const deger = kavanoz.get(AD)?.value?.trim().toUpperCase() ?? "";
  return siparisKoduGecerli(deger) ? deger : null;
}
