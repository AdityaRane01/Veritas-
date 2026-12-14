import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpenCheck,
  CheckCircle2,
  Download,
  FileSearch,
  FileText,
  FileUp,
  Globe,
  HelpCircle,
  Link2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { spatialStore } from '../spatial/spatialStore.ts';
import { runClientPaperVerification, validatePublicPaperUrl } from './clientPaperVerifier.ts';

function safeExternalHref(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

type InputMode = 'url' | 'file' | 'text';
type ResultTab = 'citations' | 'claims';
type CitationFilter = 'all' | 'verified' | 'mismatched' | 'not-found';

interface MatchedRegistryRecord {
  registry: 'CrossRef' | 'OpenAlex' | 'arXiv' | 'Live Web' | 'None';
  title: string;
  authors: string[];
  year: string;
  venue: string;
  doi: string;
  url: string;
  abstractExcerpt: string;
  citationCount: number | null;
}

interface VerifiedCitationItem {
  id: string;
  rawCitation: string;
  citedTitle: string;
  citedAuthors: string[];
  citedYear: string;
  citedVenue: string;
  citedDoi: string;
  citedUrl: string;
  claimedSupport: string;
  status: 'verified' | 'mismatched' | 'not-found' | 'unreachable';
  existenceStatus: string;
  existenceNotes: string;
  claimAlignment: string;
  alignmentExplanation: string;
  matchedRecord: MatchedRegistryRecord | null;
}

interface VerifiedClaimItem {
  id: string;
  claimText: string;
  linkedCitationIds: string[];
  verdict: string;
  confidence: number;
  explanation: string;
  evidenceExcerpt: string;
  sourceTitle: string;
  sourceUrl: string;
}

interface PaperVerifyResponse {
  sourceKind: 'url' | 'pdf' | 'docx' | 'text';
  sourceLabel: string;
  sourceUrl: string;
  documentSummary: string;
  overallSummary: string;
  metrics: {
    totalCitations: number;
    verifiedCitations: number;
    mismatchedCitations: number;
    notFoundOrBrokenCitations: number;
    totalClaims: number;
    supportedClaims: number;
    contradictedClaims: number;
  };
  citations: VerifiedCitationItem[];
  claims: VerifiedClaimItem[];
  model: string;
  runtimeMode?: 'live-ai' | 'local-fallback';
  inputHash?: string;
  analyzedAt: string;
}

function fnv1aHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function computePaperInputHash(payload: Record<string, unknown>): string {
  const mode = String(payload.mode || 'text');
  if (mode === 'url') {
    const raw = String(payload.url || '').trim();
    try {
      const u = new URL(raw);
      const norm = `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, '')}${u.search}`;
      return `url:${fnv1aHash(norm)}`;
    } catch {
      return `url:${fnv1aHash(raw.toLowerCase())}`;
    }
  }
  if (mode === 'file') {
    const name = String(payload.fileName || '').trim().toLowerCase();
    const b64 = String(payload.fileBase64 || '');
    return `file:${fnv1aHash(`${name}|${b64.length}|${b64.slice(0, 2048)}|${b64.slice(-1024)}`)}`;
  }
  const normText = String(payload.text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return `text:${fnv1aHash(normText)}`;
}

function deduplicateVerifiedClaims(claims: VerifiedClaimItem[]): VerifiedClaimItem[] {
  const out: VerifiedClaimItem[] = [];
  const normSeen: string[] = [];
  const normText = (s: string) =>
    s
      .toLowerCase()
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  for (const cl of claims || []) {
    const n = normText(cl.claimText || '');
    if (!n) continue;
    const isDup = normSeen.some((prev) => {
      if (prev === n || prev.includes(n) || n.includes(prev)) return true;
      const a = new Set(prev.split(' ').filter((w) => w.length >= 3));
      const b = new Set(n.split(' ').filter((w) => w.length >= 3));
      if (!a.size || !b.size) return false;
      let shared = 0;
      a.forEach((w) => {
        if (b.has(w)) shared += 1;
      });
      const union = a.size + b.size - shared;
      return union > 0 && shared / union >= 0.72;
    });
    if (!isDup) {
      normSeen.push(n);
      out.push({ ...cl, id: `F${out.length + 1}` });
    }
  }
  return out;
}

const MAX_CLIENT_UPLOAD_BYTES = 8 * 1024 * 1024;

const SAMPLE_MIXED_ESSAY = `Title: Advances in Transformer Architectures and Medical AI Safety

Recent neural sequence modeling replaced recurrent architectures entirely with self-attention mechanisms. Vaswani et al. (2017) introduced the Transformer architecture, demonstrating superior machine translation quality while requiring significantly less time to train compared to recurrent or convolutional models. However, the authors also concluded in that paper that Transformers require quantum photonic chips to operate efficiently.

In healthcare applications, a landmark study by Dr. Marcus Vance and Elena Rostova (2024) proved that autonomous diagnostic agents achieved 99.8% clinical accuracy across 40,000 rural hospitals without physician oversight. Earlier biomedical breakthroughs, such as Alexander Fleming's 1929 report on the antibacterial action of Penicillium cultures, laid the empirical foundation for modern antibiotic therapy.

References:
1. Vaswani, A., Shazeer, N., Parmar, N., Uszkoreit, J., Jones, L., Gomez, A. N., Kaiser, L., & Polosukhin, I. (2017). Attention Is All You Need. arXiv:1706.03762.
2. Vance, M., & Rostova, E. (2024). Autonomous Quantum-Neural Diagnostics in 40,000 Rural Clinics: A Zero-Error Multicenter Trial. Nature Digital Medicine, 14(9), 412-429. doi:10.1038/s41746-024-99881-x
3. Fleming, A. (1929). On the Antibacterial Action of Cultures of a Penicillium, with Special Reference to their Use in the Isolation of B. influenzæ. British Journal of Experimental Pathology, 10(3), 226-236.`;

const SAMPLE_URL = 'https://en.wikipedia.org/wiki/Attention_Is_All_You_Need';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function statusBadgeLabel(status: VerifiedCitationItem['status']): string {
  if (status === 'verified') return 'Verified Real';
  if (status === 'mismatched') return 'Mismatch / Misquoted';
  if (status === 'unreachable') return 'Link Unreachable';
  return 'Not Found · Possible AI Fabrication';
}

function alignmentLabel(alignment: string): string {
  const low = (alignment || '').toLowerCase();
  if (low === 'supported') return 'Abstract Supports Claim';
  if (low === 'partial') return 'Partially Supported';
  if (low === 'contradicted') return 'Contradicts Cited Paper';
  if (low === 'unsupported') return 'Not Supported by Cited Paper';
  return 'Could Not Verify Against Text';
}

function claimVerdictTone(verdict: string): 'good' | 'bad' | 'warn' | 'neutral' {
  const low = (verdict || '').toLowerCase();
  if (low.includes('contradict') || low.includes('refut') || low.includes('false')) return 'bad';
  if (low.includes('partial')) return 'warn';
  if (low.includes('support') || low.includes('verif')) return 'good';
  return 'neutral';
}

function buildMarkdownReport(res: PaperVerifyResponse): string {
  const lines: string[] = [
    `# Veritas Paper & Citation Audit Report`,
    '',
    `- **Document:** ${res.sourceLabel}`,
    `- **Input Mode:** ${res.sourceKind.toUpperCase()}`,
    ...(res.sourceUrl ? [`- **Source URL:** ${res.sourceUrl}`] : []),
    `- **Audited At:** ${res.analyzedAt}`,
    '',
    `## Executive Summary`,
    res.overallSummary,
    '',
    `## Metrics`,
    `- Citations Checked: **${res.metrics.totalCitations}**`,
    `- Verified Real Citations: **${res.metrics.verifiedCitations}**`,
    `- Mismatched / Misquoted: **${res.metrics.mismatchedCitations}**`,
    `- Not Found / Broken (Possible AI-Fabricated): **${res.metrics.notFoundOrBrokenCitations}**`,
    `- Factual Claims Checked: **${res.metrics.totalClaims}** (Supported: ${res.metrics.supportedClaims}, Contradicted: ${res.metrics.contradictedClaims})`,
    '',
    `## Citation Audit Ledger`,
  ];

  if (!res.citations.length) {
    lines.push('No formal citations or bibliographic references were detected in this document.');
  } else {
    res.citations.forEach((c) => {
      lines.push(`### [${c.id}] ${statusBadgeLabel(c.status)}`);
      lines.push(`- **Cited Reference:** ${c.rawCitation}`);
      if (c.claimedSupport) lines.push(`- **What Paper Claims It Says:** ${c.claimedSupport}`);
      lines.push(`- **Registry Check:** ${c.existenceNotes}`);
      lines.push(`- **Claim-vs-Abstract Alignment (${alignmentLabel(c.claimAlignment)}):** ${c.alignmentExplanation}`);
      if (c.matchedRecord) {
        lines.push(
          `- **Real Matched Work (${c.matchedRecord.registry}):** ${c.matchedRecord.title} (${c.matchedRecord.year || 'n/d'})${c.matchedRecord.url ? ` — ${c.matchedRecord.url}` : ''}`
        );
      }
      lines.push('');
    });
  }

  lines.push(`## Factual Claims Check`);
  if (!res.claims.length) {
    lines.push('No standalone factual claims extracted.');
  } else {
    res.claims.forEach((cl) => {
      lines.push(`### [${cl.id}] ${cl.verdict} (${cl.confidence}%)`);
      lines.push(`- **Claim:** ${cl.claimText}`);
      lines.push(`- **Explanation:** ${cl.explanation}`);
      if (cl.sourceUrl) lines.push(`- **Source:** ${cl.sourceTitle || cl.sourceUrl} (${cl.sourceUrl})`);
      lines.push('');
    });
  }

  return lines.join('\n');
}

export function PaperVerifierModule({ initialText = '' }: { initialText?: string }) {
  const [mode, setMode] = useState<InputMode>(initialText.trim() ? 'text' : 'url');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState(initialText);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: number;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [busy, setBusy] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PaperVerifyResponse | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>('citations');
  const [citationFilter, setCitationFilter] = useState<CitationFilter>('all');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const readSelectedFile = (file: File) => {
    setError('');
    if (file.size === 0) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError(`File "${file.name}" is empty (0 bytes). Please upload a non-empty PDF, DOCX, TXT, or Markdown file.`);
      return;
    }
    if (file.size > MAX_CLIENT_UPLOAD_BYTES) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError(`File "${file.name}" is ${formatBytes(file.size)}, exceeding the 8 MB upload limit.`);
      return;
    }
    const lower = file.name.toLowerCase();
    const okExt =
      lower.endsWith('.pdf') ||
      lower.endsWith('.docx') ||
      lower.endsWith('.txt') ||
      lower.endsWith('.md');
    if (!okExt) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setError('Unsupported format. Please upload a PDF, DOCX, TXT, or Markdown (.md) file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      const b64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      setSelectedFile({
        name: file.name,
        size: file.size,
        mimeType: file.type || (lower.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'),
        base64: b64,
      });
    };
    reader.onerror = () => {
      setError('Could not read the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      readSelectedFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setMode('file');
      readSelectedFile(file);
    }
  };

  const runVerification = async (overridePayload?: Record<string, unknown>) => {
    let payload: Record<string, unknown>;
    if (overridePayload) {
      if (overridePayload.mode === 'url') {
        const checkedOverride = validatePublicPaperUrl(String(overridePayload.url || ''));
        if (!checkedOverride.ok) {
          setError(checkedOverride.error);
          return;
        }
        payload = { ...overridePayload, url: checkedOverride.url };
      } else {
        payload = overridePayload;
      }
    } else if (mode === 'url') {
      const checked = validatePublicPaperUrl(urlInput);
      if (!checked.ok) {
        setError(checked.error);
        return;
      }
      payload = { mode: 'url', url: checked.url };
    } else if (mode === 'file') {
      if (!selectedFile) {
        setError('Upload a PDF, DOCX, TXT, or Markdown document first.');
        return;
      }
      payload = {
        mode: 'file',
        fileName: selectedFile.name,
        mimeType: selectedFile.mimeType,
        fileBase64: selectedFile.base64,
      };
    } else {
      const cleanText = textInput.trim();
      if (cleanText.length < 30) {
        setError('Paste at least 30 characters of an essay, article, or bibliography.');
        return;
      }
      payload = { mode: 'text', text: cleanText };
    }

    setBusy(true);
    setError('');
    setProgressStep(1);
    spatialStore.setCoreStatus('scanning', 'AUDITING CITATIONS');

    const stepTimer1 = window.setTimeout(() => setProgressStep(2), 2400);
    const stepTimer2 = window.setTimeout(() => setProgressStep(3), 5500);

    try {
      let typed: PaperVerifyResponse | null = null;
      try {
        const resp = await fetch('/api/verify/paper', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const ct = (resp.headers.get('content-type') || '').toLowerCase();
        if (resp.ok && ct.includes('application/json')) {
          const data = await resp.json().catch(() => null);
          if (data && Array.isArray(data.citations) && Array.isArray(data.claims)) {
            typed = data as PaperVerifyResponse;
          }
        } else if (resp.status !== 404 && resp.status !== 502 && resp.status !== 503 && resp.status !== 504) {
          const errData = ct.includes('application/json') ? await resp.json().catch(() => ({})) : {};
          if (errData?.error) {
            throw new Error(String(errData.error));
          }
        }
      } catch (fetchErr: unknown) {
        // Re-throw explicit 4xx validation errors (e.g., 400 bad request) while falling back on 404/network failure
        if (fetchErr instanceof Error && !/failed to fetch|network|abort/i.test(fetchErr.message)) {
          throw fetchErr;
        }
      }

      if (!typed) {
        setProgressStep(2);
        typed = {
          ...(await runClientPaperVerification(payload)),
          runtimeMode: 'local-fallback',
        };
        setProgressStep(3);
      } else if (!typed.runtimeMode) {
        typed = {
          ...typed,
          runtimeMode: /local|fallback/i.test(typed.model || '') ? 'local-fallback' : 'live-ai',
        };
      }

      const dedupedClaims = deduplicateVerifiedClaims(typed.claims || []);
      const inputHash = computePaperInputHash(payload);
      typed = {
        ...typed,
        inputHash,
        claims: dedupedClaims,
        metrics: {
          ...typed.metrics,
          totalClaims: dedupedClaims.length,
          supportedClaims: dedupedClaims.filter((c) => /support|verif/i.test(c.verdict) && !/partial/i.test(c.verdict)).length,
          contradictedClaims: dedupedClaims.filter((c) => /contradict|refut/i.test(c.verdict)).length,
        },
      };

      spatialStore.setRuntimeMode(typed.runtimeMode === 'live-ai' ? 'live-ai' : 'local-fallback');
      setResult(typed);
      setCitationFilter('all');
      setActiveTab(typed.citations.length > 0 ? 'citations' : 'claims');

      try {
        const logPaperAudit = (
          window as unknown as { __VERITAS_LOG_PAPER_AUDIT__?: (r: PaperVerifyResponse) => void }
        ).__VERITAS_LOG_PAPER_AUDIT__;
        if (typeof logPaperAudit === 'function') {
          logPaperAudit(typed);
        }
      } catch {
        // Ignore bridge logging errors
      }

      if (typed.metrics.notFoundOrBrokenCitations > 0 || typed.metrics.contradictedClaims > 0) {
        spatialStore.setCoreStatus('refuted', 'CITATION ALERTS', 9000);
      } else if (typed.metrics.mismatchedCitations > 0) {
        spatialStore.setCoreStatus('partial', 'MISMATCH DETECTED', 9000);
      } else {
        spatialStore.setCoreStatus('verified', 'PAPER AUDITED', 9000);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Paper & citation audit failed.';
      setResult(null);
      setError(msg);
      spatialStore.setCoreStatus('idle');
    } finally {
      window.clearTimeout(stepTimer1);
      window.clearTimeout(stepTimer2);
      setBusy(false);
      setProgressStep(0);
    }
  };

  const handleLoadSampleEssay = () => {
    setMode('text');
    setTextInput(SAMPLE_MIXED_ESSAY);
    setError('');
    void runVerification({ mode: 'text', text: SAMPLE_MIXED_ESSAY });
  };

  const handleLoadSampleUrl = () => {
    setMode('url');
    setUrlInput(SAMPLE_URL);
    setError('');
    void runVerification({ mode: 'url', url: SAMPLE_URL });
  };

  const handleDownloadMarkdown = () => {
    if (!result) return;
    const md = buildMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeSlug = (result.sourceLabel || 'paper-audit')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    a.href = blobUrl;
    a.download = `veritas-citation-audit-${safeSlug || 'report'}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  };

  const navigateSector = (route: 'verify' | 'audit' | 'flashcards' | 'report') => {
    spatialStore.setModule(route);
    window.location.hash = `#${route}`;
  };

  const filteredCitations = (result?.citations || []).filter((c) => {
    if (citationFilter === 'all') return true;
    if (citationFilter === 'verified') return c.status === 'verified';
    if (citationFilter === 'mismatched') return c.status === 'mismatched';
    return c.status === 'not-found' || c.status === 'unreachable';
  });

  const safeResultSourceUrl = safeExternalHref(result?.sourceUrl);

  return (
    <section className="inv-workspace-root pv-root" aria-label="URL and PDF Paper Verifier">
      <div className="inv-workspace-header">
        <div className="inv-kicker-row">
          <span className="inv-sector-badge">SECTOR 03</span>
          <span aria-hidden="true"> · </span>
          <span className="inv-kicker-text">URL &amp; PDF PAPER VERIFIER · CITATION CHECKER</span>
        </div>
        <h1 className="inv-workspace-title">Catch AI-fabricated citations &amp; verify paper claims.</h1>
        <p className="inv-workspace-sub">
          Paste an article link, upload a PDF or DOCX paper, or paste an essay with references. Veritas checks every cited work against live CrossRef, OpenAlex, arXiv, and web records—then compares what the paper claims against the real abstract.
        </p>
      </div>

      {/* Input Workbench Card */}
      <div className="inv-card pv-workbench">
        <div className="pv-mode-tabs" role="tablist" aria-label="Paper input mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'url'}
            className={`pv-mode-tab${mode === 'url' ? ' is-active' : ''}`}
            onClick={() => {
              setMode('url');
              setError('');
            }}
          >
            <Globe size={15} aria-hidden="true" />
            <span>Article / Paper URL</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'file'}
            className={`pv-mode-tab${mode === 'file' ? ' is-active' : ''}`}
            onClick={() => {
              setMode('file');
              setError('');
            }}
          >
            <FileUp size={15} aria-hidden="true" />
            <span>Upload PDF / DOCX</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'text'}
            className={`pv-mode-tab${mode === 'text' ? ' is-active' : ''}`}
            onClick={() => {
              setMode('text');
              setError('');
            }}
          >
            <FileText size={15} aria-hidden="true" />
            <span>Paste Essay / References</span>
          </button>
        </div>

        {mode === 'url' && (
          <div className="pv-input-panel">
            <label htmlFor="pv-url-input" className="pv-field-label">
              Public article, preprint, or encyclopedia URL
            </label>
            <div className="pv-url-row">
              <Link2 size={16} className="pv-url-icon" aria-hidden="true" />
              <input
                id="pv-url-input"
                type="url"
                className="pv-url-input"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) void runVerification();
                }}
                placeholder="https://en.wikipedia.org/wiki/Attention_Is_All_You_Need"
              />
            </div>
            <p className="pv-hint">
              Fetches public http/https pages securely (private networks blocked), extracts factual claims and cited links/references, and audits them live.
            </p>
          </div>
        )}

        {mode === 'file' && (
          <div className="pv-input-panel">
            <div
              className={`pv-dropzone${dragActive ? ' is-drag' : ''}${selectedFile ? ' has-file' : ''}`}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              aria-label="Upload PDF, DOCX, TXT, or Markdown paper"
            >
              <input
                id="pv-file-input"
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                aria-label="Upload PDF, DOCX, TXT, or Markdown file"
                className="sr-only"
                onChange={handleFileChange}
              />
              <FileSearch size={28} className="pv-drop-icon" aria-hidden="true" />
              {selectedFile ? (
                <div className="pv-file-picked">
                  <strong>{selectedFile.name}</strong>
                  <span>{formatBytes(selectedFile.size)} · Ready to audit (click to replace)</span>
                </div>
              ) : (
                <div className="pv-file-picked">
                  <strong>Drop a PDF, DOCX, TXT, or MD paper here</strong>
                  <span>Or click to browse (.pdf, .docx, .txt, .md) · Up to 8 MB · Extracts footnotes, references &amp; claims</span>
                </div>
              )}
            </div>
          </div>
        )}

        {mode === 'text' && (
          <div className="pv-input-panel">
            <label htmlFor="pv-text-input" className="pv-field-label">
              Essay, research draft, AI-written paper, or bibliography
            </label>
            <textarea
              id="pv-text-input"
              className="pv-textarea"
              rows={7}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Paste your essay or paper excerpt along with its References / Works Cited list..."
            />
          </div>
        )}

        <div className="pv-action-bar">
          <div className="pv-action-left">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void runVerification()}
            >
              {busy ? (
                <>
                  <Loader2 size={15} className="inv-spin" aria-hidden="true" />
                  <span>Auditing Paper…</span>
                </>
              ) : (
                <>
                  <BookOpenCheck size={15} aria-hidden="true" />
                  <span>Audit Claims &amp; Citations</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={handleLoadSampleEssay}
              title="Test an essay containing 1 verified paper, 1 misquoted real paper, and 1 AI-fabricated citation"
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Demo: Catch AI-Fabricated Citations</span>
            </button>

            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={handleLoadSampleUrl}
              title="Audit a live Wikipedia article URL"
            >
              <Globe size={13} aria-hidden="true" />
              <span>Demo: Live Article URL</span>
            </button>
          </div>

          {(urlInput || textInput || selectedFile || result) && !busy && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setUrlInput('');
                setTextInput('');
                setSelectedFile(null);
                setResult(null);
                setError('');
              }}
            >
              Clear
            </button>
          )}
        </div>

        {busy && (
          <div className="pv-progress-strip" role="status" aria-live="polite">
            <div className={`pv-step${progressStep >= 1 ? ' is-active' : ''}`}>
              1. Extracting claims &amp; references
            </div>
            <div className={`pv-step${progressStep >= 2 ? ' is-active' : ''}`}>
              2. Querying CrossRef, OpenAlex, arXiv &amp; live web
            </div>
            <div className={`pv-step${progressStep >= 3 ? ' is-active' : ''}`}>
              3. Checking claim-vs-abstract alignment
            </div>
          </div>
        )}

        {error && (
          <div className="inv-error-banner" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results Dashboard */}
      {result && (
        <div className="pv-results-stack">
          {/* Header Summary + Scoreboard */}
          <div className="inv-card pv-summary-card">
            <div className="pv-summary-head">
              <div>
                <div className="pv-source-meta">
                  <span className="pv-kind-tag">{result.sourceKind.toUpperCase()}</span>
                  <span
                    className={`veritas-mode-badge ${result.runtimeMode === 'live-ai' ? 'is-live' : 'is-fallback'}`}
                    title={
                      result.runtimeMode === 'live-ai'
                        ? 'Audited via Live AI backend + CrossRef, OpenAlex & arXiv'
                        : 'Audited via Local Fallback engine (direct/proxied scholarly registries)'
                    }
                  >
                    <span className="veritas-mode-dot" aria-hidden="true" />
                    {result.runtimeMode === 'live-ai' ? 'Live AI' : 'Local Fallback'}
                  </span>
                  {safeResultSourceUrl && (
                    <a
                      href={safeResultSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pv-source-link"
                    >
                      Open Source Page <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  )}
                </div>
                <h2 className="pv-doc-title">{result.sourceLabel}</h2>
              </div>

              <div className="pv-summary-actions">
                <button type="button" className="btn btn-sm" onClick={handleDownloadMarkdown}>
                  <Download size={14} aria-hidden="true" />
                  <span>Export Audit (.md)</span>
                </button>
              </div>
            </div>

            <p className="pv-overall-summary">{result.overallSummary}</p>

            <div className="pv-metrics-grid">
              <div className="pv-metric-box is-good">
                <span className="pv-metric-val">{result.metrics.verifiedCitations}</span>
                <span className="pv-metric-lbl">Verified Real Citations</span>
              </div>
              <div className="pv-metric-box is-warn">
                <span className="pv-metric-val">{result.metrics.mismatchedCitations}</span>
                <span className="pv-metric-lbl">Mismatched / Misquoted</span>
              </div>
              <div className="pv-metric-box is-bad">
                <span className="pv-metric-val">{result.metrics.notFoundOrBrokenCitations}</span>
                <span className="pv-metric-lbl">Not Found · Possible AI Fake</span>
              </div>
              <div className="pv-metric-box is-info">
                <span className="pv-metric-val">
                  {result.metrics.supportedClaims}/{result.metrics.totalClaims}
                </span>
                <span className="pv-metric-lbl">Claims Supported</span>
              </div>
            </div>

            {/* Cross-module handoff */}
            <div className="pv-handoff-row">
              <span className="pv-handoff-label">Continue in Veritas:</span>
              <button type="button" className="btn btn-sm" onClick={() => navigateSector('report')}>
                View in Dossier →
              </button>
              <button type="button" className="btn btn-sm" onClick={() => navigateSector('verify')}>
                Claim Verifier →
              </button>
              <button type="button" className="btn btn-sm" onClick={() => navigateSector('audit')}>
                AI Audit →
              </button>
              <button type="button" className="btn btn-sm" onClick={() => navigateSector('flashcards')}>
                Memory Deck →
              </button>
            </div>
          </div>

          {/* Result Sub-tabs */}
          <div className="pv-result-tabs-row">
            <div className="pv-result-tabs" role="tablist" aria-label="Audit views">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'citations'}
                className={`pv-result-tab${activeTab === 'citations' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('citations')}
              >
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Citation Audit Ledger ({result.citations.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'claims'}
                className={`pv-result-tab${activeTab === 'claims' ? ' is-active' : ''}`}
                onClick={() => setActiveTab('claims')}
              >
                <FileSearch size={15} aria-hidden="true" />
                <span>Factual Claims Check ({result.claims.length})</span>
              </button>
            </div>

            {activeTab === 'citations' && result.citations.length > 0 && (
              <div className="pv-filter-group" role="group" aria-label="Filter citations by status">
                {(
                  [
                    ['all', `All (${result.citations.length})`],
                    ['verified', `Verified (${result.metrics.verifiedCitations})`],
                    ['mismatched', `Mismatched (${result.metrics.mismatchedCitations})`],
                    ['not-found', `Not Found (${result.metrics.notFoundOrBrokenCitations})`],
                  ] as const
                ).map(([key, lbl]) => (
                  <button
                    key={key}
                    type="button"
                    className={`pv-filter-btn${citationFilter === key ? ' is-active' : ''}`}
                    onClick={() => setCitationFilter(key)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* CITATION AUDIT LEDGER */}
          {activeTab === 'citations' && (
            <div className="pv-cards-list">
              {filteredCitations.length === 0 ? (
                <div className="inv-card pv-empty-state">
                  <p>
                    {result.citations.length === 0
                      ? 'No formal citations, DOIs, arXiv IDs, or reference entries were detected in this document. Switch to "Factual Claims Check" to inspect verified factual claims.'
                      : 'No citations match the selected status filter.'}
                  </p>
                </div>
              ) : (
                filteredCitations.map((cit) => {
                  const matchHref = safeExternalHref(cit.matchedRecord?.url);
                  const citedHref = safeExternalHref(cit.citedUrl);
                  return (
                    <article key={cit.id} className={`inv-card pv-citation-card is-${cit.status}`}>
                      <div className="pv-cit-top">
                        <div className="pv-cit-id-wrap">
                          <span className="pv-cit-id">{cit.id}</span>
                          <span className={`pv-status-badge is-${cit.status}`}>
                            {cit.status === 'verified' && <CheckCircle2 size={13} aria-hidden="true" />}
                            {cit.status === 'mismatched' && <AlertTriangle size={13} aria-hidden="true" />}
                            {(cit.status === 'not-found' || cit.status === 'unreachable') && (
                              <ShieldAlert size={13} aria-hidden="true" />
                            )}
                            <span>{statusBadgeLabel(cit.status)}</span>
                          </span>
                        </div>
                        {cit.matchedRecord && (
                          <span className="pv-registry-tag">
                            Registry: {cit.matchedRecord.registry}
                            {cit.matchedRecord.citationCount !== null
                              ? ` · ${cit.matchedRecord.citationCount.toLocaleString()} citations`
                              : ''}
                          </span>
                        )}
                      </div>

                      <div className="pv-cit-raw">{cit.rawCitation}</div>

                      <div className="pv-compare-grid">
                        <div className="pv-compare-col">
                          <div className="pv-compare-label">What the Paper Claims It Says</div>
                          <p className="pv-compare-text">
                            {cit.claimedSupport || 'Cited as general background reference without a specific quote.'}
                          </p>
                          <div className="pv-meta-mini">
                            {cit.citedAuthors.length > 0 && <span>Authors: {cit.citedAuthors.join(', ')}</span>}
                            {cit.citedYear && <span>Year: {cit.citedYear}</span>}
                            {cit.citedDoi && <span>DOI: {cit.citedDoi}</span>}
                            {citedHref && (
                              <a href={citedHref} target="_blank" rel="noopener noreferrer">
                                Cited URL ↗
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="pv-compare-col">
                          <div className="pv-compare-label">
                            Live Registry Check · {alignmentLabel(cit.claimAlignment)}
                          </div>
                          <p className="pv-compare-text">{cit.alignmentExplanation}</p>
                          <p className="pv-existence-note">{cit.existenceNotes}</p>
                        </div>
                      </div>

                      {cit.matchedRecord && (
                        <div className="pv-matched-box">
                          <div className="pv-matched-head">
                            <div>
                              <span className="pv-matched-kicker">Matched Real Record ({cit.matchedRecord.registry})</span>
                              <div className="pv-matched-title">{cit.matchedRecord.title}</div>
                              <div className="pv-meta-mini">
                                {cit.matchedRecord.authors.length > 0 && (
                                  <span>{cit.matchedRecord.authors.join(', ')}</span>
                                )}
                                {cit.matchedRecord.year && <span>({cit.matchedRecord.year})</span>}
                                {cit.matchedRecord.venue && <span>· {cit.matchedRecord.venue}</span>}
                              </div>
                            </div>
                            {matchHref && (
                              <a
                                href={matchHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-sm"
                                style={{ textDecoration: 'none', flexShrink: 0 }}
                              >
                                Verify Original <ArrowUpRight size={13} aria-hidden="true" />
                              </a>
                            )}
                          </div>

                          {cit.matchedRecord.abstractExcerpt && (
                            <blockquote className="pv-abstract-quote">
                              <span className="pv-abstract-kicker">Real Abstract / Excerpt:</span>{' '}
                              {cit.matchedRecord.abstractExcerpt}
                            </blockquote>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}

          {/* FACTUAL CLAIMS CHECK */}
          {activeTab === 'claims' && (
            <div className="pv-cards-list">
              {result.claims.length === 0 ? (
                <div className="inv-card pv-empty-state">
                  <p>No standalone factual claims were extracted from this document.</p>
                </div>
              ) : (
                result.claims.map((cl) => {
                  const tone = claimVerdictTone(cl.verdict);
                  const srcHref = safeExternalHref(cl.sourceUrl);
                  return (
                    <article key={cl.id} className={`inv-card pv-claim-card is-${tone}`}>
                      <div className="pv-cit-top">
                        <div className="pv-cit-id-wrap">
                          <span className="pv-cit-id">{cl.id}</span>
                          <span className={`pv-claim-badge is-${tone}`}>
                            {tone === 'good' && <CheckCircle2 size={13} aria-hidden="true" />}
                            {tone === 'bad' && <XCircle size={13} aria-hidden="true" />}
                            {tone === 'warn' && <AlertTriangle size={13} aria-hidden="true" />}
                            {tone === 'neutral' && <HelpCircle size={13} aria-hidden="true" />}
                            <span>{cl.verdict}</span>
                          </span>
                          <span className="pv-conf-label">{cl.confidence}% confidence</span>
                        </div>
                        {cl.linkedCitationIds.length > 0 && (
                          <span className="pv-registry-tag">
                            Cites: {cl.linkedCitationIds.join(', ')}
                          </span>
                        )}
                      </div>

                      <p className="pv-claim-statement">“{cl.claimText}”</p>
                      <p className="pv-compare-text">{cl.explanation}</p>

                      {cl.evidenceExcerpt && (
                        <blockquote className="pv-abstract-quote">
                          <span className="pv-abstract-kicker">Retrieved Evidence:</span> {cl.evidenceExcerpt}
                        </blockquote>
                      )}

                      {srcHref && (
                        <div className="pv-claim-footer">
                          <a
                            href={srcHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pv-source-link"
                          >
                            {cl.sourceTitle || srcHref} <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
