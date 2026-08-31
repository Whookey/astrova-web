import { apiFailure, apiSuccess } from "@/lib/api/response";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { viewerFromRequest } from "@/lib/push/viewer";

// Hesap silme.
//
// Mobil uygulamadan çağrılıyor ve sunucuda duruyor, çünkü bir kullanıcıyı
// silmek service role yetkisi istiyor: istemcinin elindeki anon anahtar bunu
// yapamıyor ve yapabilseydi zaten herkes herkesi silebilirdi.
//
// Uygulama hesap açtırıyorsa hesabı silmenin de uygulama içinde bir yolu olmak
// zorunda (App Store 5.1.1(v)). Bunun ötesinde, e-postayla "hesabımı sil"
// yazdırmak insanları vazgeçirmek için kurulmuş bir engel ve kimse bunu
// unutmuyor.
//
// Silme sırası bilinçli: önce içerik, en sonda hesabın kendisi. Ters sırada
// bir adım yarıda kalırsa geriye sahibi olmayan gönderiler kalıyor ve onları
// kimin sildiğini artık kimse bilmiyor.

type Adim = { ad: string; tamam: boolean; hata?: string };

export async function DELETE(request: Request) {
  const viewer = await viewerFromRequest(request);
  if (!viewer) return apiFailure("unauthorized", "Oturum doğrulanamadı.", 401);

  const supabase = createAdminSupabaseClient();
  if (!supabase) return apiFailure("unconfigured", "Sunucu yapılandırılmamış.", 503);

  const adimlar: Adim[] = [];

  async function dene(ad: string, is: () => Promise<{ error: unknown }>) {
    try {
      const { error } = await is();
      // Tablo yoksa ya da satır yoksa bu bir hata değil: silinecek bir şey
      // olmaması, silmenin başarısız olması demek değil.
      adimlar.push({ ad, tamam: !error, hata: error ? String((error as { message?: string }).message ?? error) : undefined });
    } catch (hata) {
      adimlar.push({ ad, tamam: false, hata: hata instanceof Error ? hata.message : "bilinmiyor" });
    }
  }

  // Gönderiler ve yorumlar siliniyor olarak işaretleniyor. Satırları tamamen
  // kaldırmak, başkalarının konuşmalarının ortasında boşluk bırakıyor;
  // is_deleted zaten uygulamanın her yerinde süzülüyor.
  await dene("gonderiler", async () =>
    supabase.from("posts").update({ is_deleted: true }).eq("user_id", viewer.id),
  );
  await dene("yorumlar", async () =>
    supabase.from("post_comments").delete().eq("user_id", viewer.id),
  );
  await dene("begeniler", async () =>
    supabase.from("post_likes").delete().eq("user_id", viewer.id),
  );
  await dene("push_jetonlari", async () =>
    supabase.from("push_tokens").delete().eq("user_id", viewer.id),
  );
  await dene("bildirim_tercihleri", async () =>
    supabase.from("notification_preferences").delete().eq("user_id", viewer.id),
  );
  await dene("bildirimler", async () =>
    supabase.from("notifications").delete().eq("user_id", viewer.id),
  );

  // Hesabın kendisi. Bu adım başarısız olursa kişi hâlâ giriş yapabiliyor
  // demektir ve ona "silindi" demek yalan olur — o yüzden tek gerçek başarı
  // ölçütü bu.
  const { error: silmeHatasi } = await supabase.auth.admin.deleteUser(viewer.id);

  if (silmeHatasi) {
    console.error("hesap silinemedi", {
      scope: "api_me_delete",
      reason: silmeHatasi.message,
      adimlar: adimlar.filter((a) => !a.tamam),
    });
    return apiFailure(
      "delete_failed",
      "Hesabın silinemedi. Lütfen tekrar dene ya da bize yaz.",
      503,
    );
  }

  // İçerik temizliğinde takılan bir adım varsa silme yine de tamamlandı;
  // ama artık sahibi olmayan bir satır kaldıysa bunun görülmesi gerekiyor.
  const eksik = adimlar.filter((a) => !a.tamam);
  if (eksik.length > 0) {
    console.warn("hesap silindi, içerik temizliği eksik", {
      scope: "api_me_delete",
      eksik,
    });
  }

  return apiSuccess({ deleted: true });
}
