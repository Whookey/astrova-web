-- Özel mesajlarda fotoğraf: eksik olan depolama kovası.
--
-- Uygulama aylardır `message-media` kovasına yüklüyor ama kova hiç
-- oluşturulmamıştı. Sonuç sessiz bir başarısızlık: yükleme hata veriyor,
-- kod hatayı yutuyor ve mesaj gövdesi boş gidiyor — gönderen kişi fotoğrafı
-- yolladığını sanıyor, karşı taraf boş bir baloncuk görüyor.
--
-- Kova `public` açılıyor. Sebep, adresin nerede tutulduğu: mesajın satırında,
-- RLS ile korunan `messages` tablosunda. Dosya adına 128 bitlik rastgele bir
-- parça ekleniyor (uygulama tarafında), yani adres tahmin edilemiyor ve
-- yalnızca konuşmanın içindeki kişiye görünüyor.
--
-- Alternatifi imzalı adres olurdu ama imzalı adres süresi doluyor; mesajda
-- saklanan adres kalıcı olmak zorunda. Kalıcı olması gereken bir alana süreli
-- bir adres yazmak, birkaç saat sonra açılmayan bir fotoğraf demek. Gerçek
-- çözüm mesajda yolu saklayıp okurken imzalamak; o, mesaj listesini baştan
-- yazmayı gerektiren ayrı bir iş.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'message-media',
  'message-media',
  true,
  8388608,                                     -- 8 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Yükleme yalnızca konuşmanın içindeki kişiye açık.
--
-- Yolun ilk parçası konuşmanın kimliği (`<conversation_id>/<dosya>`), bu
-- yüzden katılımcı olup olmadığı oradan doğrulanabiliyor. Aksi hâlde giriş
-- yapmış herkes başkasının konuşma klasörüne dosya bırakabilirdi.
drop policy if exists "mesaj medyasi yukleme" on storage.objects;
create policy "mesaj medyasi yukleme"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'message-media'
    and exists (
      select 1
      from public.conversation_participants kp
      where kp.conversation_id = (storage.foldername(name))[1]::uuid
        and kp.user_id = auth.uid()
    )
  );

-- Silme de aynı kişiye açık: kendi gönderdiği fotoğrafı geri alabilsin.
-- `delete` politikası `using` ile yazılır, `with check` ile değil: ikisi farklı
-- şeyler. `with check` yazılacak satırı denetliyor (insert/update), `using` ise
-- var olan satırın görünüp görünmediğini. Silmede yazılan bir satır yok.
drop policy if exists "mesaj medyasi silme" on storage.objects;
create policy "mesaj medyasi silme"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'message-media'
    and owner = auth.uid()
  );

-- Avatarlar için de aynı sınırlar: kova zaten public ve çalışıyor, eksik olan
-- boyut ve tür sınırıydı. Sınırsız bir kova, tek bir kullanıcının depolamayı
-- doldurabilmesi demek.
update storage.buckets
   set file_size_limit = 4194304,               -- 4 MB
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'avatars';
