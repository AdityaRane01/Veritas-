import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  GitCommitHorizontal,
  History,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { spatialStore } from '../spatial/spatialStore.ts';
import {
  safeExternalHref,
  type RumorTimeResult,
  type RumorTimelineEntry,
} from './types.ts';

const SAMPLE_RUMORS = [
  'The Great Wall of China is visible from the Moon with the naked eye.',
  'Humans swallow eight spiders a year in their sleep.',
  'Albert Einstein failed mathematics in school.',
];

interface RumorTimeMachineModuleProps {
  initialClaim?: string;
  onHandoff?: (targetModule: string, claimText: string) => void;
}

/**
 * Computes simple word-level diff tokens highlighting new wording introduced
 * in `currentText` compared to `previousText`.
 */
function computeWordDiff(previousText: string, currentText: string): Array<{ word: string; added: boolean }> {
  const prevWords = new Set(
    previousText
      .toLowerCase()
      .replace(/[^\w\s'-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean)
  );
  return currentText.split(/\s+/).map((raw) => {
    const norm = raw.toLowerCase().replace(/[^\w'-]/g, '');
    return {
      word: raw,
      added: Boolean(norm.length > 2 && prevWords.size > 0 && !prevWords.has(norm)),
    };
  });
}

export function RumorTimeMachineModule({
  initialClaim = '',
  onHandoff,
}: RumorTimeMachineModuleProps) {
  const [claimInput, setClaimInput] = useState(initialClaim);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RumorTimeResult | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (initialClaim && initialClaim !== claimInput && !loading) {
      setClaimInput(initialClaim);
    }
  }, [initialClaim]);

  async function runTimeMachine(overrideClaim?: string) {
    const target = (overrideClaim ?? claimInput).trim();
    if (target.length < 6) {
      setError('Enter a claim or rumor (at least 6 characters) to trace its documented timeline.');
      return;
    }
    setClaimInput(target);
    setLoading(true);
    setError('');
    spatialStore.setCoreStatus('scanning', 'TIMELINE TRACE');

    try {
      const resp = await fetch('/api/investigate/rumor-time', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim: target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Rumor Time Machine failed (${resp.status})`);
      }
      const typed = data as RumorTimeResult;
      setResult(typed);
      setSelectedIdx(0);
      spatialStore.setCoreStatus('verified', 'TIMELINE MAPPED', 6000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to trace claim history.');
      spatialStore.setCoreStatus('partial', 'RETRY', 4000);
    } finally {
      setLoading(false);
    }
  }

  const activeEntry: RumorTimelineEntry | null =
    result && result.entries.length ? result.entries[selectedIdx] || result.entries[0] : null;
  const previousEntry: RumorTimelineEntry | null =
    result && selectedIdx > 0 ? result.entries[selectedIdx - 1] || null : null;

  const diffTokens = useMemo(() => {
    if (!activeEntry) return [];
    if (!previousEntry) return activeEntry.versionWording.split(/\s+/).map((w) => ({ word: w, added: false }));
    return computeWordDiff(previousEntry.versionWording, activeEntry.versionWording);
  }, [activeEntry, previousEntry]);

  return (
    <section className="inv-shell" aria-label="Rumor Time Machine Module">
      <header className="inv-header">
        <div>
          <p className="inv-eyebrow mono">Chronological Archive · Sourced Claim Evolution</p>
          <h1 className="inv-title">Rumor Time Machine</h1>
          <p className="inv-subtitle">
            Trace discovered claim versions across documented publication dates, inspect how wording mutated over time, and examine contextual shifts—using strictly sourced records without ever inventing an unverified origin.
          </p>
        </div>
      </header>

      <div className="inv-input-card card">
        <label htmlFor="rumor-time-input" className="field-label">
          Claim, Urban Legend, or Recurring Rumor to Trace Chronologically
        </label>
        <textarea
          id="rumor-time-input"
          value={claimInput}
          onChange={(e) => setClaimInput(e.target.value)}
          placeholder="Enter a recurring claim, viral myth, or historical quote to inspect its sourced timeline and wording evolution…"
          rows={3}
          maxLength={1800}
        />
        <div className="inv-toolbar">
          <div className="inv-sample-row">
            <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
              Archives:
            </span>
            {SAMPLE_RUMORS.map((r, i) => (
              <button
                key={i}
                type="button"
                className="btn btn-sm"
                onClick={() => runTimeMachine(r)}
                disabled={loading}
              >
                Case {i + 1}
              </button>
            ))}
          </div>
          <div className="btn-row">
            {claimInput.trim().length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setClaimInput('');
                  setResult(null);
                  setSelectedIdx(0);
                  setError('');
                }}
                disabled={loading}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => runTimeMachine()}
              disabled={loading || claimInput.trim().length < 6}
            >
              {loading ? <Loader2 size={15} className="inv-spin" /> : <History size={15} />}
              <span>{loading ? 'Tracing Documented Timeline…' : 'Trace Claim Timeline'}</span>
            </button>
          </div>
        </div>
        {error && (
          <div className="inv-alert inv-alert-warn" role="alert">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {loading && (
        <div className="card inv-loading-panel" role="status" aria-live="polite">
          <Loader2 size={22} className="inv-spin" />
          <div>
            <strong>Scanning dated archives, fact-check records &amp; Wikipedia history…</strong>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              Ordering verified appearances chronologically and mapping wording mutations across versions.
            </p>
          </div>
        </div>
      )}

      {!loading && result && (
        <div className="inv-results-stack">
          {/* Mandatory Origin Honesty Banner */}
          <div className="inv-epistemic-banner">
            <ShieldAlert size={17} aria-hidden="true" />
            <div>
              <strong>
                Origin Record ({result.originStatus.replace(/-/g, ' ').toUpperCase()}):
              </strong>{' '}
              {result.originNote}
            </div>
          </div>

          <div className="card inv-summary-bar">
            <div className="inv-summary-head">
              <div className="inv-kpi-inline mono">
                <span>
                  <strong>{result.entries.length}</strong> sourced milestone(s) discovered
                </span>
                <span>·</span>
                <span>
                  <strong>{result.groundedSources.length}</strong> retrieved archive source(s)
                </span>
              </div>
              {onHandoff && (
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('claim-dna', result.claim)}
                  >
                    Inspect Claim DNA →
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('source-dna', result.claim)}
                  >
                    Trace Source DNA →
                  </button>
                </div>
              )}
            </div>
            <p style={{ margin: '10px 0 0', lineHeight: 1.6 }}>{result.timelineSummary}</p>
          </div>

          {result.entries.length === 0 ? (
            <div className="card inv-empty-state">
              <Clock size={22} className="muted" />
              <h3>No dated public appearances confirmed</h3>
              <p className="muted">
                Rather than fabricating a timeline or inventing an origin, Veritas reports that no dated public records matched this phrasing.
              </p>
            </div>
          ) : (
            <>
              {/* Interactive Horizontal Chronological Scrubber */}
              <div className="card inv-timeline-scrubber-card">
                <div className="inv-section-head" style={{ marginBottom: '12px' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
                      Interactive Evolution Timeline (Click Any Node)
                    </h2>
                    <p className="muted" style={{ margin: '3px 0 0', fontSize: '0.82rem' }}>
                      Step chronologically through documented versions to inspect wording shifts and context changes.
                    </p>
                  </div>
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={selectedIdx <= 0}
                      onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
                    >
                      ← Earlier
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={selectedIdx >= result.entries.length - 1}
                      onClick={() => setSelectedIdx((i) => Math.min(result.entries.length - 1, i + 1))}
                    >
                      Later →
                    </button>
                  </div>
                </div>

                <div className="inv-timeline-track" role="tablist" aria-label="Chronological claim versions">
                  {result.entries.map((entry, idx) => {
                    const active = idx === selectedIdx;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`inv-timeline-node${active ? ' is-active' : ''}`}
                        onClick={() => setSelectedIdx(idx)}
                      >
                        <span className="inv-timeline-dot" aria-hidden="true" />
                        <span className="mono inv-timeline-date">{entry.date}</span>
                        <span className="inv-timeline-phase">{entry.phaseLabel}</span>
                        <span className="muted" style={{ fontSize: '0.74rem' }}>
                          {entry.sourceName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Milestone Readable Evidence & Wording Diff Panel */}
              {activeEntry && (
                <div className="inv-tribunal-duo">
                  <article className="card">
                    <div className="inv-node-meta">
                      <span className="inv-status-label is-supported">
                        VERSION {selectedIdx + 1} OF {result.entries.length}
                      </span>
                      <span className="mono subtle" style={{ fontSize: '0.78rem' }}>
                        {activeEntry.date} ({activeEntry.datePrecision} date)
                      </span>
                    </div>
                    <h2 style={{ margin: '8px 0 4px', fontSize: '1.15rem' }}>{activeEntry.phaseLabel}</h2>
                    <p className="mono subtle" style={{ margin: '0 0 12px', fontSize: '0.8rem' }}>
                      Source: {activeEntry.sourceName}
                    </p>

                    <div className="inv-excerpt-box">
                      <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                        {previousEntry
                          ? 'DISCOVERED VERSION WORDING (NEW / MUTATED TERMS HIGHLIGHTED)'
                          : 'EARLIEST DISCOVERED SOURCED WORDING'}
                      </span>
                      <p style={{ margin: '8px 0 0', lineHeight: 1.65, fontSize: '0.94rem' }}>
                        {diffTokens.map((tok, i) => (
                          <span key={i}>
                            {tok.added ? (
                              <mark className="inv-diff-added">{tok.word}</mark>
                            ) : (
                              tok.word
                            )}{' '}
                          </span>
                        ))}
                      </p>
                    </div>

                    {activeEntry.excerpt && (
                      <div className="inv-quote-block" style={{ marginTop: '12px' }}>
                        <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                          DOCUMENTED SOURCE EXCERPT
                        </span>
                        <p style={{ margin: '5px 0 0', fontSize: '0.88rem', lineHeight: 1.58 }}>
                          “{activeEntry.excerpt}”
                        </p>
                      </div>
                    )}

                    {safeExternalHref(activeEntry.sourceUrl) && (
                      <a
                        href={safeExternalHref(activeEntry.sourceUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm btn-primary"
                        style={{ marginTop: '14px' }}
                      >
                        <span>Inspect Dated Source</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </article>

                  <aside className="card">
                    <div className="inv-inspector-eyebrow mono">
                      <GitCommitHorizontal size={14} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                      Mutation &amp; Context Shift Analysis
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '10px' }}>
                      <div className="inv-ev-card">
                        <strong style={{ fontSize: '0.86rem', color: '#22d3ee' }}>Wording Evolution</strong>
                        <p style={{ margin: '5px 0 0', fontSize: '0.88rem', lineHeight: 1.58 }}>
                          {activeEntry.wordingChange || 'Baseline discovered phrasing for this timeline.'}
                        </p>
                      </div>
                      <div className="inv-ev-card">
                        <strong style={{ fontSize: '0.86rem', color: '#a78bfa' }}>Contextual Change</strong>
                        <p style={{ margin: '5px 0 0', fontSize: '0.88rem', lineHeight: 1.58 }}>
                          {activeEntry.contextChange || 'No additional contextual mutation documented at this stage.'}
                        </p>
                      </div>
                      {previousEntry && (
                        <div className="inv-ev-card">
                          <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                            PREVIOUS VERSION ({previousEntry.date} · {previousEntry.sourceName})
                          </span>
                          <p className="muted" style={{ margin: '5px 0 0', fontSize: '0.84rem', lineHeight: 1.55 }}>
                            “{previousEntry.versionWording}”
                          </p>
                        </div>
                      )}
                    </div>
                  </aside>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
