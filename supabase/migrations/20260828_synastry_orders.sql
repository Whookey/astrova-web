-- İkinci ürün: ilişki (sinastri) raporu.
--
-- Ayrı bir tablo değil, aynı tabloya bir `product` sütunu. Sipariş hattının
-- tamamı — ödeme bildirimi, teslimat süpürgesi, /raporumu-bul, erişim
-- jetonu, deneme sayacı — hangi ürünün satıldığını umursamıyor; hepsi
-- "ödendi mi, raporu yazıldı mı, e-postası gitti mi" üzerine kurulu. İkinci
-- bir tablo bu mantığın tamamını ikiye kopyalar ve iki kopyanın zamanla
-- birbirinden ayrılmasına izin verirdi.
--
-- Değişen tek şey rapor yazılırken hangi olgu sayfasının hazırlandığı.

alter table public.natal_orders
  add column if not exists product text not null default 'natal';

alter table public.natal_orders
  drop constraint if exists natal_orders_product_check;

alter table public.natal_orders
  add constraint natal_orders_product_check
  check (product in ('natal', 'synastry'));

-- İkinci kişinin doğum verisi. Yalnızca sinastri siparişlerinde dolu;
-- doğum haritası siparişlerinde hepsi null kalır. `buyer_name` zaten var ve
-- ilk kişinin adını tutuyor.
alter table public.natal_orders
  add column if not exists partner_name           text,
  add column if not exists partner_birth_date     date,
  add column if not exists partner_birth_time     time,
  add column if not exists partner_birth_city     text,
  add column if not exists partner_has_birth_time boolean;

-- Süpürgenin iş listesi ürün başına ayrılabilsin diye: "ödendi ama raporu
-- yok" sorgusu artık iki ürünü de kapsıyor ve hangisi olduğunu okumak
-- zorunda.
create index if not exists natal_orders_product_idx
  on public.natal_orders (product, status, created_at desc);
