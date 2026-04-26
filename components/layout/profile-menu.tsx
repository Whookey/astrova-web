"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SignOutButtonInner } from "./sign-out-button";

export function ProfileMenu({
  username,
}: Readonly<{
  username: string;
}>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const initials = username.slice(0, 2).toUpperCase();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    if (open) {
      window.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("keydown", handleEscape);
    }

    return () => {
      window.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div className="header-menu" ref={rootRef}>
      <button
        type="button"
        className="header-icon-button header-avatar-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Profil menüsü"
        onClick={() => setOpen((value) => !value)}
      >
        {initials}
      </button>
      {open ? (
        <div className="header-dropdown" role="menu" aria-label="Profil menüsü">
          <Link href={`/u/${username}`} className="header-dropdown__item" onClick={() => setOpen(false)}>
            Profil
          </Link>
          <Link href="/profil/ayarlar" className="header-dropdown__item" onClick={() => setOpen(false)}>
            Profili Düzenle
          </Link>
          <Link href="/settings/profile" className="header-dropdown__item" onClick={() => setOpen(false)}>
            Ayarlar
          </Link>
          <SignOutButtonInner className="header-dropdown__item header-dropdown__item--button" />
        </div>
      ) : null}
    </div>
  );
}
