export const CONSENT_KEY = "astrova_consent";
export type ConsentChoice = "granted" | "denied";

export function readConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    if (v === "granted") return "granted";
    if (v === "denied") return "denied";
    return null;
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
    const maxAge = 365 * 24 * 3600;
    document.cookie = `${CONSENT_KEY}=${choice};max-age=${maxAge};path=/;SameSite=Lax`;
    window.dispatchEvent(new CustomEvent("astrova_consent", { detail: choice }));
  } catch {}
}
