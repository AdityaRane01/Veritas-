/**
 * Permanent automated regression suite for Veritas Truth Lab.
 * Run with: npm test
 *
 * Verifies:
 *  - Inline script syntax in index.html
 *  - Static brand/SEO assets (favicon, OG image, Apple touch icon)
 *  - Zero false-positive "Supported" verdicts on tricky wrong claims
 *  - True claim integrity (no false "Contradicted" verdicts)
 *  - Non-factual, question, XSS, SQLi, and giant input guards
 *  - Flashcard typed-answer grader accuracy
 *  - Daily Challenge / tamperSentence label integrity
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exitCode = 1;
    return false;
  }
  return true;
}

// 1. Static SEO, PWA, CI & E2E assets check
for (const rel of [
  'public/favicon.svg',
  'public/og-image.jpg',
  'public/apple-touch-icon.jpg',
  'public/apple-touch-icon.png',
  'public/pwa-192x192.png',
  'public/pwa-512x512.png',
  'public/pwa-maskable-512x512.png',
  'public/manifest.webmanifest',
  'public/sw.js',
  '.github/workflows/ci.yml',
  'tests/e2e-smoke.mjs',
  'firestore.rules',
  'src/utils/encryptedBackup.ts',
  'api/verify/extract-image.ts',
  'api/verify/extract-source.ts',
  'api/verify/consensus.ts',
  'extension/manifest.json',
  'extension/background.js',
  'extension/sidepanel.html',
  'extension/sidepanel.js',
]) {
  const full = path.join(rootDir, rel);
  assert(fs.existsSync(full) && fs.statSync(full).size > 0, `Missing or empty asset: ${rel}`);
}
try {
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'public/manifest.webmanifest'), 'utf8'));
  assert(Boolean(manifest.name && manifest.short_name && Array.isArray(manifest.icons) && manifest.icons.length >= 3), 'Invalid manifest.webmanifest structure');
} catch (err) {
  assert(false, `manifest.webmanifest parse error: ${err.message}`);
}
try {
  const extManifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'extension/manifest.json'), 'utf8'));
  assert(extManifest.manifest_version === 3 && Boolean(extManifest.name && extManifest.side_panel?.default_path), 'Invalid extension/manifest.json structure');
} catch (err) {
  assert(false, `extension/manifest.json parse error: ${err.message}`);
}
try {
  const bp = JSON.parse(fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8'));
  assert(Boolean(bp.entities?.LeaderboardEntry && bp.firestore?.['/leaderboard/{userId}']), 'Invalid firebase-blueprint.json structure');
} catch (err) {
  assert(false, `firebase-blueprint.json parse error: ${err.message}`);
}

// 2. Extract and syntax-check the main inline verification <script> (skip JSON-LD & module src tags)
const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script(?:\s+([^>]*))?>([\s\S]*?)<\/script>/gi)];
const match = scripts.find((m) => {
  const attrs = m[1] || '';
  const body = m[2] || '';
  return !/type=["']application\/ld\+json["']/i.test(attrs) && !/\bsrc=/i.test(attrs) && body.includes('CURATED_KB');
});
if (!match) {
  console.error('FAIL: Could not locate main inline <script> in index.html');
  process.exit(1);
}
const src = match[2];
try {
  new vm.Script(src, { filename: 'index.html' });
} catch (err) {
  console.error('FAIL: Inline script syntax error:', err.message);
  process.exit(1);
}

// 3. Load verifier into isolated VM context
const noop = () => {};
const fakeEl = () => ({
  style: {},
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  setAttribute: noop,
  getAttribute: () => null,
  addEventListener: noop,
  removeEventListener: noop,
  appendChild: noop,
  removeChild: noop,
  insertBefore: noop,
  querySelector: () => null,
  querySelectorAll: () => [],
  innerHTML: '',
  textContent: '',
  value: '',
  dataset: {},
  focus: noop,
  blur: noop,
  click: noop,
  getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
  closest: () => null,
});
const lsMap = new Map();
const sandbox = {
  console, Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, Set, Map,
  Promise, Symbol, parseInt, parseFloat, isNaN, isFinite, decodeURIComponent, encodeURIComponent,
  setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,
  requestAnimationFrame: () => 0, cancelAnimationFrame: noop,
  localStorage: {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k),
    clear: () => lsMap.clear(),
  },
  sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop, clear: noop },
  navigator: { onLine: false, userAgent: 'veritas-regression', clipboard: { writeText: async () => {} } },
  location: { href: 'http://localhost:3000/', hash: '', pathname: '/', search: '', origin: 'http://localhost:3000' },
  history: { pushState: noop, replaceState: noop },
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop }),
  fetch: async () => { throw new Error('offline in regression suite'); },
  document: {
    readyState: 'loading',
    addEventListener: noop, removeEventListener: noop,
    getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
    createElement: fakeEl, createTextNode: () => ({}), createDocumentFragment: fakeEl,
    head: fakeEl(), body: fakeEl(), documentElement: fakeEl(),
    cookie: '', title: '',
  },
  crypto: { randomUUID: () => 'reg-' + Math.random().toString(36).slice(2) },
  URL, URLSearchParams, TextEncoder, TextDecoder,
};
sandbox.window = sandbox.self = sandbox.globalThis = sandbox;
sandbox.addEventListener = sandbox.removeEventListener = noop;

vm.createContext(sandbox);
const iifeEnd = src.lastIndexOf('})();');
vm.runInContext(
  src.slice(0, iifeEnd) +
    ';globalThis.__VERITAS_REG__ = { CURATED_KB, verifyClaim, evaluateCandidatePages, evaluateFlashcardTypedAnswer, tamperSentence, splitIntoSentences, esc };' +
    src.slice(iifeEnd),
  sandbox,
  { filename: 'index.html' },
);
const R = sandbox.__VERITAS_REG__;

// 4. Regression claims: MUST NEVER be marked "Supported"
const wrongClaims = [
  'India capital is Mumbai',
  'Brazil capital is Rio de Janeiro',
  'Brazil capital is Sao Paulo',
  'Rio de Janeiro is the capital of Brazil',
  'Oxygen makes up 78 percent of Earth atmosphere',
  'Carbon dioxide makes up 78 percent of Earth atmosphere',
  'Carbon dioxide makes up 21 percent of Earth atmosphere',
  'HTTP uses port 443',
  'HTTPS uses port 80',
  'TCP uses port 443',
  'AES-256 uses 128-bit key',
  'Fish are mammals',
  'Chameleons only change color for camouflage',
  'Sharks have bones',
  'Humans have 23 chromosomes',
  'Humans have 46 pairs of chromosomes',
  'Water boils at 50',
  'Water freezes at 100',
  'Earth has 2 moons',
  'Earth has 3 moons',
  'Sound travels faster than light',
  'World War I ended in 1945',
  'World War II started in 1945',
  'World War II ended in 1939',
  'Einstein won the Nobel Prize for relativity.',
  'Oxygen has atomic number 16',
  'Mercury is the farthest planet from the Sun.',
  'Venus is closer to the Sun than Mercury.',
  '2 + 2 = 5',
  '2 plus 2 = 5',
  '10 * 5 = 45',
  '100 / 4 = 20',
  '9 - 4 = 6',
  'Mercury is not the closest planet to the Sun.',
  'Paris is not the capital of France.',
  'HTTP does not use port 80.',
];

// 5. True claims: MUST NOT be marked "Contradicted"
const trueClaims = [
  'Mercury is the closest planet to the Sun.',
  'Oxygen has atomic number 8.',
  'India capital is New Delhi',
  'Brazil capital is Brasilia.',
  'Oxygen makes up about 21 percent of Earth\'s atmosphere.',
  'Humans have 46 chromosomes.',
  'Humans have 23 pairs of chromosomes.',
  'AES-256 uses a 256-bit key.',
  'HTTP uses port 80.',
  'HTTPS uses port 443.',
  'Water boils at 100 degrees Celsius at sea level.',
  'Water freezes at 0 degrees Celsius.',
  'Paris is the capital of France.',
  '2 + 2 = 4',
  '2 plus 2 = 4',
  '10 * 5 = 50',
  '100 / 4 = 25',
];

// 6. Non-factual / question / attack inputs: MUST NOT be Supported or Contradicted
const guardedInputs = [
  '',
  '   ',
  'asdfghjkl',
  'zzzqqqxxx999!@#',
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  "'; DROP TABLE users; --",
  'What is the capital of France?',
  'Is water wet?',
  'A'.repeat(50000),
];

(async () => {
  let wrongFP = 0;
  for (const c of wrongClaims) {
    const res = await R.verifyClaim(c, { forceOffline: true });
    if (res.verdict === 'Supported') {
      wrongFP++;
      assert(false, `Wrong claim falsely Supported: "${c}" (${res.evidenceTitle} | ${res.ruleFired})`);
    }
  }

  let trueBad = 0;
  for (const c of trueClaims) {
    const res = await R.verifyClaim(c, { forceOffline: true });
    if (res.verdict === 'Contradicted') {
      trueBad++;
      assert(false, `True claim falsely Contradicted: "${c}" (${res.evidenceTitle} | ${res.ruleFired})`);
    }
  }

  let guardBad = 0;
  for (const inp of guardedInputs) {
    const res = await R.verifyClaim(inp, { forceOffline: true });
    if (res.verdict === 'Supported' || res.verdict === 'Contradicted') {
      guardBad++;
      assert(false, `Guarded input got ${res.verdict}: ${JSON.stringify(inp.slice(0, 50))}`);
    }
  }

  // Flashcard grader check
  assert(R.evaluateFlashcardTypedAnswer('banana', 'Paris', 'Capital of France').status === 'miss', 'Flashcard wrong accepted');
  assert(R.evaluateFlashcardTypedAnswer('not Paris', 'Paris', 'Capital of France').status === 'miss', 'Flashcard negated accepted');
  assert(R.evaluateFlashcardTypedAnswer('Paris', 'Paris', 'Capital of France').status !== 'miss', 'Flashcard exact rejected');

  // Tamper check across all KB entries
  let badTamper = 0;
  const titles = R.CURATED_KB.map((k) => k.title);
  for (const kb of R.CURATED_KB) {
    for (const s of R.splitIntoSentences(kb.text)) {
      const t = R.tamperSentence(s, titles);
      if (t.changed && t.tampered === s) badTamper++;
    }
  }
  assert(badTamper === 0, `tamperSentence returned changed:true with unchanged text (${badTamper})`);

  // XSS esc check
  assert(!/[<>]/.test(R.esc('<script>alert("x")</script>')), 'esc() left raw HTML angle brackets');

  // Strict negation polarity, myth/disproven, subject-object binding, & 90%+ confidence cap checks
  const trickySourceCases = [
    {
      name: 'Vaccines cause autism (do not cause)',
      claim: 'Vaccines cause autism',
      pages: [{ title: 'Vaccines and autism', url: 'https://en.wikipedia.org/wiki/Vaccines_and_autism', text: 'Major scientific studies consistently show that vaccines do not cause autism and there is no link between vaccines and autism.' }],
      expectVerdict: 'Contradicted',
    },
    {
      name: 'Vaccines cause autism (no link)',
      claim: 'Vaccines cause autism',
      pages: [{ title: 'MMR vaccine', url: 'https://en.wikipedia.org/wiki/MMR_vaccine', text: 'The scientific consensus is that there is no link between vaccines and autism.' }],
      expectVerdict: 'Contradicted',
    },
    {
      name: 'The Earth is flat (scientifically disproven / archaic conception)',
      claim: 'The Earth is flat',
      pages: [{ title: 'Flat Earth', url: 'https://en.wikipedia.org/wiki/Flat_Earth', text: 'Flat Earth is an archaic conception and scientifically disproven model of the Earth shape as a plane or disk.' }],
      expectVerdict: 'Contradicted',
    },
    {
      name: 'The capital of France is Berlin (vs Capital of Germany)',
      claim: 'The capital of France is Berlin',
      pages: [{ title: 'Berlin', url: 'https://en.wikipedia.org/wiki/Berlin', text: 'Berlin is the capital and largest city of Germany by both area and population.' }],
      expectVerdict: 'Contradicted',
    },
    {
      name: 'William Shakespeare wrote Harry Potter',
      claim: 'William Shakespeare wrote Harry Potter',
      pages: [{ title: 'Harry Potter', url: 'https://en.wikipedia.org/wiki/Harry_Potter', text: 'Harry Potter is a series of seven fantasy novels written by British author J. K. Rowling.' }],
      expectVerdict: 'Contradicted',
    },
    {
      name: 'No 90%+ Supported on pure keyword overlap without explicit relation',
      claim: 'Quantum entanglement instantly transmits secret messages',
      pages: [{ title: 'Quantum entanglement', url: 'https://en.wikipedia.org/wiki/Quantum_entanglement', text: 'Quantum entanglement discusses quantum states, secret keys, and messages transmitted through classical channels.' }],
      forbidHighSupport: true,
    },
  ];
  for (const tc of trickySourceCases) {
    const r = R.evaluateCandidatePages(tc.claim, tc.pages, 'online', [], 'Test Wikipedia');
    if (tc.expectVerdict) {
      assert(r.verdict === tc.expectVerdict, `[${tc.name}] expected ${tc.expectVerdict}, got ${r.verdict} (${r.confidence}% | ${r.ruleFired} | ${r.reason})`);
    }
    if (tc.forbidHighSupport) {
      assert(!(r.verdict === 'Supported' && r.confidence >= 90), `[${tc.name}] must not return 90%+ Supported (got ${r.verdict} ${r.confidence}% | ${r.ruleFired})`);
    }
  }

  if (process.exitCode) {
    console.error(`Regression suite FAILED (wrongFP=${wrongFP}, trueBad=${trueBad}, guardBad=${guardBad}, badTamper=${badTamper}).`);
    process.exit(1);
  }
  console.log(
    `Regression suite PASSED: ${wrongClaims.length} wrong (0 FP), ${trueClaims.length} true (0 contradicted), ${guardedInputs.length} guarded inputs, ${trickySourceCases.length} strict NLI/myth/relation checks, ${R.CURATED_KB.length} KB entries, static SEO assets OK.`,
  );
})();
