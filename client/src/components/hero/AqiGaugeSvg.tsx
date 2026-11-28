import { AQI_CATEGORIES, type AqiCategoryInfo } from '@airwise/shared';

const GAUGE_SEGMENTS = [
  { start: 0, end: 50, color: '#15803d' },
  { start: 50, end: 100, color: '#ca8a04' },
  { start: 100, end: 150, color: '#ea580c' },
  { start: 150, end: 200, color: '#dc2626' },
  { start: 200, end: 300, color: '#9333ea' },
  { start: 300, end: 400, color: '#881337' },
];

const CX = 140;
const CY = 128;
const RADIUS = 98;

function polarToCartesian(val: number) {
  const rad = (((val / 400) * 180 - 180) * Math.PI) / 180;
  return { x: CX + RADIUS * Math.cos(rad), y: CY + RADIUS * Math.sin(rad) };
}

function GaugeArcsAndNeedle({ aqi }: { aqi: number | null }) {
  const clamped = Math.min(400, Math.max(0, aqi ?? 0));
  const angleDeg = -90 + (clamped / 400) * 180;
  return (
    <>
      {GAUGE_SEGMENTS.map((seg) => {
        const p1 = polarToCartesian(seg.start);
        const p2 = polarToCartesian(seg.end);
        return (
          <path
            key={seg.start}
            d={`M ${String(p1.x)} ${String(p1.y)} A ${String(RADIUS)} ${String(RADIUS)} 0 0 1 ${String(p2.x)} ${String(p2.y)}`}
            fill="none"
            stroke={seg.color}
            strokeWidth="18"
            strokeLinecap="butt"
          />
        );
      })}
      {aqi !== null && (
        <g transform={`translate(${String(CX)}, ${String(CY)}) rotate(${String(angleDeg)})`}>
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="-84"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="0" cy="0" r="7" fill="currentColor" />
        </g>
      )}
    </>
  );
}

/** Semi-circular EPA AQI gauge spanning 0 to 400+ across all 6 categories. */
export function AqiGaugeSvg({
  aqi,
  categoryLabel,
  symbol,
}: {
  aqi: number | null;
  categoryLabel: string;
  symbol: string;
}) {
  const ariaTitle = `US AQI ${aqi !== null ? String(aqi) : 'unavailable'} — ${categoryLabel}`;
  return (
    <svg
      viewBox="0 0 280 154"
      role="img"
      aria-label={ariaTitle}
      className="mx-auto w-full max-w-[270px]"
    >
      <title>{ariaTitle}</title>
      <GaugeArcsAndNeedle aqi={aqi} />
      <text
        x={CX}
        y={CY - 18}
        textAnchor="middle"
        className="fill-current text-4xl font-extrabold tabular-nums"
      >
        {aqi ?? '—'}
      </text>
      <text
        x={CX}
        y={CY + 18}
        textAnchor="middle"
        className="fill-current text-xs font-bold opacity-80"
      >
        {symbol} US AQI
      </text>
    </svg>
  );
}

/** Six-band EPA AQI legend mapping category numbers, geometric symbols, and score ranges. */
export function AqiScaleLegend({ activeBand }: { activeBand: AqiCategoryInfo['band'] }) {
  return (
    <div className="mt-4 grid w-full grid-cols-3 gap-1.5 text-[11px] sm:grid-cols-6">
      {AQI_CATEGORIES.map((cat) => {
        const active = cat.band === activeBand;
        return (
          <div
            key={cat.band}
            className={`aqi-legend-${cat.band} rounded-md border border-t-4 px-1.5 py-1 text-center ${
              active ? 'ring-2 ring-[var(--text-primary)] font-bold' : 'opacity-85'
            }`}
          >
            <div className="tabular-nums leading-tight">
              <span aria-hidden="true">{cat.symbol} </span>
              {cat.rangeLabel}
            </div>
          </div>
        );
      })}
    </div>
  );
}
