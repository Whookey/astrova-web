import { INSTAGRAM_HESABI, INSTAGRAM_MESAJ_ADRESI, MESAJ_KELIMESI } from "@/lib/content/iletisim";

// Haritanın yorumunu istemenin en kolay yolu: Instagram'dan bir mesaj.
//
// Kart bilgisi yok, form yok, e-posta yok. Kişi zaten Instagram'da; Reels'i
// oradan izleyip buraya geldi. Mesajda doğum bilgisini yazıyor, analiz
// hazırlanıp bağlantısı ona gönderiliyor ve ödeme orada konuşuluyor.
//
// `vurgulu`: sonuç ekranında bu kart sayfanın tek birincil eylemi ve düğmesi
// dolu. Ana sayfada formun altında duruyor — orada birincil eylem formun
// kendisi, bu yüzden aynı çağrı bir metin bağı olarak veriliyor.

export function DmTeklifi({ vurgulu = false }: { vurgulu?: boolean }) {
  return (
    <section className="card dm-teklifi" id="mesaj">
      <span className="eyebrow">Sana özel yorum</span>
      <h2 className="section-title">
        {vurgulu ? "Haritanın ne anlattığını öğrenmek ister misin?" : "Haritanı biz yorumlayalım"}
      </h2>
      <p className="page-copy">
        Haritanı senin için okuyup ne anlama geldiğini sade bir dille yazıyoruz. Bize Instagram&apos;dan
        mesaj atman yeterli.
      </p>

      <ol className="dm-teklifi__adimlar">
        <li>
          Instagram&apos;dan bize <strong>&quot;{MESAJ_KELIMESI}&quot;</strong> yaz.
        </li>
        <li>Doğum günün, saatin ve şehrin sorulur.</li>
        <li>Hazırlanan yorumun bağlantısı mesajla sana gelir.</li>
      </ol>

      {vurgulu ? (
        <div className="button-row">
          <a
            className="button button--block dm-teklifi__dugme"
            href={INSTAGRAM_MESAJ_ADRESI}
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram&apos;dan Mesaj At
          </a>
        </div>
      ) : (
        <p className="dm-teklifi__bag">
          <a href={INSTAGRAM_MESAJ_ADRESI} target="_blank" rel="noopener noreferrer">
            Instagram&apos;dan mesaj at → @{INSTAGRAM_HESABI}
          </a>
        </p>
      )}

      <p className="tiny-copy">Kart bilgisi girmen gerekmez; ödemeyi mesajda birlikte konuşuruz.</p>
    </section>
  );
}
