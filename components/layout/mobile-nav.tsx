"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/odalar", label: "Odalar" },
  { href: "/topluluk#create-post", label: "Paylaş" },
  { href: "/analiz", label: "Analiz" },
  { href: "/profil/ayarlar", label: "Profil" },
];

export function MobileNav({
  currentUsername,
}: Readonly<{
  currentUsername: string | null;
}>) {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="Mobil gezinme">
      {navItems.map((item) => {
        const href =
          item.href === "/profil/ayarlar" && currentUsername
            ? `/u/${currentUsername}`
            : item.href;

        const isActive =
          pathname === item.href ||
          (item.href === "/" && pathname === "/") ||
          (item.href.startsWith("/topluluk") && pathname.startsWith("/topluluk")) ||
          (item.href === "/odalar" && pathname.startsWith("/odalar")) ||
          (item.href === "/analiz" && pathname.startsWith("/analiz")) ||
          (item.href === "/profil/ayarlar" &&
            (pathname.startsWith("/u/") || pathname.startsWith("/profil/ayarlar")));

        return (
          <Link
            key={item.label}
            className="mobile-nav__link"
            href={href}
            data-active={isActive}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
