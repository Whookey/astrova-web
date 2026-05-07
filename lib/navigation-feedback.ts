export function startNavigationFeedback(message = "Açılıyor...") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("astrova:navigation-start", {
      detail: { message },
    }),
  );
}
