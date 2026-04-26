import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: Readonly<{
  icon: string;
  title: string;
  description: string;
  action?: ReactNode;
}>) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        {icon}
      </div>
      <div className="page-stack">
        <h2 className="empty-state__title">{title}</h2>
        <p className="empty-state__text">{description}</p>
      </div>
      {action}
    </div>
  );
}
