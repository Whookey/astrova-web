"use client";

import { useEffect, useState } from "react";

type StreakData = { current_streak: number };

const SESSION_KEY = "astrova_streak_touched";

export function StreakChip() {
  const [streak, setStreak] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function touchStreak() {
      const cached = sessionStorage.getItem(SESSION_KEY);
      let n: number | null = null;

      if (cached) {
        const parsed = Number(cached);
        n = !Number.isNaN(parsed) && parsed > 0 ? parsed : null;
      }

      if (!n) {
        try {
          const res = await fetch("/api/me/streak", { method: "POST" });
          if (!res.ok) return;
          const payload = (await res.json()) as { ok?: boolean; streak?: StreakData | null };
          n = payload?.streak?.current_streak ?? null;
          if (n !== null && n > 0) sessionStorage.setItem(SESSION_KEY, String(n));
        } catch {
          return;
        }
      }

      if (!cancelled && n !== null && n > 0) setStreak(n);
    }

    void touchStreak();
    return () => { cancelled = true; };
  }, []);

  if (!streak || streak < 2) return null;

  return (
    <span className="streak-chip" title={`${streak} günlük seri`} aria-label={`${streak} günlük giriş serisi`}>
      🔥 {streak}
    </span>
  );
}
