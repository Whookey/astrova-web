"use client";

import { useMemo, useState } from "react";
import type { PublicLocale } from "@/lib/content/public-content";

export function ShareHoroscopeCard({
  locale,
  title,
  imagePath,
}: Readonly<{
  locale: PublicLocale;
  title: string;
  imagePath: string;
}>) {
  const [message, setMessage] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const labels = useMemo(
    () => ({
      heading: locale === "tr" ? "Yorumu Paylaş" : "Share This Horoscope",
      share: locale === "tr" ? "Paylaş" : "Share",
      copy: locale === "tr" ? "Bağlantıyı Kopyala" : "Copy Link",
      download: locale === "tr" ? "Kartı İndir" : "Download Card",
      downloading: locale === "tr" ? "İndiriliyor..." : "Downloading...",
      copied: locale === "tr" ? "Bağlantı kopyalandı." : "Link copied.",
      copyFailed: locale === "tr" ? "Bağlantı kopyalanamadı." : "Could not copy link.",
      shareOpened: locale === "tr" ? "Paylaşım penceresi açıldı." : "Share dialog opened.",
      downloaded: locale === "tr" ? "Görsel indirildi." : "Image downloaded.",
      downloadFailed: locale === "tr" ? "Görsel indirilemedi." : "Could not download image.",
    }),
    [locale],
  );

  function getCurrentUrl() {
    if (typeof window === "undefined") {
      return "";
    }
    return window.location.href;
  }

  function openWindow(url: string) {
    if (typeof window === "undefined") {
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(getCurrentUrl());
      setMessage(labels.copied);
    } catch {
      setMessage(labels.copyFailed);
    }
  }

  async function handleShare() {
    if (!navigator.share) {
      await handleCopy();
      return;
    }

    try {
      await navigator.share({
        title,
        url: getCurrentUrl(),
      });
      setMessage(labels.shareOpened);
    } catch {
      setMessage(null);
    }
  }

  function handleWhatsAppShare() {
    const encodedUrl = encodeURIComponent(getCurrentUrl());
    const encodedTitle = encodeURIComponent(title);
    openWindow(`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`);
  }

  function handleXShare() {
    const encodedUrl = encodeURIComponent(getCurrentUrl());
    const encodedTitle = encodeURIComponent(title);
    openWindow(`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`);
  }

  async function handleDownloadImage() {
    setDownloading(true);
    setMessage(null);

    try {
      const response = await fetch(imagePath);
      if (!response.ok) {
        throw new Error("download_failed");
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = "astrova-story-card.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      setMessage(labels.downloaded);
    } catch {
      setMessage(labels.downloadFailed);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="card page-stack">
      <strong>{labels.heading}</strong>
      <div className="inline-actions">
        <button type="button" className="button--ghost" onClick={handleShare}>
          {labels.share}
        </button>
        <button type="button" className="button--muted" onClick={handleCopy}>
          {labels.copy}
        </button>
        <button type="button" className="button--muted" onClick={handleWhatsAppShare}>
          WhatsApp
        </button>
        <button type="button" className="button--muted" onClick={handleXShare}>
          X
        </button>
        <button type="button" className="button--muted" onClick={handleDownloadImage} disabled={downloading}>
          {downloading ? labels.downloading : labels.download}
        </button>
      </div>
      {message ? <p className="tiny-copy">{message}</p> : null}
    </section>
  );
}
