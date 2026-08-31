-- Push bildirimleri: cihaz jetonlari ve gonderim izi.
--
-- Mobil uygulama Expo push jetonunu aliyor ve /api/me/push ucuna gonderiyordu;
-- o uc mevcut degildi, jeton hicbir yere yazilmiyordu ve hicbir push
-- gonderilmiyordu. Bildirim tercihleri ekrani da bu yuzden yalnizca uygulama
-- ici bildirimleri etkiliyordu.
--
-- Bu migration eksik iki parcayi ekliyor: jetonun saklanacagi yer ve bir
-- bildirimin push'unun gonderilip gonderilmedigini soyleyen isaret.

-- ---------------------------------------------------------------------------
-- 1) Cihaz jetonlari
-- ---------------------------------------------------------------------------
--
-- Birincil anahtar jetonun kendisi, kullanici degil: bir kisinin telefonu ve
-- tableti olabiliyor ve ikisine de gitmesi gerekiyor. Ayrica ayni cihaz baska
-- bir hesaba giris yaptiginda jeton el degistiriyor -- jeton anahtar oldugu
-- icin upsert bunu kendiliginden dogru yapiyor, eski sahibinde artik
-- gorunmuyor. Kullanici anahtar olsaydi, bir telefonu odunc veren kisi
-- digerinin bildirimlerini almaya devam ederdi.
create table if not exists public.push_tokens (
  token        text primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  platform     text not null default 'unknown',

  -- Expo "DeviceNotRegistered" dedikten sonra jeton olu demektir. Silmek
  -- yerine isaretlemek, ayni jetonun her turda yeniden denenmesini
  -- engelliyor ve neden dustugunu gorunur birakiyor.
  disabled_at  timestamptz,
  last_error   text,

  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists push_tokens_user_idx
  on public.push_tokens (user_id) where disabled_at is null;

alter table public.push_tokens enable row level security;

-- Kisi yalnizca kendi jetonlarini goruyor ve yaziyor. Jeton listesi, birinin
-- kac cihazi oldugunu ve hangi platformu kullandigini soyluyor; baskasinin
-- okumasi icin bir sebep yok. Gonderim isi service role ile calisiyor ve RLS
-- onu zaten baglamiyor.
drop policy if exists push_tokens_select_own on public.push_tokens;
create policy push_tokens_select_own
  on public.push_tokens for select
  using (auth.uid() = user_id);

drop policy if exists push_tokens_insert_own on public.push_tokens;
create policy push_tokens_insert_own
  on public.push_tokens for insert
  with check (auth.uid() = user_id);

drop policy if exists push_tokens_update_own on public.push_tokens;
create policy push_tokens_update_own
  on public.push_tokens for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists push_tokens_delete_own on public.push_tokens;
create policy push_tokens_delete_own
  on public.push_tokens for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2) Gonderim izi
-- ---------------------------------------------------------------------------
--
-- pushed_at, "bu bildirim icin push isi bitti" demek -- gonderildigi ya da
-- gonderilmemesine karar verildigi. Ikisini ayirmamak kasitli: is bir daha o
-- satira bakmiyor ve tek bir sutun, ayni bildirimin iki kez gonderilmesini
-- imkansiz kiliyor. Neden gonderilmedigi push_skip_reason'da duruyor.
alter table public.notifications
  add column if not exists pushed_at timestamptz;

alter table public.notifications
  add column if not exists push_skip_reason text;

-- Isin tarayacagi satirlar: henuz islenmemis olanlar. Kismi indeks, tablo
-- buyudukce sabit kaliyor cunku islenen satirlar indeksten dusuyor.
create index if not exists notifications_pending_push_idx
  on public.notifications (created_at)
  where pushed_at is null;
