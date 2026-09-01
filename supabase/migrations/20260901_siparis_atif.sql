-- Siparişin hangi videodan geldiğini sipariş satırında tutmak.
--
-- Reels motoru her videoya `ig_20260901_s02` gibi sabit bir kimlik veriyor ve
-- videonun gönderdiği adrese onu `utm_content` olarak ekliyor. Sitede bu
-- parametreyi okuyan bir şey yoktu; dolayısıyla "hangi video satış getirdi"
-- sorusunun cevabı hiçbir yerde yazmıyordu.
--
-- Bu sütunlar GA4'ün yerine geçmiyor, GA4'ün göremediği tek şeyi kapatıyor:
-- ödeme Shopier'in alan adında yapılıyor ve alıcı siteye oradan dönüyor. GA4
-- için bu, yönlendireni `shopier.com` olan yeni bir oturum — satın alma, onu
-- getiren videoyla aynı oturumda olmadığı için kampanyaya hiç yazılmıyor.
-- Kimlik siparişin kendisinde durursa o kopuş önemsizleşiyor.
--
-- İki dokunuş ayrı: `content_id` karar anındaki video, `ilk_content_id`
-- kişiyi Astrova'yla tanıştıran video. İkisi çoğu zaman farklı ve farklı
-- sorulara cevap veriyorlar; tek sütun tutulsaydı hangisi seçilirse diğeri
-- kaybolurdu.
--
-- Kişisel veri eklemiyor: her sütun bir kampanya etiketi. Tablonun kendisi
-- zaten yalnızca service-role tarafından okunuyor (RLS açık, politika yok).

alter table public.natal_orders
  add column if not exists content_id      text,
  add column if not exists utm_source      text,
  add column if not exists utm_medium      text,
  add column if not exists utm_campaign    text,
  add column if not exists utm_term        text,
  add column if not exists ilk_content_id  text,
  add column if not exists ilk_source      text,
  add column if not exists ilk_gun         date;

-- Ölçüm sorgusu tek kalıpta: "ödenmiş siparişleri içerik kimliğine göre say".
-- Kısmi indeks, atıfsız satırları (doğrudan gelen alıcılar) dışarıda bırakıyor
-- — onlar toplamın büyük kısmı olabilir ve indekste yer kaplamalarının
-- karşılığı yok.
create index if not exists natal_orders_content_id_idx
  on public.natal_orders (content_id, status)
  where content_id is not null;
