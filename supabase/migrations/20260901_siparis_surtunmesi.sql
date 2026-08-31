-- Satın alma sürtünmesini kaldırmak için iki değişiklik.
--
-- 1) `email` artık zorunlu değil.
--
-- Alıcı e-postasını Shopier'in ödeme sayfasında zaten yazıyor; bunu bir de
-- bizim formumuza yazdırmak aynı bilgiyi iki kez istemek demekti ve ikisi
-- birbirini tutmadığında sipariş haritayla eşleşmiyordu. Artık adres,
-- ödemenin bildirimiyle birlikte geliyor ve sipariş satırına o zaman
-- yazılıyor. Sipariş oluşturulurken adres bilinmiyor, dolayısıyla sütun boş
-- başlayabilmeli.
--
-- Bunun bir bedeli var ve saklanmıyor: adresi olmayan bekleyen bir siparişe
-- ödeme hatırlatma e-postası gönderilemiyor. Ulaşamadığımız birine hatırlatma
-- göndermek zaten mümkün değil; hatırlatma akışı bu satırları atlıyor.

alter table public.natal_orders
  alter column email drop not null;

-- Boş dizeyle NULL aynı şeyi anlatmasın: eşleştirme sorguları `is null`
-- kontrolü yapıyor ve araya '' karışırsa o kontrol sessizce yanlış çalışır.
update public.natal_orders set email = null where email = '';

alter table public.natal_orders
  drop constraint if exists natal_orders_email_bos_degil;
alter table public.natal_orders
  add constraint natal_orders_email_bos_degil
  check (email is null or length(btrim(email)) > 2) not valid;

-- 2) Ödeme bildirimini bekleyen siparişleri hızlı bulmak için kısmi indeks.
--
-- Bildirim geldiğinde ürünü eşleşen, adresi henüz boş ve ödenmemiş en yeni
-- sipariş aranıyor. Tam tablo taraması yapmasın: bekleyen sipariş sayısı
-- toplamın küçük bir kısmı ve indeks yalnızca onları tutuyor.
create index if not exists natal_orders_bekleyen_idx
  on public.natal_orders (product, created_at desc)
  where status = 'pending';
