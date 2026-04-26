"use client";

import { EmptyState } from "@/components/ui/empty-state";

export default function GlobalError({
  reset,
}: Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>) {
  return (
    <div className="page-stack">
      <EmptyState
        icon="ERR"
        title="Bu sayfa beklenmedik bir hatayla karşılaştı."
        description="Sahte içerik gösterilmiyor. İstersen aşağıdan tekrar deneyebilirsin."
        action={
          <button className="button" type="button" onClick={reset}>
            Tekrar Dene
          </button>
        }
      />
    </div>
  );
}
