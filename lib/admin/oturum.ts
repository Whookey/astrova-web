import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cronSecret, supabaseServiceRoleKey } from "@/lib/config/env";

// /admin'in tek kapısı: bir şifre.
//
// Üyelik sistemi kaldırıldı ve geri getirilmiyor; panele giren tek kişi satıcı.
// Bu yüzden kullanıcı adı, hesap ya da Supabase oturumu yok: şifre doğruysa
// imzalı bir kurabiye yazılıyor ve panel o kurabiyeye bakıyor.
//
// Şifrenin kendisi depoda yok, yalnızca tuzlu scrypt özeti var. Değiştirmek
// için yeni özet üretip ADMIN_SIFRE_OZETI'ne (Netlify ortam değişkeni) yazmak
// yeterli; kod değişmiyor:
//
//   node -e "const c=require('crypto');const s=c.randomBytes(16);console.log(s.toString('hex')+':'+c.scryptSync('YENI_SIFRE',s,32,{N:32768,r:8,p:1,maxmem:67108864}).toString('hex'))"

const VARSAYILAN_OZET =
  "d249dcc627c8978b08c294a746c15f34:a36cce673f861448646bb9ab007b22e0fd6cda629a8de4cb1317b4db85d68036";

const SIFRE_OZETI = process.env.ADMIN_SIFRE_OZETI?.trim() || VARSAYILAN_OZET;

export const OTURUM_KURABIYESI = "astrova_admin";

/** Oturum 30 gün sürüyor: panel satıcının kendi telefonunda açılıyor. */
export const OTURUM_OMRU_SN = 60 * 60 * 24 * 30;

// İmza sırrı ayrı bir değişken istemiyor: CRON_SECRET teslimat süpürgesi için
// zaten tanımlı olmak zorunda. Etiket, aynı sırla üretilen başka imzaların
// (teslim onayı) oturum yerine geçmesini engelliyor.
const ETIKET = "admin-oturum/v1";
const IMZA_SIRRI = cronSecret || supabaseServiceRoleKey;

export function sifreDogru(sifre: string): boolean {
  const [tuz, ozet] = SIFRE_OZETI.split(":");
  if (!tuz || !ozet || !sifre) return false;
  const beklenen = Buffer.from(ozet, "hex");
  const gelen = scryptSync(sifre, Buffer.from(tuz, "hex"), beklenen.length, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return timingSafeEqual(gelen, beklenen);
}

function imzala(bitis: number) {
  return createHmac("sha256", IMZA_SIRRI).update(`${ETIKET}:${bitis}`).digest("hex");
}

/** Yeni bir oturum kurabiyesinin değeri: "<bitiş>.<imza>". */
export function oturumDegeriUret(): string | null {
  if (!IMZA_SIRRI) return null;
  const bitis = Math.floor(Date.now() / 1000) + OTURUM_OMRU_SN;
  return `${bitis}.${imzala(bitis)}`;
}

export function oturumGecerli(deger: string | undefined): boolean {
  if (!IMZA_SIRRI || !deger) return false;
  const [bitisMetni, imza] = deger.split(".");
  const bitis = Number(bitisMetni);
  if (!Number.isFinite(bitis) || bitis < Date.now() / 1000 || !imza) return false;

  const gelen = Buffer.from(imza);
  const beklenen = Buffer.from(imzala(bitis));
  if (gelen.length !== beklenen.length) return false;
  return timingSafeEqual(gelen, beklenen);
}

/** Sunucu bileşeni ya da route içinde: istek bir admin oturumu taşıyor mu. */
export async function adminOturumuVar(): Promise<boolean> {
  const depo = await cookies();
  return oturumGecerli(depo.get(OTURUM_KURABIYESI)?.value);
}
