"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/odalar", label: "Burç Odaları" },
  { href: "/ara", label: "🔍 Ara" },
  { href: "/gunluk-burcum", label: "Günlük" },
  { href: "/mesajlar", label: "Mesajlar" },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="Mobil gezinme">
      {navItems.map((item) => {
        const href = item.href;

        const isActive =
          pathname === item.href ||
          (item.href === "/" && pathname === "/") ||
          (item.href === "/odalar" && pathname.startsWith("/odalar")) ||
          (item.href === "/burclar" && pathname.startsWith("/burclar")) ||
          (item.href === "/ara" && pathname.startsWith("/ara")) ||
          (item.href === "/gunluk-burcum" && pathname.startsWith("/gunluk-burcum")) ||
          (item.href === "/mesajlar" && pathname.startsWith("/mesajlar"));

        return (
          <Link key={item.label} className="mobile-nav__link" href={href} data-active={isActive}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
