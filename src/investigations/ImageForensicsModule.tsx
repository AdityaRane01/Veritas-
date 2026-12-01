import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  FileSearch,
  Image as ImageIcon,
  Info,
  Loader2,
  ScanEye,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { spatialStore } from '../spatial/spatialStore.ts';
import { safeExternalHref, type ImageForensicsResult } from './types.ts';

interface ExtractedFileMetadata {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  aspectRatio: string;
  lastModifiedIso: string;
  sha256: string;
  exifPresent: boolean;
  xmpPresent: boolean;
  gpsTagPresent: boolean;
  tags: Array<{ key: string; value: string }>;
}

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_BYTES = 6 * 1024 * 1024;

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  try {
    if (!window.crypto?.subtle) return 'Unavailable in non-secure context';
    const hashBuf = await window.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return 'Unavailable';
  }
}

function readAscii(view: DataView, start: number, maxLen: number): string {
  const chars: string[] = [];
  const end = Math.min(view.byteLength, start + maxLen);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) chars.push(String.fromCharCode(code));
  }
  return chars.join('').trim();
}

function parseBinaryImageMetadata(
  buffer: ArrayBuffer,
  mimeType: string
): { exifPresent: boolean; xmpPresent: boolean; gpsTagPresent: boolean; tags: Array<{ key: string; value: string }> } {
  const view = new DataView(buffer);
  const tags: Array<{ key: string; value: string }> = [];
  let exifPresent = false;
  let xmpPresent = false;
  let gpsTagPresent = false;

  // Quick ASCII scan for XMP packet marker
  const bytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 65536));
  let asciiSample = '';
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i];
    asciiSample += c >= 32 && c <= 126 ? String.fromCharCode(c) : ' ';
  }
  if (asciiSample.includes('http://ns.adobe.com/xap/1.0/') || asciiSample.includes('<x:xmpmeta')) {
    xmpPresent = true;
    tags.push({ key: 'XMP Packet', value: 'Detected inside file header' });
  }

  // Parse JPEG APP1 EXIF IFD0 tags
  if (mimeType === 'image/jpeg' && view.byteLength > 12 && view.getUint16(0, false) === 0xffd8) {
    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffda || marker === 0xffd9) break;
      if ((marker & 0xff00) !== 0xff00) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2 || offset + segLen > view.byteLength) break;

      if (marker === 0xffe1 && segLen > 14 && readAscii(view, offset + 2, 4) === 'Exif') {
        exifPresent = true;
        const tiffStart = offset + 8;
        if (tiffStart + 8 < view.byteLength) {
          const byteOrder = view.getUint16(tiffStart, false);
          const littleEndian = byteOrder === 0x4949;
          const ifdOffset = view.getUint32(tiffStart + 4, littleEndian);
          const ifdPos = tiffStart + ifdOffset;
          if (ifdPos + 2 < view.byteLength) {
            const entries = Math.min(64, view.getUint16(ifdPos, littleEndian));
            const TAG_MAP: Record<number, string> = {
              0x010f: 'Camera Make',
              0x0110: 'Camera Model',
              0x0131: 'Software',
              0x0132: 'EXIF DateTime',
              0x013b: 'Artist / Author',
              0x8298: 'Copyright',
              0x0112: 'Orientation',
            };
            for (let i = 0; i < entries; i++) {
              const entryPos = ifdPos + 2 + i * 12;
              if (entryPos + 12 > view.byteLength) break;
              const tagId = view.getUint16(entryPos, littleEndian);
              const fieldType = view.getUint16(entryPos + 2, littleEndian);
              const count = view.getUint32(entryPos + 4, littleEndian);
              if (tagId === 0x8825) {
                gpsTagPresent = true;
                tags.push({ key: 'GPS IFD Pointer', value: 'Present in EXIF block' });
                continue;
              }
              const label = TAG_MAP[tagId];
              if (!label) continue;
              if (fieldType === 2 && count > 0 && count < 256) {
                const strOffset = count <= 4 ? entryPos + 8 : tiffStart + view.getUint32(entryPos + 8, littleEndian);
                if (strOffset >= 0 && strOffset < view.byteLength) {
                  const val = readAscii(view, strOffset, count);
                  if (val) tags.push({ key: label, value: val });
                }
              } else if (fieldType === 3 && count === 1) {
                const val = view.getUint16(entryPos + 8, littleEndian);
                tags.push({ key: label, value: String(val) });
              }
            }
          }
        }
      }
      offset += segLen;
    }
  }

  // Parse PNG chunks (IHDR + tEXt metadata)
  if (
    mimeType === 'image/png' &&
    view.byteLength > 24 &&
    view.getUint32(0, false) === 0x89504e47
  ) {
    let offset = 8;
    let chunksParsed = 0;
    while (offset + 12 <= view.byteLength && chunksParsed < 40) {
      chunksParsed++;
      const chunkLen = view.getUint32(offset, false);
      const chunkType = readAscii(view, offset + 4, 4);
      const dataStart = offset + 8;
      if (dataStart + chunkLen > view.byteLength) break;

      if (chunkType === 'IHDR' && chunkLen >= 13) {
        const bitDepth = view.getUint8(dataStart + 8);
        const colorType = view.getUint8(dataStart + 9);
        const colorNames: Record<number, string> = {
          0: 'Grayscale',
          2: 'RGB',
          3: 'Indexed Palette',
          4: 'Grayscale+Alpha',
          6: 'RGBA',
        };
        tags.push({
          key: 'PNG Color Spec',
          value: `${bitDepth}-bit ${colorNames[colorType] || `Type ${colorType}`}`,
        });
      } else if (chunkType === 'tEXt' && chunkLen > 2 && chunkLen < 1200) {
        let nulPos = -1;
        for (let i = dataStart; i < dataStart + chunkLen; i++) {
          if (view.getUint8(i) === 0) {
            nulPos = i;
            break;
          }
        }
        if (nulPos > dataStart) {
          const k = readAscii(view, dataStart, nulPos - dataStart);
          const v = readAscii(view, nulPos + 1, dataStart + chunkLen - (nulPos + 1));
          if (k && v) {
            tags.push({ key: `PNG tEXt (${k})`, value: v.slice(0, 180) });
          }
        }
      } else if (chunkType === 'eXIf') {
        exifPresent = true;
        tags.push({ key: 'PNG eXIf Chunk', value: `${chunkLen} bytes detected` });
      }
      if (chunkType === 'IEND') break;
      offset = dataStart + chunkLen + 4;
    }
  }

  return { exifPresent, xmpPresent, gpsTagPresent, tags: tags.slice(0, 12) };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatAspect(w: number, h: number): string {
  if (!w || !h) return 'Unknown';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(w, h);
  return `${Math.round(w / g)}:${Math.round(h / g)} (${(w / h).toFixed(2)})`;
}

interface ImageForensicsModuleProps {
  onHandoff?: (targetModule: string, claimText: string) => void;
}

export function ImageForensicsModule({ onHandoff }: ImageForensicsModuleProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [base64Data, setBase64Data] = useState('');
  const [meta, setMeta] = useState<ExtractedFileMetadata | null>(null);
  const [claimedContext, setClaimedContext] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedOcr, setCopiedOcr] = useState(false);
  const [result, setResult] = useState<ImageForensicsResult | null>(null);

  async function processSelectedFile(file: File) {
    setError('');
    setResult(null);

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      setError('Unsupported file format. Upload a PNG, JPEG, WebP, or GIF image or screenshot.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('File exceeds the 6 MB upload limit. Resize or compress the screenshot and retry.');
      return;
    }

    try {
      const arrayBuf = await file.arrayBuffer();
      const sha256 = await computeSha256Hex(arrayBuf);
      const parsedBinary = parseBinaryImageMetadata(arrayBuf, file.type.toLowerCase());

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const dims = await new Promise<{ width: number; height: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve({ width: 0, height: 0 });
        img.src = dataUrl;
      });

      setPreviewUrl(dataUrl);
      setBase64Data(dataUrl);
      setMeta({
        fileName: file.name,
        mimeType: file.type.toLowerCase(),
        sizeBytes: file.size,
        width: dims.width,
        height: dims.height,
        aspectRatio: formatAspect(dims.width, dims.height),
        lastModifiedIso: file.lastModified ? new Date(file.lastModified).toISOString().slice(0, 19).replace('T', ' ') + ' UTC' : 'Unknown',
        sha256,
        exifPresent: parsedBinary.exifPresent,
        xmpPresent: parsedBinary.xmpPresent,
        gpsTagPresent: parsedBinary.gpsTagPresent,
        tags: parsedBinary.tags,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to inspect uploaded image.');
    }
  }

  async function runForensicAnalysis() {
    if (!meta || !base64Data) {
      setError('Upload an image or screenshot first.');
      return;
    }
    setLoading(true);
    setError('');
    spatialStore.setCoreStatus('scanning', 'IMAGE FORENSICS');

    const metadataSummary = [
      `File: ${meta.fileName} (${meta.mimeType}, ${formatBytes(meta.sizeBytes)})`,
      `Dimensions: ${meta.width}x${meta.height} (${meta.aspectRatio})`,
      `EXIF present: ${meta.exifPresent ? 'Yes' : 'No (likely stripped or screenshot)'}`,
      `XMP present: ${meta.xmpPresent ? 'Yes' : 'No'}`,
      ...meta.tags.map((t) => `${t.key}: ${t.value}`),
    ].join('; ');

    try {
      const resp = await fetch('/api/investigate/image-forensics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: meta.mimeType,
          imageBase64: base64Data,
          claimedContext: claimedContext.trim(),
          metadataSummary,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Image Forensics failed (${resp.status})`);
      }
      setResult(data as ImageForensicsResult);
      spatialStore.setCoreStatus('verified', 'FORENSICS READY', 6000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to complete Image Forensics analysis.');
      spatialStore.setCoreStatus('partial', 'RETRY', 4000);
    } finally {
      setLoading(false);
    }
  }

  const copyOcrText = async () => {
    if (!result?.ocrText) return;
    try {
      await navigator.clipboard.writeText(result.ocrText);
      setCopiedOcr(true);
      window.setTimeout(() => setCopiedOcr(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <section className="inv-shell" aria-label="Image Forensics Investigation Tool">
      <header className="inv-header">
        <div>
          <p className="inv-eyebrow mono">Visual Verification · OCR, Metadata &amp; Context Comparison</p>
          <h1 className="inv-title">Image Forensics</h1>
          <p className="inv-subtitle">
            Upload images or screenshots to inspect binary file metadata (EXIF, PNG chunks, SHA-256 fingerprint), extract OCR text and verifiable claims, compare image context against grounded public sources, and launch reverse image-search lookups.
          </p>
        </div>
      </header>

      {/* Mandatory Honesty & Limitations Banner */}
      <div className="inv-epistemic-banner">
        <ShieldAlert size={17} aria-hidden="true" />
        <div>
          <strong>Forensic Integrity Standard:</strong> An AI detector or visual scan alone <strong>never proves</strong> an image is fake or authentic. Social media platforms routinely strip EXIF metadata and recompress images; corroborate every visual claim with primary records and reverse-image archives.
        </div>
      </div>

      {/* Upload & Claimed Context Area */}
      <div className="inv-forensics-top">
        <div
          className={`card inv-dropzone${dragOver ? ' is-dragover' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void processSelectedFile(dropped);
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            id="forensics-file-input"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void processSelectedFile(f);
            }}
          />
          {previewUrl ? (
            <div className="inv-preview-box">
              <img
                src={previewUrl}
                alt="Uploaded image under forensic inspection"
                className="inv-preview-img"
              />
              <div className="btn-row" style={{ marginTop: '10px', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                >
                  Replace Image
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setPreviewUrl('');
                    setBase64Data('');
                    setMeta(null);
                    setResult(null);
                    setError('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  disabled={loading}
                >
                  Clear
                </button>
              </div>
            </div>
          ) : (
            <div className="inv-drop-prompt">
              <Upload size={26} style={{ color: '#22d3ee' }} aria-hidden="true" />
              <h3 style={{ margin: '8px 0 4px', fontSize: '1.02rem' }}>
                Drop an image or screenshot here
              </h3>
              <p className="muted" style={{ margin: '0 0 12px', fontSize: '0.84rem' }}>
                Supports PNG, JPEG, WebP, or GIF up to 6 MB. Metadata parsing runs locally in your browser before OCR.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageIcon size={15} />
                <span>Choose Image / Screenshot</span>
              </button>
            </div>
          )}
        </div>

        {/* Claimed Context + Launch Controls */}
        <div className="card inv-forensics-controls">
          <label htmlFor="forensics-context-input" className="field-label">
            Claimed Context or Caption (Optional)
          </label>
          <textarea
            id="forensics-context-input"
            value={claimedContext}
            onChange={(e) => setClaimedContext(e.target.value)}
            placeholder="Optional: paste the viral caption, date, or location someone claimed this image depicts so we can compare it against public sources…"
            rows={4}
            maxLength={1000}
          />
          <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={runForensicAnalysis}
              disabled={loading || !meta}
            >
              {loading ? <Loader2 size={15} className="inv-spin" /> : <ScanEye size={15} />}
              <span>{loading ? 'Running OCR & Context Check…' : 'Run OCR & Context Forensics'}</span>
            </button>
          </div>

          {error && (
            <div className="inv-alert inv-alert-warn" role="alert" style={{ marginTop: '12px' }}>
              <AlertTriangle size={15} />
              <span>{error}</span>
            </div>
          )}

          {/* Reverse Image-Search Integrations */}
          <div className="inv-reverse-box">
            <div className="mono subtle" style={{ fontSize: '0.72rem', marginBottom: '8px' }}>
              AVAILABLE REVERSE IMAGE-SEARCH INTEGRATIONS
            </div>
            <p className="muted" style={{ fontSize: '0.8rem', margin: '0 0 10px', lineHeight: 1.5 }}>
              Open external reverse-image indexes directly (browser privacy prevents auto-uploading your local file to third parties—drag the same image into the tool or run the extracted search query below).
            </p>
            <div className="btn-row">
              <a
                href="https://lens.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                Google Lens <ExternalLink size={12} />
              </a>
              <a
                href="https://tineye.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                TinEye Archive <ExternalLink size={12} />
              </a>
              <a
                href="https://commons.wikimedia.org/wiki/Special:MediaSearch"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                Wikimedia Commons <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Real Client-Side Binary Metadata Inspection Panel */}
      {meta && (
        <div className="card">
          <div className="inv-section-head">
            <div>
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
                <FileSearch size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Local Binary Metadata &amp; Header Inspection
              </h2>
              <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                Parsed directly from the raw image bytes in your browser—no guesswork.
              </p>
            </div>
            <span className="mono subtle" style={{ fontSize: '0.76rem' }}>
              {meta.exifPresent ? 'EXIF Header Present' : 'No EXIF Header (Common on Screenshots / Social Media)'}
            </span>
          </div>

          <div className="inv-meta-grid">
            <div className="inv-meta-cell">
              <span className="mono subtle">FILE NAME</span>
              <strong>{meta.fileName}</strong>
            </div>
            <div className="inv-meta-cell">
              <span className="mono subtle">FORMAT &amp; SIZE</span>
              <strong className="mono">
                {meta.mimeType} · {formatBytes(meta.sizeBytes)}
              </strong>
            </div>
            <div className="inv-meta-cell">
              <span className="mono subtle">DIMENSIONS / RATIO</span>
              <strong className="mono">
                {meta.width} × {meta.height} px · {meta.aspectRatio}
              </strong>
            </div>
            <div className="inv-meta-cell">
              <span className="mono subtle">FILE TIMESTAMP</span>
              <strong className="mono">{meta.lastModifiedIso}</strong>
            </div>
            <div className="inv-meta-cell" style={{ gridColumn: '1 / -1' }}>
              <span className="mono subtle">SHA-256 CRYPTOGRAPHIC FINGERPRINT</span>
              <strong className="mono" style={{ fontSize: '0.78rem', wordBreak: 'break-all' }}>
                {meta.sha256}
              </strong>
            </div>
          </div>

          {meta.tags.length > 0 ? (
            <div style={{ marginTop: '14px' }}>
              <div className="mono subtle" style={{ fontSize: '0.72rem', marginBottom: '8px' }}>
                EMBEDDED HEADER TAGS ({meta.tags.length})
              </div>
              <div className="inv-tag-table">
                {meta.tags.map((t, i) => (
                  <div key={i} className="inv-tag-row">
                    <span className="mono subtle">{t.key}</span>
                    <span>{t.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted" style={{ margin: '12px 0 0', fontSize: '0.84rem' }}>
              No embedded EXIF camera tags, GPS pointers, or PNG software chunks were found in this file. Screenshots and images downloaded from social networks normally have metadata stripped automatically.
            </p>
          )}
        </div>
      )}

      {loading && (
        <div className="card inv-loading-panel" role="status" aria-live="polite">
          <Loader2 size={22} className="inv-spin" />
          <div>
            <strong>Extracting OCR text, factual claims &amp; checking real-world context…</strong>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.86rem' }}>
              Cross-checking extracted statements against Wikipedia and Google Search grounded sources.
            </p>
          </div>
        </div>
      )}

      {/* Server-Side OCR, Claim Extraction & Grounded Context Comparison */}
      {!loading && result && (
        <div className="inv-results-stack">
          <div className="inv-tribunal-duo">
            {/* OCR & Extracted Claims */}
            <div className="card">
              <div className="inv-section-head">
                <h2 style={{ margin: 0, fontSize: '1.08rem' }}>OCR Text &amp; Extracted Claims</h2>
                {result.ocrText && (
                  <button type="button" className="btn btn-sm" onClick={copyOcrText}>
                    <Copy size={12} />
                    <span>{copiedOcr ? 'Copied' : 'Copy OCR'}</span>
                  </button>
                )}
              </div>
              <div className="mono subtle" style={{ fontSize: '0.74rem', marginBottom: '8px' }}>
                DETECTED CLASSIFICATION: {result.imageType.toUpperCase()}
              </div>
              <div className="inv-excerpt-box">
                <span className="mono subtle" style={{ fontSize: '0.7rem' }}>
                  VERBATIM OCR TRANSCRIPT
                </span>
                <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap', fontSize: '0.88rem', lineHeight: 1.55 }}>
                  {result.ocrText || 'No readable text detected inside this image.'}
                </p>
              </div>

              <div style={{ marginTop: '14px' }}>
                <strong style={{ fontSize: '0.86rem' }}>
                  Extracted Verifiable Claims ({result.extractedClaims.length})
                </strong>
                {result.extractedClaims.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                    {result.extractedClaims.map((cl, i) => (
                      <div key={i} className="inv-ev-card">
                        <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5 }}>{cl}</p>
                        {onHandoff && (
                          <div className="btn-row" style={{ marginTop: '8px' }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onHandoff('claim-dna', cl)}
                            >
                              Investigate in Claim DNA →
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onHandoff('manipulation', cl)}
                            >
                              Manipulation Radar
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted" style={{ fontSize: '0.84rem', margin: '6px 0 0' }}>
                    No standalone textual factual claims were detected in the image.
                  </p>
                )}
              </div>
            </div>

            {/* Visual Observations & Context Comparison */}
            <div className="card">
              <h2 style={{ margin: '0 0 8px', fontSize: '1.08rem' }}>Image-Context Comparison</h2>
              <p style={{ margin: '0 0 12px', fontSize: '0.9rem', lineHeight: 1.6 }}>
                {result.contextComparisonSummary || result.sceneDescription}
              </p>

              {result.visualObservations.length > 0 && (
                <div style={{ marginBottom: '12px' }}>
                  <div className="mono subtle" style={{ fontSize: '0.72rem', marginBottom: '6px' }}>
                    OBSERVABLE VISUAL CUES
                  </div>
                  <ul className="inv-key-points">
                    {result.visualObservations.map((obs, i) => (
                      <li key={i}>{obs}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.contextFindings.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                  <div className="mono subtle" style={{ fontSize: '0.72rem' }}>
                    GROUNDED CONTEXT CHECKS ({result.contextFindings.length})
                  </div>
                  {result.contextFindings.map((f, i) => (
                    <div key={i} className="inv-ev-card">
                      <div className="inv-ev-meta mono">
                        <span className={`inv-status-label is-${f.status === 'corroborated' ? 'supported' : f.status === 'contradicted' ? 'contradicted' : 'missing'}`}>
                          {f.status.toUpperCase()}
                        </span>
                        <span>{f.sourceTitle}</span>
                      </div>
                      <strong style={{ fontSize: '0.86rem', display: 'block', marginTop: '4px' }}>
                        {f.claimChecked}
                      </strong>
                      <p className="muted" style={{ margin: '4px 0 0', fontSize: '0.84rem' }}>
                        {f.explanation}
                      </p>
                      {safeExternalHref(f.sourceUrl) && (
                        <a
                          href={safeExternalHref(f.sourceUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inv-source-link mono"
                        >
                          Verify Source <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {result.reverseSearchQueries.length > 0 && (
                <div style={{ marginTop: '14px' }}>
                  <div className="mono subtle" style={{ fontSize: '0.72rem', marginBottom: '6px' }}>
                    SUGGESTED CONTEXT VERIFICATION QUERIES
                  </div>
                  <div className="btn-row">
                    {result.reverseSearchQueries.map((q, i) => (
                      <a
                        key={i}
                        href={`https://www.google.com/search?q=${encodeURIComponent(q)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm"
                      >
                        <span>{q}</span>
                        <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Explicit Limitations Disclosure */}
          <div className="card inv-distinction-card">
            <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <Info size={18} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.98rem' }}>
                  Forensic Limitations &amp; Responsible Interpretation
                </h3>
                <ul className="inv-missing-ul" style={{ margin: 0 }}>
                  {result.limitations.map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
