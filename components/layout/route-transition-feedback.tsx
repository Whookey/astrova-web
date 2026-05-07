"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function RouteTransitionFeedback() {
  const pathname = usePathname();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("Açılıyor...");
  const [progress, setProgress] = useState(8);
  const progressTimerRef = useRef<number | null>(null);
  const failsafeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pending) return;
    progressTimerRef.current = window.setInterval(() => {
      setProgress((current) => Math.min(92, current + Math.max(1, (100 - current) * 0.08)));
    }, 120);
    failsafeTimerRef.current = window.setTimeout(() => {
      setPending(false);
      setProgress(8);
    }, 12000);

    return () => {
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
      if (failsafeTimerRef.current) window.clearTimeout(failsafeTimerRef.current);
    };
  }, [pending]);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => {
      setPending(false);
      setProgress(8);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [pathname, pending]);

  useEffect(() => {
    function onNavigationStart(event: Event) {
      const custom = event as CustomEvent<{ message?: string }>;
      setMessage(custom.detail?.message || "Açılıyor...");
      setPending(true);
      setProgress(14);
    }

    function onDocumentClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      if (href.startsWith("http://") || href.startsWith("https://")) {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return;
      }
      if (href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const to = new URL(href, window.location.origin);
      const from = `${window.location.pathname}${window.location.search}`;
      const next = `${to.pathname}${to.search}`;
      if (from === next) return;
      setMessage("Yükleniyor...");
      setPending(true);
      setProgress(12);
    }

    window.addEventListener("astrova:navigation-start", onNavigationStart);
    document.addEventListener("click", onDocumentClick, true);
    return () => {
      window.removeEventListener("astrova:navigation-start", onNavigationStart);
      document.removeEventListener("click", onDocumentClick, true);
    };
  }, []);

  return (
    <div
      className={`route-feedback ${pending ? "is-active" : ""}`}
      aria-hidden={!pending}
      aria-busy={pending}
      role="status"
      aria-live="polite"
    >
      <div className="route-feedback__bar" style={{ width: `${progress}%` }} />
      <div className="route-feedback__label">{message}</div>
    </div>
  );
}
