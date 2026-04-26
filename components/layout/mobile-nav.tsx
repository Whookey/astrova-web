"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/odalar", label: "Burç Odaları" },
  { href: "/topluluk", label: "Topluluk" },
  { href: "/analiz", label: "Detaylı Analiz" },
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
          (item.href.startsWith("/topluluk") && pathname.startsWith("/topluluk")) ||
          (item.href === "/odalar" && pathname.startsWith("/odalar")) ||
          (item.href === "/analiz" && pathname.startsWith("/analiz"));

        return (
          <Link key={item.label} className="mobile-nav__link" href={href} data-active={isActive}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
