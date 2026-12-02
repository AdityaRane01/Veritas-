import { useSyncExternalStore } from 'react';

export type SpatialModule =
  | 'home'
  | 'verify'
  | 'paper-verifier'
  | 'studio'
  | 'flashcards'
  | 'audit'
  | 'quiz'
  | 'arcade'
  | 'report'
  | 'claim-dna'
  | 'manipulation'
  | 'source-dna'
  | 'tribunal'
  | 'image-forensics'
  | 'rumor-time';

export type CoreStatus = 'idle' | 'scanning' | 'verified' | 'partial' | 'refuted';

export interface SpatialTelemetry {
  xp: number;
  rank: string;
  rankProgress: number;
  ageLabel: string;
  soundMuted: boolean;
  theme: 'dark' | 'light';
  wikiMode: 'checking' | 'live' | 'offline';
  wikiText: string;
  historyCount: number;
}

export interface SpatialState {
  activeModule: SpatialModule;
  coreStatus: CoreStatus;
  statusLabel: string;
  reducedMotion: boolean;
  dockCollapsed: boolean;
  isSoftwareGl: boolean;
  foreground3DActive: boolean;
  telemetry: SpatialTelemetry;
}

export interface ModuleMeta {
  id: SpatialModule;
  sectorCode: string;
  sectorName: string;
  shortLabel: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  coreOffset: [number, number, number];
  coreScale: number;
}

export const MODULE_META: Record<SpatialModule, ModuleMeta> = {
  home: {
    id: 'home',
    sectorCode: '01',
    sectorName: 'Observatory Core',
    shortLabel: 'Home',
    cameraPos: [0, 0.25, 5.5],
    cameraTarget: [0, 0, 0],
    coreOffset: [0, 0.12, 0],
    coreScale: 1.12,
  },
  verify: {
    id: 'verify',
    sectorCode: '02A',
    sectorName: 'Claim Verifier',
    shortLabel: 'Verify',
    cameraPos: [1.55, 0.45, 6.2],
    cameraTarget: [0.35, 0.05, 0],
    coreOffset: [0.75, 0.1, -0.4],
    coreScale: 0.96,
  },
  'paper-verifier': {
    id: 'paper-verifier',
    sectorCode: '02B',
    sectorName: 'Paper & Citation Verifier',
    shortLabel: 'Paper Audit',
    cameraPos: [1.25, 0.65, 6.25],
    cameraTarget: [0.25, 0.08, 0],
    coreOffset: [0.65, 0.14, -0.42],
    coreScale: 0.94,
  },
  'claim-dna': {
    id: 'claim-dna',
    sectorCode: '03A',
    sectorName: 'Claim DNA Galaxy',
    shortLabel: 'Claim DNA',
    cameraPos: [1.3, 0.75, 6.4],
    cameraTarget: [0.15, 0.1, 0],
    coreOffset: [0.6, 0.15, -0.5],
    coreScale: 0.9,
  },
  manipulation: {
    id: 'manipulation',
    sectorCode: '03B',
    sectorName: 'Manipulation Radar',
    shortLabel: 'Manipulation',
    cameraPos: [-1.35, 0.5, 6.2],
    cameraTarget: [-0.15, 0.05, 0],
    coreOffset: [-0.55, 0.1, -0.4],
    coreScale: 0.94,
  },
  'source-dna': {
    id: 'source-dna',
    sectorCode: '03C',
    sectorName: 'Source DNA Galaxy',
    shortLabel: 'Source DNA',
    cameraPos: [1.1, -0.45, 6.5],
    cameraTarget: [0.1, -0.1, 0],
    coreOffset: [0.45, -0.12, -0.5],
    coreScale: 0.9,
  },
  tribunal: {
    id: 'tribunal',
    sectorCode: '03D',
    sectorName: 'Truth Tribunal',
    shortLabel: 'Tribunal',
    cameraPos: [0, 0.95, 6.5],
    cameraTarget: [0, 0.1, 0],
    coreOffset: [0, 0.2, -0.45],
    coreScale: 0.92,
  },
  'image-forensics': {
    id: 'image-forensics',
    sectorCode: '03E',
    sectorName: 'Image Forensics',
    shortLabel: 'Image Lab',
    cameraPos: [-1.2, -0.5, 6.3],
    cameraTarget: [-0.1, -0.05, 0],
    coreOffset: [-0.5, -0.1, -0.4],
    coreScale: 0.93,
  },
  'rumor-time': {
    id: 'rumor-time',
    sectorCode: '03F',
    sectorName: 'Rumor Time Machine',
    shortLabel: 'Time Machine',
    cameraPos: [0.85, 0.65, 6.45],
    cameraTarget: [0.1, 0.08, 0],
    coreOffset: [0.35, 0.15, -0.45],
    coreScale: 0.92,
  },
  studio: {
    id: 'studio',
    sectorCode: '04',
    sectorName: 'Fact Studio',
    shortLabel: 'Fact Studio',
    cameraPos: [-1.45, 0.85, 6.35],
    cameraTarget: [-0.25, 0.1, 0],
    coreOffset: [-0.65, 0.2, -0.35],
    coreScale: 0.98,
  },
  flashcards: {
    id: 'flashcards',
    sectorCode: '05',
    sectorName: 'Memory Deck',
    shortLabel: 'Flashcards',
    cameraPos: [0.95, -0.65, 6.1],
    cameraTarget: [0.1, -0.1, 0],
    coreOffset: [0.4, -0.15, -0.3],
    coreScale: 0.95,
  },
  audit: {
    id: 'audit',
    sectorCode: '06',
    sectorName: 'AI Audit Forensics',
    shortLabel: 'AI Audit',
    cameraPos: [-1.6, -0.3, 5.85],
    cameraTarget: [-0.2, -0.05, 0],
    coreOffset: [-0.7, -0.05, -0.25],
    coreScale: 1.0,
  },
  quiz: {
    id: 'quiz',
    sectorCode: '07A',
    sectorName: 'Quiz Studio',
    shortLabel: 'Quiz / Arcade',
    cameraPos: [0.7, 1.05, 6.6],
    cameraTarget: [0.1, 0.15, 0],
    coreOffset: [0.3, 0.2, -0.45],
    coreScale: 0.94,
  },
  arcade: {
    id: 'arcade',
    sectorCode: '07B',
    sectorName: 'Truth & IQ Arcade',
    shortLabel: 'Quiz / Arcade',
    cameraPos: [-0.8, 1.1, 6.5],
    cameraTarget: [-0.1, 0.15, 0],
    coreOffset: [-0.25, 0.22, -0.4],
    coreScale: 0.96,
  },
  report: {
    id: 'report',
    sectorCode: '08',
    sectorName: 'Verification Dossier',
    shortLabel: 'Report',
    cameraPos: [0, 0.55, 6.7],
    cameraTarget: [0, 0.1, 0],
    coreOffset: [0, 0.25, -0.5],
    coreScale: 0.92,
  },
};

export interface StatusSignalConfig {
  label: string;
  primaryHex: string;
  secondaryHex: string;
  rimHex: string;
  turbulence: number;
  displacement: number;
  spinSpeed: number;
  pulseSpeed: number;
}

export const STATUS_SIGNALS: Record<CoreStatus, StatusSignalConfig> = {
  idle: {
    label: 'STANDBY',
    primaryHex: '#3b82f6', // cobalt telemetry
    secondaryHex: '#7c3aed', // electric violet
    rimHex: '#22d3ee', // cyan rim
    turbulence: 1.0,
    displacement: 0.085,
    spinSpeed: 0.22,
    pulseSpeed: 1.0,
  },
  scanning: {
    label: 'SCANNING',
    primaryHex: '#7c3aed', // electric violet
    secondaryHex: '#3b82f6', // cobalt
    rimHex: '#a78bfa', // bright violet rim
    turbulence: 2.35,
    displacement: 0.185,
    spinSpeed: 0.95,
    pulseSpeed: 3.1,
  },
  verified: {
    label: 'VERIFIED',
    primaryHex: '#22d3ee', // cyan
    secondaryHex: '#3b82f6', // cobalt
    rimHex: '#67e8f9', // luminous cyan
    turbulence: 0.72,
    displacement: 0.06,
    spinSpeed: 0.34,
    pulseSpeed: 1.3,
  },
  partial: {
    label: 'PARTIAL',
    primaryHex: '#f59e0b', // amber
    secondaryHex: '#7c3aed', // violet
    rimHex: '#fbbf24', // warm amber rim
    turbulence: 1.45,
    displacement: 0.125,
    spinSpeed: 0.48,
    pulseSpeed: 1.9,
  },
  refuted: {
    label: 'REFUTED',
    primaryHex: '#f43f5e', // crimson
    secondaryHex: '#7c3aed', // deep violet shadow
    rimHex: '#fb7185', // crimson rim
    turbulence: 2.05,
    displacement: 0.165,
    spinSpeed: 0.68,
    pulseSpeed: 2.6,
  },
};

function detectPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readInitialModule(): SpatialModule {
  if (typeof window === 'undefined') return 'home';
  const raw = (window.location.hash || '#home').replace('#', '').toLowerCase();
  if (raw in MODULE_META) return raw as SpatialModule;
  return 'home';
}

type Listener = () => void;

class SpatialStore {
  private state: SpatialState = {
    activeModule: readInitialModule(),
    coreStatus: 'idle',
    statusLabel: STATUS_SIGNALS.idle.label,
    reducedMotion: detectPrefersReducedMotion(),
    dockCollapsed: false,
    isSoftwareGl: false,
    foreground3DActive: false,
    telemetry: {
      xp: 0,
      rank: 'Novice Checker',
      rankProgress: 0,
      ageLabel: 'Teens (12–17)',
      soundMuted: false,
      theme: 'dark',
      wikiMode: 'checking',
      wikiText: 'Checking Wikipedia…',
      historyCount: 0,
    },
  };

  private listeners = new Set<Listener>();
  private resetTimer: number | null = null;

  getSnapshot = (): SpatialState => this.state;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    this.listeners.forEach((l) => l());
  }

  setModule(mod: SpatialModule) {
    if (!(mod in MODULE_META) || this.state.activeModule === mod) return;
    this.state = {
      ...this.state,
      activeModule: mod,
    };
    this.emit();
  }

  setCoreStatus(status: CoreStatus, customLabel?: string, autoResetMs?: number) {
    if (this.resetTimer !== null) {
      window.clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
    const sig = STATUS_SIGNALS[status] || STATUS_SIGNALS.idle;
    this.state = {
      ...this.state,
      coreStatus: status,
      statusLabel: customLabel || sig.label,
    };
    this.emit();

    if (autoResetMs && autoResetMs > 0 && status !== 'idle') {
      this.resetTimer = window.setTimeout(() => {
        this.resetTimer = null;
        if (this.state.coreStatus === status) {
          this.setCoreStatus('idle');
        }
      }, autoResetMs);
    }
  }

  setReducedMotion(val: boolean) {
    if (this.state.reducedMotion === val) return;
    this.state = { ...this.state, reducedMotion: val };
    this.emit();
  }

  toggleReducedMotion() {
    this.setReducedMotion(!this.state.reducedMotion);
  }

  setDockCollapsed(val: boolean) {
    if (this.state.dockCollapsed === val) return;
    this.state = { ...this.state, dockCollapsed: val };
    this.emit();
  }

  toggleDockCollapsed() {
    this.setDockCollapsed(!this.state.dockCollapsed);
  }

  setSoftwareGl(val: boolean) {
    if (this.state.isSoftwareGl === val) return;
    this.state = { ...this.state, isSoftwareGl: val };
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-swgl', val ? 'true' : 'false');
    }
    this.emit();
  }

  setForeground3DActive(val: boolean) {
    if (this.state.foreground3DActive === val) return;
    this.state = { ...this.state, foreground3DActive: val };
    this.emit();
  }

  updateTelemetry(partial: Partial<SpatialTelemetry>) {
    this.state = {
      ...this.state,
      telemetry: {
        ...this.state.telemetry,
        ...partial,
      },
    };
    this.emit();
  }
}

export const spatialStore = new SpatialStore();

export function useSpatialState(): SpatialState {
  return useSyncExternalStore(
    spatialStore.subscribe,
    spatialStore.getSnapshot,
    spatialStore.getSnapshot
  );
}

export function verdictToCoreStatus(verdict?: string): CoreStatus {
  if (!verdict) return 'idle';
  const v = verdict.toLowerCase();
  if (v.includes('contradict') || v.includes('refut') || v.includes('false')) return 'refuted';
  if (v.includes('partial') || v.includes('unverif')) return 'partial';
  if (v.includes('support') || v.includes('true') || v.includes('verif')) return 'verified';
  return 'partial';
}
