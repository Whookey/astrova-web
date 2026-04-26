import { publicAdsenseClientId, publicEnableAds } from "@/lib/config/env";

export function AdSlot({
  slotId,
  label = "Reklam",
}: Readonly<{
  slotId: string;
  label?: string;
}>) {
  if (!publicEnableAds || !publicAdsenseClientId) {
    return null;
  }

  return (
    <section className="card ad-slot" aria-label={label}>
      <p className="tiny-copy">{label}</p>
      <div
        className="ad-slot__box"
        data-ad-client={publicAdsenseClientId}
        data-ad-slot={slotId}
      />
    </section>
  );
}

