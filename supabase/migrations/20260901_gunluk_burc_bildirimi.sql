-- Günlük burç bildiriminin "günde bir kez" güvencesi.
--
-- Metni, derin bağlantısı, sessiz saat kuralı ve saat tercihi zaten vardı
-- (`lib/push/messages.ts`, `quiet-hours.ts`, `notification_preferences`), ama
-- satırı **oluşturan** bir iş yoktu: `gunlukSaatiGeldiMi` tanımlıydı ve hiçbir
-- yerden çağrılmıyordu. Yani bildirim baştan sona kurulmuş ama hiç
-- tetiklenmiyordu.
--
-- İş beş dakikada bir çalışıyor ve karşılaştırma saatin tamamını kapsıyor
-- (bkz. `gunlukSaatiGeldiMi`) — yani aynı saat içinde iş on iki kez dönüyor ve
-- önlem alınmazsa aynı kişiye on iki bildirim gidiyordu. Tekilliği uygulama
-- katmanında "önce bak, sonra yaz" diye çözmek yarış koşuluna açık: iki tur
-- aynı anda bakarsa ikisi de boş görüp ikisi de yazar.
--
-- Bu yüzden kural veritabanında: `dedupe_key` benzersiz ve yazma `on conflict
-- do nothing`. İkinci deneme sessizce düşüyor, kimse iki bildirim almıyor.
--
-- Anahtar kişinin **kendi** günüyle kuruluyor (`daily:<user_id>:<YYYY-MM-DD>`),
-- sunucunun UTC günüyle değil: saat dilimi UTC'nin önünde olan biri için yerel
-- sabah 09:00, UTC'de hâlâ dünün akşamı olabiliyor.

alter table public.notifications
  add column if not exists dedupe_key text;

-- Kısmi benzersizlik: yalnızca anahtarı olan satırlar için. Sıradan bildirimler
-- (beğeni, yorum, takip) tekrarlanabilir olmalı ve anahtarsız yazılıyorlar.
create unique index if not exists notifications_dedupe_key_idx
  on public.notifications (dedupe_key)
  where dedupe_key is not null;
