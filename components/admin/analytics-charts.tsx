"use client";

import type { AdminGrowthPoint, AdminZodiacCount } from "@/lib/admin/types";

// ── Minimal SVG line chart ──────────────────────────────────
function LineChart({
  data,
  color,
  height = 140,
}: {
  data: number[];
  color: string;
  height?: number;
}) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const w = 100;
  const h = 100;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - (v / max) * h * 0.92;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const fill =
    pts
      .map((p, i) =>
        i === 0
          ? `M ${p}`
          : `L ${p}`,
      )
      .join(" ") +
    ` L ${w},${h} L 0,${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      style={{ width: "100%", height, display: "block" }}
    >
      <defs>
        <linearGradient id={`grad-${color.replace("#", "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path
        d={fill}
        fill={`url(#grad-${color.replace("#", "")})`}
      />
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {/* Last point dot */}
      {(() => {
        const last = pts[pts.length - 1].split(",");
        return (
          <circle
            cx={last[0]}
            cy={last[1]}
            r="4"
            fill={color}
            vectorEffect="non-scaling-stroke"
          />
        );
      })()}
    </svg>
  );
}

// ── Bar chart for zodiac distribution ──────────────────────
function BarChart({ data }: { data: AdminZodiacCount[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {data.map((item) => (
        <div key={item.sign} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 72,
              fontSize: 11,
              color: "var(--text-muted)",
              textTransform: "capitalize",
              flexShrink: 0,
              textAlign: "right",
            }}
          >
            {item.sign}
          </span>
          <div
            style={{
              flex: 1,
              background: "rgba(206,196,255,0.06)",
              borderRadius: 99,
              height: 8,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${(item.count / max) * 100}%`,
                height: "100%",
                background:
                  "linear-gradient(90deg, var(--purple) 0%, var(--purple-soft) 100%)",
                borderRadius: 99,
                transition: "width 0.4s ease",
              }}
            />
          </div>
          <span
            style={{
              width: 32,
              fontSize: 11,
              color: "var(--text-soft)",
              textAlign: "right",
              flexShrink: 0,
            }}
          >
            {item.count}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── X-axis date labels ──────────────────────────────────────
function DateAxis({ dates }: { dates: string[] }) {
  const step = Math.max(1, Math.floor(dates.length / 6));
  const visible = dates.filter((_, i) => i % step === 0 || i === dates.length - 1);
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        padding: "4px 0 0",
      }}
    >
      {visible.map((d) => (
        <span key={d} style={{ fontSize: 10, color: "var(--text-soft)" }}>
          {d.slice(5)}
        </span>
      ))}
    </div>
  );
}

// ── Growth Chart component ─────────────────────────────────
export function GrowthChart({ data }: { data: AdminGrowthPoint[] }) {
  const users = data.map((d) => d.users);
  const posts = data.map((d) => d.posts);
  const dates = data.map((d) => d.date);
  const totalUsers = users.reduce((a, b) => a + b, 0);
  const totalPosts = posts.reduce((a, b) => a + b, 0);

  return (
    <div>
      <div style={{ display: "flex", gap: 20, marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10, color: "var(--text-soft)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Yeni Kullanıcı (30g)
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "var(--purple-soft)" }}>
            +{totalUsers}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 10, color: "var(--text-soft)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Yeni Gönderi (30g)
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: "var(--gold)" }}>
            +{totalPosts}
          </div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 14, fontSize: 11, color: "var(--text-muted)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ display: "inline-block", width: 12, height: 2, background: "var(--purple-soft)", borderRadius: 2 }} />
            Kullanıcılar
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ display: "inline-block", width: 12, height: 2, background: "var(--gold)", borderRadius: 2 }} />
            Gönderiler
          </span>
        </div>
      </div>

      <div style={{ position: "relative", height: 140 }}>
        <div style={{ position: "absolute", inset: 0 }}>
          <LineChart data={users} color="var(--purple-soft)" height={140} />
        </div>
        <div style={{ position: "absolute", inset: 0 }}>
          <LineChart data={posts} color="var(--gold)" height={140} />
        </div>
      </div>
      <DateAxis dates={dates} />
    </div>
  );
}

// ── Zodiac Chart ───────────────────────────────────────────
export function ZodiacChart({ data }: { data: AdminZodiacCount[] }) {
  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 10, color: "var(--text-soft)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          Toplam
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, color: "var(--text)" }}>
          {data.reduce((a, b) => a + b.count, 0).toLocaleString("tr-TR")} kullanıcı
        </div>
      </div>
      <BarChart data={data} />
    </div>
  );
}
