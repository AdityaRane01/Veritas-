import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CopyCheck,
  ExternalLink,
  GitBranch,
  Loader2,
  Network,
} from 'lucide-react';
import { spatialStore } from '../spatial/spatialStore.ts';
import {
  safeExternalHref,
  type GalaxyNode,
  type SourceDnaResult,
} from './types.ts';

const LazyGalaxy3DCanvas = lazy(() =>
  import('./Galaxy3DCanvas.tsx').then((m) => ({ default: m.Galaxy3DCanvas }))
);

const SAMPLE_QUERIES = [
  'WHO report on artificial sweetener aspartame classification 2023',
  'James Webb Space Telescope discovery of early galaxies',
  'Global ocean temperatures reached record highs in 2023 NOAA Copernicus',
];

interface SourceDnaModuleProps {
  initialQuery?: string;
  onHandoff?: (targetModule: string, claimText: string) => void;
}

export function SourceDnaModule({ initialQuery = '', onHandoff }: SourceDnaModuleProps) {
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SourceDnaResult | null>(null);
  const [selectedNode, setSelectedNode] = useState<GalaxyNode | null>(null);
  const [tierFilter, setTierFilter] = useState<'all' | 'primary' | 'secondary' | 'syndicated'>('all');

  useEffect(() => {
    if (initialQuery && initialQuery !== queryInput && !loading) {
      setQueryInput(initialQuery);
    }
  }, [initialQuery]);

  async function runSourceDna(overrideQuery?: string) {
    const target = (overrideQuery ?? queryInput).trim();
    if (target.length < 5) {
      setError('Enter a claim, news headline, or topic (at least 5 characters) to trace its Source DNA.');
      return;
    }
    setQueryInput(target);
    setLoading(true);
    setError('');
    spatialStore.setCoreStatus('scanning', 'TRACING SOURCES');

    try {
      const resp = await fetch('/api/investigate/source-dna', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim: target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Source DNA request failed (${resp.status})`);
      }
      const typed = data as SourceDnaResult;
      setResult(typed);
      setSelectedNode(typed.galaxy?.nodes?.[0] || null);
      setTierFilter('all');
      spatialStore.setCoreStatus('verified', 'PROVENANCE MAPPED', 6000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to complete Source DNA mapping.');
      spatialStore.setCoreStatus('partial', 'RETRY', 4000);
    } finally {
      setLoading(false);
    }
  }

  const filteredSources = useMemo(() => {
    if (!result) return [];
    if (tierFilter === 'all') return result.sources;
    return result.sources.filter((s) => s.tier === tierFilter);
  }, [result, tierFilter]);

  return (
    <section className="inv-shell" aria-label="Source DNA Intelligence Module">
      <header className="inv-header">
        <div>
          <p className="inv-eyebrow mono">Provenance Intelligence · Citation Lineage</p>
          <h1 className="inv-title">Source DNA</h1>
          <p className="inv-subtitle">
            Explore publishers, original primary records, secondary reporting, publication dates, and repeated citation chains in an interactive 3D Source Intelligence Galaxy—exposing when multiple articles rely on a single underlying source.
          </p>
        </div>
      </header>

      <div className="inv-input-card card">
        <label htmlFor="source-dna-input" className="field-label">
          Claim, Headline, or Topic to Trace Source Lineage
        </label>
        <textarea
          id="source-dna-input"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Paste a widely reported claim, scientific headline, or news story to trace its primary sources and repeated citations…"
          rows={3}
          maxLength={1800}
        />
        <div className="inv-toolbar">
          <div className="inv-sample-row">
            <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
              Samples:
            </span>
            {SAMPLE_QUERIES.map((q, i) => (
              <button
                key={i}
                type="button"
                className="btn btn-sm"
                onClick={() => runSourceDna(q)}
                disabled={loading}
              >
                Trace {i + 1}
              </button>
            ))}
          </div>
          <div className="btn-row">
            {queryInput.trim().length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setQueryInput('');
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
              onClick={() => runSourceDna()}
              disabled={loading || queryInput.trim().length < 5}
            >
              {loading ? <Loader2 size={15} className="inv-spin" /> : <Network size={15} />}
              <span>{loading ? 'Mapping Source Galaxy…' : 'Trace Source DNA'}</span>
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
            <strong>Mapping publishers, primary records &amp; citation clusters…</strong>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              Separating original primary evidence from secondary coverage and detecting repeated syndication chains.
            </p>
          </div>
        </div>
      )}

      {!loading && result && (
        <div className="inv-results-stack">
          {/* Ecosystem Overview & KPI Row */}
          <div className="card inv-summary-bar">
            <div className="inv-summary-head">
              <div className="inv-kpi-inline mono">
                <span>
                  <strong>{result.independentOriginCount}</strong> independent primary origin(s)
                </span>
                <span>·</span>
                <span>
                  <strong>{result.sources.length}</strong> mapped sources
                </span>
                <span>·</span>
                <span>
                  <strong>{result.repeatedCitationClusters.length}</strong> repeated citation cluster(s)
                </span>
              </div>
              {onHandoff && (
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('tribunal', result.query)}
                  >
                    Open in Truth Tribunal →
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('rumor-time', result.query)}
                  >
                    Rumor Time Machine →
                  </button>
                </div>
              )}
            </div>
            <p style={{ margin: '10px 0 0', lineHeight: 1.6 }}>{result.ecosystemSummary}</p>
          </div>

          {/* Repeated Citation / Echo Chamber Warning Clusters */}
          {result.repeatedCitationClusters.length > 0 && (
            <div className="card inv-cluster-card">
              <div className="inv-ev-heading is-missing" style={{ marginBottom: '10px' }}>
                <CopyCheck size={16} /> Repeated Citation Clusters Detected (Shared Original Source)
              </div>
              <div className="inv-cluster-grid">
                {result.repeatedCitationClusters.map((cl, idx) => {
                  const deps = result.sources.filter((s) => cl.dependentSourceIds.includes(s.id));
                  return (
                    <div key={idx} className="inv-cluster-item">
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--amber)' }}>
                        SHARED ORIGIN · {deps.length || 2}+ ARTICLES RELY ON THIS SOURCE
                      </div>
                      <h3 style={{ margin: '4px 0 6px', fontSize: '0.98rem' }}>{cl.originLabel}</h3>
                      <p className="muted" style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.55 }}>
                        {cl.explanation}
                      </p>
                      {deps.length > 0 && (
                        <div className="inv-cluster-deps mono">
                          Dependent coverage: {deps.map((d) => d.publisher).join(' · ')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3D Source Intelligence Galaxy + Provenance Inspector */}
          <div className="inv-galaxy-grid">
            <div className="card" style={{ padding: '14px' }}>
              <Suspense
                fallback={
                  <div className="inv-loading-panel" style={{ minHeight: '420px' }}>
                    <Loader2 size={20} className="inv-spin" />
                    <span>Initializing 3D Source Intelligence Galaxy…</span>
                  </div>
                }
              >
                <LazyGalaxy3DCanvas
                  nodes={result.galaxy.nodes}
                  edges={result.galaxy.edges}
                  selectedNodeId={selectedNode?.id || null}
                  onSelectNode={(n) => setSelectedNode(n)}
                  title="3D Source Intelligence Galaxy"
                  mode="source"
                />
              </Suspense>
            </div>

            <aside className="card inv-inspector-panel" aria-label="Selected Source Provenance Inspector">
              <div className="inv-inspector-eyebrow mono">Source Provenance Dossier</div>
              {selectedNode ? (
                <div className="inv-inspector-body">
                  <div className="inv-node-meta">
                    <span className={`inv-status-label is-${selectedNode.tier || selectedNode.kind}`}>
                      {(selectedNode.tier || selectedNode.kind).toUpperCase()}
                    </span>
                    {selectedNode.publicationDate && (
                      <span className="mono subtle" style={{ fontSize: '0.76rem' }}>
                        {selectedNode.publicationDate}
                      </span>
                    )}
                  </div>
                  <h3 className="inv-inspector-title">{selectedNode.summary || selectedNode.label}</h3>
                  {selectedNode.publisher && (
                    <p className="mono subtle" style={{ fontSize: '0.78rem', margin: '0 0 6px' }}>
                      Publisher: {selectedNode.publisher}
                    </p>
                  )}
                  {selectedNode.originalSourceName && (
                    <div className="inv-quote-block">
                      <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                        TRACED ORIGINAL SOURCE
                      </span>
                      <p style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
                        {selectedNode.originalSourceName}
                      </p>
                    </div>
                  )}
                  {selectedNode.detail && (
                    <div className="inv-excerpt-box">
                      <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                        SOURCE EXCERPT &amp; ROLE
                      </span>
                      <p style={{ margin: '5px 0 0', fontSize: '0.88rem', lineHeight: 1.58 }}>
                        {selectedNode.detail}
                      </p>
                    </div>
                  )}
                  {typeof selectedNode.citationCount === 'number' && selectedNode.citationCount > 0 && (
                    <p className="mono subtle" style={{ fontSize: '0.78rem', margin: '8px 0 0' }}>
                      Referenced by {selectedNode.citationCount} mapped article(s) in this lineage
                    </p>
                  )}
                  {safeExternalHref(selectedNode.sourceUrl) && (
                    <a
                      href={safeExternalHref(selectedNode.sourceUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-primary"
                      style={{ marginTop: '12px', alignSelf: 'flex-start' }}
                    >
                      <span>Inspect Source Page</span>
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              ) : (
                <p className="muted">Click any node in the 3D Source Galaxy to inspect its publication date, evidence tier, and original source lineage.</p>
              )}
            </aside>
          </div>

          {/* Filterable Source & Citation Ledger */}
          <div className="card">
            <div className="inv-section-head">
              <div>
                <h2 style={{ margin: 0, fontSize: '1.12rem' }}>Source Ledger &amp; Citation Relationships</h2>
                <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                  Filter by evidence tier to separate primary original sources from secondary reporting and syndicated echoes.
                </p>
              </div>
              <div className="seg-group" role="tablist" aria-label="Filter sources by evidence tier">
                {(['all', 'primary', 'secondary', 'syndicated'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    role="tab"
                    aria-selected={tierFilter === tier}
                    className={`seg-btn${tierFilter === tier ? ' active' : ''}`}
                    onClick={() => setTierFilter(tier)}
                  >
                    {tier === 'all' ? `All (${result.sources.length})` : tier.charAt(0).toUpperCase() + tier.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="inv-source-list">
              {filteredSources.map((src) => {
                const outgoing = result.relationships.filter((r) => r.fromId === src.id);
                return (
                  <article key={src.id} className="inv-source-row">
                    <div className="inv-source-row-top">
                      <div>
                        <span className={`inv-status-label is-${src.tier}`}>{src.tier.toUpperCase()}</span>
                        <span className="mono subtle" style={{ fontSize: '0.78rem', marginLeft: '10px' }}>
                          {src.publisher} · {src.publicationDate}
                        </span>
                      </div>
                      {safeExternalHref(src.sourceUrl) && (
                        <a
                          href={safeExternalHref(src.sourceUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inv-source-link mono"
                        >
                          Open URL <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                    <h3 style={{ margin: '6px 0 4px', fontSize: '0.98rem' }}>{src.title}</h3>
                    <p className="muted" style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.55 }}>
                      {src.excerpt}
                    </p>
                    <div className="inv-source-foot mono">
                      <span>Original basis: {src.originalSourceName}</span>
                      {outgoing.length > 0 && (
                        <span>
                          <GitBranch size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                          {outgoing.map((o) => `${o.relation} → ${o.toId}`).join(' · ')}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
              {filteredSources.length === 0 && (
                <p className="muted">No sources matched the selected tier filter.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
