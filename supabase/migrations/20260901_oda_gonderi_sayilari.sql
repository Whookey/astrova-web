-- Oda başına gönderi sayısı, tek sorguda.
--
-- Keşfet ekranı on iki odayı birden gösteriyor ve her oda için ayrı bir COUNT
-- atıyordu. Yanına günün yorumu da burç başına ayrı çekilince ekran her
-- açılışta 24 sorgu demekti — hepsi paralel, ama ekranın tamamı en yavaş
-- olanını bekliyor ve bağlantı sayısı da bir kaynak.
--
-- Fonksiyon `is_deleted = false` süzgecini içeride tutuyor: sayıyı çağıran
-- tarafın hatırlamasına bırakmak, silinmiş gönderilerin bir gün sayıya
-- karışması demek.
--
-- SECURITY DEFINER: `posts` üzerinde RLS var ve sayı, okuma izni olmayan
-- gönderileri de kapsamalı — oda kartındaki sayı bir toplam, kişiye özel bir
-- liste değil. Fonksiyon yalnızca sayı döndürüyor; hiçbir gönderi içeriği
-- dışarı çıkmıyor.
--
-- `search_path` sabitleniyor: SECURITY DEFINER bir fonksiyonda arama yolunu
-- açık bırakmak, çağıranın kendi şemasındaki bir `posts` tablosunu buraya
-- taşıyabilir.

create or replace function public.get_room_post_counts()
returns table (room_zodiac_sign text, post_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select p.room_zodiac_sign, count(*) as post_count
  from public.posts p
  where p.is_deleted = false
    and p.room_zodiac_sign is not null
  group by p.room_zodiac_sign;
$$;

-- Odalar girişsiz de okunuyor (misafir akışı), o yüzden anon da çağırabilmeli.
grant execute on function public.get_room_post_counts() to anon, authenticated;

-- Gruplama her çağrıda tabloyu taramasın.
create index if not exists posts_room_zodiac_sign_idx
  on public.posts (room_zodiac_sign)
  where is_deleted = false and room_zodiac_sign is not null;
