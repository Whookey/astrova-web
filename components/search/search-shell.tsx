"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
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
  const next = [query, ...current].slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

function removeRecent(query: string) {
  const next = loadRecent().filter((q) => q !== query);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

function ZodiacEmoji({ sign }: { sign: string }) {
  const map: Record<string, string> = {
    aries: "♈", taurus: "♉", gemini: "♊", cancer: "♋", leo: "♌",
    virgo: "♍", libra: "♎", scorpio: "♏", sagittarius: "♐",
    capricorn: "♑", aquarius: "♒", pisces: "♓",
  };
  return <span aria-hidden="true">{map[sign] ?? "✦"}</span>;
}

export function SearchShell({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<SearchTab>("all");
  const [results, setResults] = useState<SearchPayload | null>(null);
  const [loading, setLoading] = useState(false);
  // Initialise with a lazy initialiser to avoid the setState-in-effect lint rule.
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const runSearch = useCallback(
    async (q: string, t: SearchTab) => {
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
    },
    [],
  );

  function handleQueryChange(value: string) {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => void runSearch(value, tab), 260);
  }

  function handleTabChange(next: SearchTab) {
    setTab(next);
    if (query.trim().length >= 2) {
      void runSearch(query, next);
    }
  }

  function handleRecentClick(q: string) {
    setQuery(q);
    void runSearch(q, tab);
  }

  function handleRemoveRecent(q: string, event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    removeRecent(q);
    setRecent(loadRecent());
  }

  const showRecent = query.trim().length < 2 && recent.length > 0;
  const showEmpty =
    !loading &&
    results !== null &&
    results.people.length === 0 &&
    results.rooms.length === 0;

  const showPeople = tab !== "rooms";
  const showRooms = tab !== "people";

  return (
    <div className="search-shell">
      {/* Search input */}
      <div className="search-input-wrap">
        <span className="search-icon" aria-hidden="true">🔍</span>
        <input
          ref={inputRef}
          className="search-input"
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
            className="search-clear"
            type="button"
            aria-label="Aramayı temizle"
            onClick={() => { setQuery(""); setResults(null); inputRef.current?.focus(); }}
          >
            ✕
          </button>
        ) : null}
      </div>

      {/* Category tabs */}
      <div className="search-tabs" role="tablist" aria-label="Arama kategorisi">
        {(["all", "people", "rooms"] as SearchTab[]).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            className="search-tab"
            data-active={tab === t}
            onClick={() => handleTabChange(t)}
          >
            {t === "all" ? "Tümü" : t === "people" ? "Kişiler" : "Odalar"}
          </button>
        ))}
      </div>

      {/* Loading state */}
      {loading ? (
        <div className="search-skeleton">
          {[0, 1, 2].map((i) => (
            <div key={i} className="search-skeleton-row">
              <div className="search-skeleton-avatar" />
              <div className="search-skeleton-lines">
                <div className="search-skeleton-line search-skeleton-line--wide" />
                <div className="search-skeleton-line" />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Recent searches */}
      {!loading && showRecent ? (
        <section className="search-section">
          <h2 className="search-section-title">Son aramalar</h2>
          <ul className="search-recent-list">
            {recent.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  className="search-recent-item"
                  onClick={() => handleRecentClick(q)}
                >
                  <span className="search-recent-icon" aria-hidden="true">🕐</span>
                  <span className="search-recent-text">{q}</span>
                  <span
                    className="search-recent-remove"
                    role="button"
                    tabIndex={0}
                    aria-label={`"${q}" aramasını kaldır`}
                    onClick={(e) => handleRemoveRecent(q, e)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleRemoveRecent(q, e as unknown as React.MouseEvent); }}
                  >
                    ✕
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Empty state */}
      {showEmpty && !loading ? (
        <div className="search-empty">
          <p className="search-empty-icon">🔭</p>
          <p className="search-empty-title">Sonuç bulunamadı</p>
          <p className="tiny-copy">&ldquo;{results?.query}&rdquo; için bir şey çıkmadı.</p>
        </div>
      ) : null}

      {/* Results */}
      {!loading && results && !showEmpty ? (
        <div className="search-results">
          {/* People */}
          {showPeople && results.people.length > 0 ? (
            <section className="search-section">
              {tab === "all" ? <h2 className="search-section-title">Kişiler</h2> : null}
              <ul className="search-people-list">
                {results.people.map((person) => (
                  <li key={person.id}>
                    <Link href={`/u/${person.username}`} className="search-person-row">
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
                        className="search-avatar"
                      />
                      <div className="search-person-info">
                        <strong className="search-person-name">{person.display_name}</strong>
                        <span className="search-person-handle">@{person.username}</span>
                        {person.bio ? (
                          <span className="search-person-bio">{person.bio}</span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Rooms */}
          {showRooms && results.rooms.length > 0 ? (
            <section className="search-section">
              {tab === "all" ? <h2 className="search-section-title">Odalar</h2> : null}
              <ul className="search-rooms-list">
                {results.rooms.map((room) => (
                  <li key={room.sign}>
                    <Link href={`/odalar/${room.sign}`} className="search-room-row">
                      <div className="search-room-icon">
                        <ZodiacEmoji sign={room.sign} />
                      </div>
                      <div className="search-room-info">
                        <strong className="search-room-name">{room.name}</strong>
                        <span className="search-room-desc">{room.description}</span>
                        {room.post_count !== null ? (
                          <span className="search-room-count tiny-copy">{room.post_count} gönderi</span>
                        ) : null}
                      </div>
                      <span className="search-room-arrow" aria-hidden="true">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
