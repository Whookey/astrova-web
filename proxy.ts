import { NextResponse, type NextRequest } from "next/server";
import {
  ILK_AD,
  ILK_OMUR,
  SON_AD,
  SON_OMUR,
  dokunusOku,
  kodla,
} from "@/lib/analytics/atif";

// Kampanya parametrelerini yakalayan tek yer.
//
// Neden ara katman (Next 16'da `proxy.ts`; eski adi `middleware.ts`): kurabiye, sayfa çizilmeden önce yazılmalı. Sunucu
// bileşeninden kurabiye yazılamıyor (Next buna izin vermiyor) ve istemciden
// yazmak, betiği çalışmayan ya da çerezi kabul etmeden sayfadan çıkan
// ziyaretçiyi kaçırırdı. Ara katman isteğin kendisini görüyor ve cevabına
// kurabiyeyi ekliyor.
//
// Maliyet: kampanya parametresi taşımayan istek ilk satırda geri dönüyor.
// Sorgu dizesi boşsa `dokunusOku` hiç çağrılmıyor, kurabiye yazılmıyor ve
// cevap dokunulmadan geçiyor — yani normal trafikte bu dosya bir `if`ten
// ibaret.
//
// GİZLİLİK: yazılan tek şey kampanya etiketi. Ne IP, ne yönlendiren, ne
// gezilen sayfa. Bu ölçüm, ziyaretçinin çerez bannerındaki kararından bağımsız
// çalışıyor çünkü kişiyi tanımlayan bir veri tutmuyor: kurabiyede "bu tarayıcı
// şu videodan geldi" yazıyor, "bu kişi kim" yazmıyor.

export default function proxy(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  // En sık durum: kampanya parametresi yok. Hiçbir şey yapma.
  if (!searchParams.has("utm_source") && !searchParams.has("utm_content")) {
    return NextResponse.next();
  }

  const dokunus = dokunusOku(searchParams);
  if (!dokunus) return NextResponse.next();

  const deger = kodla(dokunus);
  const cevap = NextResponse.next();

  const ortak = {
    path: "/",
    // Shopier'den dönüşte de gönderilmesi gerekiyor — satın alma o dönüşte
    // tamamlanıyor ve atıf tam orada okunuyor.
    sameSite: "lax" as const,
    // Sunucu okuyor; tarayıcıdaki ölçüm katmanı ayrı bir yoldan öğreniyor.
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  };

  // İlk dokunuş bir kez yazılıyor. Üstüne yazmak, kişiyi Astrova'yla
  // tanıştıran videoyu silip yerine bugünkünü koymak olurdu.
  if (!request.cookies.has(ILK_AD)) {
    cevap.cookies.set(ILK_AD, deger, { ...ortak, maxAge: ILK_OMUR });
  }

  cevap.cookies.set(SON_AD, deger, { ...ortak, maxAge: SON_OMUR });

  return cevap;
}

export const config = {
  // Statik dosyalar, API uçları ve Next'in kendi varlıkları dışarıda: kampanya
  // bağlantısı her zaman bir sayfaya iniyor ve ara katmanı resimler için
  // çalıştırmak yalnızca gecikme eklerdi.
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|robots.txt|sitemap.xml|feed.xml|ads.txt|indexnow-key.txt).*)",
  ],
};
