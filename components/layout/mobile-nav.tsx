"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Layers, Search, Star, MessageCircle } from "lucide-react";
import { openSearchOverlay } from "@/components/search/search-overlay";

type NavItem =
  | { type: "link"; href: string; label: string; icon: React.ReactNode; match?: (p: string) => boolean }
  | { type: "action"; label: string; icon: React.ReactNode; action: () => void };

const navItems: NavItem[] = [
  {
    type: "link",
    href: "/",
    label: "Ana Sayfa",
    icon: <Home size={22} strokeWidth={1.8} />,
    match: (p) => p === "/",
  },
  {
    type: "link",
    href: "/odalar",
    label: "Odalar",
    icon: <Layers size={22} strokeWidth={1.8} />,
    match: (p) => p.startsWith("/odalar"),
  },
  {
    type: "action",
    label: "Ara",
    icon: <Search size={22} strokeWidth={1.8} />,
    action: openSearchOverlay,
  },
  {
    type: "link",
    href: "/gunluk-burcum",
    label: "Günlük",
    icon: <Star size={22} strokeWidth={1.8} />,
    match: (p) => p.startsWith("/gunluk-burcum"),
  },
  {
    type: "link",
    href: "/mesajlar",
    label: "Mesajlar",
    icon: <MessageCircle size={22} strokeWidth={1.8} />,
    match: (p) => p.startsWith("/mesajlar"),
  },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="Mobil gezinme">
      {navItems.map((item) => {
        if (item.type === "action") {
          return (
            <button
              key={item.label}
              type="button"
              className="mobile-nav__link"
              aria-label={item.label}
              onClick={item.action}
            >
              <span className="mobile-nav__icon">{item.icon}</span>
              <span className="mobile-nav__label">{item.label}</span>
            </button>
          );
        }

        const isActive = item.match ? item.match(pathname) : pathname === item.href;

        return (
          <Link
            key={item.label}
            className="mobile-nav__link"
            href={item.href}
            data-active={isActive}
            aria-label={item.label}
            aria-current={isActive ? "page" : undefined}
          >
            <span className="mobile-nav__icon">{item.icon}</span>
            <span className="mobile-nav__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
