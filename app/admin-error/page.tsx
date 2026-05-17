import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Admin Erişim Hatası",
  robots: { index: false, follow: false },
};

const REASONS: Record<string, { title: string; description: string; fix: string }> = {
  config: {
    title: "Sunucu Yapılandırma Hatası",
    description: "SUPABASE_SERVICE_ROLE_KEY ortam değişkeni eksik veya geçersiz.",
    fix: "Hosting panelinde (Netlify / Vercel) SUPABASE_SERVICE_ROLE_KEY değişkenini ekle ve yeniden deploy et.",
  },
  db: {
    title: "Veritabanı Hatası",
    description: "admin_roles tablosuna erişilirken hata oluştu.",
    fix: "Supabase'de admin_roles tablosunun ve admin_system migration'ının uygulandığından emin ol.",
  },
  no_role: {
    title: "Admin Rolü Bulunamadı",
    description: "Bu kullanıcı için admin_roles tablosunda kayıt yok.",
    fix: `Supabase SQL Editöründe şunu çalıştır:

INSERT INTO public.admin_roles (user_id, role, permissions)
VALUES ('<senin-user-id>', 'super_admin', '{}')
ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';

Kullanıcı ID'ni öğrenmek için: /api/admin/whoami adresine git.`,
  },
  insufficient_role: {
    title: "Yetersiz Yetki",
    description: "Bu sayfaya erişim için gerekli rol seviyesine sahip değilsin.",
    fix: "Supabase'de admin_roles tablosundaki rolünü kontrol et.",
  },
};

export default async function AdminErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason = "unknown" } = await searchParams;
  const info = REASONS[reason] ?? {
    title: "Admin Erişim Reddedildi",
    description: "Bilinmeyen bir hata nedeniyle admin paneline erişilemiyor.",
    fix: "/api/admin/whoami adresine giderek tam teşhis bilgisini gör.",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "var(--bg, #070816)",
        color: "var(--text, #f5f2ff)",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "520px",
          width: "100%",
          display: "grid",
          gap: "20px",
          border: "1px solid rgba(255,143,146,0.3)",
          borderRadius: "24px",
          padding: "28px",
          background: "rgba(255,143,146,0.06)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            fontSize: "0.75rem",
            fontWeight: 800,
            color: "#ff8f92",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
          }}
        >
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "#ff8f92",
              flexShrink: 0,
            }}
          />
          Admin Erişim Hatası
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: "1.4rem",
            fontWeight: 700,
            letterSpacing: "-0.02em",
          }}
        >
          {info.title}
        </h1>

        <p style={{ margin: 0, color: "rgba(245,242,255,0.7)", lineHeight: 1.6 }}>
          {info.description}
        </p>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: "14px",
            border: "1px solid rgba(241,201,110,0.24)",
            background: "rgba(241,201,110,0.06)",
          }}
        >
          <p
            style={{
              margin: "0 0 8px",
              fontSize: "0.72rem",
              fontWeight: 800,
              color: "#f1c96e",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Çözüm
          </p>
          <pre
            style={{
              margin: 0,
              fontSize: "0.82rem",
              color: "rgba(245,242,255,0.85)",
              whiteSpace: "pre-wrap",
              lineHeight: 1.6,
              fontFamily: "monospace",
            }}
          >
            {info.fix}
          </pre>
        </div>

        <p
          style={{
            margin: 0,
            fontSize: "0.8rem",
            color: "rgba(245,242,255,0.5)",
          }}
        >
          Hata kodu: <code style={{ fontFamily: "monospace" }}>{reason}</code>
          {" · "}
          Tam teşhis için{" "}
          <a
            href="/api/admin/whoami"
            target="_blank"
            rel="noreferrer"
            style={{ color: "#ab92ff" }}
          >
            /api/admin/whoami
          </a>{" "}
          adresine git.
        </p>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: "42px",
              padding: "0 18px",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "rgba(245,242,255,0.7)",
              background: "rgba(255,255,255,0.04)",
              fontSize: "0.88rem",
              textDecoration: "none",
            }}
          >
            Ana Sayfaya Dön
          </Link>
          <a
            href="/api/admin/whoami"
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: "42px",
              padding: "0 18px",
              borderRadius: "999px",
              border: "1px solid rgba(171,146,255,0.3)",
              color: "#ab92ff",
              background: "rgba(132,101,255,0.1)",
              fontSize: "0.88rem",
              textDecoration: "none",
            }}
          >
            Teşhis Raporu
          </a>
        </div>
      </div>
    </div>
  );
}
