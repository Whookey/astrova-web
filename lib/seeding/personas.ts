import type { ZodiacSign } from "@/lib/domain/astrova";

// The accounts that carry seeded content.
//
// Two tiers on purpose. Editorial accounts are marked is_official and render a
// visible badge, so curated horoscope content is never mistaken for a member's
// own post. A small number of persona accounts start the kind of conversation
// an editorial account cannot ("bende de aynısı oldu"), and they are kept few
// and low-volume — the point is to make an empty feed readable, not to
// manufacture a fake crowd.

export type SeedPersona = {
  username: string;
  displayName: string;
  zodiacSign: ZodiacSign;
  birthDate: string;
  bio: string;
  isOfficial: boolean;
  // Which generator this account draws from.
  voice: "daily" | "compatibility" | "guide" | "member";
};

export const seedPersonas: SeedPersona[] = [
  {
    username: "astrova_gunluk",
    displayName: "Astrova Günlük",
    zodiacSign: "leo",
    birthDate: "1990-08-05",
    bio: "Her sabah 12 burcun günlük yorumu. Astrova editör hesabı.",
    isOfficial: true,
    voice: "daily",
  },
  {
    username: "astrova_uyum",
    displayName: "Astrova Uyum",
    zodiacSign: "libra",
    birthDate: "1990-10-08",
    bio: "Burç uyumu, ilişki dinamikleri ve element analizleri. Astrova editör hesabı.",
    isOfficial: true,
    voice: "compatibility",
  },
  {
    username: "astrova_rehber",
    displayName: "Astrova Rehber",
    zodiacSign: "sagittarius",
    birthDate: "1990-12-02",
    bio: "Astroloji temelleri: elementler, modaliteler, yükselen burç. Astrova editör hesabı.",
    isOfficial: true,
    voice: "guide",
  },
  {
    username: "deniz_yildizi",
    displayName: "Deniz",
    zodiacSign: "pisces",
    birthDate: "1996-03-04",
    bio: "Balık burcu, gece kuşu, fazla düşünen.",
    isOfficial: false,
    voice: "member",
  },
  {
    username: "kuzey_ruzgari",
    displayName: "Kuzey",
    zodiacSign: "aquarius",
    birthDate: "1994-02-10",
    bio: "Kova. Plan yaparım, uygulamam.",
    isOfficial: false,
    voice: "member",
  },
  {
    username: "toprak_ve_kahve",
    displayName: "Selin",
    zodiacSign: "virgo",
    birthDate: "1997-09-12",
    bio: "Başak burcu. Listesiz güne başlamam.",
    isOfficial: false,
    voice: "member",
  },
  {
    username: "ates_bocegi_",
    displayName: "Arda",
    zodiacSign: "aries",
    birthDate: "1993-04-02",
    bio: "Koç. Önce yaparım, sonra düşünürüm.",
    isOfficial: false,
    voice: "member",
  },
];

export const officialPersonas = seedPersonas.filter((p) => p.isOfficial);
export const memberPersonas = seedPersonas.filter((p) => !p.isOfficial);

// Seed accounts get a mailbox on the site's own domain so they can never
// collide with a real signup and are obvious in the Supabase user list.
export function seedEmailFor(username: string) {
  return `seed+${username}@astro-va.com`;
}
