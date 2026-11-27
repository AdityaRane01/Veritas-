import { createRoot, type Root } from 'react-dom/client';
import {
  ArcadeStreakChart,
  type ArcadeStreakSummary,
  type StreakDayPoint,
} from './ArcadeStreakChart.tsx';
import {
  FlashcardMasterySparkline,
  type MasteryPoint,
  type MasterySparklineSummary,
} from './FlashcardMasterySparkline.tsx';

declare global {
  interface Window {
    __VERITAS_MOUNT_ARCADE_STREAK_CHART__?: (
      data: StreakDayPoint[],
      summary: ArcadeStreakSummary
    ) => void;
    __VERITAS_UNMOUNT_ARCADE_STREAK_CHART__?: () => void;
    __VERITAS_GET_ARCADE_STREAK_PAYLOAD__?: () => {
      data: StreakDayPoint[];
      summary: ArcadeStreakSummary;
    } | null;
    __VERITAS_MOUNT_FC_SPARKLINE__?: (
      data: MasteryPoint[],
      summary: MasterySparklineSummary
    ) => void;
    __VERITAS_UNMOUNT_FC_SPARKLINE__?: () => void;
    __VERITAS_GET_FC_SPARKLINE_PAYLOAD__?: () => {
      data: MasteryPoint[];
      summary: MasterySparklineSummary;
    } | null;
  }
}

let activeRoot: Root | null = null;
let activeContainer: HTMLElement | null = null;

function unmountArcadeStreakChart() {
  if (activeRoot) {
    try {
      activeRoot.unmount();
    } catch (_err) {
      // ignore unmount race during DOM swap
    }
    activeRoot = null;
  }
  activeContainer = null;
}

function mountArcadeStreakChart(data: StreakDayPoint[], summary: ArcadeStreakSummary) {
  const el = document.getElementById('arcade-streak-chart-root');
  if (!el) {
    unmountArcadeStreakChart();
    return;
  }
  if (activeContainer !== el) {
    unmountArcadeStreakChart();
    activeRoot = createRoot(el);
    activeContainer = el;
  }
  activeRoot?.render(<ArcadeStreakChart data={data} summary={summary} />);
}

let activeFcRoot: Root | null = null;
let activeFcContainer: HTMLElement | null = null;

function unmountFcSparkline() {
  if (activeFcRoot) {
    try {
      activeFcRoot.unmount();
    } catch (_err) {
      // ignore unmount race during DOM swap
    }
    activeFcRoot = null;
  }
  activeFcContainer = null;
}

function mountFcSparkline(data: MasteryPoint[], summary: MasterySparklineSummary) {
  const el = document.getElementById('flashcard-mastery-sparkline-root');
  if (!el) {
    unmountFcSparkline();
    return;
  }
  if (activeFcContainer !== el) {
    unmountFcSparkline();
    activeFcRoot = createRoot(el);
    activeFcContainer = el;
  }
  activeFcRoot?.render(<FlashcardMasterySparkline data={data} summary={summary} />);
}

window.__VERITAS_MOUNT_ARCADE_STREAK_CHART__ = mountArcadeStreakChart;
window.__VERITAS_UNMOUNT_ARCADE_STREAK_CHART__ = unmountArcadeStreakChart;
window.__VERITAS_MOUNT_FC_SPARKLINE__ = mountFcSparkline;
window.__VERITAS_UNMOUNT_FC_SPARKLINE__ = unmountFcSparkline;

if (typeof window.__VERITAS_GET_ARCADE_STREAK_PAYLOAD__ === 'function') {
  const payload = window.__VERITAS_GET_ARCADE_STREAK_PAYLOAD__();
  if (payload && document.getElementById('arcade-streak-chart-root')) {
    mountArcadeStreakChart(payload.data, payload.summary);
  }
}

if (typeof window.__VERITAS_GET_FC_SPARKLINE_PAYLOAD__ === 'function') {
  const fcPayload = window.__VERITAS_GET_FC_SPARKLINE_PAYLOAD__();
  if (fcPayload && document.getElementById('flashcard-mastery-sparkline-root')) {
    mountFcSparkline(fcPayload.data, fcPayload.summary);
  }
}
