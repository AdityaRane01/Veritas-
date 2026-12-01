import { Suspense, lazy, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Dna,
  ExternalLink,
  HelpCircle,
  Loader2,
  Search,
  XCircle,
} from 'lucide-react';
import { spatialStore } from '../spatial/spatialStore.ts';
import {
  safeExternalHref,
  type ClaimAssertion,
  type ClaimDnaResult,
  type GalaxyNode,
} from './types.ts';

const LazyGalaxy3DCanvas = lazy(() =>
  import('./Galaxy3DCanvas.tsx').then((m) => ({ default: m.Galaxy3DCanvas }))
);

const SAMPLE_CLAIMS = [
  'The Great Wall of China is the only human-made structure visible from the Moon with the naked eye, and it was built entirely during the Ming Dynasty.',
  'Vitamin C megadoses prevent the common cold in 90% of adults, according to Linus Pauling and modern clinical trials.',
  'NASA Apollo 11 landed on the Moon in July 1969, and Neil Armstrong and Buzz Aldrin walked on the lunar surface for over two hours.',
];

interface ClaimDnaModuleProps {
  initialClaim?: string;
  onHandoff?: (targetModule: string, claimText: string) => void;
}

export function ClaimDnaModule({ initialClaim = '', onHandoff }: ClaimDnaModuleProps) {
  const [claimInput, setClaimInput] = useState(initialClaim);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ClaimDnaResult | null>(null);
  const [selectedNode, setSelectedNode] = useState<GalaxyNode | null>(null);
  const [activeAssertionIdx, setActiveAssertionIdx] = useState(0);

  useEffect(() => {
    if (initialClaim && initialClaim !== claimInput && !loading) {
      setClaimInput(initialClaim);
    }
  }, [initialClaim]);

  async function runInvestigation(overrideClaim?: string) {
    const target = (overrideClaim ?? claimInput).trim();
    if (target.length < 6) {
      setError('Enter a factual claim (at least 6 characters) to map its Claim DNA.');
      return;
    }
    setClaimInput(target);
    setLoading(true);
    setError('');
    spatialStore.setCoreStatus('scanning', 'MAPPING DNA');

    try {
      const resp = await fetch('/api/investigate/claim-dna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim: target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Claim DNA request failed (${resp.status})`);
      }
      const typed = data as ClaimDnaResult;
      setResult(typed);
      setSelectedNode(typed.galaxy?.nodes?.[0] || null);
      setActiveAssertionIdx(0);

      const st = typed.overallStatus;
      spatialStore.setCoreStatus(
        st === 'supported' ? 'verified' : st === 'contradicted' ? 'refuted' : 'partial',
        st === 'supported' ? 'SUPPORTED' : st === 'contradicted' ? 'CONTRADICTED' : 'MAPPED',
        6500
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to complete Claim DNA analysis.');
      spatialStore.setCoreStatus('partial', 'RETRY', 4000);
    } finally {
      setLoading(false);
    }
  }

  const activeAssertion: ClaimAssertion | null =
    result && result.assertions.length ? result.assertions[activeAssertionIdx] || result.assertions[0] : null;

  return (
    <section className="inv-shell" aria-label="Claim DNA Investigation Module">
      <header className="inv-header">
        <div>
          <p className="inv-eyebrow mono">Investigation Module · Atomic Decomposition</p>
          <h1 className="inv-title">Claim DNA</h1>
          <p className="inv-subtitle">
            Break complex statements into atomic factual assertions, inspect supporting, contradicting, and missing evidence in an interactive 3D Evidence Galaxy, and compare claims side-by-side against original source excerpts.
          </p>
        </div>
      </header>

      <div className="inv-input-card card">
        <label htmlFor="claim-dna-input" className="field-label">
          Claim or Multi-Part Statement to Decompose
        </label>
        <textarea
          id="claim-dna-input"
          value={claimInput}
          onChange={(e) => setClaimInput(e.target.value)}
          placeholder="Paste a factual claim containing dates, numbers, attributions, or multiple assertions…"
          rows={3}
          maxLength={2000}
        />
        <div className="inv-toolbar">
          <div className="inv-sample-row">
            <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
              Samples:
            </span>
            {SAMPLE_CLAIMS.map((sample, i) => (
              <button
                key={i}
                type="button"
                className="btn btn-sm"
                onClick={() => runInvestigation(sample)}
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
                  setSelectedNode(null);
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
              onClick={() => runInvestigation()}
              disabled={loading || claimInput.trim().length < 6}
            >
              {loading ? <Loader2 size={15} className="inv-spin" /> : <Dna size={15} />}
              <span>{loading ? 'Mapping Evidence Galaxy…' : 'Analyze Claim DNA'}</span>
            </button>
          </div>
        </div>
        {error && (
          <div className="inv-alert inv-alert-warn" role="alert">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {loading && (
        <div className="card inv-loading-panel" role="status" aria-live="polite">
          <Loader2 size={22} className="inv-spin" />
          <div>
            <strong>Retrieving grounded Wikipedia &amp; web evidence…</strong>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              Decomposing atomic assertions, verifying source URLs, and plotting 3D Evidence Galaxy relationships.
            </p>
          </div>
        </div>
      )}

      {!loading && !result && (
        <div className="card inv-empty-state">
          <Search size={24} className="muted" aria-hidden="true" />
          <h3>Ready to dissect any factual claim</h3>
          <p className="muted">
            Submit a claim above or select a sample case to generate a real evidence-grounded 3D galaxy, assertion breakdown, and side-by-side source comparison.
          </p>
        </div>
      )}

      {!loading && result && (
        <div className="inv-results-stack">
          {/* Summary Banner */}
          <div className="card inv-summary-bar">
            <div className="inv-summary-head">
              <div>
                <span className={`inv-status-label is-${result.overallStatus}`}>
                  {result.overallStatus.toUpperCase()}
                </span>
                <span className="mono subtle" style={{ fontSize: '0.78rem', marginLeft: '10px' }}>
                  {result.assertions.length} atomic assertions · {result.groundedSources.length} retrieved sources
                </span>
              </div>
              {onHandoff && (
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('manipulation', result.claim)}
                  >
                    Manipulation Radar
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('source-dna', result.claim)}
                  >
                    Source DNA
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('tribunal', result.claim)}
                  >
                    Truth Tribunal
                  </button>
                </div>
              )}
            </div>
            <p style={{ margin: '10px 0 0', lineHeight: 1.6 }}>{result.overallSummary}</p>
          </div>

          {/* Interactive 3D Evidence Galaxy + Readable Node Inspector Side Panel */}
          <div className="inv-galaxy-grid">
            <div className="card" style={{ padding: '14px' }}>
              <Suspense
                fallback={
                  <div className="inv-loading-panel" style={{ minHeight: '420px' }}>
                    <Loader2 size={20} className="inv-spin" />
                    <span>Initializing 3D Evidence Galaxy…</span>
                  </div>
                }
              >
                <LazyGalaxy3DCanvas
                  nodes={result.galaxy.nodes}
                  edges={result.galaxy.edges}
                  selectedNodeId={selectedNode?.id || null}
                  onSelectNode={(n) => setSelectedNode(n)}
                  title="3D Evidence Galaxy"
                  mode="evidence"
                />
              </Suspense>
            </div>

            <aside className="card inv-inspector-panel" aria-label="Selected Evidence Node Inspector">
              <div className="inv-inspector-eyebrow mono">Selected Node Evidence</div>
              {selectedNode ? (
                <div className="inv-inspector-body">
                  <div className="inv-node-meta">
                    <span className={`inv-status-label is-${selectedNode.status || selectedNode.kind}`}>
                      {selectedNode.kind}
                    </span>
                    {selectedNode.publicationDate && (
                      <span className="mono subtle" style={{ fontSize: '0.76rem' }}>
                        {selectedNode.publicationDate}
                      </span>
                    )}
                    {typeof selectedNode.confidence === 'number' && (
                      <span className="mono subtle" style={{ fontSize: '0.76rem' }}>
                        {selectedNode.confidence}% confidence
                      </span>
                    )}
                  </div>
                  <h3 className="inv-inspector-title">{selectedNode.summary || selectedNode.label}</h3>
                  {selectedNode.publisher && (
                    <p className="mono subtle" style={{ fontSize: '0.78rem', margin: '0 0 8px' }}>
                      Publisher: {selectedNode.publisher}
                    </p>
                  )}
                  {selectedNode.parentAssertion && (
                    <div className="inv-quote-block">
                      <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                        LINKED ASSERTION
                      </span>
                      <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>{selectedNode.parentAssertion}</p>
                    </div>
                  )}
                  {selectedNode.detail && (
                    <div className="inv-excerpt-box">
                      <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                        {selectedNode.kind === 'supporting' || selectedNode.kind === 'contradicting'
                          ? 'ORIGINAL SOURCE EXCERPT'
                          : 'EVIDENCE SUMMARY'}
                      </span>
                      <p style={{ margin: '6px 0 0', lineHeight: 1.58, fontSize: '0.9rem' }}>
                        {selectedNode.detail}
                      </p>
                    </div>
                  )}
                  {selectedNode.relevanceNote && (
                    <p className="muted" style={{ fontSize: '0.84rem', lineHeight: 1.55, margin: '8px 0 0' }}>
                      {selectedNode.relevanceNote}
                    </p>
                  )}
                  {Array.isArray(selectedNode.missingEvidence) && selectedNode.missingEvidence.length > 0 && (
                    <div className="inv-missing-list">
                      <strong style={{ fontSize: '0.8rem', color: 'var(--amber)' }}>Missing Evidence:</strong>
                      <ul>
                        {selectedNode.missingEvidence.map((gap, i) => (
                          <li key={i}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {safeExternalHref(selectedNode.sourceUrl) && (
                    <a
                      href={safeExternalHref(selectedNode.sourceUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-primary"
                      style={{ marginTop: '12px', alignSelf: 'flex-start' }}
                    >
                      <span>Open Original Source</span>
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              ) : (
                <p className="muted">Click any node in the 3D Evidence Galaxy to inspect its verbatim excerpt, date, and source URL.</p>
              )}
            </aside>
          </div>

          {/* Atomic Assertions & Side-by-Side Claim vs Source Comparison */}
          <div className="card">
            <div className="inv-section-head">
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Atomic Assertions &amp; Claim vs. Source Comparison</h2>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.85rem' }}>
                  Select any extracted factual assertion to compare the exact claim text side-by-side against supporting, contradicting, and missing evidence.
                </p>
              </div>
            </div>

            <div className="inv-assertion-tabs" role="tablist" aria-label="Extracted factual assertions">
              {result.assertions.map((asrt, idx) => (
                <button
                  key={asrt.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeAssertionIdx}
                  className={`inv-assertion-tab${idx === activeAssertionIdx ? ' is-active' : ''}`}
                  onClick={() => setActiveAssertionIdx(idx)}
                >
                  <span className="mono" style={{ fontSize: '0.72rem' }}>
                    A{idx + 1} · {asrt.status.toUpperCase()} ({asrt.confidence}%)
                  </span>
                  <span className="inv-assertion-tab-text">{asrt.statement}</span>
                </button>
              ))}
            </div>

            {activeAssertion && (
              <div className="inv-comparison-wrap">
                {/* Side-by-Side Claim vs Source Panel */}
                <div className="inv-side-by-side">
                  <div className="inv-compare-col">
                    <div className="inv-compare-label mono">
                      <ArrowRightLeft size={13} /> SUBMITTED CLAIM SPAN
                    </div>
                    <blockquote className="inv-claim-quote">“{activeAssertion.claimExcerpt}”</blockquote>
                    <p className="muted" style={{ fontSize: '0.85rem', margin: '10px 0 0' }}>
                      {activeAssertion.comparisonNote}
                    </p>
                  </div>

                  <div className="inv-compare-col">
                    <div className="inv-compare-label mono">PRIMARY RETRIEVED EVIDENCE</div>
                    {activeAssertion.supportingEvidence.length > 0 && (
                      <div className="inv-evidence-group">
                        <div className="inv-ev-heading is-supported">
                          <CheckCircle2 size={14} /> Supporting Evidence ({activeAssertion.supportingEvidence.length})
                        </div>
                        {activeAssertion.supportingEvidence.map((ev, i) => (
                          <div key={i} className="inv-ev-card">
                            <div className="inv-ev-meta mono">
                              <span>{ev.publisher}</span>
                              <span>·</span>
                              <span>{ev.publicationDate}</span>
                            </div>
                            <p className="inv-ev-excerpt">“{ev.excerpt}”</p>
                            <p className="muted" style={{ fontSize: '0.82rem', margin: '4px 0 0' }}>
                              {ev.relevanceNote}
                            </p>
                            {safeExternalHref(ev.sourceUrl) && (
                              <a
                                href={safeExternalHref(ev.sourceUrl)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inv-source-link mono"
                              >
                                {ev.sourceTitle} <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {activeAssertion.contradictingEvidence.length > 0 && (
                      <div className="inv-evidence-group">
                        <div className="inv-ev-heading is-contradicted">
                          <XCircle size={14} /> Contradicting Evidence ({activeAssertion.contradictingEvidence.length})
                        </div>
                        {activeAssertion.contradictingEvidence.map((ev, i) => (
                          <div key={i} className="inv-ev-card">
                            <div className="inv-ev-meta mono">
                              <span>{ev.publisher}</span>
                              <span>·</span>
                              <span>{ev.publicationDate}</span>
                            </div>
                            <p className="inv-ev-excerpt">“{ev.excerpt}”</p>
                            <p className="muted" style={{ fontSize: '0.82rem', margin: '4px 0 0' }}>
                              {ev.relevanceNote}
                            </p>
                            {safeExternalHref(ev.sourceUrl) && (
                              <a
                                href={safeExternalHref(ev.sourceUrl)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inv-source-link mono"
                              >
                                {ev.sourceTitle} <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {activeAssertion.missingEvidence.length > 0 && (
                      <div className="inv-evidence-group">
                        <div className="inv-ev-heading is-missing">
                          <HelpCircle size={14} /> Missing / Unverified Evidence ({activeAssertion.missingEvidence.length})
                        </div>
                        <ul className="inv-missing-ul">
                          {activeAssertion.missingEvidence.map((gap, i) => (
                            <li key={i}>{gap}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeAssertion.supportingEvidence.length === 0 &&
                      activeAssertion.contradictingEvidence.length === 0 &&
                      activeAssertion.missingEvidence.length === 0 && (
                        <p className="muted">No direct public source excerpts matched this specific assertion.</p>
                      )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
