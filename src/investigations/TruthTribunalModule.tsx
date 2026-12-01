import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  ExternalLink,
  Gavel,
  Loader2,
  Scale,
  ShieldQuestion,
} from 'lucide-react';
import { spatialStore } from '../spatial/spatialStore.ts';
import {
  safeExternalHref,
  type TribunalAgentSource,
  type TribunalResult,
} from './types.ts';

const SAMPLE_CASES = [
  'Intermittent fasting leads to greater long-term weight loss than continuous daily calorie restriction in humans.',
  'Electric vehicles produce lower total lifecycle greenhouse gas emissions than comparable gasoline cars over their operating lifetime.',
  'Humans only use 10 percent of their brains during normal daily activity.',
];

interface TruthTribunalModuleProps {
  initialClaim?: string;
  onHandoff?: (targetModule: string, claimText: string) => void;
}

export function TruthTribunalModule({ initialClaim = '', onHandoff }: TruthTribunalModuleProps) {
  const [claimInput, setClaimInput] = useState(initialClaim);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TribunalResult | null>(null);
  const [focusChamber, setFocusChamber] = useState<'all' | 'researcher' | 'skeptic' | 'judge'>('all');

  useEffect(() => {
    if (initialClaim && initialClaim !== claimInput && !loading) {
      setClaimInput(initialClaim);
    }
  }, [initialClaim]);

  async function conveneTribunal(overrideClaim?: string) {
    const target = (overrideClaim ?? claimInput).trim();
    if (target.length < 6) {
      setError('Enter a factual claim (at least 6 characters) to convene the Truth Tribunal.');
      return;
    }
    setClaimInput(target);
    setLoading(true);
    setError('');
    spatialStore.setCoreStatus('scanning', 'TRIBUNAL ACTIVE');

    try {
      const resp = await fetch('/api/investigate/tribunal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim: target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Truth Tribunal failed (${resp.status})`);
      }
      const typed = data as TribunalResult;
      setResult(typed);
      setFocusChamber('all');

      const r = typed.judge.ruling.toLowerCase();
      spatialStore.setCoreStatus(
        r.includes('well-supported') ? 'verified' : r.includes('contradict') ? 'refuted' : 'partial',
        typed.judge.ruling.toUpperCase().slice(0, 18),
        7000
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to convene the Truth Tribunal.');
      spatialStore.setCoreStatus('partial', 'RETRY', 4000);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="inv-shell" aria-label="Truth Tribunal Multi-Agent Deliberation Module">
      <header className="inv-header">
        <div>
          <p className="inv-eyebrow mono">Adversarial Verification · Three-Agent Deliberation</p>
          <h1 className="inv-title">Truth Tribunal</h1>
          <p className="inv-subtitle">
            Convene three independent evidence-grounded agents: a <strong>Researcher</strong> retrieving supporting records, a <strong>Skeptic</strong> retrieving contradictory evidence and caveats, and a <strong>Judge</strong> weighing evidence quality and unresolved disagreements—never deciding by majority vote.
          </p>
        </div>
      </header>

      <div className="inv-input-card card">
        <label htmlFor="tribunal-claim-input" className="field-label">
          Claim Under Tribunal Review
        </label>
        <textarea
          id="tribunal-claim-input"
          value={claimInput}
          onChange={(e) => setClaimInput(e.target.value)}
          placeholder="Enter a contested, scientific, historical, or policy claim for adversarial Researcher vs. Skeptic vs. Judge review…"
          rows={3}
          maxLength={2000}
        />
        <div className="inv-toolbar">
          <div className="inv-sample-row">
            <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
              Dockets:
            </span>
            {SAMPLE_CASES.map((c, i) => (
              <button
                key={i}
                type="button"
                className="btn btn-sm"
                onClick={() => conveneTribunal(c)}
                disabled={loading}
              >
                Docket {i + 1}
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
              onClick={() => conveneTribunal()}
              disabled={loading || claimInput.trim().length < 6}
            >
              {loading ? <Loader2 size={15} className="inv-spin" /> : <Gavel size={15} />}
              <span>{loading ? 'Deliberating Across 3 Agents…' : 'Convene Truth Tribunal'}</span>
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
            <strong>Running parallel Researcher &amp; Skeptic evidence retrieval…</strong>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              Gathering supporting and contradictory primary records before the Judge weighs evidence quality and unresolved disagreements.
            </p>
          </div>
        </div>
      )}

      {!loading && result && (
        <div className="inv-results-stack">
          {/* Chamber View Filter */}
          <div className="inv-section-head">
            <div className="seg-group" role="tablist" aria-label="Tribunal chamber focus">
              {(['all', 'researcher', 'skeptic', 'judge'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={focusChamber === tab}
                  className={`seg-btn${focusChamber === tab ? ' active' : ''}`}
                  onClick={() => setFocusChamber(tab)}
                >
                  {tab === 'all'
                    ? 'All 3 Chambers'
                    : tab === 'researcher'
                    ? `1. Researcher (${result.researcher.sources.length})`
                    : tab === 'skeptic'
                    ? `2. Skeptic (${result.skeptic.sources.length})`
                    : '3. Judge Ruling'}
                </button>
              ))}
            </div>
            {onHandoff && (
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onHandoff('claim-dna', result.claim)}
                >
                  Map Claim DNA →
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onHandoff('source-dna', result.claim)}
                >
                  Inspect Source DNA →
                </button>
              </div>
            )}
          </div>

          {/* Researcher + Skeptic Adversarial Columns */}
          {(focusChamber === 'all' || focusChamber === 'researcher' || focusChamber === 'skeptic') && (
            <div className={focusChamber === 'all' ? 'inv-tribunal-duo' : 'inv-tribunal-single'}>
              {(focusChamber === 'all' || focusChamber === 'researcher') && (
                <article className="card inv-agent-card is-researcher">
                  <div className="inv-agent-head">
                    <div className="inv-agent-badge is-supported">
                      <BookOpenCheck size={16} />
                      <span>AGENT 1 · RESEARCHER</span>
                    </div>
                    <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
                      Supporting Evidence Search
                    </span>
                  </div>
                  <h2 className="inv-agent-thesis">{result.researcher.thesis}</h2>
                  <p className="inv-agent-reasoning">{result.researcher.reasoning}</p>
                  {result.researcher.keyPoints.length > 0 && (
                    <ul className="inv-key-points">
                      {result.researcher.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  <AgentSourceList sources={result.researcher.sources} label="Supporting Sources" />
                </article>
              )}

              {(focusChamber === 'all' || focusChamber === 'skeptic') && (
                <article className="card inv-agent-card is-skeptic">
                  <div className="inv-agent-head">
                    <div className="inv-agent-badge is-contradicted">
                      <ShieldQuestion size={16} />
                      <span>AGENT 2 · SKEPTIC</span>
                    </div>
                    <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
                      Contradictory &amp; Critical Review
                    </span>
                  </div>
                  <h2 className="inv-agent-thesis">{result.skeptic.thesis}</h2>
                  <p className="inv-agent-reasoning">{result.skeptic.reasoning}</p>
                  {result.skeptic.keyPoints.length > 0 && (
                    <ul className="inv-key-points">
                      {result.skeptic.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  <AgentSourceList sources={result.skeptic.sources} label="Contradictory / Qualifying Sources" />
                </article>
              )}
            </div>
          )}

          {/* Judge Chamber — Evidence Quality & Unresolved Disagreements */}
          {(focusChamber === 'all' || focusChamber === 'judge') && (
            <article className="card inv-judge-card">
              <div className="inv-agent-head">
                <div className="inv-agent-badge is-judge">
                  <Gavel size={16} />
                  <span>AGENT 3 · JUDGE</span>
                </div>
                <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#22d3ee' }}>
                  Evidence Quality: {result.judge.evidenceQualityScore} / 100
                </span>
              </div>

              <div className="inv-judge-ruling-row">
                <div>
                  <span className="mono subtle" style={{ fontSize: '0.72rem' }}>
                    EVIDENCE-WEIGHTED ASSESSMENT
                  </span>
                  <h2 style={{ margin: '4px 0 0', fontSize: '1.35rem' }}>{result.judge.ruling}</h2>
                </div>
              </div>

              <div className="inv-epistemic-banner" style={{ marginTop: '14px' }}>
                <Scale size={16} aria-hidden="true" />
                <div>
                  <strong>Non-Majority-Vote Methodology:</strong> {result.judge.nonMajorityMethodologyNote}
                </div>
              </div>

              <div className="inv-judge-grid">
                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem' }}>Judicial Reasoning</h3>
                  <p style={{ margin: 0, lineHeight: 1.62, fontSize: '0.9rem' }}>{result.judge.reasoning}</p>
                  <h3 style={{ margin: '14px 0 6px', fontSize: '0.96rem' }}>Evidence Quality Evaluation</h3>
                  <p className="muted" style={{ margin: 0, lineHeight: 1.58, fontSize: '0.88rem' }}>
                    {result.judge.evidenceQualityAssessment}
                  </p>
                </div>

                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: '0.96rem', color: 'var(--amber)' }}>
                    Unresolved Disagreements &amp; Open Questions
                  </h3>
                  {result.judge.unresolvedDisagreements.length > 0 ? (
                    <ul className="inv-missing-ul">
                      {result.judge.unresolvedDisagreements.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted" style={{ fontSize: '0.86rem' }}>
                      Primary documentation aligns without major unresolved empirical conflict.
                    </p>
                  )}

                  {result.judge.decisiveSources.length > 0 && (
                    <div style={{ marginTop: '14px' }}>
                      <h3 style={{ margin: '0 0 8px', fontSize: '0.96rem' }}>Decisive High-Quality Sources</h3>
                      <div className="inv-decisive-list">
                        {result.judge.decisiveSources.map((ds, i) => (
                          <div key={i} className="inv-ev-card">
                            <div className="inv-ev-meta mono">
                              <span>{ds.publisher}</span>
                              {safeExternalHref(ds.url) && (
                                <a
                                  href={safeExternalHref(ds.url)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inv-source-link"
                                >
                                  Verify <ExternalLink size={11} />
                                </a>
                              )}
                            </div>
                            <strong style={{ fontSize: '0.88rem' }}>{ds.title}</strong>
                            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
                              {ds.whyDecisive}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}

function AgentSourceList({ sources, label }: { sources: TribunalAgentSource[]; label: string }) {
  return (
    <div style={{ marginTop: '14px' }}>
      <div className="mono subtle" style={{ fontSize: '0.72rem', marginBottom: '8px' }}>
        {label.toUpperCase()} ({sources.length})
      </div>
      {sources.length === 0 ? (
        <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
          No strong direct sources found for this side in the retrieved evidence pool.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {sources.map((s, idx) => (
            <div key={idx} className="inv-ev-card">
              <div className="inv-ev-meta mono">
                <span className={`inv-status-label is-${s.evidenceTier === 'primary' ? 'primary' : 'secondary'}`}>
                  {s.evidenceTier.toUpperCase()}
                </span>
                <span>{s.publisher}</span>
                <span>·</span>
                <span>{s.publicationDate}</span>
              </div>
              <strong style={{ fontSize: '0.88rem', display: 'block', marginTop: '4px' }}>{s.title}</strong>
              {s.excerpt && <p className="inv-ev-excerpt">“{s.excerpt}”</p>}
              {safeExternalHref(s.url) && (
                <a
                  href={safeExternalHref(s.url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inv-source-link mono"
                >
                  Open Source <ExternalLink size={11} />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
