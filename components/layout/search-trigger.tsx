"use client";

import { Search } from "lucide-react";
import { openSearchOverlay } from "@/components/search/search-overlay";

export function SearchTrigger() {
  return (
    <button
      type="button"
      className="shell__search-btn"
      aria-label="Ara"
      onClick={openSearchOverlay}
    >
      <Search size={18} strokeWidth={2} />
    </button>
  );
}
