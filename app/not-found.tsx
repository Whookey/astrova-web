import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";

// Bu sayfaya en cok eski bir paylasim baglantisindan dusuluyor. Ana sayfaya
// yollamak dogru ama yetersiz: gelen kisi bir sey hesaplamaya geliyordu,
// sitenin girisini gezmeye degil.
export default function NotFound() {
  return (
    <div className="page-stack">
      <EmptyState
        icon="🔍"
        title="Bu sayfa bulunamadı."
        description="Bağlantı eski olabilir ya da içerik taşınmış olabilir."
        action={
          <div className="inline-actions">
            <ButtonLink href="/dogum-haritasi">Doğum haritamı hesapla</ButtonLink>
            <ButtonLink href="/" variant="ghost">
              Ana sayfa
            </ButtonLink>
          </div>
        }
      />
    </div>
  );
}
