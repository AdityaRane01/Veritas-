import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface StreakDayPoint {
  dateKey: string;
  shortDate: string;
  fullDate: string;
  streak: number;
  completed: boolean;
  score: number | null;
  isToday: boolean;
}

export interface ArcadeStreakSummary {
  currentStreak: number;
  bestStreak: number;
  completedDays30: number;
  completedToday: boolean;
  nextMilestone: number;
}

interface ChartPalette {
  teal: string;
  amber: string;
  green: string;
  ink: string;
  inkMuted: string;
  surface: string;
  surface2: string;
  border: string;
  grid: string;
}

function readThemePalette(): ChartPalette {
  const isDark =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-theme') === 'dark';

  return isDark
    ? {
        teal: '#2dd4bf',
        amber: '#fbbf24',
        green: '#4ade80',
        ink: '#eef4f7',
        inkMuted: '#8ca1b0',
        surface: '#111b22',
        surface2: '#18252f',
        border: '#9db4c4',
        grid: 'rgba(157, 180, 196, 0.16)',
      }
    : {
        teal: '#0b6e68',
        amber: '#c96a09',
        green: '#146c38',
        ink: '#0f172a',
        inkMuted: '#5a6a79',
        surface: '#ffffff',
        surface2: '#eaf0ec',
        border: '#0f172a',
        grid: 'rgba(15, 23, 42, 0.10)',
      };
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: StreakDayPoint }>;
  palette: ChartPalette;
}

function StreakTooltip({ active, payload, palette }: CustomTooltipProps) {
  if (!active || !payload || !payload.length || !payload[0]?.payload) {
    return null;
  }
  const pt = payload[0].payload;
  const statusText = pt.completed
    ? pt.score !== null
      ? `Completed · ${pt.score}/3 claims right`
      : 'Completed Daily Challenge'
    : pt.isToday
      ? 'Today · Challenge awaiting'
      : 'No challenge logged';

  return (
    <div
      style={{
        background: palette.surface,
        border: `2px solid ${palette.border}`,
        borderRadius: '8px',
        padding: '10px 12px',
        boxShadow: `3px 3px 0 ${palette.border}`,
        color: palette.ink,
        fontFamily: 'var(--font-body, sans-serif)',
        minWidth: '185px',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-mono, monospace)',
          fontSize: '0.74rem',
          color: palette.inkMuted,
          marginBottom: '4px',
        }}
      >
        {pt.fullDate}
        {pt.isToday ? ' (Today)' : ''}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '4px',
        }}
      >
        <span style={{ fontWeight: 700, fontSize: '0.96rem', color: pt.completed ? palette.teal : palette.ink }}>
          Streak: {pt.streak} day{pt.streak === 1 ? '' : 's'}
        </span>
      </div>
      <div
        style={{
          fontSize: '0.78rem',
          color: pt.completed ? palette.green : palette.inkMuted,
          fontWeight: pt.completed ? 600 : 400,
        }}
      >
        {pt.completed ? '✓ ' : '○ '}
        {statusText}
      </div>
    </div>
  );
}

interface ArcadeStreakChartProps {
  data: StreakDayPoint[];
  summary: ArcadeStreakSummary;
}

export const ArcadeStreakChart: React.FC<ArcadeStreakChartProps> = ({ data, summary }) => {
  const [palette, setPalette] = useState<ChartPalette>(() => readThemePalette());

  useEffect(() => {
    setPalette(readThemePalette());
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setPalette(readThemePalette());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  const maxStreakInWindow = data.reduce((acc, d) => Math.max(acc, d.streak), 0);
  const milestoneTarget = summary.bestStreak > 0 ? summary.bestStreak : summary.nextMilestone;
  const yMax = Math.max(7, maxStreakInWindow + 1, milestoneTarget > 0 ? milestoneTarget : 7);

  return (
    <div style={{ width: '100%' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '10px',
          fontSize: '0.82rem',
          fontFamily: 'var(--font-mono, monospace)',
          fontVariantNumeric: 'tabular-nums',
          color: palette.inkMuted,
        }}
      >
        <span>
          Current: <strong style={{ color: palette.teal }}>{summary.currentStreak}d</strong>
          {' · '}
          Best: <strong style={{ color: palette.ink }}>{summary.bestStreak}d</strong>
          {' · '}
          Active (30d): <strong style={{ color: palette.ink }}>{summary.completedDays30}/30</strong>
        </span>
        <span>
          {summary.completedToday
            ? `✓ Today locked · Next milestone: ${summary.nextMilestone}d`
            : `Today pending · Next milestone: ${summary.nextMilestone}d`}
        </span>
      </div>

      <div
        style={{
          width: '100%',
          height: 230,
          background: palette.surface2,
          border: `1.5px solid ${palette.grid}`,
          borderRadius: '8px',
          padding: '12px 10px 4px 0',
        }}
        role="img"
        aria-label={`Area chart showing daily challenge streak over the last 30 days. Current streak ${summary.currentStreak} days, best streak ${summary.bestStreak} days.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 2 }}>
            <defs>
              <linearGradient id="veritasStreakAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={palette.teal} stopOpacity={0.42} />
                <stop offset="95%" stopColor={palette.teal} stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 4" stroke={palette.grid} vertical={false} />
            <XAxis
              dataKey="shortDate"
              interval={4}
              tick={{ fill: palette.inkMuted, fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
              tickLine={false}
              axisLine={{ stroke: palette.grid }}
            />
            <YAxis
              domain={[0, yMax]}
              allowDecimals={false}
              tick={{ fill: palette.inkMuted, fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
              tickLine={false}
              axisLine={false}
              width={40}
            />
            <Tooltip
              cursor={{ stroke: palette.teal, strokeWidth: 1.5, strokeDasharray: '4 3' }}
              content={<StreakTooltip palette={palette} />}
            />
            <ReferenceLine
              y={milestoneTarget}
              stroke={palette.amber}
              strokeDasharray="5 4"
              strokeWidth={1.5}
              label={{
                value: summary.bestStreak > 0 ? `Best: ${summary.bestStreak}d` : `Goal: ${milestoneTarget}d`,
                position: 'insideTopRight',
                fill: palette.amber,
                fontSize: 11,
                fontFamily: 'IBM Plex Mono, monospace',
              }}
            />
            <Area
              type="monotone"
              dataKey="streak"
              name="Daily Streak"
              stroke={palette.teal}
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#veritasStreakAreaFill)"
              activeDot={{
                r: 5,
                fill: palette.teal,
                stroke: palette.surface,
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
