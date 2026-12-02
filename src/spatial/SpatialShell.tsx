import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Command,
  Cpu,
  Dna,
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

interface DockItem {
  id: SpatialModule;
  label: string;
  shortLabel: string;
  matches: SpatialModule[];
  Icon: typeof Orbit;
}

const INVESTIGATION_MODULES: SpatialModule[] = [
  'claim-dna',
  'manipulation',
  'source-dna',
  'tribunal',
  'image-forensics',
  'rumor-time',
];

const INVESTIGATION_SUB_ITEMS: Array<{ id: SpatialModule; label: string }> = [
  { id: 'claim-dna', label: 'Claim DNA' },
  { id: 'manipulation', label: 'Manipulation' },
  { id: 'source-dna', label: 'Source DNA' },
  { id: 'tribunal', label: 'Tribunal' },
  { id: 'image-forensics', label: 'Image Lab' },
  { id: 'rumor-time', label: 'Time Machine' },
];

const DOCK_ITEMS: DockItem[] = [
  { id: 'home', label: 'Home', shortLabel: 'Home', matches: ['home'], Icon: Orbit },
  {
    id: 'verify',
    label: 'Verify',
    shortLabel: 'Verify',
    matches: ['verify', 'paper-verifier'],
    Icon: ShieldCheck,
  },
  {
    id: 'claim-dna',
    label: 'Investigate',
    shortLabel: 'Lab',
    matches: INVESTIGATION_MODULES,
    Icon: Dna,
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
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen]);

  const isVerifyOrPaper = spatial.activeModule === 'verify' || spatial.activeModule === 'paper-verifier';
  const isQuizOrArcade = spatial.activeModule === 'quiz' || spatial.activeModule === 'arcade';
  const isInvestigation = INVESTIGATION_MODULES.includes(spatial.activeModule);

  return (
    <>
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
          </div>

          {/* Zone 3: Command Palette (⌘K), Report, Dark/Light Theme Toggle & Settings */}
          <div className="spatial-action-zone">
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

            <a
              href="#report"
              className={`spatial-cmdk-btn${spatial.activeModule === 'report' ? ' is-active' : ''}`}
              data-nav="report"
              title="Open Verification Report Dossier"
              aria-label="Verification Report Dossier"
              style={{ textDecoration: 'none' }}
              onClick={(e) => {
                e.preventDefault();
                navigateHash('report');
              }}
            >
              <FileText size={13} aria-hidden="true" />
              <span className="spatial-cmdk-label">Report</span>
            </a>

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

              {/* Always mounted in DOM so legacy index.html IDs stay live & synced */}
              <div
                className={`spatial-settings-popover${settingsOpen ? ' is-open' : ''}`}
                role="dialog"
                aria-label="Veritas OS Telemetry Settings"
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
                  <span className="spatial-setting-label">
                    Age: <strong id="hdr-age-label">{tel.ageLabel}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ minHeight: '28px', padding: '3px 9px', fontSize: '0.73rem' }}
                    data-action="confirm-reset"
                    onClick={() => setSettingsOpen(false)}
                  >
                    Reset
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
        <AnimatePresence>
          {isVerifyOrPaper && !spatial.dockCollapsed && (
            <motion.div
              key="verify-paper-subswitch"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
              className="orbital-subswitch"
              role="tablist"
              aria-label="Switch between Claim Verifier and URL & PDF Paper Verifier"
            >
              <button
                type="button"
                role="tab"
                aria-selected={spatial.activeModule === 'verify'}
                className={`orbital-sub-btn${spatial.activeModule === 'verify' ? ' is-active' : ''}`}
                onClick={() => navigateHash('verify')}
              >
                Claim Verifier
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={spatial.activeModule === 'paper-verifier'}
                className={`orbital-sub-btn${spatial.activeModule === 'paper-verifier' ? ' is-active' : ''}`}
                onClick={() => navigateHash('paper-verifier')}
              >
                URL &amp; PDF Paper Verifier
              </button>
            </motion.div>
          )}
          {isQuizOrArcade && !spatial.dockCollapsed && (
            <motion.div
              key="quiz-arcade-subswitch"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
              className="orbital-subswitch"
              role="tablist"
              aria-label="Switch between Quiz Studio and Truth Arcade"
            >
              <button
                type="button"
                role="tab"
                aria-selected={spatial.activeModule === 'quiz'}
                className={`orbital-sub-btn${spatial.activeModule === 'quiz' ? ' is-active' : ''}`}
                onClick={() => navigateHash('quiz')}
              >
                Source Quiz
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={spatial.activeModule === 'arcade'}
                className={`orbital-sub-btn${spatial.activeModule === 'arcade' ? ' is-active' : ''}`}
                onClick={() => navigateHash('arcade')}
              >
                Truth &amp; IQ Arcade
              </button>
            </motion.div>
          )}
          {isInvestigation && !spatial.dockCollapsed && (
            <motion.div
              key="investigation-subswitch"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
              className="orbital-subswitch orbital-subswitch-scroll"
              role="tablist"
              aria-label="Switch Investigation Lab module"
            >
              {INVESTIGATION_SUB_ITEMS.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={spatial.activeModule === sub.id}
                  className={`orbital-sub-btn${spatial.activeModule === sub.id ? ' is-active' : ''}`}
                  onClick={() => navigateHash(sub.id)}
                >
                  {sub.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          className="orbital-collapse-tab"
          onClick={() => spatialStore.toggleDockCollapsed()}
          title={spatial.dockCollapsed ? 'Show Orbital Dock' : 'Minimize Orbital Dock'}
          aria-label={spatial.dockCollapsed ? 'Show Orbital Dock' : 'Minimize Orbital Dock'}
        >
          {spatial.dockCollapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>

        <nav className="orbital-dock" aria-label="Primary modules">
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
      </div>
    </>
  );
}
