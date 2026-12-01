import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  YAxis,
} from 'recharts';

export interface MasteryPoint {
  step: number;
  label: string;
  pct: number;
  mastered: number;
  total: number;
  rating: 'start' | 'mastered' | 'learning' | string;
  cardTag?: string;
}

export interface MasterySparklineSummary {
  currentPct: number;
  masteredCount: number;
  totalCards: number;
  learningCount: number;
  ratingsCount: number;
  deltaPct: number;
}

interface SparkPalette {
  teal: string;
  green: string;
  amber: string;
  ink: string;
  inkMuted: string;
  surface: string;
  surface2: string;
  border: string;
  grid: string;
}

function readSparkPalette(): SparkPalette {
  const isDark =
    typeof document === 'undefined' ||
    document.documentElement.getAttribute('data-theme') !== 'light';

  return isDark
    ? {
        teal: '#22d3ee',
        green: '#22d3ee',
        amber: '#f59e0b',
        ink: '#f1f5f9',
        inkMuted: '#94a3b8',
        surface: 'rgba(9, 12, 20, 0.94)',
        surface2: 'rgba(5, 7, 13, 0.78)',
        border: 'rgba(255, 255, 255, 0.12)',
        grid: 'rgba(255, 255, 255, 0.08)',
      }
    : {
        teal: '#0891b2',
        green: '#059669',
        amber: '#d97706',
        ink: '#0a1324',
        inkMuted: '#475569',
        surface: 'rgba(255, 255, 255, 0.96)',
        surface2: 'rgba(241, 246, 250, 0.85)',
        border: 'rgba(8, 145, 178, 0.28)',
        grid: 'rgba(15, 23, 42, 0.12)',
      };
}

interface SparkTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: MasteryPoint }>;
  palette: SparkPalette;
}

function SparkTooltip({ active, payload, palette }: SparkTooltipProps) {
  if (!active || !payload || !payload.length || !payload[0]?.payload) {
    return null;
  }
  const pt = payload[0].payload;
  const actionLabel =
    pt.rating === 'mastered'
      ? '✓ Rated Mastered'
      : pt.rating === 'learning'
        ? '↺ Review Again'
        : 'Deck Baseline';

  return (
    <div
      style={{
        background: palette.surface,
        backdropFilter: 'blur(14px)',
        border: `1px solid ${palette.border}`,
        borderRadius: '10px',
        padding: '8px 10px',
        boxShadow: '0 10px 24px rgba(0, 0, 0, 0.36)',
        color: palette.ink,
        fontFamily: 'var(--font-body, sans-serif)',
        minWidth: '155px',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-mono, monospace)',
          fontSize: '0.72rem',
          color: palette.inkMuted,
          marginBottom: '2px',
        }}
      >
        {pt.label}
        {pt.cardTag ? ` · ${pt.cardTag}` : ''}
      </div>
      <div style={{ fontWeight: 700, fontSize: '0.92rem', color: palette.teal }}>
        Mastery: {pt.pct}% ({pt.mastered}/{pt.total})
      </div>
      <div
        style={{
          fontSize: '0.75rem',
          fontWeight: 600,
          color:
            pt.rating === 'mastered'
              ? palette.green
              : pt.rating === 'learning'
                ? palette.amber
                : palette.inkMuted,
          marginTop: '2px',
        }}
      >
        {actionLabel}
      </div>
    </div>
  );
}

interface FlashcardMasterySparklineProps {
  data: MasteryPoint[];
  summary: MasterySparklineSummary;
}

export const FlashcardMasterySparkline: React.FC<FlashcardMasterySparklineProps> = ({
  data,
  summary,
}) => {
  const [palette, setPalette] = useState<SparkPalette>(() => readSparkPalette());

  useEffect(() => {
    setPalette(readSparkPalette());
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setPalette(readSparkPalette());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  const chartData: MasteryPoint[] =
    data.length >= 2
      ? data
      : data.length === 1
        ? [data[0], { ...data[0], step: data[0].step + 1, label: 'Now' }]
        : [{ step: 0, label: 'Start', pct: summary.currentPct, mastered: summary.masteredCount, total: summary.totalCards, rating: 'start' },
           { step: 1, label: 'Now', pct: summary.currentPct, mastered: summary.masteredCount, total: summary.totalCards, rating: 'start' }];

  const deltaLabel =
    summary.deltaPct > 0
      ? `+${summary.deltaPct}%`
      : summary.deltaPct < 0
        ? `${summary.deltaPct}%`
        : '0%';

  return (
    <div style={{ width: '100%' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          marginBottom: '4px',
          fontFamily: 'var(--font-mono, monospace)',
          fontVariantNumeric: 'tabular-nums',
          fontSize: '0.74rem',
          color: palette.inkMuted,
        }}
      >
        <span>
          Mastery Curve · <strong style={{ color: palette.ink }}>{summary.currentPct}%</strong>
          {summary.ratingsCount > 0 ? (
            <span style={{ color: summary.deltaPct >= 0 ? palette.green : palette.amber, marginLeft: '6px' }}>
              ({deltaLabel})
            </span>
          ) : null}
        </span>
        <span>
          {summary.ratingsCount} {summary.ratingsCount === 1 ? 'rating' : 'ratings'}
        </span>
      </div>
      <div
        style={{
          width: '100%',
          height: 70,
          background: palette.surface2,
          border: `1px solid ${palette.grid}`,
          borderRadius: '6px',
          padding: '6px 6px 2px',
        }}
        role="img"
        aria-label={`Mini sparkline showing deck mastery progress at ${summary.currentPct} percent across ${summary.ratingsCount} card ratings.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 2 }}>
            <defs>
              <linearGradient id="veritasMasterySparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={palette.teal} stopOpacity={0.38} />
                <stop offset="95%" stopColor={palette.teal} stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <YAxis domain={[0, 100]} hide />
            <ReferenceLine
              y={100}
              stroke={palette.green}
              strokeDasharray="3 3"
              strokeOpacity={0.45}
            />
            <Tooltip
              cursor={{ stroke: palette.teal, strokeWidth: 1, strokeDasharray: '3 3' }}
              content={<SparkTooltip palette={palette} />}
            />
            <Area
              type="monotone"
              dataKey="pct"
              name="Deck Mastery"
              stroke={palette.teal}
              strokeWidth={2.2}
              fill="url(#veritasMasterySparkFill)"
              fillOpacity={1}
              dot={
                data.length > 1
                  ? { r: 2.5, fill: palette.surface, stroke: palette.teal, strokeWidth: 1.5 }
                  : false
              }
              activeDot={{
                r: 4.5,
                fill: palette.teal,
                stroke: palette.surface,
                strokeWidth: 1.5,
              }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
