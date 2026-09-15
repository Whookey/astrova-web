import type { ReactNode } from "react";

// Baslik seviyesi disaridan verilebiliyor.
//
// Bilesen her yerde h2 basiyordu ve bu, sayfanin govdesi olarak kullanildigi
// tek yerde -- 404 -- sayfayi h1'siz birakiyordu: baslik hiyerarsisi h2 ile
// basliyor, sayfanin neyle ilgili oldugunu soyleyen bir birinci seviye baslik
// hic bulunmuyordu. Bir kart icinde kullanildiginda h2 hala dogru cevap, o
// yuzden secim cagiranda.
export function EmptyState({
  icon,
  title,
  description,
  action,
  titleAs: Title = "h2",
}: Readonly<{
  icon: string;
  title: string;
  description: string;
  action?: ReactNode;
  titleAs?: "h1" | "h2";
}>) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        {icon}
      </div>
      <div className="page-stack">
        <Title className="empty-state__title">{title}</Title>
        <p className="empty-state__text">{description}</p>
      </div>
      {action}
    </div>
  );
}
