export function JsonLd({
  data,
}: Readonly<{
  data: Record<string, unknown>;
}>) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialize(data) }}
    />
  );
}

/**
 * JSON'u bir <script> govdesine yazmak duz JSON.stringify degildir.
 *
 * HTML ayristirici script'in icini okumaz, yalnizca kapanis etiketini arar:
 * metnin herhangi bir yerinde gecen "</script>" dizisi -- bir baslik ya da
 * aciklama alaninin ortasinda bile olsa -- bloku orada kapatir ve geri kalani
 * sayfaya HTML olarak dusurur. Ayni sekilde "<!--" blogu yorumun icine alir.
 *
 * Bugun bu alanlarin hepsi bizim yazdigimiz deterministik metinlerden geliyor,
 * yani acik bir XSS yolu yok. Ama structured data'nin bir gun veritabanindan
 * ya da editoryal bir alandan beslenmesi tek satirlik bir degisiklik; o gun
 * bu dosyanin hatirlanmasi gerekirdi. `<` ve `&` kacisli yazildiginda JSON
 * ayni JSON kaliyor (JSON.parse ikisini de cozuyor) ve ayristirici artik
 * govdenin icinde bir etiket goremiyor.
 */
function serialize(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, "\u003c")
    .replace(/>/g, "\u003e")
    .replace(/&/g, "\u0026");
}
