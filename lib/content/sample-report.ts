import type { GeneratedReport } from "@/lib/report/generate";

// Yayina acik ornek rapor.
//
// Astrova'nin sattigi sey yazinin kendisi: yapay zekanin o haritaya bakip
// yazdigi yorum. Musteri onu hic gormeden odeme yapiyordu; sitede yayinlanmis
// tek bir ornek yoktu. Karliligin demo magazasinin karsiligi budur.
//
// Metin uydurulmadi: asagidaki JSON, gercek uretim hattinin (lib/report/generate)
// ciktisidir -- ayni istem, ayni dogrulayici, ayni bicim. Dogum verisi kurgusal
// ve sabit; gezegen konumlari sayfada her istekte efemeristen yeniden
// hesaplandigi icin basliklar metinle her zaman ayni haritayi anlatir.

export const SAMPLE_BIRTH = {
  birth_date: "1994-03-12",
  birth_time: "07:45:00",
  birth_city: "İstanbul",
  has_birth_time: true,
} as const;

export const SAMPLE_REPORT: GeneratedReport = {
  "opening": "Haritanız, 12. evde yoğunlaşan Balık burcu enerjisiyle derin bir içsel okyanusu ve bilinçdışı temaları hayatınızın merkezine yerleştiriyor. Güneş, Ay, Mars ve Satürn'ün bu alandaki birlikteliği, dış dünyadaki gürültüden ziyade yalnızlıkta, yaratıcı çalışmalarda ve kolektif yardımlaşmada kendinizi bulduğunuzu gösteriyor. Koç yükselenin getirdiği dışsal canlılık ile bu derin içe dönüklük arasındaki köprüyü kurmak, yaşam yolculuğunuzun en belirgin dinamiklerinden birini oluşturuyor.",
  "planets": [
    {
      "planet": "sun",
      "text": "Balık burcunda ve 12. evde yer alan Güneş, kimliğinizi ve yaşam enerjinizi gözlerden uzak, sessiz ve ruhsal alanlarda bulduğunuzu gösterir. Ay ile olan çok yakın teması ve Neptün'den aldığı destekleyici akış, yaratıcı gücünüzü, sezgilerinizi ve rüyalarınızı hayatınızı yönlendiren güçlü bir fener haline getiriyor."
    },
    {
      "planet": "moon",
      "text": "12. evde ve Balık burcunda konumlanan Ay, duygusal dünyanızın sınır tanımaz bir hassasiyete ve empati yeteneğine sahip olduğunu gösterir. Güneş ve Neptün ile kurduğu güçlü bağlar sayesinde, başkalarının acılarını derinden hissedebilir, sanatsal ya da manevi kanallarla bu yoğun hisleri şifalandıracak yollar bulabilirsiniz."
    },
    {
      "planet": "mercury",
      "text": "Zihniniz ve iletişim tarzınız, Kova burcunda ve 11. evde yer alan Merkür ile sıra dışı, geleceğe yönelik ve toplumsal odaklı çalışır. Ancak Plüton ile olan gerilimli teması, düşüncelerinizi ifade ederken ya da arkadaşlık ilişkilerinizde bazen takıntılı, şüpheci veya fazlasıyla kontrolcü yaklaşımlara bürünmenize yol açabilir."
    },
    {
      "planet": "venus",
      "text": "Koç burcunda ve 1. evde bulunan Venüs, kendinizi dış dünyaya sunarken oldukça cesur, hevesli ve çekici bir duruş sergilemenizi sağlar. İlişkilerde ilk adımı atmaktan çekinmeyen, bağımsızlığına düşkün ve arzularını doğrudan yansıtan bir kimlik çizersiniz."
    },
    {
      "planet": "mars",
      "text": "Haritanızın yöneticisi olan Mars, Balık burcunda ve 12. evde yer alarak eyleme geçme gücünüzü daha çok perde arkasında, gizli veya manevi alanlarda çalıştırır. Satürn ile yan yana durması ve Plüton'dan aldığı sert etki, fiziksel enerjinizi veya öfkenizi doğrudan ortaya koymakta zorlanmanıza, zaman zaman kendinizi sabote etme eğilimine yol açabilir."
    },
    {
      "planet": "jupiter",
      "text": "Akrep burcunda ve geri harekette olan Jüpiter 8. evinizde yer alarak, krizler, ortaklaşa kaynaklar ve psikolojik dönüşüm süreçlerinden büyük bilgelikler kazanacağınızı gösterir. Başkalarının gizli yönlerini çözme yeteneğiniz ve sezgisel derinliğiniz, hayatın krizli anlarında sizin için en büyük koruyucu kaynağa dönüşür."
    },
    {
      "planet": "saturn",
      "text": "Balık burcunda ve 12. evde yer alan Satürn, sınır çizmekte zorlandığınız ruhsal ve kolektif alanlarda size disiplin ve sorumluluk getirmeye çalışır. Mars ile kurduğu yakınlık, içinizde biriken enerjiyi somut ve yapılandırılmış çalışmalara dönüştürmeniz için size bir nevi içsel denetim mekanizması sağlar."
    },
    {
      "planet": "uranus",
      "text": "Oğlak burcunda ve 10. evde yer alan Uranüs, kariyerinizde ve toplumsal statünüzde geleneksel yolların dışına çıkma arzunuzu tetikler. Yaşıtlarınızla paylaştığınız bu burç yerleşimi, tepe noktasındaki konumu, Neptün ile birlikteliği ve Plüton ile olan uyumu sayesinde iş hayatınızda devrimci, özgürlükçü ve vizyoner adımlar atmanızı sağlar."
    },
    {
      "planet": "neptune",
      "text": "Oğlak burcunda ve 10. evde bulunan Neptün, mesleki hedeflerinize ve toplumsal imajınıza idealist, sanatsal veya mistik bir boyut katar. Uranüs ile olan yakınlığı, Güneş ve Ay'dan aldığı destekleyici açılarla birleşerek, sezgisel ve yaratıcı vizyonunuzu kariyerinizde somut başarılara dönüştürme potansiyeli sunar."
    },
    {
      "planet": "pluto",
      "text": "Akrep burcunda geri harekette ve 8. evde konumlanan Plüton, güç, kontrol ve dönüşüm temalarını hayatınızın en derin katmanlarında deneyimleyeceğinizi gösterir. Merkür ve Mars ile kurduğu zorlayıcı bağlar, zihinsel süreçlerinizde ve eylemlerinizde derin bir araştırma arzusunu, bazen de güç savaşlarını ve içsel gerilimleri tetikler."
    }
  ],
  "angles": "Yükselen burcunuz olan Koç, dış dünyaya karşı cesur, doğrudan ve enerjik bir ilk izlenim vermenizi sağlar. Ancak haritanızın yöneticisi olan Mars'ın Balık burcunda ve 12. evde gizlenmiş olması, bu dışsal hareketliliğin arkasında son derece hassas ve içe dönük bir yapının yattığını gösterir. Kariyer alanınızı yöneten Oğlak burcundaki Tepe Noktası (MC) ise, hayat hedeflerinizde ciddiyet, disiplin ve toplumsal başarıyı arzuladığınızı, bu hedeflere ulaşırken sezgisel gücünüzü de işin içine katmanız gerektiğini vurgular.",
  "aspects": [
    {
      "a": "sun",
      "b": "moon",
      "text": "Bilinçli hedefleriniz ile duygusal ihtiyaçlarınız tam bir uyum içinde çalışarak, kendinizle barışık olmanızı ve içsel motivasyonunuzu yüksek tutmanızı sağlar."
    },
    {
      "a": "mars",
      "b": "saturn",
      "text": "Eyleme geçme arzunuz ile kurallar ve engeller arasında sıkışmışlık hissi yaratabilir, ancak bu durum sabırlı ve disiplinli çalışarak büyük işler başarma gücü de verir."
    },
    {
      "a": "sun",
      "b": "neptune",
      "text": "Hayal gücünüzü ve yaratıcılığınızı doğrudan kimliğinizle birleştirerek, sanatsal vizyonunuzu ve manevi yönünüzü akıcı bir şekilde ortaya koymanıza yardımcı olur."
    },
    {
      "a": "moon",
      "b": "neptune",
      "text": "Duygusal algılarınızı son derece hassaslaştırarak çevrenizdeki enerjileri kolayca hissetmenizi sağlar ve sanatsal üretimler için derin bir ilham kaynağı sunar."
    },
    {
      "a": "uranus",
      "b": "neptune",
      "text": "Sıra dışı fikirler ile idealist vizyonları bir araya getirerek, kariyerinizde yenilikçi ve geleceğe yön veren tasarımlar yapmanıza zemin hazırlar."
    },
    {
      "a": "mercury",
      "b": "pluto",
      "text": "Zihninizi adeta bir dedektif gibi çalıştırarak olayların arkasındaki gizli gerçekleri görmenizi sağlar, ancak şüpheciliğe ve zihinsel takıntılara karşı dikkatli olmalısınız."
    },
    {
      "a": "mars",
      "b": "pluto",
      "text": "İçsel enerjinizde ve arzularınızda muazzam bir güç birikimi yaratır; bu gücü yıkıcı mücadeleler yerine derin dönüşüm gerektiren zorlu projelerde kullanmayı öğrenmelisiniz."
    }
  ],
  "balance": "Haritanızda su elementinin aşırı baskınlığı (6 gösterge) size muazzam bir sezgisellik, empati ve yaratıcılık verirken, ateş ve hava elementlerinin azlığı fikirlerinizi mantıksal bir çerçeveye oturtmakta ve eyleme dökmekte zorlanabileceğinizi gösterir. Değişken niteliğin yoğunluğu (4 gösterge) şartlara uyum sağlamanızı kolaylaştırsa da, kararlılık ve süreklilik gerektiren konularda ekstra çaba sarf etmeniz gerekebilir. Bu denge, duygusal yoğunluğunuzu zihinsel planlama ve somut adımlarla desteklemeyi öğrenmeniz gerektiğine işaret eder.",
  "closing": [
    "Zihninizde biriken yoğun düşünceleri ve Plütonik şüpheleri hafifletmek için, arkadaş çevrenizle olan iletişiminizde güç savaşlarından kaçının ve fikirlerinizi daha esnek paylaşmaya çalışın.",
    "12. evdeki Mars ve Satürn baskısını hafifletmek adına, enerjinizi doğrudan dış dünyaya yansıtmak yerine, tek başınıza yürütebileceğiniz yaratıcı veya manevi projelere yönlendirin.",
    "Kariyerinizdeki vizyoner hedefleri gerçekleştirmek için, yükselen Koç'un getirdiği cesareti kullanıp, sezgilerinizle şekillendirdiğiniz projeleri somut iş planlarına dönüştürün."
  ],
  "model": "google/gemini-3.5-flash",
  "attempts": 1
};
