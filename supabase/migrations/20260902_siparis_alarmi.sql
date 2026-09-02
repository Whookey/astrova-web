-- Parasını ödemiş ama elinde hâlâ hiçbir şey olmayan müşteri için alarm.
--
-- Teslimat hattında yeniden deneme zaten var: süpürge beş dakikada bir
-- çalışıyor, `report_attempts` on iki hakka kadar artıyor, yani yaklaşık bir
-- saatlik bir pencere. Eksik olan şey pencerenin kapanması. On ikinci deneme
-- de tuttuğunda satır `paid` kalıyor, `delivered_at` boş kalıyor ve sorgular
-- `report_attempts < MAX_ATTEMPTS` dediği için o satırı bir daha hiç kimse
-- görmüyor. Ortada bir hata kaydı var -- Netlify fonksiyon günlüğüne yazılmış
-- bir `console.error` -- ama onu okuyan yok.
--
-- Sonuç: ödeme alınmış, rapor gitmemiş, kimsenin haberi olmamış. GTAViceNews'te
-- on yedi gün süren sessizliğin aynısı, üstüne para eklenmiş hâli.
--
-- Bu sütun alarmın gönderildiğini kaydeder, sorunun çözüldüğünü değil. Amacı
-- tek: süpürge beş dakikada bir çalıştığı için aynı sipariş için aynı uyarının
-- saatte on iki kez gönderilmesini engellemek. İlk uyarıdan sonra susan bir
-- alarm, sürekli çalan bir alarmdan daha çok okunur.

alter table public.natal_orders
  add column if not exists alarm_sent_at timestamptz;

-- Alarm taramasının iş listesi: ödenmiş, teslim edilmemiş, henüz uyarılmamış.
-- Kısmi indeks, çünkü teslim edilmiş bir sipariş hiçbir zaman aday değil ve
-- tablonun tamamını indekslemenin anlamı yok. `updated_at` sıralamada değil
-- eşikte kullanılıyor; süpürge satırı işlemeye başlarken onu güncellediği için
-- "ne zamandır sıkışmış" sorusunun doğru cevabı o.
create index if not exists natal_orders_alarm_bekleyen_idx
  on public.natal_orders (updated_at)
  where status = 'paid' and delivered_at is null and alarm_sent_at is null;
