import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Info,
  Loader2,
  Radar,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { spatialStore, useSpatialState } from '../spatial/spatialStore.ts';
import type {
  ManipulationAxis,
  ManipulationHighlight,
  ManipulationRadarResult,
} from './types.ts';

const SAMPLE_TEXTS = [
  {
    label: 'Fear & Viral Forward',
    text: 'SHARE THIS IMMEDIATELY BEFORE THEY DELETE IT! Every single doctor is terrified of this shocking toxic ingredient hiding in your tap water. Either you switch to alkaline drops today or your immune system will collapse within months—98% of people who ignored this warning suffered irreversible damage!',
  },
  {
    label: 'False Causality + Cherry-Pick',
    text: 'Ever since the city installed 5G antennas in March, local coffee shop complaints jumped 40%, proving wireless towers directly ruin neighborhood well-being. Critics are simply corrupt corporate puppets who refuse to look at the one handpicked neighborhood survey from last Tuesday.',
  },
  {
    label: 'Neutral Scientific Note',
    text: 'According to NASA measurements, atmospheric carbon dioxide levels reached an average of 421 parts per million in 2023. Long-term ice core records provide historical context for evaluating modern temperature trends.',
  },
];

interface ManipulationRadarModuleProps {
  initialText?: string;
  onHandoff?: (targetModule: string, claimText: string) => void;
}

interface TextSegment {
  text: string;
  highlight?: ManipulationHighlight;
  highlightIdx?: number;
}

function buildHighlightedSegments(
  sourceText: string,
  highlights: ManipulationHighlight[]
): TextSegment[] {
  if (!highlights.length) return [{ text: sourceText }];

  const lower = sourceText.toLowerCase();
  const spans: Array<{ start: number; end: number; highlight: ManipulationHighlight; idx: number }> = [];

  highlights.forEach((h, idx) => {
    const needle = h.exactPhrase.trim().toLowerCase();
    if (!needle) return;
    const pos = lower.indexOf(needle);
    if (pos !== -1) {
      spans.push({ start: pos, end: pos + needle.length, highlight: h, idx });
    }
  });

  spans.sort((a, b) => a.start - b.start || b.end - a.end);

  // Deduplicate overlapping spans greedily
  const nonOverlapping: typeof spans = [];
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start >= cursor) {
      nonOverlapping.push(sp);
      cursor = sp.end;
    }
  }

  const out: TextSegment[] = [];
  let pos = 0;
  for (const sp of nonOverlapping) {
    if (sp.start > pos) {
      out.push({ text: sourceText.slice(pos, sp.start) });
    }
    out.push({
      text: sourceText.slice(sp.start, sp.end),
      highlight: sp.highlight,
      highlightIdx: sp.idx,
    });
    pos = sp.end;
  }
  if (pos < sourceText.length) {
    out.push({ text: sourceText.slice(pos) });
  }
  return out;
}

export function ManipulationRadarModule({ initialText = '', onHandoff }: ManipulationRadarModuleProps) {
  const spatial = useSpatialState();
  const [inputText, setInputText] = useState(initialText);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ManipulationRadarResult | null>(null);
  const [selectedAxis, setSelectedAxis] = useState<ManipulationAxis | null>(null);
  const [selectedHighlightIdx, setSelectedHighlightIdx] = useState<number | null>(null);

  useEffect(() => {
    if (initialText && initialText !== inputText && !loading) {
      setInputText(initialText);
    }
  }, [initialText]);

  async function runRadar(overrideText?: string) {
    const target = (overrideText ?? inputText).trim();
    if (target.length < 10) {
      setError('Enter at least 10 characters of text to scan for rhetorical manipulation.');
      return;
    }
    setInputText(target);
    setLoading(true);
    setError('');
    spatialStore.setCoreStatus('scanning', 'RADAR SWEEP');

    try {
      const resp = await fetch('/api/investigate/manipulation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: target }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Manipulation Radar failed (${resp.status})`);
      }
      const typed = data as ManipulationRadarResult;
      setResult(typed);
      const topAxis = [...typed.axes].sort((a, b) => b.score - a.score)[0] || null;
      setSelectedAxis(topAxis);
      setSelectedHighlightIdx(typed.highlights.length ? 0 : null);

      spatialStore.setCoreStatus(
        typed.overallManipulationIndex >= 55 ? 'partial' : 'verified',
        `INDEX ${typed.overallManipulationIndex}`,
        6000
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to run Manipulation Radar.');
      spatialStore.setCoreStatus('partial', 'RETRY', 4000);
    } finally {
      setLoading(false);
    }
  }

  const segments = useMemo(
    () => (result ? buildHighlightedSegments(result.text, result.highlights) : []),
    [result]
  );

  const selectedHighlight =
    result && selectedHighlightIdx !== null ? result.highlights[selectedHighlightIdx] || null : null;

  return (
    <section className="inv-shell" aria-label="Manipulation Radar Module">
      <header className="inv-header">
        <div>
          <p className="inv-eyebrow mono">Rhetoric Forensics · 8-Vector Persuasion Telemetry</p>
          <h1 className="inv-title">Manipulation Radar</h1>
          <p className="inv-subtitle">
            Detect emotional manipulation, fear appeals, loaded language, false dilemmas, cherry-picking, misleading statistics, false causality, and propaganda techniques—while strictly separating persuasive framing from factual truth.
          </p>
        </div>
      </header>

      {/* Mandatory Epistemic Guardrail Banner */}
      <div className="inv-epistemic-banner">
        <Scale size={17} aria-hidden="true" />
        <div>
          <strong>Manipulation is not factual falsity:</strong> A factually accurate statement can use urgent or emotional phrasing, and a false claim can be written in calm academic prose. This radar measures rhetorical framing independently of truth value.
        </div>
      </div>

      <div className="inv-input-card card">
        <label htmlFor="manip-radar-input" className="field-label">
          Text, Headline, Social Post, or Speech Excerpt
        </label>
        <textarea
          id="manip-radar-input"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Paste a headline, viral post, article paragraph, or speech excerpt to detect rhetorical manipulation…"
          rows={4}
          maxLength={3500}
        />
        <div className="inv-toolbar">
          <div className="inv-sample-row">
            <span className="mono subtle" style={{ fontSize: '0.74rem' }}>
              Test Signals:
            </span>
            {SAMPLE_TEXTS.map((s) => (
              <button
                key={s.label}
                type="button"
                className="btn btn-sm"
                onClick={() => runRadar(s.text)}
                disabled={loading}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="btn-row">
            {inputText.trim().length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setInputText('');
                  setResult(null);
                  setSelectedAxis(null);
                  setSelectedHighlightIdx(null);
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
              onClick={() => runRadar()}
              disabled={loading || inputText.trim().length < 10}
            >
              {loading ? <Loader2 size={15} className="inv-spin" /> : <Radar size={15} />}
              <span>{loading ? 'Scanning Rhetoric Vectors…' : 'Scan Manipulation Radar'}</span>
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
            <strong>Sweeping 8 rhetorical &amp; propaganda vectors…</strong>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              Mapping exact manipulative phrases and separating persuasion intensity from factual verification.
            </p>
          </div>
        </div>
      )}

      {!loading && result && (
        <div className="inv-results-stack">
          {/* Holographic Radar + Vector Details */}
          <div className="inv-radar-grid">
            <div className="card inv-radar-card">
              <div className="inv-radar-top">
                <div>
                  <span className="mono subtle" style={{ fontSize: '0.72rem' }}>
                    RHETORICAL INTENSITY INDEX
                  </span>
                  <div className="inv-big-metric mono">
                    <span>{result.overallManipulationIndex}</span>
                    <span className="inv-metric-unit">/ 100 · {result.overallSeverity.toUpperCase()}</span>
                  </div>
                </div>
                {onHandoff && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onHandoff('claim-dna', result.text)}
                  >
                    Fact-Check Separately in Claim DNA →
                  </button>
                )}
              </div>

              <HolographicRadarSvg
                axes={result.axes}
                selectedAxisId={selectedAxis?.id || null}
                onSelectAxis={setSelectedAxis}
                reducedMotion={spatial.reducedMotion}
              />
            </div>

            <aside className="card inv-inspector-panel" aria-label="Rhetorical Vector Breakdown">
              <div className="inv-inspector-eyebrow mono">Vector Severity Readout (Click Radar Axis)</div>
              {selectedAxis && (
                <div className="inv-axis-spotlight">
                  <div className="inv-node-meta">
                    <span className={`inv-sev-tag sev-${selectedAxis.severity}`}>
                      {selectedAxis.severity.toUpperCase()}
                    </span>
                    <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                      {selectedAxis.score} / 100
                    </span>
                  </div>
                  <h3 style={{ margin: '6px 0 4px', fontSize: '1.05rem' }}>{selectedAxis.label}</h3>
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55 }}>
                    {selectedAxis.explanation}
                  </p>
                </div>
              )}

              <div className="inv-axis-list" role="list">
                {result.axes.map((ax) => (
                  <button
                    key={ax.id}
                    type="button"
                    className={`inv-axis-row${selectedAxis?.id === ax.id ? ' is-active' : ''}`}
                    onClick={() => setSelectedAxis(ax)}
                  >
                    <div className="inv-axis-row-head">
                      <span>{ax.label}</span>
                      <span className="mono" style={{ fontSize: '0.78rem' }}>
                        {ax.score}%
                      </span>
                    </div>
                    <div className="inv-bar-track">
                      <div
                        className={`inv-bar-fill sev-${ax.severity}`}
                        style={{ width: `${ax.score}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </aside>
          </div>

          {/* Factual vs Rhetorical Distinction Card */}
          <div className="card inv-distinction-card">
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <Info size={18} style={{ color: '#22d3ee', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.98rem' }}>
                  Rhetorical Framing vs. Factual Accuracy Assessment
                </h3>
                <p style={{ margin: 0, lineHeight: 1.6, fontSize: '0.9rem' }}>
                  {result.factualVsRhetoricalDistinction}
                </p>
                {result.rhetoricalSummary && (
                  <p className="muted" style={{ margin: '8px 0 0', fontSize: '0.86rem', lineHeight: 1.55 }}>
                    {result.rhetoricalSummary}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Highlighted Text Inspection */}
          <div className="inv-highlight-grid">
            <div className="card">
              <h2 style={{ margin: '0 0 6px', fontSize: '1.08rem' }}>Annotated Text — Click Highlighted Phrases</h2>
              <p className="muted" style={{ margin: '0 0 14px', fontSize: '0.84rem' }}>
                Exact phrases flagged for persuasive or manipulative framing ({result.highlights.length} detected).
              </p>
              <div className="inv-annotated-passage">
                {segments.map((seg, i) =>
                  seg.highlight ? (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedHighlightIdx(seg.highlightIdx ?? 0)}
                      className={`inv-phrase-mark sev-${seg.highlight.severity}${
                        selectedHighlightIdx === seg.highlightIdx ? ' is-selected' : ''
                      }`}
                    >
                      {seg.text}
                    </button>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )}
              </div>
            </div>

            <aside className="card inv-inspector-panel">
              <div className="inv-inspector-eyebrow mono">Phrase Forensics</div>
              {selectedHighlight ? (
                <div className="inv-inspector-body">
                  <div className="inv-node-meta">
                    <span className={`inv-sev-tag sev-${selectedHighlight.severity}`}>
                      {selectedHighlight.severity.toUpperCase()} SEVERITY
                    </span>
                    <span className="mono subtle" style={{ fontSize: '0.76rem' }}>
                      {selectedHighlight.technique}
                    </span>
                  </div>
                  <blockquote className="inv-claim-quote" style={{ marginTop: '8px' }}>
                    “{selectedHighlight.exactPhrase}”
                  </blockquote>
                  <div style={{ marginTop: '10px' }}>
                    <strong style={{ fontSize: '0.82rem' }}>Why this phrasing may be manipulative</strong>
                    <p style={{ margin: '4px 0 0', fontSize: '0.88rem', lineHeight: 1.58 }}>
                      {selectedHighlight.whyManipulative}
                    </p>
                  </div>
                  {selectedHighlight.neutralAlternative && (
                    <div className="inv-excerpt-box" style={{ marginTop: '12px' }}>
                      <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                        NEUTRAL NON-MANIPULATIVE REPHRASING
                      </span>
                      <p style={{ margin: '5px 0 0', fontSize: '0.88rem', color: '#22d3ee' }}>
                        “{selectedHighlight.neutralAlternative}”
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <ShieldAlert size={20} className="muted" />
                  <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
                    {result.highlights.length > 0
                      ? 'Click any highlighted phrase on the left to read why it may be manipulative and view a neutral alternative.'
                      : 'No manipulative phrases were flagged in this text. The language appears largely neutral.'}
                  </p>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </section>
  );
}

interface HolographicRadarSvgProps {
  axes: ManipulationAxis[];
  selectedAxisId: string | null;
  onSelectAxis: (axis: ManipulationAxis) => void;
  reducedMotion: boolean;
}

function HolographicRadarSvg({
  axes,
  selectedAxisId,
  onSelectAxis,
  reducedMotion,
}: HolographicRadarSvgProps) {
  const cx = 240;
  const cy = 205;
  const maxR = 132;
  const rings = [0.25, 0.5, 0.75, 1];

  const getPoint = (idx: number, ratio: number) => {
    const angle = (idx / Math.max(1, axes.length)) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const dataPolygon = axes
    .map((ax, i) => {
      const p = getPoint(i, Math.max(0.06, ax.score / 100));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="inv-radar-svg-wrap">
      <svg
        viewBox="0 0 480 410"
        className="inv-radar-svg"
        role="img"
        aria-label="Interactive 8-axis Manipulation Radar chart"
      >
        <defs>
          <radialGradient id="radarCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.22" />
            <stop offset="65%" stopColor="#7c3aed" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#030407" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="radarPolyFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#7c3aed" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id="radarSweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        <circle cx={cx} cy={cy} r={maxR + 10} fill="url(#radarCoreGlow)" />

        {/* Concentric calibration polygons & circles */}
        {rings.map((r, idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={maxR * r}
            fill="none"
            stroke="rgba(148, 163, 184, 0.22)"
            strokeDasharray={idx % 2 === 1 ? '3 4' : undefined}
            strokeWidth={1}
          />
        ))}

        {/* Rotating Holographic Sweep Wedge */}
        {!reducedMotion && (
          <g className="inv-radar-sweep" style={{ transformOrigin: `${cx}px ${cy}px` }}>
            <path
              d={`M ${cx} ${cy} L ${cx} ${cy - maxR} A ${maxR} ${maxR} 0 0 1 ${cx + maxR * 0.58} ${
                cy - maxR * 0.81
              } Z`}
              fill="url(#radarSweepGrad)"
            />
            <line
              x1={cx}
              y1={cy}
              x2={cx}
              y2={cy - maxR}
              stroke="#22d3ee"
              strokeWidth={1.6}
              strokeOpacity={0.75}
            />
          </g>
        )}

        {/* Radial spokes */}
        {axes.map((ax, i) => {
          const outer = getPoint(i, 1);
          return (
            <line
              key={ax.id}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={1}
            />
          );
        })}

        {/* Active Manipulation Signal Polygon */}
        <polygon
          points={dataPolygon}
          fill="url(#radarPolyFill)"
          stroke="#22d3ee"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {/* Interactive Axis Vertices & Labels */}
        {axes.map((ax, i) => {
          const pt = getPoint(i, Math.max(0.06, ax.score / 100));
          const lbl = getPoint(i, 1.24);
          const isSel = ax.id === selectedAxisId;
          const dotColor =
            ax.severity === 'high'
              ? '#f43f5e'
              : ax.severity === 'moderate'
              ? '#f59e0b'
              : ax.severity === 'low'
              ? '#22d3ee'
              : '#64748b';
          const shortLbl = ax.label
            .replace(' Manipulation', '')
            .replace(' Techniques', '')
            .replace(' Statistics', ' Stats');

          return (
            <g
              key={ax.id}
              onClick={() => onSelectAxis(ax)}
              style={{ cursor: 'pointer' }}
              role="button"
              tabIndex={0}
              aria-label={`${ax.label}: ${ax.score} out of 100 (${ax.severity})`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectAxis(ax);
                }
              }}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSel ? 8 : 5.5}
                fill={dotColor}
                stroke="#ffffff"
                strokeWidth={isSel ? 2.2 : 1.2}
              />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={lbl.x < cx - 22 ? 'end' : lbl.x > cx + 22 ? 'start' : 'middle'}
                dominantBaseline="middle"
                fill={isSel ? '#22d3ee' : 'currentColor'}
                fontSize="11.5"
                fontWeight={isSel ? 700 : 500}
                style={{ fontFamily: '"JetBrains Mono", monospace' }}
              >
                {shortLbl} ({ax.score})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
