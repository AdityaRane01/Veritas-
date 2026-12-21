import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpenCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Command,
  Cpu,
  FileText,
  GalleryVerticalEnd,
  Gamepad2,
  Moon,
  Orbit,
  ScanSearch,
  Settings2,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  MODULE_META,
  STATUS_SIGNALS,
  spatialStore,
  useSpatialState,
  type SpatialModule,
} from './spatialStore.ts';
import { OfflineIndicator, PWAInstallButton } from '../pwa/PWAControls.tsx';

interface DockItem {
  id: SpatialModule;
  label: string;
  shortLabel: string;
  matches: SpatialModule[];
  Icon: typeof Orbit;
}

const DOCK_ITEMS: DockItem[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', matches: ['home'], Icon: Orbit },
  {
    id: 'verify',
    label: 'Verify',
    shortLabel: 'Verify',
    matches: ['verify'],
    Icon: ShieldCheck,
  },
  {
    id: 'paper-verifier',
    label: 'Paper Verifier',
    shortLabel: 'Papers',
    matches: ['paper-verifier'],
    Icon: BookOpenCheck,
  },
  { id: 'studio', label: 'Fact Studio', shortLabel: 'Studio', matches: ['studio'], Icon: Cpu },
  {
    id: 'flashcards',
    label: 'Flashcards',
    shortLabel: 'Cards',
    matches: ['flashcards'],
    Icon: GalleryVerticalEnd,
  },
  { id: 'audit', label: 'AI Audit', shortLabel: 'Audit', matches: ['audit'], Icon: ScanSearch },
  {
    id: 'quiz',
    label: 'Quiz / Arcade',
    shortLabel: 'Play',
    matches: ['quiz', 'arcade'],
    Icon: Gamepad2,
  },
  { id: 'report', label: 'Report', shortLabel: 'Report', matches: ['report'], Icon: FileText },
];

function navigateHash(mod: SpatialModule) {
  spatialStore.setModule(mod);
  if (window.location.hash !== '#' + mod) {
    window.location.hash = '#' + mod;
  } else {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
}

export function SpatialShell() {
  const spatial = useSpatialState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);

  const meta = MODULE_META[spatial.activeModule] || MODULE_META.home;
  const sig = STATUS_SIGNALS[spatial.coreStatus] || STATUS_SIGNALS.idle;
  const tel = spatial.telemetry;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        settingsOpen &&
        settingsRef.current &&
        e.target instanceof Node &&
        !settingsRef.current.contains(e.target)
      ) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
      }
    };
    const onCloseSettings = () => {
      setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('veritas:close-settings', onCloseSettings);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('veritas:close-settings', onCloseSettings);
    };
  }, [settingsOpen]);

  useEffect(() => {
    if (settingsOpen) {
      const win = window as unknown as { __VERITAS_CLOSE_MODALS__?: (except?: string) => void };
      if (typeof win.__VERITAS_CLOSE_MODALS__ === 'function') {
        win.__VERITAS_CLOSE_MODALS__('settings');
      }
    }
  }, [settingsOpen]);

  const dockRef = useRef<HTMLElement | null>(null);
  const [dockScroll, setDockScroll] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const syncDockScrollHints = useCallback(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const maxScroll = dock.scrollWidth - dock.clientWidth;
    if (maxScroll <= 4) {
      setDockScroll((prev) => (prev.left || prev.right ? { left: false, right: false } : prev));
      return;
    }
    const left = dock.scrollLeft > 4;
    const right = dock.scrollLeft < maxScroll - 4;
    setDockScroll((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  const scrollDockBy = useCallback(
    (delta: number) => {
      const dock = dockRef.current;
      if (!dock) return;
      dock.scrollBy({
        left: delta,
        behavior: spatial.reducedMotion ? 'auto' : 'smooth',
      });
    },
    [spatial.reducedMotion],
  );

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    syncDockScrollHints();
    dock.addEventListener('scroll', syncDockScrollHints, { passive: true });
    window.addEventListener('resize', syncDockScrollHints);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncDockScrollHints);
      ro.observe(dock);
    }
    return () => {
      dock.removeEventListener('scroll', syncDockScrollHints);
      window.removeEventListener('resize', syncDockScrollHints);
      if (ro) ro.disconnect();
    };
  }, [syncDockScrollHints]);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const activeEl = dock.querySelector<HTMLElement>('.orbital-dock-item.is-active');
    if (activeEl && dock.scrollWidth > dock.clientWidth + 4) {
      activeEl.scrollIntoView({
        behavior: spatial.reducedMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
    const t = window.setTimeout(syncDockScrollHints, 120);
    return () => window.clearTimeout(t);
  }, [spatial.activeModule, spatial.reducedMotion, syncDockScrollHints]);

  return (
    <>
      <a href="#app-main" className="veritas-skip-link">
        Skip to main content
      </a>
      {/* =====================================================================
          TOP TELEMETRY BAR (Minimal Transparent Frosted Bar)
         ===================================================================== */}
      <header className="spatial-top-bar no-print" aria-label="Veritas OS Telemetry Bar">
        <div className="spatial-top-inner">
          {/* Zone 1: Brand + Live Status Signal Dot */}
          <div className="spatial-brand-zone">
            <a
              href="#home"
              className="spatial-brand-link"
              data-nav="home"
              onClick={(e) => {
                e.preventDefault();
                navigateHash('home');
              }}
            >
              <span
                className={`spatial-status-dot${spatial.coreStatus === 'scanning' && !spatial.reducedMotion ? ' is-scanning' : ''}`}
                style={{
                  backgroundColor: sig.primaryHex,
                  boxShadow: `0 0 10px ${sig.primaryHex}`,
                }}
                aria-hidden="true"
              />
              <span className="spatial-brand-title">VERITAS</span>
              <span className="spatial-brand-sep" aria-hidden="true">
                //
              </span>
              <span className="spatial-brand-os">OS</span>
            </a>
          </div>

          {/* Zone 2: Active Sector Indicator & Live Core Signal */}
          <div className="spatial-sector-zone" aria-live="polite">
            <span className="spatial-sector-code">SECTOR {meta.sectorCode}</span>
            <span className="spatial-sector-divider" aria-hidden="true">
              /
            </span>
            <span className="spatial-sector-name" id="hdr-route-crumb">
              {meta.sectorName}
            </span>
            <span className="spatial-core-signal" style={{ color: sig.primaryHex }}>
              {spatial.statusLabel}
            </span>
            {tel.runtimeMode !== 'checking' && (
              <span
                className={`veritas-mode-badge ${tel.runtimeMode === 'live-ai' ? 'is-live' : 'is-fallback'}`}
                title={
                  tel.runtimeMode === 'live-ai'
                    ? 'Connected to Live AI backend & grounded scholarly APIs'
                    : 'Running in Local Fallback mode (client-side Wikipedia & deterministic analyzers)'
                }
              >
                <span className="veritas-mode-dot" aria-hidden="true" />
                {tel.runtimeMode === 'live-ai' ? 'Live AI' : 'Local Fallback'}
              </span>
            )}
          </div>

          {/* Zone 3: Install App, Command Palette (⌘K), Dark/Light Theme Toggle & Settings */}
          <div className="spatial-action-zone">
            <PWAInstallButton />
            <button
              type="button"
              className="spatial-cmdk-btn"
              id="cmdk-btn"
              data-action="open-cmdk"
              title="Open Command Palette (/ or Ctrl+K)"
              aria-label="Open Command Palette"
            >
              <Command size={13} aria-hidden="true" />
              <span className="spatial-cmdk-label">Command</span>
              <kbd className="spatial-cmdk-kbd">⌘K</kbd>
            </button>

            <button
              type="button"
              className="spatial-cmdk-btn"
              id="theme-btn"
              data-action="toggle-theme"
              title={tel.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={tel.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {tel.theme === 'dark' ? (
                <Sun size={14} aria-hidden="true" />
              ) : (
                <Moon size={14} aria-hidden="true" />
              )}
              <span id="theme-icon" className="sr-only">
                {tel.theme === 'dark' ? '☀' : '☾'}
              </span>
              <span id="theme-label" className="spatial-cmdk-label">
                {tel.theme === 'dark' ? 'Light' : 'Dark'}
              </span>
            </button>

            <div className="spatial-settings-wrap" ref={settingsRef}>
              <button
                type="button"
                className={`spatial-icon-btn${settingsOpen ? ' is-active' : ''}`}
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-expanded={settingsOpen}
                aria-haspopup="dialog"
                title="System Controls, XP & Telemetry Settings"
                aria-label="System Controls and Settings"
              >
                <Settings2 size={15} aria-hidden="true" />
              </button>

              {/* Always mounted in DOM so legacy index.html IDs stay live & synced; role="dialog" only while open */}
              <div
                className={`spatial-settings-popover${settingsOpen ? ' is-open' : ''}`}
                role={settingsOpen ? 'dialog' : undefined}
                aria-modal={settingsOpen ? 'false' : undefined}
                aria-label={settingsOpen ? 'Veritas OS Telemetry Settings' : undefined}
                aria-hidden={!settingsOpen}
              >
                <button
                  type="button"
                  className="spatial-rank-btn"
                  id="rank-widget-btn"
                  data-action="open-profile"
                  onClick={() => setSettingsOpen(false)}
                >
                  <div className="spatial-rank-head">
                    <span className="mono" id="hdr-xp" style={{ color: '#22d3ee', fontWeight: 700 }}>
                      {tel.xp} XP
                    </span>
                    <span id="hdr-rank" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                      {tel.rank}
                    </span>
                  </div>
                  <span className="rank-bar-track" style={{ width: '100%', height: '5px' }} aria-hidden="true">
                    <span
                      className="rank-bar-fill"
                      id="hdr-xp-bar"
                      style={{ transform: `scaleX(${tel.rankProgress})` }}
                    />
                  </span>
                </button>

                <div className="spatial-setting-row">
                  <span className="spatial-setting-label">Source Link</span>
                  <button
                    type="button"
                    className="mode-pill"
                    id="mode-pill-btn"
                    data-action="recheck-mode"
                    data-mode={tel.wikiMode === 'offline' ? 'offline' : 'live'}
                    title="Click to re-check live Wikipedia API availability"
                  >
                    <span id="mode-pill-text">{tel.wikiText}</span>
                  </button>
                </div>

                <div className="spatial-setting-row">
                  <span className="spatial-setting-label">Surface Theme</span>
                  <div className="theme-seg" role="group" aria-label="Colour theme mode">
                    <button
                      type="button"
                      className={`theme-seg-btn${tel.theme === 'light' ? ' active' : ''}`}
                      data-action="set-theme"
                      data-theme-val="light"
                      id="theme-opt-light"
                    >
                      Light
                    </button>
                    <button
                      type="button"
                      className={`theme-seg-btn${tel.theme === 'dark' ? ' active' : ''}`}
                      data-action="set-theme"
                      data-theme-val="dark"
                      id="theme-opt-dark"
                    >
                      Obsidian
                    </button>
                  </div>
                </div>

                <div className="spatial-setting-row">
                  <span className="spatial-setting-label">3D Motion</span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ minHeight: '28px', padding: '3px 10px', fontSize: '0.73rem' }}
                    onClick={() => spatialStore.toggleReducedMotion()}
                  >
                    {spatial.reducedMotion ? 'Reduced' : 'Active 60fps'}
                  </button>
                </div>

                <div className="spatial-setting-row">
                  <span className="spatial-setting-label">Audio &amp; HUD</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ minHeight: '28px', padding: '3px 9px', fontSize: '0.73rem' }}
                      data-action="toggle-sound"
                      id="sound-toggle-btn"
                    >
                      {tel.soundMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                      <span>{tel.soundMuted ? 'Muted' : 'Sound'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ minHeight: '28px', padding: '3px 9px', fontSize: '0.73rem' }}
                      data-action="toggle-futuristic"
                      id="futuristic-toggle-btn"
                    >
                      HUD: On
                    </button>
                  </div>
                </div>

                <div className="spatial-setting-row" style={{ paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <span className="spatial-setting-label">Age Mode</span>
                  <strong id="hdr-age-label" style={{ fontSize: '0.78rem' }}>{tel.ageLabel}</strong>
                </div>

                <div className="spatial-danger-zone" role="region" aria-label="Danger Zone">
                  <div className="spatial-danger-head">
                    <span className="spatial-danger-title">Danger Zone</span>
                  </div>
                  <p className="spatial-danger-desc">
                    Permanently clears local XP, history, audits, flashcards, and arcade saves.
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger spatial-danger-btn"
                    data-action="confirm-reset"
                    onClick={() => setSettingsOpen(false)}
                  >
                    Reset All Progress
                  </button>
                </div>

                <span id="honesty-note" className="sr-only">
                  Transparent heuristic verification against Wikipedia &amp; curated notes
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* =====================================================================
          BOTTOM FLOATING ORBITAL DOCK (Framer Motion Active Indicator)
         ===================================================================== */}
      <div
        className={`orbital-dock-shell no-print${spatial.dockCollapsed ? ' is-collapsed' : ''}`}
        aria-label="Orbital Navigation Dock"
      >
        <button
          type="button"
          className="orbital-collapse-tab"
          onClick={() => spatialStore.toggleDockCollapsed()}
          title={spatial.dockCollapsed ? 'Show Orbital Dock' : 'Minimize Orbital Dock'}
          aria-label={spatial.dockCollapsed ? 'Show Orbital Dock' : 'Minimize Orbital Dock'}
        >
          {spatial.dockCollapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>

        <div
          className="orbital-dock-track"
          data-scroll-left={dockScroll.left ? '1' : '0'}
          data-scroll-right={dockScroll.right ? '1' : '0'}
        >
          <button
            type="button"
            className="orbital-dock-scroll-btn is-left"
            onClick={() => scrollDockBy(-148)}
            aria-label="Scroll navigation dock left"
            tabIndex={dockScroll.left ? 0 : -1}
          >
            <ChevronLeft size={13} aria-hidden="true" />
          </button>

          <nav ref={dockRef} className="orbital-dock" aria-label="Primary modules">
            {DOCK_ITEMS.map((item) => {
              const isActive = item.matches.includes(spatial.activeModule);
              const Icon = item.Icon;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  data-nav={item.id}
                  className={`orbital-dock-item${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateHash(item.id);
                  }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="orbital-dock-active-pill"
                      className="orbital-dock-active-bg"
                      transition={
                        spatial.reducedMotion
                          ? { duration: 0.01 }
                          : { type: 'spring', stiffness: 420, damping: 34 }
                      }
                      aria-hidden="true"
                    />
                  )}
                  <span className="orbital-dock-content">
                    <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                    <span className="orbital-dock-label">{item.label}</span>
                    <span className="orbital-dock-label-short">{item.shortLabel}</span>
                  </span>
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            className="orbital-dock-scroll-btn is-right"
            onClick={() => scrollDockBy(148)}
            aria-label="Scroll navigation dock right"
            tabIndex={dockScroll.right ? 0 : -1}
          >
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
      <OfflineIndicator />
    </>
  );
}
