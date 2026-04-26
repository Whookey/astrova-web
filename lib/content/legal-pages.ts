import type { PublicLocale } from "./public-content";

export const legalPageSlugs = [
  "about",
  "contact",
  "privacy",
  "cookie-policy",
  "terms",
  "disclaimer",
] as const;

export type LegalSlug = (typeof legalPageSlugs)[number];

type LegalPage = {
  title: Record<PublicLocale, string>;
  body: Record<PublicLocale, string[]>;
};

const legalPages: Record<LegalSlug, LegalPage> = {
  about: {
    title: { tr: "Hakkımızda", en: "About" },
    body: {
      tr: [
        "Astrova, astroloji içeriklerini sade bir dille sunan bir rehber platformudur.",
        "Amacımız kullanıcıların günlük yorum, burç karakterleri ve uyum içeriklerine net şekilde ulaşmasını sağlamaktır.",
      ],
      en: [
        "Astrova is a guide platform that presents astrology content in a clear and practical format.",
        "Our goal is to make daily insights, zodiac traits, and compatibility guides easy to access.",
      ],
    },
  },
  contact: {
    title: { tr: "İletişim", en: "Contact" },
    body: {
      tr: [
        "İçerik, iş birliği veya teknik konular için bizimle e-posta üzerinden iletişime geçebilirsin.",
        "E-posta: hello@astro-va.com",
      ],
      en: [
        "For content, partnership, or technical topics, you can reach us by email.",
        "Email: hello@astro-va.com",
      ],
    },
  },
  privacy: {
    title: { tr: "Gizlilik Politikası", en: "Privacy Policy" },
    body: {
      tr: [
        "Astrova, gerekli hizmet işleyişi dışında kişisel verileri paylaşmaz.",
        "Formlar ve hesap işlemleri sırasında toplanan veriler yalnızca hizmet sunumu ve güvenlik amacıyla kullanılır.",
      ],
      en: [
        "Astrova does not share personal data beyond required service operations.",
        "Data collected during account and form interactions is used for service delivery and security.",
      ],
    },
  },
  "cookie-policy": {
    title: { tr: "Çerez Politikası", en: "Cookie Policy" },
    body: {
      tr: [
        "Sitede temel işlevler, performans ve analiz amacıyla çerezler kullanılabilir.",
        "Tarayıcı ayarlarından çerez tercihlerini yönetebilirsin.",
      ],
      en: [
        "Cookies may be used for core functionality, performance, and analytics.",
        "You can manage cookie preferences through your browser settings.",
      ],
    },
  },
  terms: {
    title: { tr: "Kullanım Koşulları", en: "Terms" },
    body: {
      tr: [
        "Platformu kullanarak içeriklerin bilgilendirme amaçlı olduğunu kabul etmiş olursun.",
        "Kullanıcılar kendi paylaşımlarından ve hesap güvenliğinden sorumludur.",
      ],
      en: [
        "By using the platform, you acknowledge that content is provided for informational purposes.",
        "Users are responsible for their own posts and account security.",
      ],
    },
  },
  disclaimer: {
    title: { tr: "Sorumluluk Reddi", en: "Disclaimer" },
    body: {
      tr: [
        "Astrova içerikleri kişisel, hukuki, tıbbi veya finansal profesyonel danışmanlık yerine geçmez.",
        "Önemli kararlarını verirken ilgili uzmanlardan destek almanı öneririz.",
      ],
      en: [
        "Astrova content does not replace legal, medical, personal, or financial professional advice.",
        "For major decisions, consult qualified professionals.",
      ],
    },
  },
};

export function getLegalPage(slug: LegalSlug) {
  return legalPages[slug];
}

