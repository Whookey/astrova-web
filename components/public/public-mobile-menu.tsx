"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

type NavItem = {
  href: string;
  label: string;
};

type Props = {
  navItems: NavItem[];
  /**
   * İkinci katman: gezinilecek yerler, bir sonraki adım değil. Ayrı bir
   * başlığın altında ve daha hafif çiziliyor — sekiz eşit bağlantı, telefonda
   * menüyü bir seçim listesine çeviriyordu.
   */
  kesfetItems?: NavItem[];
  appHref: string;
  appLabel: string;
};

export function PublicMobileMenu({ navItems, kesfetItems, appHref, appLabel }: Props) {
  const [open, setOpen] = useState(false);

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
        aria-label={open ? "Kapat" : "Menüyü aç"}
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
          aria-label="Gezinme menüsü"
        >
          <div className="pub-mobile-nav__top">
            <Link href="/" className="brand" onClick={close}>
              <span className="brand__mark brand__mark--image">
                <Image src="/astrova-logo.png" alt="Astrova" width={36} height={36} />
              </span>
              <span className="brand__title">Astrova</span>
            </Link>
            <button className="pub-mobile-nav__close" onClick={close} aria-label="Kapat">
              ✕
            </button>
          </div>

          <nav className="pub-mobile-nav__links" aria-label="Gezinme">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} className="pub-mobile-nav__link" onClick={close}>
                {item.label}
              </Link>
            ))}
          </nav>

          {kesfetItems && kesfetItems.length > 0 ? (
            <nav className="pub-mobile-nav__kesfet" aria-label="Keşfet">
              <p className="pub-mobile-nav__kesfet-title">Keşfet</p>
              {kesfetItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="pub-mobile-nav__sublink"
                  onClick={close}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}

          <div className="pub-mobile-nav__footer">
            <Link className="button" href={appHref} onClick={close}>
              {appLabel}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
