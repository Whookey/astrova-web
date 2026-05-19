import Image from "next/image";
import type { AstroProfile } from "@/lib/domain/astrova";
import { AvatarLightbox } from "./avatar-lightbox";

function initialsForProfile(profile: AstroProfile | null) {
  if (!profile?.display_name) {
    return "AS";
  }

  return profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase("tr-TR"))
    .join("");
}

export function PostAvatar({
  profile,
  className = "avatar",
  zoomable = false,
}: Readonly<{
  profile: AstroProfile | null;
  className?: string;
  zoomable?: boolean;
}>) {
  if (profile?.avatar_url) {
    if (zoomable) {
      return <AvatarLightbox avatarUrl={profile.avatar_url} alt={`${profile.display_name} avatar`} className={className} />;
    }

    return (
      <Image
        className={className}
        src={profile.avatar_url}
        alt={`${profile.display_name} avatar`}
        width={72}
        height={72}
      />
    );
  }

  return <div className={className}>{initialsForProfile(profile)}</div>;
}
