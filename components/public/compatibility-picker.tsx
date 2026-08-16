"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { zodiacSigns, type ZodiacSign } from "@/lib/domain/astrova";
import { signNameTr } from "@/lib/content/astro-basics";

// Two selects + a button that navigate to the prerendered pair page. The
// analysis itself lives on a static route so it stays indexable — this widget
// is only a shortcut into it.
export function CompatibilityPicker() {
  const router = useRouter();
  const [first, setFirst] = useState<ZodiacSign>("aries");
  const [second, setSecond] = useState<ZodiacSign>("libra");

  return (
    <form
      className="picker-card"
      onSubmit={(event) => {
        event.preventDefault();
        router.push(`/compatibility/${first}/${second}`);
      }}
    >
      <div className="picker-card__fields">
        <div className="field">
          <label htmlFor="compat-first">Senin burcun</label>
          <select
            id="compat-first"
            value={first}
            onChange={(event) => setFirst(event.target.value as ZodiacSign)}
          >
            {zodiacSigns.map((sign) => (
              <option key={sign} value={sign}>
                {signNameTr[sign]}
              </option>
            ))}
          </select>
        </div>

        <span className="picker-card__joiner" aria-hidden="true">
          ✦
        </span>

        <div className="field">
          <label htmlFor="compat-second">Diğer burç</label>
          <select
            id="compat-second"
            value={second}
            onChange={(event) => setSecond(event.target.value as ZodiacSign)}
          >
            {zodiacSigns.map((sign) => (
              <option key={sign} value={sign}>
                {signNameTr[sign]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button className="button" type="submit">
        Uyumu göster
      </button>
    </form>
  );
}
