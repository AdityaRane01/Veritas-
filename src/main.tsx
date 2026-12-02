import './index.css';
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
import { HolographicCoreCanvas } from './spatial/HolographicCoreCanvas.tsx';
import { SpatialShell } from './spatial/SpatialShell.tsx';
import {
  spatialStore,
  verdictToCoreStatus,
  type CoreStatus,
  type SpatialModule,
  type SpatialTelemetry,
} from './spatial/spatialStore.ts';
import {
  InvestigationWorkspace,
  type InvestigationRoute,
} from './investigations/InvestigationWorkspace.tsx';
import { PaperVerifierModule } from './investigations/PaperVerifierModule.tsx';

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
    __VERITAS_MOUNT_INVESTIGATION__?: (tab: InvestigationRoute, initialText?: string) => void;
    __VERITAS_UNMOUNT_INVESTIGATION__?: () => void;
    __VERITAS_MOUNT_PAPER_VERIFIER__?: (initialText?: string) => void;
    __VERITAS_UNMOUNT_PAPER_VERIFIER__?: () => void;
    __VERITAS_HANDOFF_TEXT__?: string;
    __VERITAS_SPATIAL__?: {
      setModule: (mod: SpatialModule) => void;
      setCoreStatus: (status: CoreStatus, label?: string, autoResetMs?: number) => void;
      setVerdictStatus: (verdict?: string, autoResetMs?: number) => void;
      updateTelemetry: (partial: Partial<SpatialTelemetry>) => void;
      toggleReducedMotion: () => void;
      getState: () => ReturnType<typeof spatialStore.getSnapshot>;
    };
    __VERITAS_SYNC_SPATIAL__?: () => void;
  }
}

// Expose global spatial bridge for index.html verification engine & router
window.__VERITAS_SPATIAL__ = {
  setModule: (mod) => spatialStore.setModule(mod),
  setCoreStatus: (status, label, autoResetMs) =>
    spatialStore.setCoreStatus(status, label, autoResetMs),
  setVerdictStatus: (verdict, autoResetMs = 8500) =>
    spatialStore.setCoreStatus(verdictToCoreStatus(verdict), undefined, autoResetMs),
  updateTelemetry: (partial) => spatialStore.updateTelemetry(partial),
  toggleReducedMotion: () => spatialStore.toggleReducedMotion(),
  getState: () => spatialStore.getSnapshot(),
};

// Mount persistent 3D WebGL Holographic Intelligence Core ONCE behind the app
const spatialBgHost = document.getElementById('veritas-spatial-bg');
if (spatialBgHost) {
  createRoot(spatialBgHost).render(<HolographicCoreCanvas />);
}

// Mount Top Telemetry Bar & Bottom Floating Orbital Dock ONCE
const spatialChromeHost = document.getElementById('veritas-spatial-chrome');
if (spatialChromeHost) {
  createRoot(spatialChromeHost).render(<SpatialShell />);
}

// =========================================================================
// INVESTIGATION LAB WORKSPACE MOUNTING (6 Advanced Forensic Modules)
// =========================================================================
let activeInvRoot: Root | null = null;
let activeInvContainer: HTMLElement | null = null;

function unmountInvestigation() {
  if (activeInvRoot) {
    try {
      activeInvRoot.unmount();
    } catch (_err) {
      // ignore unmount race during DOM swap
    }
    activeInvRoot = null;
  }
  activeInvContainer = null;
  spatialStore.setForeground3DActive(false);
}

function mountInvestigation(tab: InvestigationRoute, initialText?: string) {
  const main = document.getElementById('app-main');
  if (!main) {
    unmountInvestigation();
    return;
  }
  let host = main.querySelector<HTMLElement>('#veritas-investigation-host');
  if (!host) {
    unmountInvestigation();
    main.innerHTML = '<div id="veritas-investigation-host"></div>';
    host = main.querySelector<HTMLElement>('#veritas-investigation-host');
  }
  if (!host) return;

  if (activeInvContainer !== host) {
    unmountInvestigation();
    activeInvRoot = createRoot(host);
    activeInvContainer = host;
  }

  activeInvRoot?.render(
    <InvestigationWorkspace
      activeRoute={tab}
      initialSharedText={initialText || window.__VERITAS_HANDOFF_TEXT__ || ''}
    />
  );
}

window.__VERITAS_MOUNT_INVESTIGATION__ = mountInvestigation;
window.__VERITAS_UNMOUNT_INVESTIGATION__ = unmountInvestigation;

// =========================================================================
// URL & PDF PAPER VERIFIER (CITATION CHECKER) MOUNTING
// =========================================================================
let activePaperRoot: Root | null = null;
let activePaperContainer: HTMLElement | null = null;

function unmountPaperVerifier() {
  if (activePaperRoot) {
    try {
      activePaperRoot.unmount();
    } catch (_err) {
      // ignore unmount race during DOM swap
    }
    activePaperRoot = null;
  }
  activePaperContainer = null;
}

function mountPaperVerifier(initialText?: string) {
  const main = document.getElementById('app-main');
  if (!main) {
    unmountPaperVerifier();
    return;
  }
  let host = main.querySelector<HTMLElement>('#veritas-paper-verifier-host');
  if (!host) {
    unmountPaperVerifier();
    main.innerHTML = '<div id="veritas-paper-verifier-host"></div>';
    host = main.querySelector<HTMLElement>('#veritas-paper-verifier-host');
  }
  if (!host) return;

  if (activePaperContainer !== host) {
    unmountPaperVerifier();
    activePaperRoot = createRoot(host);
    activePaperContainer = host;
  }

  activePaperRoot?.render(
    <PaperVerifierModule initialText={initialText || ''} />
  );
}

window.__VERITAS_MOUNT_PAPER_VERIFIER__ = mountPaperVerifier;
window.__VERITAS_UNMOUNT_PAPER_VERIFIER__ = unmountPaperVerifier;

// =========================================================================
// EXISTING RECHARTS ISLANDS (Arcade Streak Chart & Flashcard Sparkline)
// =========================================================================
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

// Sync initial route and live telemetry from index.html state
if (typeof window.__VERITAS_SYNC_SPATIAL__ === 'function') {
  window.__VERITAS_SYNC_SPATIAL__();
}

// If initial route was an investigation hash rendered before module script executed, mount it now
const pendingInv = document
  .getElementById('app-main')
  ?.querySelector<HTMLElement>('[data-pending-investigation]');
if (pendingInv) {
  const pendingTab = pendingInv.getAttribute('data-pending-investigation') as InvestigationRoute | null;
  if (pendingTab) {
    mountInvestigation(pendingTab, window.__VERITAS_HANDOFF_TEXT__ || '');
  }
}

const pendingPaper = document
  .getElementById('app-main')
  ?.querySelector<HTMLElement>('[data-pending-paper-verifier]');
if (pendingPaper) {
  mountPaperVerifier(window.__VERITAS_HANDOFF_TEXT__ || '');
}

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
