"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search, X, Clock, Telescope, User, Hash } from "lucide-react";
import { PostAvatar } from "@/components/feed/post-avatar";
import type { ZodiacSign } from "@/lib/domain/astrova";

type SearchTab = "all" | "people" | "rooms";

type PersonResult = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  zodiac_sign: string;
  bio: string | null;
  xp_total: number;
};

type RoomResult = {
  sign: string;
  name: string;
  description: string;
  post_count: number | null;
};

type SearchPayload = {
  people: PersonResult[];
  rooms: RoomResult[];
  query: string;
};

const ZODIAC_MAP: Record<string, string> = {
  aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋", leo: "♌",
  virgo: "♍", libra: "♎", scorpio: "♏", sagittarius: "♐",
  capricorn: "♑", aquarius: "♒", pisces: "♓",
};

const RECENT_KEY = "astrova_recent_searches";
const MAX_RECENT = 8;

function loadRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

function saveRecent(query: string) {
  const current = loadRecent().filter((q) => q !== query);
  localStorage.setItem(RECENT_KEY, JSON.stringify([query, ...current].slice(0, MAX_RECENT)));
}

function removeRecent(query: string) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(loadRecent().filter((q) => q !== query)));
}

// --------------------------------------------------------------------------
// Skeleton rows shown while fetching
// --------------------------------------------------------------------------
function SearchSkeleton() {
  return (
    <div className="search-overlay__skeleton">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="search-overlay__skeleton-row">
          <div className="search-overlay__skeleton-avatar" />
          <div className="search-overlay__skeleton-lines">
            <div className="search-overlay__skeleton-line search-overlay__skeleton-line--wide" />
            <div className="search-overlay__skeleton-line" />
          </div>
        </div>
      ))}
    </div>
  );
}

// --------------------------------------------------------------------------
// Public hook – lets any component (MobileNav, SiteShell) open the overlay
// --------------------------------------------------------------------------
let _open: (() => void) | null = null;
export function openSearchOverlay() {
  _open?.();
}

// --------------------------------------------------------------------------
// Main overlay component – render once in the app shell
// --------------------------------------------------------------------------
export function SearchOverlay() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<SearchTab>("all");
  const [results, setResults] = useState<SearchPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Register the imperative open fn so external callers work
  useEffect(() => {
    _open = () => setOpen(true);
    return () => { _open = null; };
  }, []);

  // Focus input when overlay opens; load recent searches
  useEffect(() => {
    if (!open) return;
    // Small delay so the CSS transition finishes before focus causes layout shifts.
    // We also refresh recent searches here so they reflect any additions from the
    // previous overlay session (localStorage may have changed).
    const timer = setTimeout(() => {
      setRecent(loadRecent());
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
        setResults(null);
        setLoading(false);
        abortRef.current?.abort();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Prevent body scroll while open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
    setResults(null);
    setLoading(false);
    abortRef.current?.abort();
  }

  const runSearch = useCallback(async (q: string, t: SearchTab) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const params = new URLSearchParams({ q: trimmed, tab: t });
      const response = await fetch(`/api/search?${params.toString()}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as SearchPayload;
      setResults(data);
      saveRecent(trimmed);
      setRecent(loadRecent());
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setResults({ people: [], rooms: [], query: trimmed });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  function handleQueryChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => void runSearch(value, tab), 220);
  }

  function handleTabChange(next: SearchTab) {
    setTab(next);
    if (query.trim().length >= 2) void runSearch(query, next);
  }

  function handleRecentClick(q: string) {
    setQuery(q);
    void runSearch(q, tab);
  }

  function handleRemoveRecent(q: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    removeRecent(q);
    setRecent(loadRecent());
  }

  const showRecent = query.trim().length < 2 && recent.length > 0;
  const showEmpty = !loading && results !== null && results.people.length === 0 && results.rooms.length === 0;
  const showPeople = tab !== "rooms";
  const showRooms = tab !== "people";
  const hasResults = results && (results.people.length > 0 || results.rooms.length > 0);

  if (!open) return null;

  return (
    <div
      className="search-overlay__backdrop"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      role="dialog"
      aria-label="Arama"
      aria-modal="true"
    >
      <div className="search-overlay__panel">
        {/* Input row */}
        <div className="search-overlay__input-row">
          <Search size={18} className="search-overlay__input-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            className="search-overlay__input"
            type="search"
            placeholder="Kullanıcı, oda veya konu ara..."
            value={query}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => handleQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim().length >= 2) void runSearch(query, tab);
            }}
            aria-label="Ara"
          />
          {query ? (
            <button
              className="search-overlay__clear"
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => { setQuery(""); setResults(null); inputRef.current?.focus(); }}
            >
              <X size={16} />
            </button>
          ) : (
            <button
              className="search-overlay__close-btn"
              type="button"
              aria-label="Aramayı kapat"
              onClick={close}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="search-overlay__tabs" role="tablist" aria-label="Kategori">
          {(["all", "people", "rooms"] as SearchTab[]).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              className="search-overlay__tab"
              data-active={tab === t}
              onClick={() => handleTabChange(t)}
            >
              {t === "all" ? "Tümü" : t === "people" ? "Kişiler" : "Odalar"}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="search-overlay__body">
          {loading ? <SearchSkeleton /> : null}

          {/* Recent searches */}
          {!loading && showRecent ? (
            <section className="search-overlay__section">
              <h2 className="search-overlay__section-title">Son aramalar</h2>
              <ul className="search-overlay__recent-list">
                {recent.map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      className="search-overlay__recent-item"
                      onClick={() => handleRecentClick(q)}
                    >
                      <Clock size={14} className="search-overlay__recent-icon" aria-hidden="true" />
                      <span className="search-overlay__recent-text">{q}</span>
                      <span
                        className="search-overlay__recent-remove"
                        role="button"
                        tabIndex={0}
                        aria-label={`"${q}" aramasını kaldır`}
                        onClick={(e) => handleRemoveRecent(q, e)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRemoveRecent(q, e as unknown as React.MouseEvent);
                        }}
                      >
                        <X size={12} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Empty state */}
          {!loading && showEmpty ? (
            <div className="search-overlay__empty">
              <Telescope size={36} className="search-overlay__empty-icon" aria-hidden="true" />
              <p className="search-overlay__empty-title">Sonuç bulunamadı</p>
              <p className="tiny-copy">&ldquo;{results?.query}&rdquo; için bir şey çıkmadı.</p>
            </div>
          ) : null}

          {/* Results */}
          {!loading && hasResults ? (
            <div className="search-overlay__results">
              {showPeople && results!.people.length > 0 ? (
                <section className="search-overlay__section">
                  {tab === "all" ? (
                    <h2 className="search-overlay__section-title">
                      <User size={13} aria-hidden="true" /> Kişiler
                    </h2>
                  ) : null}
                  <ul className="search-overlay__people-list">
                    {results!.people.map((person) => (
                      <li key={person.id}>
                        <Link
                          href={`/u/${person.username}`}
                          className="search-overlay__person-row"
                          onClick={close}
                        >
                          <PostAvatar
                            profile={{
                              id: person.id,
                              username: person.username,
                              display_name: person.display_name,
                              zodiac_sign: person.zodiac_sign as ZodiacSign,
                              avatar_url: person.avatar_url,
                              bio: person.bio,
                              xp_total: person.xp_total,
                              follower_count: 0,
                              following_count: 0,
                              friend_count: 0,
                              total_stars: null,
                              star_level: 0,
                            }}
                            className="search-overlay__avatar"
                          />
                          <div className="search-overlay__person-info">
                            <strong className="search-overlay__person-name">{person.display_name}</strong>
                            <span className="search-overlay__person-handle">@{person.username}</span>
                            {person.bio ? (
                              <span className="search-overlay__person-bio">{person.bio}</span>
                            ) : null}
                          </div>
                          <span className="search-overlay__person-zodiac" aria-hidden="true">
                            {ZODIAC_MAP[person.zodiac_sign] ?? "✦"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {showRooms && results!.rooms.length > 0 ? (
                <section className="search-overlay__section">
                  {tab === "all" ? (
                    <h2 className="search-overlay__section-title">
                      <Hash size={13} aria-hidden="true" /> Odalar
                    </h2>
                  ) : null}
                  <ul className="search-overlay__rooms-list">
                    {results!.rooms.map((room) => (
                      <li key={room.sign}>
                        <Link
                          href={`/odalar/${room.sign}`}
                          className="search-overlay__room-row"
                          onClick={close}
                        >
                          <div className="search-overlay__room-icon" aria-hidden="true">
                            {ZODIAC_MAP[room.sign] ?? "✦"}
                          </div>
                          <div className="search-overlay__room-info">
                            <strong className="search-overlay__room-name">{room.name}</strong>
                            <span className="search-overlay__room-desc">{room.description}</span>
                            {room.post_count !== null ? (
                              <span className="tiny-copy">{room.post_count} gönderi</span>
                            ) : null}
                          </div>
                          <span className="search-overlay__room-arrow" aria-hidden="true">›</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          ) : null}

          {/* Idle hint */}
          {!loading && !showRecent && !showEmpty && !hasResults && query.trim().length < 2 ? (
            <div className="search-overlay__hint">
              <Search size={28} aria-hidden="true" className="search-overlay__hint-icon" />
              <p>Kullanıcı veya oda adı yazarak ara</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
