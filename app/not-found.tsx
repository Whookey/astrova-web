import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="page-stack">
      <EmptyState
        icon="404"
        title="Bu sayfa bulunamadı."
        description="Bağlantı eski olabilir ya da içerik taşınmış olabilir."
        action={<ButtonLink href="/">Ana Sayfaya Dön</ButtonLink>}
      />
    </div>
  );
}
