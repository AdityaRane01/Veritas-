import './index.css';
import { Component, lazy, Suspense, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ArcadeStreakSummary, StreakDayPoint } from './ArcadeStreakChart.tsx';
import type { MasteryPoint, MasterySparklineSummary } from './FlashcardMasterySparkline.tsx';
import { SpatialShell } from './spatial/SpatialShell.tsx';
import {
  spatialStore,
  verdictToCoreStatus,
  type CoreStatus,
  type RuntimeMode,
  type SpatialModule,
  type SpatialTelemetry,
} from './spatial/spatialStore.ts';

class ModuleErrorBoundary extends Component<
  { fallbackTitle?: string; children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { fallbackTitle?: string; children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected display error.' };
  }

  componentDidCatch(error: Error) {
    console.error('Veritas module error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card" role="alert" style={{ padding: '20px', margin: '12px 0' }}>
          <h3 style={{ marginBottom: '6px' }}>
            {this.props.fallbackTitle || 'This section encountered an unexpected error'}
          </h3>
          <p style={{ fontSize: '0.88rem', opacity: 0.85, marginBottom: '12px' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

window.addEventListener('unhandledrejection', (event) => {
  const msg = String(event?.reason?.message || event?.reason || '');
  if (/ResizeObserver|WebSocket|HMR|AbortError/i.test(msg)) {
    event.preventDefault();
    return;
  }
  console.error('Unhandled async error:', event.reason);
});

window.addEventListener('error', (event) => {
  const msg = String(event?.message || '');
  if (/ResizeObserver|WebSocket/i.test(msg)) return;
  console.error('Runtime error:', event.error || msg);
});

// Code-split heavy Three.js, Recharts, and Paper Verifier bundles via React.lazy
const HolographicCoreCanvas = lazy(() =>
  import('./spatial/HolographicCoreCanvas.tsx').then((m) => ({
    default: m.HolographicCoreCanvas,
  }))
);

const PaperVerifierModule = lazy(() =>
  import('./investigations/PaperVerifierModule.tsx').then((m) => ({
    default: m.PaperVerifierModule,
  }))
);

const ArcadeStreakChart = lazy(() =>
  import('./ArcadeStreakChart.tsx').then((m) => ({
    default: m.ArcadeStreakChart,
  }))
);

const FlashcardMasterySparkline = lazy(() =>
  import('./FlashcardMasterySparkline.tsx').then((m) => ({
    default: m.FlashcardMasterySparkline,
  }))
);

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
    __VERITAS_MOUNT_PAPER_VERIFIER__?: (initialText?: string) => void;
    __VERITAS_UNMOUNT_PAPER_VERIFIER__?: () => void;
    __VERITAS_HANDOFF_TEXT__?: string;
    __VERITAS_SPATIAL__?: {
      setModule: (mod: SpatialModule) => void;
      setCoreStatus: (status: CoreStatus, label?: string, autoResetMs?: number) => void;
      setVerdictStatus: (verdict?: string, autoResetMs?: number) => void;
      setRuntimeMode: (mode: RuntimeMode) => void;
      updateTelemetry: (partial: Partial<SpatialTelemetry>) => void;
      toggleReducedMotion: () => void;
      getState: () => ReturnType<typeof spatialStore.getSnapshot>;
    };
    __VERITAS_SYNC_SPATIAL__?: () => void;
    __VERITAS_SET_RUNTIME_MODE__?: (mode: RuntimeMode) => void;
    __VERITAS_EXTRACT_PDF_BASE64__?: (base64: string) => Promise<string>;
    __VERITAS_GENERATE_PROJECT_PPT__?: () => Promise<Blob>;
  }
}

// Expose global spatial bridge for index.html verification engine & router
window.__VERITAS_SPATIAL__ = {
  setModule: (mod) => spatialStore.setModule(mod),
  setCoreStatus: (status, label, autoResetMs) =>
    spatialStore.setCoreStatus(status, label, autoResetMs),
  setVerdictStatus: (verdict, autoResetMs = 8500) =>
    spatialStore.setCoreStatus(verdictToCoreStatus(verdict), undefined, autoResetMs),
  setRuntimeMode: (mode) => spatialStore.setRuntimeMode(mode),
  updateTelemetry: (partial) => spatialStore.updateTelemetry(partial),
  toggleReducedMotion: () => spatialStore.toggleReducedMotion(),
  getState: () => spatialStore.getSnapshot(),
};

window.__VERITAS_SET_RUNTIME_MODE__ = (mode: RuntimeMode) => spatialStore.setRuntimeMode(mode);

// Probe /api/health cleanly on boot (checking resp.ok + JSON content-type) to initialize Live AI vs Local Fallback
(async () => {
  try {
    const resp = await fetch('/api/health');
    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (resp.ok && ct.includes('application/json')) {
      const data = (await resp.json().catch(() => null)) as {
        runtimeMode?: string;
        aiStudioConfigured?: boolean;
      } | null;
      if (data && (data.runtimeMode === 'live-ai' || data.aiStudioConfigured)) {
        spatialStore.setRuntimeMode('live-ai');
        return;
      }
    }
  } catch {
    // Static host or offline
  }
  spatialStore.setRuntimeMode('local-fallback');
})();

// Mount persistent 3D WebGL Holographic Intelligence Core lazily behind the app
const spatialBgHost = document.getElementById('veritas-spatial-bg');
if (spatialBgHost) {
  createRoot(spatialBgHost).render(
    <Suspense fallback={null}>
      <HolographicCoreCanvas />
    </Suspense>
  );
}

// Mount Top Telemetry Bar & Bottom Floating Orbital Dock ONCE
const spatialChromeHost = document.getElementById('veritas-spatial-chrome');
if (spatialChromeHost) {
  createRoot(spatialChromeHost).render(<SpatialShell />);
}

// =========================================================================
// URL & PDF PAPER VERIFIER (CITATION CHECKER) MOUNTING (LAZY-LOADED)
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
    <ModuleErrorBoundary fallbackTitle="Paper & Citation Verifier could not load">
      <Suspense
        fallback={
          <div className="inv-workspace-root">
            <div className="card inv-loading-panel" role="status" aria-live="polite">
              <span className="mono" style={{ fontSize: '0.84rem' }}>
                Loading Paper &amp; Citation Verifier…
              </span>
            </div>
          </div>
        }
      >
        <PaperVerifierModule initialText={initialText || ''} />
      </Suspense>
    </ModuleErrorBoundary>
  );
}

window.__VERITAS_MOUNT_PAPER_VERIFIER__ = mountPaperVerifier;
window.__VERITAS_UNMOUNT_PAPER_VERIFIER__ = unmountPaperVerifier;

window.__VERITAS_EXTRACT_PDF_BASE64__ = async (base64: string): Promise<string> => {
  const cleaned = String(base64 || '').replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
  const bin = atob(cleaned);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  const { extractPdfTextFromBytes } = await import('./investigations/clientPaperVerifier.ts');
  return extractPdfTextFromBytes(bytes);
};

window.__VERITAS_GENERATE_PROJECT_PPT__ = async (): Promise<Blob> => {
  const { buildProjectPresentationBlob } = await import('../pptGenerator.ts');
  return buildProjectPresentationBlob();
};

type CloudModule = typeof import('./firebase/client.ts');
let cloudModulePromise: Promise<CloudModule> | null = null;
function loadCloudModule(): Promise<CloudModule> {
  if (!cloudModulePromise) {
    cloudModulePromise = import('./firebase/client.ts');
  }
  return cloudModulePromise;
}

(window as Window & { __VERITAS_CLOUD__?: Record<string, unknown> }).__VERITAS_CLOUD__ = {
  subscribe: async (cb: (s: unknown) => void) => {
    const mod = await loadCloudModule();
    return mod.subscribeAuthState(cb as Parameters<CloudModule['subscribeAuthState']>[0]);
  },
  signIn: async () => {
    const mod = await loadCloudModule();
    return mod.signInWithGoogle();
  },
  signOut: async () => {
    const mod = await loadCloudModule();
    return mod.signOutCloud();
  },
  sync: async (payload: unknown) => {
    const mod = await loadCloudModule();
    return mod.syncSnapshotToCloud(payload as Parameters<CloudModule['syncSnapshotToCloud']>[0]);
  },
  restore: async () => {
    const mod = await loadCloudModule();
    return mod.restoreSnapshotFromCloud();
  },
  createShare: async (payload: unknown) => {
    const mod = await loadCloudModule();
    return mod.createSharedReport(payload as Parameters<CloudModule['createSharedReport']>[0]);
  },
  getShare: async (shareId: string) => {
    const mod = await loadCloudModule();
    return mod.getSharedReport(shareId);
  },
  listShares: async () => {
    const mod = await loadCloudModule();
    return mod.listMySharedReports();
  },
  deleteShare: async (shareId: string) => {
    const mod = await loadCloudModule();
    return mod.deleteSharedReport(shareId);
  },
  exportAll: async () => {
    const mod = await loadCloudModule();
    return mod.exportAllCloudData();
  },
  deleteAll: async () => {
    const mod = await loadCloudModule();
    return mod.deleteAllCloudData();
  },
  joinLeaderboard: async (input: { displayName?: string; xp: number; streak: number }) => {
    const mod = await loadCloudModule();
    return mod.upsertLeaderboardEntry(input);
  },
  leaveLeaderboard: async () => {
    const mod = await loadCloudModule();
    return mod.removeLeaderboardEntry();
  },
  getLeaderboard: async (maxRows?: number) => {
    const mod = await loadCloudModule();
    return mod.fetchWeeklyLeaderboard(maxRows);
  },
};

(window as Window & {
  __VERITAS_BACKUP__?: {
    encrypt: (data: unknown, passphrase: string) => Promise<unknown>;
    decrypt: (envelope: unknown, passphrase: string) => Promise<unknown>;
  };
}).__VERITAS_BACKUP__ = {
  encrypt: async (data: unknown, passphrase: string) => {
    const mod = await import('./utils/encryptedBackup.ts');
    return mod.encryptWorkspaceBackup(data, passphrase);
  },
  decrypt: async (envelope: unknown, passphrase: string) => {
    const mod = await import('./utils/encryptedBackup.ts');
    return mod.decryptWorkspaceBackup(
      envelope as Parameters<typeof mod.decryptWorkspaceBackup>[0],
      passphrase,
    );
  },
};

(window as Window & { __VERITAS_QR__?: (text: string) => Promise<string> }).__VERITAS_QR__ = async (text: string) => {
  const QRCode = await import('qrcode');
  const fn = (QRCode as { toString?: typeof QRCode.toString; default?: { toString?: typeof QRCode.toString } }).toString
    || (QRCode as { default?: { toString?: typeof QRCode.toString } }).default?.toString;
  if (!fn) throw new Error('QR renderer unavailable');
  return fn(String(text || ''), {
    type: 'svg',
    margin: 2,
    width: 200,
    errorCorrectionLevel: 'M',
    color: { dark: '#070910', light: '#f8fafc' },
  });
};

// Register offline-ready PWA Service Worker
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// =========================================================================
// RECHARTS ISLANDS (Arcade Streak Chart & Flashcard Sparkline, LAZY-LOADED)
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
  activeRoot?.render(
    <ModuleErrorBoundary fallbackTitle="Retention chart temporarily unavailable">
      <Suspense
        fallback={
          <div className="card-flat" style={{ padding: '14px', fontSize: '0.8rem' }}>
            Loading retention chart…
          </div>
        }
      >
        <ArcadeStreakChart data={data} summary={summary} />
      </Suspense>
    </ModuleErrorBoundary>
  );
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
  activeFcRoot?.render(
    <ModuleErrorBoundary fallbackTitle="Mastery sparkline temporarily unavailable">
      <Suspense
        fallback={
          <div className="card-flat" style={{ padding: '12px', fontSize: '0.78rem' }}>
            Loading mastery sparkline…
          </div>
        }
      >
        <FlashcardMasterySparkline data={data} summary={summary} />
      </Suspense>
    </ModuleErrorBoundary>
  );
}

window.__VERITAS_MOUNT_ARCADE_STREAK_CHART__ = mountArcadeStreakChart;
window.__VERITAS_UNMOUNT_ARCADE_STREAK_CHART__ = unmountArcadeStreakChart;
window.__VERITAS_MOUNT_FC_SPARKLINE__ = mountFcSparkline;
window.__VERITAS_UNMOUNT_FC_SPARKLINE__ = unmountFcSparkline;

// Sync initial route and live telemetry from index.html state
if (typeof window.__VERITAS_SYNC_SPATIAL__ === 'function') {
  window.__VERITAS_SYNC_SPATIAL__();
}

// If initial route was #paper-verifier rendered before module script executed, mount it now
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
