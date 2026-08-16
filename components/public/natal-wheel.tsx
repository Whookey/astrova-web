import { zodiacSigns } from "@/lib/domain/astrova";
import { signSymbol } from "@/lib/content/astro-basics";
import { planetSymbol, type NatalChart } from "@/lib/astrology/natal";

// The chart wheel.
//
// Rotated so the ascendant sits at the left edge (9 o'clock) and the zodiac
// runs anticlockwise, which is how every astrological chart is drawn. Pure SVG
// with no chart library: the whole thing is a dozen trig calls.

const SIZE = 460;
const CENTER = SIZE / 2;
const OUTER = 218;
const SIGN_RING = 190;
const PLANET_RING = 150;
const INNER = 118;

const ELEMENT_COLOR = ["#ff8a6b", "#7ddba0", "#8fb8ff", "#c79cff"];

export function NatalWheel({ chart }: Readonly<{ chart: NatalChart }>) {
  // Screen angle for an ecliptic longitude. Ascendant to the left, increasing
  // longitude going anticlockwise.
  const rotation = chart.hasBirthTime ? chart.ascendant.longitude : 0;
  const angleFor = (longitude: number) => ((longitude - rotation) * Math.PI) / 180 + Math.PI;

  const point = (longitude: number, radius: number) => {
    const a = angleFor(longitude);
    return { x: CENTER + radius * Math.cos(a), y: CENTER - radius * Math.sin(a) };
  };

  // Spread overlapping glyphs so two planets a degree apart stay readable.
  const placed: { longitude: number; radius: number }[] = [];
  const radiusFor = (longitude: number) => {
    let radius = PLANET_RING;
    let guard = 0;
    while (
      guard < 8 &&
      placed.some((item) => {
        let d = Math.abs(item.longitude - longitude) % 360;
        if (d > 180) d = 360 - d;
        return d < 9 && Math.abs(item.radius - radius) < 20;
      })
    ) {
      radius -= 22;
      guard += 1;
    }
    placed.push({ longitude, radius });
    return radius;
  };

  return (
    <svg
      className="natal-wheel"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label="Doğum haritası çemberi"
    >
      <circle cx={CENTER} cy={CENTER} r={OUTER} className="natal-wheel__ring" />
      <circle cx={CENTER} cy={CENTER} r={SIGN_RING - 26} className="natal-wheel__ring" />
      <circle cx={CENTER} cy={CENTER} r={INNER} className="natal-wheel__ring" />

      {zodiacSigns.map((sign, index) => {
        const start = index * 30;
        const edge = point(start, OUTER);
        const inner = point(start, INNER);
        const label = point(start + 15, SIGN_RING - 4);
        return (
          <g key={sign}>
            <line
              x1={inner.x}
              y1={inner.y}
              x2={edge.x}
              y2={edge.y}
              className="natal-wheel__spoke"
            />
            <text
              x={label.x}
              y={label.y}
              className="natal-wheel__sign"
              fill={ELEMENT_COLOR[index % 4]}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {signSymbol[sign]}
            </text>
          </g>
        );
      })}

      {/* Aspect lines between the tightest pairs, drawn under the glyphs. */}
      {chart.aspects.slice(0, 12).map((aspect) => {
        const a = chart.planets.find((p) => p.planet === aspect.a);
        const b = chart.planets.find((p) => p.planet === aspect.b);
        if (!a || !b) return null;
        const from = point(a.longitude, INNER - 4);
        const to = point(b.longitude, INNER - 4);
        return (
          <line
            key={`${aspect.a}-${aspect.b}-${aspect.kind}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            className={`natal-wheel__aspect natal-wheel__aspect--${aspect.kind}`}
          />
        );
      })}

      {chart.planets.map((planet) => {
        const radius = radiusFor(planet.longitude);
        const at = point(planet.longitude, radius);
        const tick = point(planet.longitude, SIGN_RING - 30);
        return (
          <g key={planet.planet}>
            <line
              x1={at.x}
              y1={at.y}
              x2={tick.x}
              y2={tick.y}
              className="natal-wheel__tick"
            />
            <text
              x={at.x}
              y={at.y}
              className="natal-wheel__planet"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {planetSymbol[planet.planet]}
            </text>
          </g>
        );
      })}

      {chart.hasBirthTime ? (
        <>
          <line
            x1={point(chart.ascendant.longitude, INNER).x}
            y1={point(chart.ascendant.longitude, INNER).y}
            x2={point(chart.ascendant.longitude, OUTER).x}
            y2={point(chart.ascendant.longitude, OUTER).y}
            className="natal-wheel__angle"
          />
          <text
            x={point(chart.ascendant.longitude, OUTER - 14).x + 14}
            y={point(chart.ascendant.longitude, OUTER - 14).y}
            className="natal-wheel__angle-label"
            dominantBaseline="central"
          >
            AS
          </text>
          <line
            x1={point(chart.midheaven.longitude, INNER).x}
            y1={point(chart.midheaven.longitude, INNER).y}
            x2={point(chart.midheaven.longitude, OUTER).x}
            y2={point(chart.midheaven.longitude, OUTER).y}
            className="natal-wheel__angle"
          />
          <text
            x={point(chart.midheaven.longitude, OUTER - 16).x}
            y={point(chart.midheaven.longitude, OUTER - 16).y - 12}
            className="natal-wheel__angle-label"
            textAnchor="middle"
          >
            MC
          </text>
        </>
      ) : null}
    </svg>
  );
}
