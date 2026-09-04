"use client";

import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics/track";

/**
 * Sunucu bilesenlerinden atilamayan iki olay icin ince istemci sargilari.
 *
 * Ikisi de yalnizca olay gonderiyor: gorunum, yerlesim ve davranis
 * sardiklari isaretlemede kaliyor, boylece sayfayi istemciye tasiyan tek
 * sey olcumun kendisi oluyor.
 */

/** Premium bolume goturen baglanti — tiklamayi sayar, sonra normal calisir. */
export function PremiumCtaLink({
  href,
  className,
  placement,
  children,
}: Readonly<{
  href: string;
  className?: string;
  placement: string;
  children: React.ReactNode;
}>) {
  return (
    <a
      className={className}
      href={href}
      onClick={() => track("premium_cta_clicked", { calculator: "natal", placement })}
    >
      {children}
    </a>
  );
}

/**
 * Odeme donusu sayfasinda bir kez calisir.
 *
 * "Basarili odeme" degil, "alici odeme sonrasi sayfaya dondu" demektir --
 * paranin gercekten alindigini soyleyen tek sey siparisin 'paid' olmasi. Bu
 * olay huninin son adimini olcer, muhasebe kaydi degildir.
 *
 * iyzilink yolunda geri donus adresi olmadigi icin buraya kimse
 * kendiliginden gelmiyor: olay ancak alici devir ekranindaki baglantidan ya da
 * /raporumu-bul uzerinden bu sayfaya ugrarsa dusuyor. Yani sayisi satis
 * sayisiyla karsilastirilamaz -- oran degil, yalnizca yon gosterir.
 */
export function PurchaseSuccessBeacon() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track("purchase_success", { calculator: "natal" });
  }, []);
  return null;
}
