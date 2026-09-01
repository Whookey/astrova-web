-- Altı fonksiyonun search_path'i çağıran rolün ayarına bırakılmıştı.
--
-- Bu, özellikle SECURITY DEFINER olan find_conversation_between için gerçek bir
-- yetki yükseltme yüzeyi: çağıran kendi search_path'ini değiştirip fonksiyonun
-- adıyla çağırdığı bir nesnenin yerine kendi nesnesini koyabilir ve o kod
-- fonksiyonun sahibinin yetkisiyle çalışır.
--
-- public, pg_temp olarak sabitleniyor çünkü altısının gövdesi de yalnızca
-- public şemasındaki nesnelere dokunuyor (auth/storage/extensions referansı
-- yok, uygulamadan önce sorgulandı). Yani çözümleme davranışı aynen korunuyor;
-- değişen tek şey çağıranın bunu artık kaydıramaması.
--
-- pg_temp sona yazılıyor: başa yazılsaydı geçici nesneler kalıcı olanları
-- gölgeleyebilirdi ve kapatılmak istenen kapı açık kalırdı.
--
-- NOT: touch_social_posts_updated_at 20260816_social_automation.sql içinde
-- zaten `set search_path = public` ile tanımlı. Veritabanındaki sürümde bu ayar
-- yoktu — migration o satır eklenmeden önce uygulanmış. Buradaki alter, repo
-- ile veritabanı arasındaki o sapmayı da kapatıyor.

alter function public.find_conversation_between(uuid, uuid)
  set search_path = public, pg_temp;

alter function public.normalize_search_text(text)
  set search_path = public, pg_temp;

alter function public.touch_social_posts_updated_at()
  set search_path = public, pg_temp;

alter function public.set_updated_at()
  set search_path = public, pg_temp;

alter function public.enforce_username_cooldown()
  set search_path = public, pg_temp;

alter function public.touch_notification_preferences()
  set search_path = public, pg_temp;
