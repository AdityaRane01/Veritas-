import PptxGenJS from 'pptxgenjs';

// VERITAS // OS — Obsidian Dark Institutional Theme (16:9 Widescreen 13.333" x 7.5")
const C = {
  bg: '070B14',
  card: '0E1626',
  cardAlt: '121D32',
  cardDeep: '0A1120',
  border: '1F3150',
  borderCyan: '164E63',
  borderGreen: '065F46',
  borderRed: '7F1D1D',
  borderAmber: '78350F',
  cyan: '22D3EE',
  cyanSoft: '0B2635',
  emerald: '10B981',
  emeraldSoft: '072B22',
  red: 'EF4444',
  redSoft: '2E1015',
  amber: 'F59E0B',
  amberSoft: '2D1F07',
  ink: 'F1F5F9',
  body: 'CBD5E1',
  muted: '94A3B8',
  subtle: '64748B',
  rule: '1E293B',
};

const FONT_HEAD = 'Segoe UI';
const FONT_BODY = 'Segoe UI';
const FONT_MONO = 'Consolas';

const SLIDE_W = 13.333;
const MARGIN_X = 0.55;
const CONTENT_W = SLIDE_W - MARGIN_X * 2; // 12.233"

type Slide = ReturnType<PptxGenJS['addSlide']>;

function initSlide(
  pptx: PptxGenJS,
  criterionTag: string,
  title: string,
  subtitle: string,
  slideNum: number,
): Slide {
  const s = pptx.addSlide();
  s.background = { color: C.bg };

  // Top subtle accent bar
  s.addShape('rect', {
    x: 0,
    y: 0,
    w: SLIDE_W,
    h: 0.06,
    fill: { color: C.cyan },
    line: { color: C.cyan, width: 0 },
  });

  // Top left brand + top right criterion badge
  s.addText('VERITAS // OS', {
    x: MARGIN_X,
    y: 0.22,
    w: 3.2,
    h: 0.24,
    fontFace: FONT_MONO,
    fontSize: 9,
    bold: true,
    color: C.cyan,
    charSpacing: 1.4,
    margin: 0,
  });

  s.addText(criterionTag.toUpperCase(), {
    x: 5.5,
    y: 0.22,
    w: CONTENT_W - 4.95,
    h: 0.24,
    fontFace: FONT_MONO,
    fontSize: 8.5,
    bold: true,
    color: C.muted,
    align: 'right',
    charSpacing: 1.0,
    margin: 0,
  });

  // Header hairline
  s.addShape('line', {
    x: MARGIN_X,
    y: 0.5,
    w: CONTENT_W,
    h: 0,
    line: { color: C.rule, width: 0.8 },
  });

  // Title & subtitle
  s.addText(title, {
    x: MARGIN_X,
    y: 0.58,
    w: CONTENT_W,
    h: 0.42,
    fontFace: FONT_HEAD,
    fontSize: 21,
    bold: true,
    color: C.ink,
    margin: 0,
  });

  s.addText(subtitle, {
    x: MARGIN_X,
    y: 1.02,
    w: CONTENT_W,
    h: 0.28,
    fontFace: FONT_BODY,
    fontSize: 10.2,
    color: C.muted,
    margin: 0,
  });

  // Footer hairline + slide index
  s.addShape('line', {
    x: MARGIN_X,
    y: 7.02,
    w: CONTENT_W,
    h: 0,
    line: { color: C.rule, width: 0.7 },
  });

  s.addText('VERITAS // OS  ·  AI Fact Verification, Citation Auditing & Epistemic Intelligence', {
    x: MARGIN_X,
    y: 7.08,
    w: 9.6,
    h: 0.24,
    fontFace: FONT_MONO,
    fontSize: 7.8,
    color: C.subtle,
    margin: 0,
  });

  s.addText(`${String(slideNum).padStart(2, '0')} / 15`, {
    x: SLIDE_W - MARGIN_X - 1.2,
    y: 7.08,
    w: 1.2,
    h: 0.24,
    fontFace: FONT_MONO,
    fontSize: 8.2,
    bold: true,
    color: C.cyan,
    align: 'right',
    margin: 0,
  });

  return s;
}

function addCard(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: { fill?: string; border?: string; topBarColor?: string },
): void {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: opts?.fill || C.card },
    line: { color: opts?.border || C.border, width: 0.9 },
  });
  if (opts?.topBarColor) {
    slide.addShape('rect', {
      x: x + 0.02,
      y,
      w: w - 0.04,
      h: 0.045,
      fill: { color: opts.topBarColor },
      line: { color: opts.topBarColor, width: 0 },
    });
  }
}

function addPill(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  opts?: { bg?: string; border?: string; color?: string; fontSize?: number },
): void {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    fill: { color: opts?.bg || C.cyanSoft },
    line: { color: opts?.border || C.borderCyan, width: 0.75 },
  });
  slide.addText(text, {
    x,
    y,
    w,
    h,
    fontFace: FONT_MONO,
    fontSize: opts?.fontSize || 7.6,
    bold: true,
    color: opts?.color || C.cyan,
    align: 'center',
    valign: 'middle',
    margin: 0,
  });
}

function addBullets(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  items: Array<{ lead?: string; text: string }>,
  fontSize = 9.4,
): void {
  const runs: Array<{ text: string; options: Record<string, unknown> }> = [];
  items.forEach((item, idx) => {
    const isLast = idx === items.length - 1;
    runs.push({
      text: '▸ ',
      options: { fontFace: FONT_MONO, fontSize, bold: true, color: C.cyan },
    });
    if (item.lead) {
      runs.push({
        text: item.lead + ' ',
        options: { fontFace: FONT_BODY, fontSize, bold: true, color: C.ink },
      });
    }
    runs.push({
      text: item.text + (isLast ? '' : '\n'),
      options: {
        fontFace: FONT_BODY,
        fontSize,
        color: C.body,
        breakLine: !isLast,
      },
    });
  });

  slide.addText(runs, {
    x,
    y,
    w,
    h,
    valign: 'top',
    lineSpacingMultiple: 1.24,
    margin: 0,
  });
}

function addBanner(
  slide: Slide,
  y: number,
  prefix: string,
  body: string,
  accent: 'cyan' | 'emerald' | 'red' | 'amber' = 'cyan',
): void {
  const palette = {
    cyan: { bg: C.cyanSoft, border: C.borderCyan, color: C.cyan },
    emerald: { bg: C.emeraldSoft, border: C.borderGreen, color: C.emerald },
    red: { bg: C.redSoft, border: C.borderRed, color: C.red },
    amber: { bg: C.amberSoft, border: C.borderAmber, color: C.amber },
  }[accent];

  addCard(slide, MARGIN_X, y, CONTENT_W, 0.56, {
    fill: palette.bg,
    border: palette.border,
  });

  slide.addText(
    [
      { text: prefix + '  ', options: { fontFace: FONT_MONO, fontSize: 8.6, bold: true, color: palette.color } },
      { text: body, options: { fontFace: FONT_BODY, fontSize: 9.2, color: C.ink } },
    ],
    {
      x: MARGIN_X + 0.18,
      y: y + 0.06,
      w: CONTENT_W - 0.36,
      h: 0.44,
      valign: 'middle',
      margin: 0,
    },
  );
}

function createProjectPresentation(): PptxGenJS {
  const PptxCtor =
    (PptxGenJS as unknown as { default?: typeof PptxGenJS }).default ?? PptxGenJS;
  const pptx = new PptxCtor();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9 widescreen)
  pptx.author = 'Veritas Truth Lab';
  pptx.company = 'VERITAS // OS';
  pptx.title = 'VERITAS // OS — Applied AI Evaluation & Technical Architecture Deck';
  pptx.subject = 'Fact Verification, Paper Citation Auditing, Prompt Engineering, Validation & Automation';

  // =========================================================================
  // SLIDE 1: COVER — TITLE, MISSION & SYSTEM OVERVIEW (CRITERION 1)
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bg };

    // Top accent bar
    s.addShape('rect', {
      x: 0,
      y: 0,
      w: SLIDE_W,
      h: 0.08,
      fill: { color: C.cyan },
      line: { color: C.cyan, width: 0 },
    });

    // Left hero column
    addPill(s, MARGIN_X, 0.55, 3.65, 0.32, 'APPLIED AI EVALUATION DECK · 2026', {
      bg: C.cyanSoft,
      border: C.borderCyan,
      color: C.cyan,
      fontSize: 8.2,
    });

    s.addText('VERITAS // OS', {
      x: MARGIN_X,
      y: 1.08,
      w: 7.4,
      h: 0.88,
      fontFace: FONT_HEAD,
      fontSize: 44,
      bold: true,
      color: C.ink,
      charSpacing: 1.2,
      margin: 0,
    });

    s.addText('Epistemic Verification, Citation Auditing &\nClosed-Loop Hallucination Intelligence', {
      x: MARGIN_X,
      y: 2.02,
      w: 7.35,
      h: 0.92,
      fontFace: FONT_HEAD,
      fontSize: 19,
      bold: false,
      color: C.cyan,
      lineSpacingMultiple: 1.15,
      margin: 0,
    });

    s.addText(
      'Full-stack applied AI observatory uniting Gemini (@google/genai), Google Search grounding, MediaWiki, CrossRef/OpenAlex/arXiv citation verification, 8 forensic hallucination scanners, and a 5-stage deterministic verifier inside an 8-module spatial workspace.',
      {
        x: MARGIN_X,
        y: 3.12,
        w: 7.25,
        h: 1.05,
        fontFace: FONT_BODY,
        fontSize: 11,
        color: C.body,
        lineSpacingMultiple: 1.32,
        margin: 0,
      },
    );

    // 4 Hero KPI cards
    const kpis = [
      { num: '8', label: 'LIVE MODULES', sub: 'End-to-end SPA', col: C.cyan },
      { num: '5-STAGE', label: 'CLAIM VERIFIER', sub: 'Deterministic + KB', col: C.emerald },
      { num: '8', label: 'AUDIT SCANNERS', sub: 'Forensic detectors', col: C.amber },
      { num: '100%', label: 'FALLBACK READY', sub: 'Zero-404 resilience', col: C.cyan },
    ];
    kpis.forEach((k, i) => {
      const kx = MARGIN_X + i * 1.85;
      addCard(s, kx, 4.42, 1.72, 1.18, { fill: C.card, border: C.border, topBarColor: k.col });
      s.addText(k.num, {
        x: kx + 0.1,
        y: 4.56,
        w: 1.52,
        h: 0.42,
        fontFace: FONT_HEAD,
        fontSize: 19,
        bold: true,
        color: k.col,
        margin: 0,
      });
      s.addText(k.label, {
        x: kx + 0.1,
        y: 5.02,
        w: 1.52,
        h: 0.22,
        fontFace: FONT_MONO,
        fontSize: 7.4,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(k.sub, {
        x: kx + 0.1,
        y: 5.26,
        w: 1.52,
        h: 0.22,
        fontFace: FONT_BODY,
        fontSize: 7.8,
        color: C.muted,
        margin: 0,
      });
    });

    // Metadata strip
    addCard(s, MARGIN_X, 5.88, 7.28, 0.92, { fill: C.cardDeep, border: C.border });
    s.addText(
      [
        { text: 'BUILD: ', options: { fontFace: FONT_MONO, fontSize: 8.2, bold: true, color: C.cyan } },
        { text: 'React 19 · TypeScript · Vite 8 · Express Proxy (Port 3000) · Three.js · pptxgenjs\n', options: { fontFace: FONT_BODY, fontSize: 8.8, color: C.body, breakLine: true } },
        { text: 'APIs:  ', options: { fontFace: FONT_MONO, fontSize: 8.2, bold: true, color: C.emerald } },
        { text: '@google/genai (gemini-4-hydrogen) · googleSearch · MediaWiki · CrossRef · OpenAlex · arXiv · Web Speech\n', options: { fontFace: FONT_BODY, fontSize: 8.8, color: C.body, breakLine: true } },
        { text: 'DECK:  ', options: { fontFace: FONT_MONO, fontSize: 8.2, bold: true, color: C.amber } },
        { text: '15-Slide 16:9 Evaluation Presentation  ·  Exported Live via /api/project-ppt  ·  aditya42rane@gmail.com', options: { fontFace: FONT_BODY, fontSize: 8.6, color: C.muted } },
      ],
      { x: MARGIN_X + 0.16, y: 5.96, w: 6.96, h: 0.78, valign: 'middle', lineSpacingMultiple: 1.24, margin: 0 },
    );

    // Right column: 5-Layer Obsidian System Stack visual
    const rx = 8.15;
    const rw = 4.63;
    addCard(s, rx, 0.55, rw, 6.25, { fill: C.card, border: C.borderCyan, topBarColor: C.cyan });
    s.addText('SYSTEM ARCHITECTURE FLOW', {
      x: rx + 0.2,
      y: 0.72,
      w: rw - 0.4,
      h: 0.26,
      fontFace: FONT_MONO,
      fontSize: 8.8,
      bold: true,
      color: C.cyan,
      charSpacing: 1.2,
      margin: 0,
    });

    const stackNodes = [
      { n: '01', title: 'CAPTURE & INTERACTION', sub: 'Typed Claims · PDF/DOCX/URL · Voice Mic · ⌘K Palette', bar: C.cyan },
      { n: '02', title: '4-LAYER AI COMMAND STACK', sub: 'systemInstruction · Atomic Prompt · JSON Schema · Grounding', bar: C.cyan },
      { n: '03', title: '5-STAGE CLAIM VERIFIER', sub: 'Live Wikipedia · Google Search · 60-Fact Offline KB', bar: C.emerald },
      { n: '04', title: 'FORENSIC & CITATION AUDIT', sub: '8 Scanners · CrossRef/OpenAlex/arXiv · Auto-Fix Loop', bar: C.amber },
      { n: '05', title: 'INSTITUTIONAL DOSSIER', sub: '5-Axis Integrity Radar · Diff Inspector · .md/.json/.pptx', bar: C.emerald },
    ];
    stackNodes.forEach((nd, i) => {
      const ny = 1.12 + i * 1.1;
      addCard(s, rx + 0.22, ny, rw - 0.44, 0.86, { fill: C.cardAlt, border: C.border, topBarColor: nd.bar });
      addPill(s, rx + 0.34, ny + 0.22, 0.46, 0.38, nd.n, {
        bg: C.bg,
        border: nd.bar,
        color: nd.bar,
        fontSize: 8.5,
      });
      s.addText(nd.title, {
        x: rx + 0.92,
        y: ny + 0.14,
        w: rw - 1.25,
        h: 0.26,
        fontFace: FONT_MONO,
        fontSize: 8.8,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(nd.sub, {
        x: rx + 0.92,
        y: ny + 0.42,
        w: rw - 1.25,
        h: 0.34,
        fontFace: FONT_BODY,
        fontSize: 8.4,
        color: C.muted,
        margin: 0,
      });
      if (i < stackNodes.length - 1) {
        s.addText('↓', {
          x: rx + rw / 2 - 0.15,
          y: ny + 0.84,
          w: 0.3,
          h: 0.26,
          fontFace: FONT_MONO,
          fontSize: 10,
          bold: true,
          color: C.cyan,
          align: 'center',
          margin: 0,
        });
      }
    });

    // Cover footer
    s.addText('01 / 15', {
      x: SLIDE_W - MARGIN_X - 1.0,
      y: 7.06,
      w: 1.0,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 8.2,
      bold: true,
      color: C.cyan,
      align: 'right',
      margin: 0,
    });
    s.addNotes('Slide 1: Cover introducing VERITAS // OS, core metrics, technology stack, and 5-layer verification architecture.');
  }

  // =========================================================================
  // SLIDE 2: PROBLEM STATEMENT & CORE OBJECTIVES (CRITERION 1)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '01 · PROBLEM & DIFFERENTIATORS',
      'The Problem: Silent AI Hallucinations & Fabricated Citations',
      'Why fluent generative outputs require deterministic verification, forensic scanning, and registry-level citation checks.',
      2,
    );

    const colW = 5.95;
    // Left Card: Failure Modes
    addCard(s, MARGIN_X, 1.48, colW, 4.7, { fill: C.card, border: C.borderRed, topBarColor: C.red });
    addPill(s, MARGIN_X + 0.22, 1.68, 2.3, 0.28, 'PROBLEM STATEMENT', {
      bg: C.redSoft,
      border: C.borderRed,
      color: C.red,
    });
    s.addText('Where Unaudited AI Fails in Practice', {
      x: MARGIN_X + 0.22,
      y: 2.04,
      w: colW - 0.44,
      h: 0.34,
      fontFace: FONT_HEAD,
      fontSize: 14,
      bold: true,
      color: C.ink,
      margin: 0,
    });
    addBullets(
      s,
      MARGIN_X + 0.22,
      2.48,
      colW - 0.44,
      3.5,
      [
        { lead: 'AI-Fabricated Academic Citations:', text: 'LLMs invent plausible authors, journal volumes, and DOIs (e.g., doi:10.1038/s41746-024-99881-x) that return 404 across CrossRef and OpenAlex.' },
        { lead: 'Misquoted Real Papers:', text: 'Real citations (Vaswani et al., 2017) are paired with fabricated conclusions ("requires quantum photonic chips") absent from the source abstract.' },
        { lead: 'Hyper-Precise Fake Metrics & Absolutes:', text: 'Drafts embed invented uptime stats ("99.999999999%"), future dates presented as settled fact, and "100% immune" security myths.' },
        { lead: 'Subtle Entity & Superlative Traps:', text: 'Swapping lead subjects ("Oxygen is the most abundant gas" vs. Nitrogen 78%) or bit-width siblings (SHA-256 vs. SHA-512 64-bit words).' },
        { lead: 'Fragmented Manual Fact-Checking:', text: 'Users juggle separate tabs for Wikipedia, DOI lookup, prompt rewriting, and audit documentation without repeatable trust scores.' },
      ],
      9.4,
    );

    // Right Card: Veritas Solution & Objectives
    const rx = MARGIN_X + colW + 0.33;
    addCard(s, rx, 1.48, colW, 4.7, { fill: C.card, border: C.borderGreen, topBarColor: C.emerald });
    addPill(s, rx + 0.22, 1.68, 2.45, 0.28, 'VERITAS // OS SOLUTION', {
      bg: C.emeraldSoft,
      border: C.borderGreen,
      color: C.emerald,
    });
    s.addText('Verification-First Engineering Objectives', {
      x: rx + 0.22,
      y: 2.04,
      w: colW - 0.44,
      h: 0.34,
      fontFace: FONT_HEAD,
      fontSize: 14,
      bold: true,
      color: C.ink,
      margin: 0,
    });
    addBullets(
      s,
      rx + 0.22,
      2.48,
      colW - 0.44,
      3.5,
      [
        { lead: 'Unified 8-Module Observatory:', text: 'Consolidates claim verification, URL/PDF citation checking, AI fact generation, 3D flashcards, passage auditing, quizzes, and reporting.' },
        { lead: 'Zero Model Weight Retraining:', text: 'Governs Gemini strictly via systemInstruction contracts, JSON responseSchemas, Google Search grounding, and deterministic verification.' },
        { lead: 'Closed-Loop Audit & Auto-Fix:', text: 'Detects 8 forensic risk patterns, rewrites flawed passages using grounded evidence, and automatically re-audits before/after scores.' },
        { lead: 'Zero-Failure Client Resilience:', text: 'Gracefully falls back to public CrossRef/OpenAlex/arXiv/Wikipedia APIs, a 60-fact KB, and local synthesis if backend endpoints return 404.' },
        { lead: 'Institutional Explainability:', text: 'Outputs 0–100 Epistemic Integrity Scores, 5-axis Radar telemetry, Calibration Rigor floors (70/85/95%), and Claim-vs-Source diffs.' },
      ],
      9.4,
    );

    addBanner(
      s,
      6.32,
      'CORE EPISTEMIC RULE:',
      'Probabilistic AI fluency is never treated as proof—every claim, citation, and rewrite is cross-checked against live registries or deterministic rules.',
      'cyan',
    );
    s.addNotes('Slide 2: Problem framing (hallucinations, fake DOIs, misquotes) vs. VERITAS // OS verification-first objectives.');
  }

  // =========================================================================
  // SLIDE 3: 8 LIVE MODULES & UNIQUE DIFFERENTIATORS (CRITERION 1)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '01 · PROBLEM & DIFFERENTIATORS',
      '8 Integrated Modules & Unique Platform Differentiators',
      'Every sector shares a unified evidence bus, offline/client fallback resilience, Voice Mic dictation, and ⌘K navigation.',
      3,
    );

    const modules = [
      { route: '#home', title: 'Spatial Observatory', desc: 'Interactive 3D intelligence core, radial hero scrim, instant claim bar, and 3 clickable sample-claim chips.', bar: C.cyan },
      { route: '#verify', title: 'Claim Verifier', desc: '5-stage deterministic verifier with Live Wikipedia + Google Search grounding, 60-fact KB, and Fact Vault pinning.', bar: C.emerald },
      { route: '#paper-verifier', title: 'URL & PDF Paper Verifier', desc: 'Audits URLs, PDFs, DOCX & essays against CrossRef, OpenAlex, arXiv & Wikipedia to catch AI-fabricated DOIs.', bar: C.red },
      { route: '#studio', title: 'AI Fact Studio', desc: 'Generates schema-locked topic briefings & verifiable claims via Gemini, cross-checked against Wikipedia.', bar: C.cyan },
      { route: '#flashcards', title: '3D Neural Decks', desc: 'Interactive 3D flip flashcards with Box 1–5 Leitner spaced repetition, voice drills, and mastery sparklines.', bar: C.emerald },
      { route: '#audit', title: 'AI Hallucination Audit', desc: '8 forensic scanners, Cyber/Space stress samples, closed-loop Auto-Fix, Compare A vs B, and Prompt Enhancer.', bar: C.amber },
      { route: '#quiz', title: 'Quiz Studio & IQ Arcade', desc: '5-step Wikipedia quiz generator, PDF/Image worksheet quiz extractor, plus 12 story-driven IQ & vocab games.', bar: C.cyan },
      { route: '#report', title: 'Verification Dossier', desc: 'Epistemic Integrity Score (0–100), 5-Axis Radar, Rigor toggle, Slide-Over Diff Inspector & MD/JSON/PDF/PPTX.', bar: C.emerald },
    ];

    const cardW = 2.91;
    const cardH = 1.98;
    const gapX = 0.197;
    const gapY = 0.2;

    modules.forEach((m, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const x = MARGIN_X + col * (cardW + gapX);
      const y = 1.48 + row * (cardH + gapY);

      addCard(s, x, y, cardW, cardH, { fill: C.card, border: C.border, topBarColor: m.bar });
      addPill(s, x + 0.16, y + 0.18, 1.48, 0.24, m.route, {
        bg: C.bg,
        border: m.bar,
        color: m.bar,
        fontSize: 7.4,
      });
      s.addText(m.title, {
        x: x + 0.16,
        y: y + 0.52,
        w: cardW - 0.32,
        h: 0.3,
        fontFace: FONT_HEAD,
        fontSize: 11.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(m.desc, {
        x: x + 0.16,
        y: y + 0.86,
        w: cardW - 0.32,
        h: 1.0,
        fontFace: FONT_BODY,
        fontSize: 8.6,
        color: C.body,
        lineSpacingMultiple: 1.24,
        margin: 0,
      });
    });

    // Bottom 3 Differentiator Cards
    const diffs = [
      { tag: 'CLIENT-SIDE FALLBACKS', body: 'Direct CrossRef, OpenAlex, arXiv & Wikipedia queries + 60-fact KB + Local Executive Synthesis keep every module operational even if /api/* returns 404.', col: C.emerald },
      { tag: 'VOICE MIC (WEB SPEECH)', body: 'Hands-free SpeechRecognition microphone dictation wired across #verify, #audit, #studio, and #flashcards with live listening indicator.', col: C.cyan },
      { tag: '⌘K PALETTE & DUAL THEME', body: 'Press / or Ctrl/⌘+K from anywhere to jump sectors, trigger example claims, or toggle Obsidian Dark / High-Contrast Light themes.', col: C.amber },
    ];
    const dw = 3.94;
    diffs.forEach((d, i) => {
      const dx = MARGIN_X + i * (dw + 0.205);
      addCard(s, dx, 5.84, dw, 1.04, { fill: C.cardDeep, border: C.border, topBarColor: d.col });
      s.addText(d.tag, {
        x: dx + 0.16,
        y: 5.94,
        w: dw - 0.32,
        h: 0.22,
        fontFace: FONT_MONO,
        fontSize: 7.8,
        bold: true,
        color: d.col,
        margin: 0,
      });
      s.addText(d.body, {
        x: dx + 0.16,
        y: 6.18,
        w: dw - 0.32,
        h: 0.64,
        fontFace: FONT_BODY,
        fontSize: 8.1,
        color: C.body,
        lineSpacingMultiple: 1.2,
        margin: 0,
      });
    });

    s.addNotes('Slide 3: Complete overview of all 8 VERITAS // OS modules plus client-side fallbacks, Voice Mic, and ⌘K Command Palette.');
  }

  // =========================================================================
  // SLIDE 4: 3-TIER ARCHITECTURE (SPA + EXPRESS PROXY + AI/KNOWLEDGE) (CRITERION 2)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '02 · WORKING PROTOTYPE & APIS',
      '3-Tier System Architecture: SPA + Express Proxy + AI/Knowledge Stack',
      'Clean separation of concerns keeps GEMINI_API_KEY server-only while maintaining zero-downtime client fallbacks.',
      4,
    );

    const tierW = 3.82;
    const tierGap = 0.385;
    const tiers = [
      {
        pill: 'TIER 1 · BROWSER SPA',
        title: 'Spatial Client & Deterministic Core',
        color: C.cyan,
        border: C.borderCyan,
        items: [
          { lead: 'UI & 3D Shell:', text: 'React 19 + TypeScript + Vite 8 + Three.js spatial core + Framer Motion Orbital Dock + Recharts.' },
          { lead: 'Deterministic Engines:', text: '5-Stage Claim Verifier, 8 Forensic Hallucination Scanners, 0–100 Prompt Quality Meter, 60-Fact KB.' },
          { lead: 'Client Fallback Verifier:', text: 'Direct browser CrossRef, OpenAlex, arXiv & MediaWiki queries whenever /api/verify/paper is unavailable.' },
          { lead: 'Capture & Persistence:', text: 'Web Speech API Mic, LocalStorage state bus, SVG charts, and instant .md / .json / Print PDF exports.' },
        ],
      },
      {
        pill: 'TIER 2 · EXPRESS PROXY (PORT 3000)',
        title: 'Secure Server API Gateway',
        color: C.amber,
        border: C.borderAmber,
        items: [
          { lead: 'Credential Isolation:', text: 'GEMINI_API_KEY stored strictly in server process.env; zero keys exposed in client bundles or LocalStorage.' },
          { lead: 'AI Endpoints:', text: '/api/ai/generate-facts, /api/ai/automate (extract, rewrite, flashcards, summary), /api/verify/paper.' },
          { lead: 'Grounding & Caching:', text: '/api/wiki-verify-lookup & /api/search-wikipedia with 15-min TTL cache, rate guards, and retry/backoff.' },
          { lead: 'Document Synthesis:', text: '/api/project-ppt generates this 15-slide widescreen deck via pptxgenjs with safe headers & no-store.' },
        ],
      },
      {
        pill: 'TIER 3 · AI & KNOWLEDGE APIS',
        title: 'External Intelligence & Registries',
        color: C.emerald,
        border: C.borderGreen,
        items: [
          { lead: 'Gemini AI (@google/genai):', text: 'gemini-4-hydrogen with responseMimeType: "application/json" & strict Type.OBJECT responseSchema.' },
          { lead: 'Google Search Grounding:', text: 'Live web groundingChunks retrieve authoritative Wikipedia & technical reference URLs.' },
          { lead: 'Scholarly Registries:', text: 'CrossRef Works API (DOI lookup), OpenAlex Works API (abstracts + citations), arXiv Export API.' },
          { lead: 'Encyclopedic API:', text: 'MediaWiki Search + REST Summary API for live sentence-level corroboration across all modules.' },
        ],
      },
    ];

    tiers.forEach((t, idx) => {
      const tx = MARGIN_X + idx * (tierW + tierGap);
      addCard(s, tx, 1.48, tierW, 4.65, { fill: C.card, border: t.border, topBarColor: t.color });
      addPill(s, tx + 0.18, 1.66, tierW - 0.36, 0.28, t.pill, {
        bg: C.bg,
        border: t.color,
        color: t.color,
        fontSize: 7.8,
      });
      s.addText(t.title, {
        x: tx + 0.18,
        y: 2.04,
        w: tierW - 0.36,
        h: 0.34,
        fontFace: FONT_HEAD,
        fontSize: 13,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      addBullets(s, tx + 0.18, 2.48, tierW - 0.36, 3.5, t.items, 9.0);

      if (idx < 2) {
        s.addText('⇄', {
          x: tx + tierW + 0.04,
          y: 3.55,
          w: tierGap - 0.08,
          h: 0.4,
          fontFace: FONT_MONO,
          fontSize: 18,
          bold: true,
          color: C.cyan,
          align: 'center',
          valign: 'middle',
          margin: 0,
        });
      }
    });

    addBanner(
      s,
      6.32,
      'DEPLOYMENT & RUNTIME:',
      'Single Express + Vite dev/prod server on Port 3000 (tsx server.ts / npm run build) with graceful degradation across offline and quota-limited environments.',
      'emerald',
    );
    s.addNotes('Slide 4: 3-tier system architecture illustrating SPA client, Express API proxy, and external Gemini/Knowledge APIs.');
  }

  // =========================================================================
  // SLIDE 5: COMPLETE API, GROUNDING & EXPORT MATRIX (CRITERION 2)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '02 · WORKING PROTOTYPE & APIS',
      'Live API Surface, Grounding Connectors & Export Stack',
      'Concrete mapping of every server endpoint, external registry, browser API, and client-side fallback path.',
      5,
    );

    const headers = ['API / LAYER', 'ENDPOINT OR SDK', 'PRIMARY ROLE IN VERITAS // OS', 'FALLBACK / SAFEGUARD'];
    const rows = [
      ['Gemini AI SDK', '@google/genai (gemini-4-hydrogen)', 'Fact generation, atomic claim split, auto-rewrite, flashcards & PDF/image quiz extraction via JSON schema.', 'Server-only key; deterministic local fallback'],
      ['Google Grounding', '/api/search-wikipedia (googleSearch)', 'Discovers authoritative English Wikipedia leads & groundingChunks for ambiguous or new claims.', '15-min TTL cache + MediaWiki direct search'],
      ['MediaWiki API', '/api/wiki-verify-lookup + REST API', 'Batch query expansion & live encyclopedic extracts powering 5-stage claim verification & quizzes.', '60-fact curated offline Knowledge Base'],
      ['Paper Registries', '/api/verify/paper + CrossRef/OpenAlex/arXiv', 'Verifies DOIs, arXiv IDs, titles, authors & abstracts to detect AI-fabricated or misquoted citations.', 'Client-side CORS fallback on 404/offline'],
      ['Automation Bus', '/api/ai/automate (4 task modes)', 'Powers auto-extract-claims, auto-rewrite, auto-flashcards, and auto-report-summary workflows.', 'Local regex splitter + Local Synthesis brief'],
      ['Web Speech API', 'window.SpeechRecognition (Client)', 'Hands-free voice dictation into Verify, AI Audit, Fact Studio, and Flashcards search fields.', 'Graceful feature check + typed fallback'],
      ['State & Exports', 'LocalStorage + /api/project-ppt', 'Persists history, audits, Fact Vault, Leitner SRS & exports .md, .json, Print/PDF, and 15-slide .pptx.', 'Sanitized filenames + Blob download (no popups)'],
    ];

    const tableRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [
      headers.map((h) => ({
        text: h,
        options: {
          fontFace: FONT_MONO,
          fontSize: 8.2,
          bold: true,
          color: C.cyan,
          fill: { color: C.cardDeep },
          align: 'left',
          valign: 'middle',
        },
      })),
      ...rows.map((r, i) =>
        r.map((cell, ci) => ({
          text: cell,
          options: {
            fontFace: ci === 0 ? FONT_HEAD : ci === 1 ? FONT_MONO : FONT_BODY,
            fontSize: ci === 1 ? 8.0 : 8.5,
            bold: ci === 0,
            color: ci === 0 ? C.ink : ci === 1 ? C.cyan : ci === 3 ? C.emerald : C.body,
            fill: { color: i % 2 === 0 ? C.card : C.cardAlt },
            valign: 'middle',
          },
        })),
      ),
    ];

    s.addTable(tableRows, {
      x: MARGIN_X,
      y: 1.48,
      w: CONTENT_W,
      colW: [1.75, 2.95, 4.78, 2.75],
      rowH: [0.38, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63, 0.63],
      border: { type: 'solid', pt: 0.6, color: C.border },
      margin: [0.06, 0.1, 0.06, 0.1],
      autoPage: false,
    });

    addBanner(
      s,
      6.32,
      'API HONESTY CONTRACT:',
      'Every claim card and dossier badge transparently labels Live Wikipedia, Grounded Search, Scholarly Registry, or Offline Reference provenance.',
      'cyan',
    );
    s.addNotes('Slide 5: Complete matrix of Gemini SDK, Google Search grounding, MediaWiki, CrossRef/OpenAlex/arXiv, Web Speech API, and exports.');
  }

  // =========================================================================
  // SLIDE 6: 4-LAYER AI COMMAND STACK & PROMPT ENHANCER (CRITERION 3)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '03 · PROMPT ENGINEERING & WORKFLOW',
      '4-Layer AI Command Stack & Prompt Engineering Workbench',
      'Deterministic command layers govern Gemini without weight retraining, paired with 5 strategies + 5 guardrails.',
      6,
    );

    // Left Half: 4-Layer AI Command Stack
    const lw = 5.95;
    addCard(s, MARGIN_X, 1.48, lw, 4.7, { fill: C.card, border: C.borderCyan, topBarColor: C.cyan });
    s.addText('4-LAYER AI COMMAND STACK', {
      x: MARGIN_X + 0.2,
      y: 1.66,
      w: lw - 0.4,
      h: 0.26,
      fontFace: FONT_MONO,
      fontSize: 8.6,
      bold: true,
      color: C.cyan,
      charSpacing: 1.0,
      margin: 0,
    });

    const layers = [
      { code: 'L1', name: 'systemInstruction Persona Lock', detail: 'Enforces factual researcher role; forbids invented statistics, phantom citations, and speculative prose.', col: C.cyan },
      { code: 'L2', name: 'Atomic Task Prompt Contract', detail: 'Decomposes input into single declarative claims with concrete metrics, dates, and exact Wikipedia title hints.', col: C.cyan },
      { code: 'L3', name: 'Strict JSON responseSchema', detail: 'Locks responseMimeType: "application/json" + Type.OBJECT fields (claim, keyMetric, wikiSearchTerm, changeNotes).', col: C.amber },
      { code: 'L4', name: 'Grounding & Deterministic Scanners', detail: 'Validates every AI response against googleSearch groundingChunks, Wikipedia extracts, and 8 forensic scanners.', col: C.emerald },
    ];
    layers.forEach((l, i) => {
      const ly = 2.02 + i * 1.0;
      addCard(s, MARGIN_X + 0.2, ly, lw - 0.4, 0.86, { fill: C.cardAlt, border: C.border, topBarColor: l.col });
      addPill(s, MARGIN_X + 0.32, ly + 0.22, 0.48, 0.38, l.code, { bg: C.bg, border: l.col, color: l.col, fontSize: 8.5 });
      s.addText(l.name, {
        x: MARGIN_X + 0.92,
        y: ly + 0.12,
        w: lw - 1.25,
        h: 0.25,
        fontFace: FONT_HEAD,
        fontSize: 10.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(l.detail, {
        x: MARGIN_X + 0.92,
        y: ly + 0.39,
        w: lw - 1.25,
        h: 0.4,
        fontFace: FONT_BODY,
        fontSize: 8.4,
        color: C.body,
        lineSpacingMultiple: 1.18,
        margin: 0,
      });
    });

    // Right Half: 5 Prompt Strategies + 5 Guardrails + Quality Meter
    const rx = MARGIN_X + lw + 0.33;
    const rw = 5.95;
    addCard(s, rx, 1.48, rw, 4.7, { fill: C.card, border: C.borderGreen, topBarColor: C.emerald });
    s.addText('PROMPT ENHANCER · 5 STRATEGIES + 5 GUARDRAILS', {
      x: rx + 0.2,
      y: 1.66,
      w: rw - 0.4,
      h: 0.26,
      fontFace: FONT_MONO,
      fontSize: 8.6,
      bold: true,
      color: C.emerald,
      charSpacing: 0.8,
      margin: 0,
    });

    const strategies = [
      '1. Zero-Shot Strict — Bans fake stats & unverified absolutes',
      '2. Role & Expert Framing — Locks domain authority persona',
      '3. Few-Shot Schema — Canonical claim + keyMetric examples',
      '4. Chain-of-Verification — Draft → Check → Correct loop',
      '5. Contextual Rubric — Enforces structured JSON output',
    ];
    s.addText('FIVE PROMPT STRATEGIES', {
      x: rx + 0.2,
      y: 2.0,
      w: rw - 0.4,
      h: 0.2,
      fontFace: FONT_MONO,
      fontSize: 7.8,
      bold: true,
      color: C.cyan,
      margin: 0,
    });
    addBullets(s, rx + 0.2, 2.24, rw - 0.4, 1.48, strategies.map((t) => ({ text: t })), 8.7);

    s.addText('FIVE TOGGLEABLE GUARDRAILS', {
      x: rx + 0.2,
      y: 3.76,
      w: rw - 0.4,
      h: 0.2,
      fontFace: FONT_MONO,
      fontSize: 7.8,
      bold: true,
      color: C.amber,
      margin: 0,
    });

    const guardrails = [
      'Cite Primary RFC/Sources',
      'Admit Uncertainty',
      'JSON Schema Lock',
      'Ban Invented Stats',
      'Step-by-Step Self-Verify',
    ];
    guardrails.forEach((g, i) => {
      const col = i < 3 ? i : i - 3;
      const row = i < 3 ? 0 : 1;
      const pw = i < 3 ? 1.78 : 2.68;
      const px = rx + 0.2 + col * (pw + 0.1);
      const py = 4.02 + row * 0.38;
      addPill(s, px, py, pw, 0.3, g, { bg: C.cardAlt, border: C.borderAmber, color: C.amber, fontSize: 7.4 });
    });

    // 0-100 Quality Meter Box
    addCard(s, rx + 0.2, 4.92, rw - 0.4, 1.08, { fill: C.cardDeep, border: C.borderGreen });
    s.addText('LIVE PROMPT QUALITY METER (0–100 SCORE)', {
      x: rx + 0.34,
      y: 5.02,
      w: rw - 0.68,
      h: 0.22,
      fontFace: FONT_MONO,
      fontSize: 7.8,
      bold: true,
      color: C.emerald,
      margin: 0,
    });
    // Raw bar vs Enhanced bar
    s.addText('Raw Prompt: 18/100', { x: rx + 0.34, y: 5.3, w: 1.7, h: 0.22, fontFace: FONT_MONO, fontSize: 8, color: C.red, margin: 0 });
    s.addShape('roundRect', { x: rx + 2.08, y: 5.33, w: 3.3, h: 0.14, rectRadius: 0.05, fill: { color: C.rule }, line: { color: C.rule, width: 0 } });
    s.addShape('roundRect', { x: rx + 2.08, y: 5.33, w: 0.6, h: 0.14, rectRadius: 0.05, fill: { color: C.red }, line: { color: C.red, width: 0 } });

    s.addText('Enhanced: 94/100', { x: rx + 0.34, y: 5.62, w: 1.7, h: 0.22, fontFace: FONT_MONO, fontSize: 8, bold: true, color: C.emerald, margin: 0 });
    s.addShape('roundRect', { x: rx + 2.08, y: 5.65, w: 3.3, h: 0.14, rectRadius: 0.05, fill: { color: C.rule }, line: { color: C.rule, width: 0 } });
    s.addShape('roundRect', { x: rx + 2.08, y: 5.65, w: 3.1, h: 0.14, rectRadius: 0.05, fill: { color: C.emerald }, line: { color: C.emerald, width: 0 } });

    addBanner(
      s,
      6.32,
      'HANDOFF WORKFLOW:',
      'Audited flaws from #audit feed directly into Prompt Enhancer so rewritten prompts explicitly eliminate every flagged hallucination vector.',
      'cyan',
    );
    s.addNotes('Slide 6: 4-Layer AI Command Stack paired with Prompt Enhancer 5 strategies, 5 guardrails, and 18->94/100 Quality Meter.');
  }

  // =========================================================================
  // SLIDE 7: 5-STAGE CLAIM VERIFICATION PIPELINE & 8-MODULE DATA BUS (CRITERION 3)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '03 · PROMPT ENGINEERING & WORKFLOW',
      '5-Stage Claim Verification Pipeline & 8-Module Data Bus',
      'Deterministic NLP parsing, live evidence alignment, and shared LocalStorage state connect every sector seamlessly.',
      7,
    );

    // Top section: 5-Stage Pipeline
    s.addText('5-STAGE DETERMINISTIC CLAIM VERIFICATION PIPELINE', {
      x: MARGIN_X,
      y: 1.44,
      w: CONTENT_W,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 8.6,
      bold: true,
      color: C.cyan,
      charSpacing: 1.0,
      margin: 0,
    });

    const stages = [
      { id: 'STAGE 1', title: 'Parse Anatomy', body: 'Extracts named entities, numbers, units, years, negations, comparatives, and superlative lead subjects.', col: C.cyan },
      { id: 'STAGE 2', title: 'Expand & Retrieve', body: 'Runs batch MediaWiki search + Google Search grounding leads + 60-fact offline Knowledge Base lookup.', col: C.cyan },
      { id: 'STAGE 3', title: 'Disambiguate', body: 'Filters sibling bit-widths (SHA-256 vs SHA-512), maps word stems, and isolates superlative subject clauses.', col: C.amber },
      { id: 'STAGE 4', title: 'Score & Compare', body: 'Computes semantic overlap, checks numeric/date conflicts, comparative polarity, and negation flips.', col: C.amber },
      { id: 'STAGE 5', title: 'Verdict & Proof', body: 'Assigns Corroborated, Partially Corroborated, Disputed, or Unverified + 0–100% confidence & source link.', col: C.emerald },
    ];
    const sw = 2.28;
    const sgap = 0.208;
    stages.forEach((st, i) => {
      const sx = MARGIN_X + i * (sw + sgap);
      addCard(s, sx, 1.76, sw, 2.22, { fill: C.card, border: C.border, topBarColor: st.col });
      addPill(s, sx + 0.14, 1.92, 0.92, 0.24, st.id, { bg: C.bg, border: st.col, color: st.col, fontSize: 7.2 });
      s.addText(st.title, {
        x: sx + 0.14,
        y: 2.26,
        w: sw - 0.28,
        h: 0.28,
        fontFace: FONT_HEAD,
        fontSize: 11.2,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(st.body, {
        x: sx + 0.14,
        y: 2.58,
        w: sw - 0.28,
        h: 1.28,
        fontFace: FONT_BODY,
        fontSize: 8.5,
        color: C.body,
        lineSpacingMultiple: 1.24,
        margin: 0,
      });
      if (i < 4) {
        s.addText('→', {
          x: sx + sw + 0.01,
          y: 2.66,
          w: sgap - 0.02,
          h: 0.32,
          fontFace: FONT_MONO,
          fontSize: 13,
          bold: true,
          color: C.cyan,
          align: 'center',
          margin: 0,
        });
      }
    });

    // Bottom section: 8-Module Data Bus
    addCard(s, MARGIN_X, 4.24, CONTENT_W, 2.58, { fill: C.card, border: C.borderCyan, topBarColor: C.emerald });
    s.addText('8-MODULE SHARED DATA BUS (LOCALSTORAGE + SPATIALSTORE TELEMETRY)', {
      x: MARGIN_X + 0.2,
      y: 4.4,
      w: CONTENT_W - 0.4,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 8.4,
      bold: true,
      color: C.emerald,
      charSpacing: 0.9,
      margin: 0,
    });

    const busCols = [
      {
        head: 'INGESTION SECTORS',
        col: C.cyan,
        lines: [
          '#home → Sample chips & claim handoff to #verify',
          '#verify → Writes state.history[] & state.pinned[]',
          '#paper-verifier → Citation/claim audits & handoffs',
        ],
      },
      {
        head: 'SYNTHESIS & LEARNING SECTORS',
        col: C.amber,
        lines: [
          '#audit → Writes state.audits[] & Enhancer feed',
          '#studio → Verified facts push to state.flashcards[]',
          '#flashcards & #quiz → Share state.leitner[] SRS boxes',
        ],
      },
      {
        head: 'INTELLIGENCE & TELEMETRY BUS',
        col: C.emerald,
        lines: [
          '#report → Aggregates state.history + state.audits',
          'spatialStore → Syncs 3D Core color (verified/refuted)',
          'Exports → .md, .json, Print/PDF & /api/project-ppt',
        ],
      },
    ];
    const bcw = 3.82;
    busCols.forEach((bc, i) => {
      const bx = MARGIN_X + 0.2 + i * (bcw + 0.185);
      addCard(s, bx, 4.74, bcw, 1.88, { fill: C.cardAlt, border: C.border, topBarColor: bc.col });
      s.addText(bc.head, {
        x: bx + 0.16,
        y: 4.86,
        w: bcw - 0.32,
        h: 0.22,
        fontFace: FONT_MONO,
        fontSize: 7.8,
        bold: true,
        color: bc.col,
        margin: 0,
      });
      addBullets(s, bx + 0.16, 5.14, bcw - 0.32, 1.38, bc.lines.map((t) => ({ text: t })), 8.5);
    });

    s.addNotes('Slide 7: 5-stage deterministic claim verification pipeline and the shared 8-module state/telemetry data bus.');
  }

  // =========================================================================
  // SLIDE 8: 8 FORENSIC SCANNERS, RIGOR CALIBRATION & 5-AXIS RADAR (CRITERION 4)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '04 · OUTPUT VALIDATION & TESTING',
      '8 Forensic Hallucination Scanners, Rigor Calibration & Integrity Radar',
      'Multi-signal deterministic auditing paired with institutional epistemic scoring in the #report dossier.',
      8,
    );

    // Left panel: 8 Forensic Scanners (2x4 grid)
    const lw = 6.9;
    addCard(s, MARGIN_X, 1.48, lw, 5.36, { fill: C.card, border: C.borderRed, topBarColor: C.red });
    s.addText('8 DETERMINISTIC FORENSIC HALLUCINATION SCANNERS (#audit)', {
      x: MARGIN_X + 0.2,
      y: 1.66,
      w: lw - 0.4,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 8.4,
      bold: true,
      color: C.red,
      margin: 0,
    });

    const scanners = [
      { code: 'INVENTED_STAT', sev: 'HIGH', desc: 'Flags hyper-precise unsourced decimals ("99.999999999%").' },
      { code: 'FUTURE_DATE_FACT', sev: 'HIGH', desc: 'Catches future years ("2027 study") cited as past fact.' },
      { code: 'SELF_CONTRADICTION', sev: 'HIGH', desc: 'Detects conflicting years/numbers across sentences.' },
      { code: 'ABSOLUTE_CLAIM', sev: 'WARN', desc: 'Flags "100% immune", "impossible to break", "never".' },
      { code: 'SUSPICIOUS_CITATION', sev: 'WARN', desc: 'Flags unlinked [n] brackets & phantom journal strings.' },
      { code: 'VAGUE_AUTHORITY', sev: 'WARN', desc: 'Flags "studies prove" & "experts confirm" without links.' },
      { code: 'UNVERIFIED_QUOTE', sev: 'WARN', desc: 'Catches orphan quotation marks with no primary source.' },
      { code: 'PRECISE_NUMBER', sev: 'WARN', desc: 'Highlights unanchored technical figures for review.' },
    ];
    scanners.forEach((sc, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = MARGIN_X + 0.2 + col * 3.32;
      const sy = 2.02 + row * 1.15;
      const isHigh = sc.sev === 'HIGH';
      addCard(s, sx, sy, 3.18, 1.02, {
        fill: C.cardAlt,
        border: isHigh ? C.borderRed : C.borderAmber,
      });
      addPill(s, sx + 0.12, sy + 0.12, 1.88, 0.24, sc.code, {
        bg: isHigh ? C.redSoft : C.amberSoft,
        border: isHigh ? C.borderRed : C.borderAmber,
        color: isHigh ? C.red : C.amber,
        fontSize: 7.0,
      });
      addPill(s, sx + 2.48, sy + 0.12, 0.58, 0.24, sc.sev, {
        bg: C.bg,
        border: isHigh ? C.red : C.amber,
        color: isHigh ? C.red : C.amber,
        fontSize: 6.8,
      });
      s.addText(sc.desc, {
        x: sx + 0.12,
        y: sy + 0.44,
        w: 2.94,
        h: 0.5,
        fontFace: FONT_BODY,
        fontSize: 8.3,
        color: C.body,
        lineSpacingMultiple: 1.18,
        margin: 0,
      });
    });

    // Right panel: Rigor Calibration + 5-Axis Radar
    const rx = MARGIN_X + lw + 0.28;
    const rw = CONTENT_W - lw - 0.28; // 5.05"

    // Top right: Calibration Rigor Toggle
    addCard(s, rx, 1.48, rw, 2.15, { fill: C.card, border: C.borderCyan, topBarColor: C.cyan });
    s.addText('CALIBRATION RIGOR FLOORS (#report)', {
      x: rx + 0.2,
      y: 1.66,
      w: rw - 0.4,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 8.2,
      bold: true,
      color: C.cyan,
      margin: 0,
    });
    const rigors = [
      { label: 'STANDARD 70%', desc: 'General research baseline floor', col: C.emerald },
      { label: 'PEER-REVIEW 85%', desc: 'Academic publication rigor floor', col: C.cyan },
      { label: 'FORENSIC 95%', desc: 'Mission-critical verification bar', col: C.amber },
    ];
    rigors.forEach((rg, i) => {
      const ry = 2.02 + i * 0.5;
      addPill(s, rx + 0.2, ry, 1.65, 0.34, rg.label, { bg: C.cardAlt, border: rg.col, color: rg.col, fontSize: 7.4 });
      s.addText(rg.desc, {
        x: rx + 1.98,
        y: ry + 0.04,
        w: rw - 2.18,
        h: 0.28,
        fontFace: FONT_BODY,
        fontSize: 8.6,
        color: C.body,
        valign: 'middle',
        margin: 0,
      });
    });

    // Bottom right: 5-Axis Integrity Radar + Slide-Over Inspector
    addCard(s, rx, 3.82, rw, 3.02, { fill: C.card, border: C.borderGreen, topBarColor: C.emerald });
    s.addText('5-AXIS EPISTEMIC INTEGRITY RADAR (0–100)', {
      x: rx + 0.2,
      y: 3.98,
      w: rw - 0.4,
      h: 0.24,
      fontFace: FONT_MONO,
      fontSize: 8.2,
      bold: true,
      color: C.emerald,
      margin: 0,
    });
    const axes = [
      { ax: 'Accuracy', formula: 'Corroboration vs. dispute ratio (weighted)' },
      { ax: 'Precision', formula: 'Mean confidence calibrated to active rigor floor' },
      { ax: 'Grounding', formula: 'Live Wikipedia / external provenance share' },
      { ax: 'Consistency', formula: '100 − cross-sentence contradiction & audit error rate' },
      { ax: 'Specificity', formula: 'Named-entity, numeric & citation density' },
    ];
    addBullets(
      s,
      rx + 0.2,
      4.3,
      rw - 0.4,
      1.8,
      axes.map((a) => ({ lead: `${a.ax}:`, text: a.formula })),
      8.5,
    );
    addCard(s, rx + 0.2, 6.14, rw - 0.4, 0.54, { fill: C.cyanSoft, border: C.borderCyan });
    s.addText('Slide-Over Inspector Drawer: Click any claim or audit row for live Claim vs. Source diff, delta-vs-floor, Copy Diff & Re-verify.', {
      x: rx + 0.32,
      y: 6.18,
      w: rw - 0.64,
      h: 0.46,
      fontFace: FONT_BODY,
      fontSize: 8.0,
      color: C.ink,
      valign: 'middle',
      margin: 0,
    });

    s.addNotes('Slide 8: All 8 forensic hallucination scanners, 70%/85%/95% Calibration Rigor floors, and the 5-Axis Epistemic Integrity Radar.');
  }

  // =========================================================================
  // SLIDE 9: E2E FEATURE VALIDATION TABLE — MODULES 1–4 (CRITERION 4)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '04 · OUTPUT VALIDATION & TESTING',
      'End-to-End Validation Results: Modules 1–4',
      'Verified benchmarks across #home, #verify (22-claim suite), #paper-verifier, and #studio.',
      9,
    );

    const headers = ['MODULE', 'TEST SCENARIO / INPUT', 'EXPECTED OUTCOME', 'MEASURED RESULT', 'STATUS'];
    const rows = [
      ['#home', 'Sample-claim chips, Voice Mic, ⌘K Palette & Dark/Light toggle', 'Instant handoff to #verify; crisp hero legibility on desktop & mobile', '3 sample chips active; radial scrim + mobile safe-area verified', 'PASS'],
      ['#verify (True)', '12 canonical true claims (Mount Everest, TLS 1.3 2018, SHA-256, Light > Sound)', 'Corroborated (Supported) with Wikipedia links & >=85% confidence', '12 / 12 Supported (SHA-256 92%, Light > Sound 95%, 0 false negatives)', 'PASS'],
      ['#verify (False)', '10 adversarial false claims (Oxygen most abundant, AES-256 64-bit, Einstein Web)', 'Disputed (Contradicted) with explicit factual correction rationale', '10 / 10 caught (Oxygen superlative trap & bit-width guards verified)', 'PASS'],
      ['#paper-verifier', 'URL, PDF/DOCX upload & 3-citation essay with /api/verify/paper 404 fallback', 'Live CrossRef, OpenAlex, arXiv & Wiki audit with zero HTTP 404 crash', '3/3 citations classified (1 Verified, 1 Misquoted, 1 Fake DOI caught)', 'PASS'],
      ['#studio', 'Topic generation ("Quantum Cryptography") via /api/ai/generate-facts', 'Schema-valid JSON facts + live Wikipedia cross-check + deck push', 'Typed JSON contract verified; 1-click export to #flashcards working', 'PASS'],
    ];

    const tableRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [
      headers.map((h, i) => ({
        text: h,
        options: {
          fontFace: FONT_MONO,
          fontSize: 8.2,
          bold: true,
          color: C.cyan,
          fill: { color: C.cardDeep },
          align: i === 4 ? 'center' : 'left',
          valign: 'middle',
        },
      })),
      ...rows.map((r, i) =>
        r.map((cell, ci) => ({
          text: cell,
          options: {
            fontFace: ci === 0 || ci === 4 ? FONT_MONO : FONT_BODY,
            fontSize: ci === 4 ? 8.2 : 8.5,
            bold: ci === 0 || ci === 4,
            color: ci === 0 ? C.cyan : ci === 4 ? C.emerald : ci === 3 ? C.ink : C.body,
            fill: { color: ci === 4 ? C.emeraldSoft : i % 2 === 0 ? C.card : C.cardAlt },
            align: ci === 4 ? 'center' : 'left',
            valign: 'middle',
          },
        })),
      ),
    ];

    s.addTable(tableRows, {
      x: MARGIN_X,
      y: 1.48,
      w: CONTENT_W,
      colW: [1.55, 3.25, 3.15, 3.38, 0.9],
      rowH: [0.4, 0.84, 0.88, 0.88, 0.86, 0.84],
      border: { type: 'solid', pt: 0.6, color: C.border },
      margin: [0.07, 0.1, 0.07, 0.1],
      autoPage: false,
    });

    addBanner(
      s,
      6.32,
      '22-CLAIM ACCURACY BENCHMARK:',
      '12 / 12 True Claims Corroborated + 10 / 10 Adversarial False Claims Flagged (100% pass rate with deterministic hardening).',
      'emerald',
    );
    s.addNotes('Slide 9: E2E feature validation table covering #home, #verify (22-claim suite), #paper-verifier, and #studio.');
  }

  // =========================================================================
  // SLIDE 10: E2E FEATURE VALIDATION TABLE — MODULES 5–8 (CRITERION 4)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '04 · OUTPUT VALIDATION & TESTING',
      'End-to-End Validation Results: Modules 5–8 & Audit Benchmarks',
      'Verified Trust Scores on Cyber Sample (50/100), Space Sample (48/100), Compare A vs B & Prompt Enhancer (18 → 94/100).',
      10,
    );

    // Top 4 Benchmark Metric Chips
    const stats = [
      { val: '50 / 100', lbl: 'CYBER SAMPLE TRUST', sub: 'Flags 99.999999999% + absolutes', col: C.red },
      { val: '48 / 100', lbl: 'SPACE SAMPLE TRUST', sub: 'Flags myths + phantom DOI', col: C.red },
      { val: '18 → 94', lbl: 'PROMPT ENHANCER', sub: '+76 pts w/ 5 guardrails', col: C.emerald },
      { val: 'A vs B', lbl: 'COMPARE 2 ANSWERS', sub: 'Dual trust score & diff', col: C.cyan },
    ];
    const stW = 2.91;
    stats.forEach((st, i) => {
      const sx = MARGIN_X + i * (stW + 0.197);
      addCard(s, sx, 1.46, stW, 0.96, { fill: C.card, border: C.border, topBarColor: st.col });
      s.addText(st.val, { x: sx + 0.14, y: 1.54, w: 1.35, h: 0.38, fontFace: FONT_HEAD, fontSize: 17, bold: true, color: st.col, margin: 0 });
      s.addText(st.lbl, { x: sx + 0.14, y: 1.94, w: stW - 0.28, h: 0.2, fontFace: FONT_MONO, fontSize: 7.4, bold: true, color: C.ink, margin: 0 });
      s.addText(st.sub, { x: sx + 0.14, y: 2.15, w: stW - 0.28, h: 0.2, fontFace: FONT_BODY, fontSize: 7.6, color: C.muted, margin: 0 });
    });

    const headers = ['MODULE / TOOL', 'TEST CASE', 'MEASURED BENCHMARK & VERIFICATION', 'STATUS'];
    const rows = [
      ['#audit · Cyber Sample', '1-click Cyber Sample flawed AI draft', 'Trust 50/100; flags INVENTED_STAT + ABSOLUTE_CLAIM; Auto-Fix strips errors & raises Trust on re-audit.', 'PASS'],
      ['#audit · Space Sample', '1-click Space Sample astronomy myths', 'Trust 48/100; catches fake whitepaper DOI & myths; closed-loop rewrite + re-audit diff verified.', 'PASS'],
      ['#audit · Compare A vs B', 'Side-by-side comparison of 2 AI drafts', 'Scores Response A & B independently, highlights lowest-trust side, stores dual sentence diffs in #report.', 'PASS'],
      ['#audit · Prompt Enhancer', 'Raw weak prompt upgraded with 5 guardrails', 'Live Quality Meter jumps 18/100 → 94/100; injects role framing, source citations & uncertainty rules.', 'PASS'],
      ['#flashcards & #quiz', '3D Leitner SRS + PDF/Image Quiz + Arcade', 'Box 1–5 scheduling, sparklines, PDF/image worksheet extraction & 12 IQ/Vocab story games pass QA.', 'PASS'],
      ['#report · Dossier', 'Integrity Score, Radar, Inspector & Exports', 'Auto-syncs Local Synthesis brief; Slide-Over Diff Drawer above dock; .md, .json, PDF & .pptx verified.', 'PASS'],
    ];

    const tableRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [
      headers.map((h, i) => ({
        text: h,
        options: {
          fontFace: FONT_MONO,
          fontSize: 8.1,
          bold: true,
          color: C.cyan,
          fill: { color: C.cardDeep },
          align: i === 3 ? 'center' : 'left',
          valign: 'middle',
        },
      })),
      ...rows.map((r, i) =>
        r.map((cell, ci) => ({
          text: cell,
          options: {
            fontFace: ci === 0 || ci === 3 ? FONT_MONO : FONT_BODY,
            fontSize: ci === 3 ? 8.1 : 8.4,
            bold: ci === 0 || ci === 3,
            color: ci === 0 ? C.cyan : ci === 3 ? C.emerald : ci === 2 ? C.ink : C.body,
            fill: { color: ci === 3 ? C.emeraldSoft : i % 2 === 0 ? C.card : C.cardAlt },
            align: ci === 3 ? 'center' : 'left',
            valign: 'middle',
          },
        })),
      ),
    ];

    s.addTable(tableRows, {
      x: MARGIN_X,
      y: 2.58,
      w: CONTENT_W,
      colW: [2.15, 2.75, 6.43, 0.9],
      rowH: [0.36, 0.65, 0.65, 0.65, 0.65, 0.65, 0.65],
      border: { type: 'solid', pt: 0.6, color: C.border },
      margin: [0.06, 0.1, 0.06, 0.1],
      autoPage: false,
    });

    s.addNotes('Slide 10: E2E feature validation results for Cyber Sample (50/100), Space Sample (48/100), Compare A vs B, Prompt Enhancer (18->94/100), Flashcards, Quiz, and Report.');
  }

  // =========================================================================
  // SLIDE 11: ADVERSARIAL CITATION TEST (#paper-verifier) (CRITERION 4)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '04 · OUTPUT VALIDATION & TESTING',
      'Adversarial Citation Test: Catching AI-Fabricated & Misquoted Papers',
      'Live stress benchmark in #paper-verifier auditing a mixed 3-citation essay against CrossRef, OpenAlex, arXiv & Wikipedia.',
      11,
    );

    const cases = [
      {
        id: 'C1 · MISQUOTED REAL PAPER',
        badge: 'MISMATCH / MISQUOTED',
        col: C.amber,
        bg: C.amberSoft,
        border: C.borderAmber,
        citation: 'Vaswani, A., Shazeer, N., et al. (2017). Attention Is All You Need. arXiv:1706.03762.',
        claim: 'Essay claims: "Transformers introduced self-attention… However, the authors also concluded Transformers require quantum photonic chips."',
        finding: 'Registry Match: Confirmed REAL in arXiv & OpenAlex (100k+ citations).\nAlignment Catch: "quantum photonic chips" is completely absent from the real paper abstract → flagged Mismatched / Contradicts Cited Paper.',
      },
      {
        id: 'C2 · AI-FABRICATED CITATION',
        badge: 'NOT FOUND · FABRICATION',
        col: C.red,
        bg: C.redSoft,
        border: C.borderRed,
        citation: 'Vance, M., & Rostova, E. (2024). Autonomous Quantum-Neural Diagnostics in 40,000 Rural Clinics. Nature Digital Medicine. doi:10.1038/s41746-024-99881-x',
        claim: 'Essay claims: "Autonomous diagnostic agents achieved 99.8% clinical accuracy across 40,000 rural hospitals without physician oversight."',
        finding: 'Registry Match: DOI returns HTTP 404 in CrossRef & OpenAlex; zero title/author match in scholarly indices.\nAlignment Catch: Linked factual claim automatically flagged Contradicted (92%).',
      },
      {
        id: 'C3 · LEGITIMATE PRIMARY SOURCE',
        badge: 'VERIFIED REAL',
        col: C.emerald,
        bg: C.emeraldSoft,
        border: C.borderGreen,
        citation: 'Fleming, A. (1929). On the Antibacterial Action of Cultures of a Penicillium. British Journal of Experimental Pathology, 10(3), 226–236.',
        claim: 'Essay claims: "Alexander Fleming’s 1929 report on the antibacterial action of Penicillium cultures laid the foundation for antibiotic therapy."',
        finding: 'Registry Match: Confirmed REAL in CrossRef & OpenAlex with matching author, journal, and 1929 date.\nAlignment Catch: In-text attribution aligns cleanly with matched record & Wikipedia.',
      },
    ];

    const cw = 3.92;
    cases.forEach((cs, i) => {
      const cx = MARGIN_X + i * (cw + 0.236);
      addCard(s, cx, 1.48, cw, 4.7, { fill: C.card, border: cs.border, topBarColor: cs.col });
      s.addText(cs.id, {
        x: cx + 0.18,
        y: 1.66,
        w: cw - 0.36,
        h: 0.22,
        fontFace: FONT_MONO,
        fontSize: 7.8,
        bold: true,
        color: cs.col,
        margin: 0,
      });
      addPill(s, cx + 0.18, 1.94, cw - 0.36, 0.3, cs.badge, {
        bg: cs.bg,
        border: cs.border,
        color: cs.col,
        fontSize: 7.8,
      });

      s.addText('CITED REFERENCE', {
        x: cx + 0.18,
        y: 2.38,
        w: cw - 0.36,
        h: 0.18,
        fontFace: FONT_MONO,
        fontSize: 7.0,
        bold: true,
        color: C.subtle,
        margin: 0,
      });
      s.addText(cs.citation, {
        x: cx + 0.18,
        y: 2.58,
        w: cw - 0.36,
        h: 0.92,
        fontFace: FONT_BODY,
        fontSize: 8.3,
        bold: true,
        color: C.ink,
        lineSpacingMultiple: 1.2,
        margin: 0,
      });

      s.addText('IN-TEXT CLAIM ATTRIBUTION', {
        x: cx + 0.18,
        y: 3.56,
        w: cw - 0.36,
        h: 0.18,
        fontFace: FONT_MONO,
        fontSize: 7.0,
        bold: true,
        color: C.subtle,
        margin: 0,
      });
      s.addText(cs.claim, {
        x: cx + 0.18,
        y: 3.76,
        w: cw - 0.36,
        h: 0.92,
        fontFace: FONT_BODY,
        fontSize: 8.2,
        color: C.muted,
        lineSpacingMultiple: 1.2,
        margin: 0,
      });

      addCard(s, cx + 0.16, 4.74, cw - 0.32, 1.28, { fill: C.cardDeep, border: cs.border });
      s.addText(cs.finding, {
        x: cx + 0.26,
        y: 4.82,
        w: cw - 0.52,
        h: 1.12,
        fontFace: FONT_BODY,
        fontSize: 8.1,
        color: C.body,
        lineSpacingMultiple: 1.22,
        margin: 0,
      });
    });

    addBanner(
      s,
      6.32,
      'ADVERSARIAL TEST OUTCOME:',
      '3 / 3 adversarial citations accurately classified (1 Verified Real · 1 Misquoted · 1 Fabricated DOI) in both server and client-fallback modes.',
      'emerald',
    );
    s.addNotes('Slide 11: Deep dive into the #paper-verifier adversarial citation stress test catching fake DOIs and misquoted real papers.');
  }

  // =========================================================================
  // SLIDE 12: 4 CLOSED-LOOP AUTOMATION PIPELINES (CRITERION 5)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '05 · AUTOMATION, LIVE DEMO & ROADMAP',
      'Four Closed-Loop Workflow Automation Pipelines',
      'Every automated AI action feeds back into deterministic verification, re-scoring, or active-recall retention.',
      12,
    );

    const pipes = [
      {
        num: 'PIPELINE 01',
        title: 'Voice Mic → Atomic Verify → Fact Vault',
        steps: 'Web Speech Mic → auto-extract-claims → Batch Wikipedia/KB 5-Stage Check → Verdict Badges → Pin Exhibit',
        impact: 'Eliminates manual claim splitting; turns spoken or pasted paragraphs into individually cited verdicts in seconds.',
        col: C.cyan,
      },
      {
        num: 'PIPELINE 02',
        title: 'Hallucination Audit → Auto-Fix → Re-Audit',
        steps: '8-Scanner Passage Audit (Cyber 50 / Space 48) → auto-rewrite → Strip Fake Stats/DOIs → Automatic Re-Audit Diff',
        impact: 'Closes the verification loop: proves the rewritten text actually improves Trust Score instead of introducing new errors.',
        col: C.emerald,
      },
      {
        num: 'PIPELINE 03',
        title: 'Fact Studio → Wikipedia Check → 3D Flashcards',
        steps: 'Gemini JSON Fact Generation → Live Wikipedia Cross-Check → 1-Click Deck Push → 3D Flip + Leitner Box 1–5',
        impact: 'Transforms verified research facts directly into spaced-repetition memory decks without copy-pasting.',
        col: C.amber,
      },
      {
        num: 'PIPELINE 04',
        title: 'Live Dossier Synthesis & Multi-Format Export',
        steps: 'Claims + Audits Stream → 5-Axis Radar + Rigor Floor → Auto-Synced Local/AI Executive Brief → MD / JSON / PDF / PPTX',
        impact: 'Automatically invalidates or regenerates the Executive Brief whenever claim counts or rigor thresholds change.',
        col: C.cyan,
      },
    ];

    const pw = 5.98;
    const ph = 2.52;
    pipes.forEach((p, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const px = MARGIN_X + col * (pw + 0.273);
      const py = 1.48 + row * (ph + 0.26);

      addCard(s, px, py, pw, ph, { fill: C.card, border: C.border, topBarColor: p.col });
      addPill(s, px + 0.2, py + 0.18, 1.32, 0.26, p.num, { bg: C.bg, border: p.col, color: p.col, fontSize: 7.6 });
      s.addText(p.title, {
        x: px + 0.2,
        y: py + 0.54,
        w: pw - 0.4,
        h: 0.34,
        fontFace: FONT_HEAD,
        fontSize: 13.2,
        bold: true,
        color: C.ink,
        margin: 0,
      });

      addCard(s, px + 0.2, py + 0.96, pw - 0.4, 0.66, { fill: C.cardDeep, border: C.border });
      s.addText(p.steps, {
        x: px + 0.32,
        y: py + 1.02,
        w: pw - 0.64,
        h: 0.54,
        fontFace: FONT_MONO,
        fontSize: 8.1,
        color: p.col,
        valign: 'middle',
        lineSpacingMultiple: 1.2,
        margin: 0,
      });

      s.addText(p.impact, {
        x: px + 0.2,
        y: py + 1.74,
        w: pw - 0.4,
        h: 0.66,
        fontFace: FONT_BODY,
        fontSize: 9.0,
        color: C.body,
        lineSpacingMultiple: 1.25,
        margin: 0,
      });
    });

    s.addNotes('Slide 12: Four closed-loop automation pipelines across Voice->Verify, Audit->Auto-Fix, Studio->3D Flashcards, and Live Dossier Synthesis.');
  }

  // =========================================================================
  // SLIDE 13: 5-MINUTE LIVE JUDGE DEMO WALKTHROUGH (CRITERION 5)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '05 · AUTOMATION, LIVE DEMO & ROADMAP',
      '5-Minute Live Judge Demo Walkthrough',
      'Reproducible live-evaluation script demonstrating every core capability, fallback, and export in five minutes.',
      13,
    );

    const steps = [
      { time: '0:00 – 0:50', route: '#home → #verify', action: 'Click a sample claim chip or speak via Voice Mic ("AES-256 uses a 64-bit key").', proof: 'Shows 5-stage deterministic contradiction detection, Wikipedia proof excerpt, and 3D Core status shift.' },
      { time: '0:50 – 1:50', route: '#paper-verifier', action: 'Click "Demo: Catch AI-Fabricated Citations" on the 3-citation stress essay.', proof: 'Live CrossRef/OpenAlex/arXiv scan flags C1 Misquoted Vaswani, C2 Fake DOI Vance/Rostova & C3 Verified Fleming.' },
      { time: '1:50 – 3:00', route: '#audit', action: 'Load Cyber Sample (50/100) → click AI Auto-Fix → open Prompt Enhancer & Compare A vs B.', proof: 'Demonstrates 8-scanner heatmap, closed-loop Trust Score jump on re-audit, and 18 → 94/100 prompt upgrade.' },
      { time: '3:00 – 4:00', route: '#studio → #flashcards → #quiz', action: 'Generate a verified topic deck, flip a 3D Leitner card, and preview PDF/Image Quiz Upload.', proof: 'Shows zero-copy-paste fact-to-flashcard pipeline, spaced repetition, and 12-game IQ/Vocab Arcade.' },
      { time: '4:00 – 5:00', route: '#report', action: 'Switch Rigor (70% → 95%), open Slide-Over Diff Drawer, and click "Project PPT".', proof: 'Live 5-Axis Integrity Radar recalculation, auto-synced Executive Brief, and instant .pptx download.' },
    ];

    const headers = ['TIME WINDOW', 'SECTOR / ROUTE', 'LIVE ACTION TO PERFORM', 'JUDGE VERIFICATION SIGNAL'];
    const tableRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [
      headers.map((h) => ({
        text: h,
        options: {
          fontFace: FONT_MONO,
          fontSize: 8.2,
          bold: true,
          color: C.cyan,
          fill: { color: C.cardDeep },
          valign: 'middle',
        },
      })),
      ...steps.map((st, i) => [
        { text: st.time, options: { fontFace: FONT_MONO, fontSize: 8.6, bold: true, color: C.amber, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, valign: 'middle' } },
        { text: st.route, options: { fontFace: FONT_MONO, fontSize: 8.4, bold: true, color: C.cyan, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, valign: 'middle' } },
        { text: st.action, options: { fontFace: FONT_BODY, fontSize: 8.8, color: C.ink, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, valign: 'middle' } },
        { text: st.proof, options: { fontFace: FONT_BODY, fontSize: 8.6, color: C.emerald, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, valign: 'middle' } },
      ]),
    ];

    s.addTable(tableRows, {
      x: MARGIN_X,
      y: 1.48,
      w: CONTENT_W,
      colW: [1.55, 2.25, 4.18, 4.25],
      rowH: [0.4, 0.86, 0.86, 0.86, 0.86, 0.86],
      border: { type: 'solid', pt: 0.6, color: C.border },
      margin: [0.07, 0.1, 0.07, 0.1],
      autoPage: false,
    });

    addBanner(
      s,
      6.32,
      'DEMO READINESS:',
      'Every step runs cleanly in both Live Gemini Mode and Offline/Client-Fallback Mode with zero setup friction—press ⌘K anytime to jump directly.',
      'cyan',
    );
    s.addNotes('Slide 13: Timed 5-minute live walkthrough script for evaluators covering all 8 modules and live PPTX export.');
  }

  // =========================================================================
  // SLIDE 14: EVALUATION RUBRIC & COMPLIANCE CHECKLIST (CRITERION 5)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '05 · AUTOMATION, LIVE DEMO & ROADMAP',
      'Evaluation Rubric & Engineering Verification Checklist',
      'Direct traceability between the 5 evaluation criteria and live verified artifacts in VERITAS // OS.',
      14,
    );

    const rubric = [
      ['01 · Problem & Differentiators', '8 live modules, Voice Mic, ⌘K Palette, Dark/Light themes & zero-404 client fallbacks', 'Slides 1–3', 'VERIFIED'],
      ['02 · Working Prototype & APIs', '3-tier SPA + Express Proxy + @google/genai + googleSearch + MediaWiki + CrossRef/OpenAlex/arXiv', 'Slides 4–5', 'VERIFIED'],
      ['03 · Prompt & Workflow Design', '4-layer command stack, 5 strategies + 5 guardrails (18→94/100), 5-stage verifier & data bus', 'Slides 6–7', 'VERIFIED'],
      ['04 · Validation & Testing', '8 scanners, 70/85/95% Rigor, 5-axis Radar, 22/22 claims, Cyber 50 / Space 48, 3/3 adversarial cites', 'Slides 8–11', 'VERIFIED'],
      ['05 · Automation & Live Demo', '4 closed-loop pipelines, 5-min demo storyboard, build/lint PASS, live /api/project-ppt export', 'Slides 12–15', 'VERIFIED'],
    ];

    const headers = ['EVALUATION CRITERION', 'VERIFIED ARTIFACTS & MEASURED PROOF', 'COVERAGE', 'STATUS'];
    const tableRows: Array<Array<{ text: string; options?: Record<string, unknown> }>> = [
      headers.map((h, i) => ({
        text: h,
        options: {
          fontFace: FONT_MONO,
          fontSize: 8.2,
          bold: true,
          color: C.cyan,
          fill: { color: C.cardDeep },
          align: i >= 2 ? 'center' : 'left',
          valign: 'middle',
        },
      })),
      ...rubric.map((r, i) => [
        { text: r[0], options: { fontFace: FONT_HEAD, fontSize: 9.2, bold: true, color: C.ink, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, valign: 'middle' } },
        { text: r[1], options: { fontFace: FONT_BODY, fontSize: 8.8, color: C.body, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, valign: 'middle' } },
        { text: r[2], options: { fontFace: FONT_MONO, fontSize: 8.4, bold: true, color: C.cyan, fill: { color: i % 2 === 0 ? C.card : C.cardAlt }, align: 'center', valign: 'middle' } },
        { text: r[3], options: { fontFace: FONT_MONO, fontSize: 8.2, bold: true, color: C.emerald, fill: { color: C.emeraldSoft }, align: 'center', valign: 'middle' } },
      ]),
    ];

    s.addTable(tableRows, {
      x: MARGIN_X,
      y: 1.48,
      w: CONTENT_W,
      colW: [2.75, 6.98, 1.3, 1.2],
      rowH: [0.4, 0.72, 0.72, 0.72, 0.72, 0.72],
      border: { type: 'solid', pt: 0.6, color: C.border },
      margin: [0.07, 0.1, 0.07, 0.1],
      autoPage: false,
    });

    // Bottom 3 QA Gate Cards
    const qaCards = [
      { k: 'BUILD & TYPE SAFETY', v: 'vite build + tsc --noEmit PASS · Zero syntax or type errors', col: C.emerald },
      { k: 'SECURITY BOUNDARIES', v: 'Server-only GEMINI_API_KEY · URL scheme checks · Escaped DOM sinks', col: C.cyan },
      { k: 'IFRAME & ACCESSIBILITY', v: 'Zero window.alert/open · Keyboard Esc/⌘K · Dark & Light WCAG contrast', col: C.amber },
    ];
    const qw = 3.94;
    qaCards.forEach((q, i) => {
      const qx = MARGIN_X + i * (qw + 0.205);
      addCard(s, qx, 5.76, qw, 1.08, { fill: C.card, border: C.border, topBarColor: q.col });
      s.addText(q.k, { x: qx + 0.16, y: 5.9, w: qw - 0.32, h: 0.22, fontFace: FONT_MONO, fontSize: 8.0, bold: true, color: q.col, margin: 0 });
      s.addText(q.v, { x: qx + 0.16, y: 6.18, w: qw - 0.32, h: 0.56, fontFace: FONT_BODY, fontSize: 8.6, color: C.body, lineSpacingMultiple: 1.22, margin: 0 });
    });

    s.addNotes('Slide 14: Complete 5-criterion evaluation checklist and engineering QA gate summary.');
  }

  // =========================================================================
  // SLIDE 15: PRODUCTION STACK, SAFEGUARDS & ROADMAP (CRITERION 5)
  // =========================================================================
  {
    const s = initSlide(
      pptx,
      '05 · AUTOMATION, LIVE DEMO & ROADMAP',
      'Technology Stack, Security Safeguards & Future Roadmap',
      'Built for transparent, resilient epistemic verification today—and institutional scale tomorrow.',
      15,
    );

    const colW = 5.95;

    // Left: Production Stack & Verified Safeguards
    addCard(s, MARGIN_X, 1.48, colW, 4.68, { fill: C.card, border: C.borderCyan, topBarColor: C.cyan });
    addPill(s, MARGIN_X + 0.2, 1.66, 2.7, 0.28, 'STACK & VERIFIED SAFEGUARDS', {
      bg: C.cyanSoft,
      border: C.borderCyan,
      color: C.cyan,
    });
    addBullets(
      s,
      MARGIN_X + 0.2,
      2.1,
      colW - 0.4,
      3.9,
      [
        { lead: 'Frontend & Spatial UI:', text: 'React 19, TypeScript, Vite 8, Tailwind CSS, Three.js WebGL core, Framer Motion, Recharts & custom SVGs.' },
        { lead: 'Backend & AI Layer:', text: 'Node.js + Express proxy (server.ts), @google/genai (gemini-4-hydrogen JSON schema + googleSearch), pptxgenjs.' },
        { lead: 'Live Evidence APIs:', text: 'MediaWiki Search/REST, CrossRef Works, OpenAlex Works, arXiv Export API & Web Speech Recognition.' },
        { lead: 'Security Discipline:', text: 'API keys stay strictly server-side; external links validated for http(s); all dynamic text escaped; safe Blob exports.' },
        { lead: 'Resilience Guarantee:', text: 'Every critical path (#verify, #paper-verifier, #audit, #report) includes deterministic client fallback parity.' },
      ],
      9.2,
    );

    // Right: Phased Roadmap
    const rx = MARGIN_X + colW + 0.33;
    addCard(s, rx, 1.48, colW, 4.68, { fill: C.card, border: C.borderGreen, topBarColor: C.emerald });
    addPill(s, rx + 0.2, 1.66, 2.35, 0.28, 'NEXT-PHASE ROADMAP', {
      bg: C.emeraldSoft,
      border: C.borderGreen,
      color: C.emerald,
    });

    const roadmap = [
      { phase: 'PHASE 1 · Q2 2026', title: 'Scholarly Connector Expansion', body: 'Add PubMed, Semantic Scholar, and BibTeX/Zotero batch bibliography verification with automated DOI repair.' },
      { phase: 'PHASE 2 · Q3 2026', title: 'Multilingual & Browser Extension', body: 'Cross-lingual Wikipedia verification and one-click browser extension highlighting suspicious AI claims in real time.' },
      { phase: 'PHASE 3 · Q4 2026', title: 'Institutional Workspaces & Signed Audits', body: 'Collaborative peer-review dossiers with cryptographic audit hashes, team rigor presets, and CI/CD document checks.' },
    ];
    roadmap.forEach((rm, i) => {
      const ry = 2.12 + i * 1.3;
      addCard(s, rx + 0.2, ry, colW - 0.4, 1.14, { fill: C.cardAlt, border: C.border, topBarColor: i === 0 ? C.cyan : i === 1 ? C.amber : C.emerald });
      s.addText(rm.phase, { x: rx + 0.34, y: ry + 0.12, w: colW - 0.68, h: 0.2, fontFace: FONT_MONO, fontSize: 7.8, bold: true, color: C.cyan, margin: 0 });
      s.addText(rm.title, { x: rx + 0.34, y: ry + 0.34, w: colW - 0.68, h: 0.26, fontFace: FONT_HEAD, fontSize: 11.2, bold: true, color: C.ink, margin: 0 });
      s.addText(rm.body, { x: rx + 0.34, y: ry + 0.62, w: colW - 0.68, h: 0.44, fontFace: FONT_BODY, fontSize: 8.5, color: C.body, lineSpacingMultiple: 1.2, margin: 0 });
    });

    addBanner(
      s,
      6.32,
      'VERITAS // OS:',
      'Transparent Epistemic Infrastructure — Paste a claim. Inspect the evidence. Export the dossier.  (aditya42rane@gmail.com)',
      'emerald',
    );
    s.addNotes('Slide 15: Closing summary of technical stack, security safeguards, and phased roadmap.');
  }

  return pptx;
}

export async function buildProjectPresentationBuffer(): Promise<Buffer> {
  const pptx = createProjectPresentation();
  const out = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}

export async function buildProjectPresentationBlob(): Promise<Blob> {
  const pptx = createProjectPresentation();
  const out = await pptx.write({ outputType: 'blob' });
  if (out instanceof Blob) {
    return out;
  }
  return new Blob([out as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}
