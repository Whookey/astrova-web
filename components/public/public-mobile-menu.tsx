"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

type NavItem = {
  href: string;
  label: string;
};

type Props = {
  locale: string;
  navItems: NavItem[];
  appHref: string;
  appLabel: string;
  langHref: string;
  langLabel: string;
};

export function PublicMobileMenu({ locale, navItems, appHref, appLabel, langHref, langLabel }: Props) {
  const [open, setOpen] = useState(false);
  const closeLabel = locale === "tr" ? "Kapat" : "Close";
  const openLabel = locale === "tr" ? "Menüyü aç" : "Open menu";

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <>
      <button
        className="pub-hamburger"
        aria-label={open ? closeLabel : openLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "✕" : "☰"}
      </button>

      {open && (
        <div
          className="pub-mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-label={locale === "tr" ? "Gezinme menüsü" : "Navigation menu"}
        >
          <div className="pub-mobile-nav__top">
            <Link href={`/${locale}`} className="brand" onClick={close}>
              <span className="brand__mark brand__mark--image">
                <Image src="/astrova-logo.png" alt="Astrova" width={36} height={36} />
              </span>
              <span className="brand__title">Astrova</span>
            </Link>
            <button className="pub-mobile-nav__close" onClick={close} aria-label={closeLabel}>
              ✕
            </button>
          </div>

          <nav className="pub-mobile-nav__links" aria-label={locale === "tr" ? "Gezinme" : "Navigation"}>
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="pub-mobile-nav__link" onClick={close}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="pub-mobile-nav__footer">
            <Link className="button" href={appHref} onClick={close}>
              {appLabel}
            </Link>
            <Link className="button--muted" href={langHref} onClick={close}>
              {langLabel}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
