import Image from "next/image";
import type { AstroProfile } from "@/lib/domain/astrova";

function initialsForProfile(profile: AstroProfile | null) {
  if (!profile?.display_name) {
    return "AS";
  }

  return profile.display_name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function PostAvatar({
  profile,
  className = "avatar",
}: Readonly<{
  profile: AstroProfile | null;
  className?: string;
}>) {
  if (profile?.avatar_url) {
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
