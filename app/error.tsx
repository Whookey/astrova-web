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
        title="Bir şeyler ters gitti."
        description="Sayfa yüklenemedi. İstersen tekrar deneyebilirsin."
        action={
          <button className="button" type="button" onClick={reset}>
            Tekrar dene
          </button>
        }
      />
    </div>
  );
}
