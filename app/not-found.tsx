import { ButtonLink } from "@/components/ui/button-link";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="page-stack">
      <EmptyState
        icon="404"
        title="Aradığın sayfa bulunamadı."
        description="Bağlantı eski olabilir, içerik kaldırılmış olabilir ya da sayfa özel olabilir."
        action={<ButtonLink href="/">Ana sayfaya dön</ButtonLink>}
      />
    </div>
  );
}
