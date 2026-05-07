"use client";

import { useState } from "react";
import Image from "next/image";

type AvatarLightboxProps = {
  avatarUrl: string;
  alt: string;
  className?: string;
};

export function AvatarLightbox({ avatarUrl, alt, className = "avatar" }: Readonly<AvatarLightboxProps>) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="avatar-button" onClick={() => setOpen(true)} aria-label="Profil fotoğrafını büyüt">
        <Image className={className} src={avatarUrl} alt={alt} width={72} height={72} />
      </button>
      {open ? (
        <button type="button" className="lightbox-overlay" onClick={() => setOpen(false)} aria-label="Büyütülmüş fotoğrafı kapat">
          <Image className="lightbox-image" src={avatarUrl} alt={alt} width={960} height={960} />
        </button>
      ) : null}
    </>
  );
}
