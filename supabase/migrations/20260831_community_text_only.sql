-- Topluluk: yalnizca yazi, hiz siniri ve bildirim tercihleri.
--
-- Uc ayri kural, ucu de sunucuda. Istemci tarafinda ayni kontroller var ama
-- onlar yalnizca kullaniciya anlasilir bir cevap vermek icin: uygulamayi
-- degistiren biri hepsini atlayabiliyor. Kuralin gercekten var olmasi icin
-- veritabaninda durmasi gerekiyor.
--
-- Migration bozucu degil: hicbir sutun dusurulmuyor, hicbir satir silinmiyor.
-- Eski gonderilerdeki image_urls verisi yerinde kaliyor; yalnizca yeni
-- satirlar kisitlaniyor. Veri kaybi geri alinamayan tek hata turu.

-- ---------------------------------------------------------------------------
-- 1) Yalnizca yazi
-- ---------------------------------------------------------------------------
--
-- Kisit NOT VALID olarak ekleniyor: mevcut satirlar taranmiyor ve dogrulanmiyor,
-- ama bundan sonraki her INSERT ve UPDATE icin gecerli. Gecmiste gorsel iceren
-- gonderiler varsa migration onlarda patlamiyor -- uygulama zaten o alani hic
-- okumuyor, dolayisiyla gorunmuyorlar.
--
-- Bosluk kontrolu sutun tipine gore secililiyor. image_urls bazi kurulumlarda
-- text[], bazilarinda jsonb: yanlis tipe gore yazilmis tek bir ifade,
-- migration'in uygulandigi anda patlar ve o an geri donmesi en zor an.
do $$
declare
  sutun_tipi text;
  ifade text;
begin
  select data_type into sutun_tipi
  from information_schema.columns
  where table_schema = 'public' and table_name = 'posts' and column_name = 'image_urls';

  if sutun_tipi is null then
    return;  -- sutun yok, kisitlanacak bir sey de yok
  end if;

  if exists (select 1 from pg_constraint where conname = 'posts_text_only') then
    return;
  end if;

  if sutun_tipi = 'ARRAY' then
    ifade := 'image_urls is null or cardinality(image_urls) = 0';
  elsif sutun_tipi in ('jsonb', 'json') then
    ifade := 'image_urls is null or jsonb_array_length(image_urls::jsonb) = 0';
  else
    -- Beklenmeyen bir tip: kisit eklenmiyor. Uygulama zaten bos gonderiyor ve
    -- tahmin ustune yazilmis bir kisit, calisan bir tabloyu bozabilir.
    raise notice 'posts.image_urls beklenmeyen tipte (%), posts_text_only eklenmedi', sutun_tipi;
    return;
  end if;

  execute format(
    'alter table public.posts add constraint posts_text_only check (%s) not valid',
    ifade
  );
end
$$;

-- Gonderi turu de yaziya sabitleniyor. Ayni kural iki yerden korunuyor cunku
-- ikisi ayri seyi engelliyor: biri dosyayi, digeri "bu bir video gonderisi"
-- diyen bir satiri.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'posts' and column_name = 'kind'
  ) and not exists (
    select 1 from pg_constraint where conname = 'posts_kind_text_only'
  ) then
    alter table public.posts
      add constraint posts_kind_text_only
      check (kind is null or kind in ('text', 'prompt', 'repost'))
      not valid;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2) Hiz siniri
-- ---------------------------------------------------------------------------
--
-- Sinirlar bilerek gevsek. Siki bir sinir, toplulugu ayakta tutan azinligi
-- cezalandiriyor; otomatik gonderim yapan bir hesap zaten ilk on saniyede
-- asiyor. Buradaki sayilar "normal bir insanin ulasamayacagi" seviyede.
--
-- Sayim her INSERT'te bir kez calisiyor ve (user_id, created_at) indeksiyle
-- destekleniyor; indekssiz bu tetikleyici, akisi yavaslatan seyin kendisi olurdu.

create index if not exists posts_user_created_idx
  on public.posts (user_id, created_at desc);

create index if not exists post_comments_user_created_idx
  on public.post_comments (user_id, created_at desc);

create or replace function public.check_post_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  kullanici uuid;
  son_dakika integer;
  son_gun integer;
begin
  -- Sunucu tarafi isler icin sinir yok: hiz siniri son kullaniciyi
  -- kisitlamak icin var, guvenilen bir is icin degil. Topluluk tohumlama
  -- isi tek bir hesapla arka arkaya gonderi yaziyor ve bu tetikleyici
  -- onu ilk dakikada durdururdu.
  begin
    kullanici := auth.uid();
  exception when others then
    kullanici := null;
  end;
  if kullanici is null then
    return new;
  end if;

  select count(*) into son_dakika
  from public.posts
  where user_id = new.user_id and created_at > now() - interval '1 minute';

  if son_dakika >= 3 then
    raise exception 'Cok hizli gonderi paylasiyorsun. Bir dakika bekle.'
      using errcode = 'check_violation';
  end if;

  select count(*) into son_gun
  from public.posts
  where user_id = new.user_id and created_at > now() - interval '1 day';

  if son_gun >= 20 then
    raise exception 'Bugunluk gonderi sinirina ulastin.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists posts_rate_limit on public.posts;
create trigger posts_rate_limit
  before insert on public.posts
  for each row execute function public.check_post_rate();

create or replace function public.check_comment_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  kullanici uuid;
  son_dakika integer;
begin
  -- Sunucu tarafi isler icin sinir yok: hiz siniri son kullaniciyi
  -- kisitlamak icin var, guvenilen bir is icin degil. Topluluk tohumlama
  -- isi tek bir hesapla arka arkaya gonderi yaziyor ve bu tetikleyici
  -- onu ilk dakikada durdururdu.
  begin
    kullanici := auth.uid();
  exception when others then
    kullanici := null;
  end;
  if kullanici is null then
    return new;
  end if;

  select count(*) into son_dakika
  from public.post_comments
  where user_id = new.user_id and created_at > now() - interval '1 minute';

  if son_dakika >= 10 then
    raise exception 'Cok hizli yorum yaziyorsun. Biraz yavasla.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists post_comments_rate_limit on public.post_comments;
create trigger post_comments_rate_limit
  before insert on public.post_comments
  for each row execute function public.check_comment_rate();

-- ---------------------------------------------------------------------------
-- 3) Bildirim tercihleri
-- ---------------------------------------------------------------------------
--
-- Her kategori icin ayri bir anahtar, cunku tek bir "bildirimler acik/kapali"
-- anahtari insanlari hep kapaliya itiyor: bir tanesi rahatsiz ettiginde hepsi
-- kapatiliyor ve bir daha acilmiyor.
--
-- Saat dilimi burada duruyor cunku gunluk burc bildirimi kisinin sabahinda
-- gitmek zorunda. Sunucunun saatiyle gonderilen bir "gunaydin" bildirimi,
-- birinin gece ucunda telefonunu titretiyor -- uygulamanin silindigi an tam
-- olarak o an.
create table if not exists public.notification_preferences (
  user_id           uuid primary key references auth.users (id) on delete cascade,

  likes             boolean not null default true,
  comments          boolean not null default true,
  follows           boolean not null default true,
  messages          boolean not null default true,
  mentions          boolean not null default true,
  room_activity     boolean not null default false,
  daily_horoscope   boolean not null default true,
  announcements     boolean not null default true,

  -- IANA saat dilimi adi ('Europe/Istanbul'). Metin olarak tutuluyor:
  -- Postgres'in timezone tipi yok ve isim listesi surumle degisiyor.
  timezone          text not null default 'Europe/Istanbul',

  -- Sessiz saatler, kisinin kendi saat diliminde. Ikisi de esitse sessiz saat
  -- yok demek; bos birakmak yerine esitlik kullanmak, iki ayri null durumunu
  -- ortadan kaldiriyor.
  quiet_from        smallint not null default 23 check (quiet_from between 0 and 23),
  quiet_to          smallint not null default 8  check (quiet_to between 0 and 23),

  -- Gunluk burc bildiriminin saati, yine kisinin saat diliminde.
  daily_hour        smallint not null default 9  check (daily_hour between 0 and 23),

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

-- Herkes yalnizca kendi tercihini goruyor ve yaziyor. Bildirim tercihi,
-- kisinin uygulamayi ne siklikta actigini ele veren bir veri; baskasinin
-- okuyabilmesi icin bir sebep yok.
drop policy if exists notification_preferences_select_own on public.notification_preferences;
create policy notification_preferences_select_own
  on public.notification_preferences for select
  using (auth.uid() = user_id);

drop policy if exists notification_preferences_insert_own on public.notification_preferences;
create policy notification_preferences_insert_own
  on public.notification_preferences for insert
  with check (auth.uid() = user_id);

drop policy if exists notification_preferences_update_own on public.notification_preferences;
create policy notification_preferences_update_own
  on public.notification_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.touch_notification_preferences()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists notification_preferences_touch on public.notification_preferences;
create trigger notification_preferences_touch
  before update on public.notification_preferences
  for each row execute function public.touch_notification_preferences();

-- ---------------------------------------------------------------------------
-- 4) Tercihlerin gercekten uygulanmasi
-- ---------------------------------------------------------------------------
--
-- Tercihleri yalnizca saklamak, ayar ekranini bir yalana cevirir: kisi
-- "begeni bildirimi" anahtarini kapatir, bildirim gelmeye devam eder ve bundan
-- sonra hicbir ayara guvenmez.
--
-- Bu yuzden kural notifications tablosunun kendisinde: BEFORE INSERT
-- tetikleyicisi null donerek satiri sessizce dusuruyor. Bildirimi kimin
-- olusturdugundan bagimsiz calisiyor -- tetikleyici, edge function, elle
-- yazilmis bir SQL, hepsi ayni kapidan geciyor. Her cagiran yerin ayri ayri
-- kontrol etmesi gerekseydi, biri mutlaka unutulurdu.
--
-- Sessiz saatler burada uygulanmiyor. Sessiz saat, bildirimin **gonderilme**
-- zamaniyla ilgili; uygulama ici kaydi bastirmak, kisinin sabah uyandiginda o
-- bildirimi hic gormemesi demek olurdu. O kural, push gonderen tarafa ait.

create or replace function public.notification_allowed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  tercih public.notification_preferences%rowtype;
  kayit_var boolean;
begin
  select * into tercih
  from public.notification_preferences
  where user_id = new.user_id;

  kayit_var := found;

  -- Kayit yoksa varsayilanlar gecerli: room_activity disinda hepsi acik.
  -- Bu, notification_preferences tablosundaki default degerleriyle ve
  -- uygulamadaki VARSAYILAN sabitiyle ayni olmak zorunda.
  if not kayit_var then
    if new.kind in ('room_activity', 'room_post') then
      return null;
    end if;
    return new;
  end if;

  if new.kind in ('like', 'like_comment') and not tercih.likes then
    return null;
  elsif new.kind = 'comment' and not tercih.comments then
    return null;
  elsif new.kind in ('follow', 'friend_request', 'friend_accept') and not tercih.follows then
    return null;
  elsif new.kind in ('message', 'message_request') and not tercih.messages then
    return null;
  elsif new.kind = 'mention' and not tercih.mentions then
    return null;
  elsif new.kind in ('room_activity', 'room_post') and not tercih.room_activity then
    return null;
  elsif new.kind = 'daily_horoscope' and not tercih.daily_horoscope then
    return null;
  elsif new.kind in ('system', 'announcement') and not tercih.announcements then
    return null;
  end if;

  -- Tanimadigimiz bir tur geldiginde birakiyoruz. Anlamadigimiz bir bildirimi
  -- sessizce dusurmek, gonderilmesi gereken bir seyi kaybetmenin en kolay
  -- yolu; fazladan bir bildirim, eksik bir bildirimden ucuz.
  return new;
end;
$$;

drop trigger if exists notifications_respect_preferences on public.notifications;
create trigger notifications_respect_preferences
  before insert on public.notifications
  for each row execute function public.notification_allowed();
