export interface GalaxyNode {
  id: string;
  label: string;
  kind: 'claim' | 'assertion' | 'supporting' | 'contradicting' | 'missing' | 'primary' | 'secondary' | 'syndicated';
  status: string;
  summary: string;
  detail?: string;
  confidence?: number;
  claimExcerpt?: string;
  missingEvidence?: string[];
  relevanceNote?: string;
  publicationDate?: string;
  sourceUrl?: string;
  publisher?: string;
  parentAssertion?: string;
  tier?: string;
  originalSourceName?: string;
  citationCount?: number;
}

export interface GalaxyEdge {
  from: string;
  to: string;
  relation: string;
  tone: string;
}

export interface EvidenceSnippet {
  sourceTitle: string;
  publisher: string;
  sourceUrl: string;
  publicationDate: string;
  excerpt: string;
  relevanceNote: string;
}

export interface ClaimAssertion {
  id: string;
  statement: string;
  claimExcerpt: string;
  status: 'supported' | 'contradicted' | 'mixed' | 'missing';
  confidence: number;
  supportingEvidence: EvidenceSnippet[];
  contradictingEvidence: EvidenceSnippet[];
  missingEvidence: string[];
  comparisonNote: string;
}

export interface ClaimDnaResult {
  claim: string;
  overallSummary: string;
  overallStatus: string;
  assertions: ClaimAssertion[];
  galaxy: {
    nodes: GalaxyNode[];
    edges: GalaxyEdge[];
  };
  groundedSources: Array<{ title: string; url: string; domain: string }>;
  searchQueries: string[];
  model: string;
  analyzedAt: string;
}

export interface ManipulationAxis {
  id: string;
  label: string;
  score: number;
  severity: 'none' | 'low' | 'moderate' | 'high';
  explanation: string;
}

export interface ManipulationHighlight {
  exactPhrase: string;
  matchedInText: boolean;
  technique: string;
  severity: 'low' | 'moderate' | 'high';
  whyManipulative: string;
  neutralAlternative: string;
}

export interface ManipulationRadarResult {
  text: string;
  overallManipulationIndex: number;
  overallSeverity: string;
  rhetoricalSummary: string;
  factualVsRhetoricalDistinction: string;
  axes: ManipulationAxis[];
  highlights: ManipulationHighlight[];
  model: string;
  analyzedAt: string;
}

export interface SourceDnaEntry {
  id: string;
  title: string;
  publisher: string;
  sourceUrl: string;
  publicationDate: string;
  tier: 'primary' | 'secondary' | 'syndicated';
  originalSourceName: string;
  excerpt: string;
  citationCount: number;
}

export interface SourceDnaRelationship {
  fromId: string;
  toId: string;
  relation: string;
  note: string;
}

export interface RepeatedCitationCluster {
  originLabel: string;
  originSourceId: string;
  dependentSourceIds: string[];
  explanation: string;
}

export interface SourceDnaResult {
  query: string;
  ecosystemSummary: string;
  independentOriginCount: number;
  sources: SourceDnaEntry[];
  relationships: SourceDnaRelationship[];
  repeatedCitationClusters: RepeatedCitationCluster[];
  galaxy: {
    nodes: GalaxyNode[];
    edges: GalaxyEdge[];
  };
  groundedSources: Array<{ title: string; url: string; domain: string }>;
  model: string;
  analyzedAt: string;
}

export interface TribunalAgentSource {
  title: string;
  publisher: string;
  url: string;
  publicationDate: string;
  excerpt: string;
  evidenceTier: 'primary' | 'secondary';
}

export interface TribunalResult {
  claim: string;
  researcher: {
    thesis: string;
    reasoning: string;
    keyPoints: string[];
    sources: TribunalAgentSource[];
  };
  skeptic: {
    thesis: string;
    reasoning: string;
    keyPoints: string[];
    sources: TribunalAgentSource[];
  };
  judge: {
    ruling: string;
    evidenceQualityScore: number;
    reasoning: string;
    evidenceQualityAssessment: string;
    unresolvedDisagreements: string[];
    nonMajorityMethodologyNote: string;
    decisiveSources: Array<{
      title: string;
      publisher: string;
      url: string;
      whyDecisive: string;
    }>;
  };
  groundedSources: Array<{ title: string; url: string; domain: string }>;
  model: string;
  analyzedAt: string;
}

export interface ImageForensicsResult {
  imageType: string;
  ocrText: string;
  sceneDescription: string;
  extractedClaims: string[];
  visibleDatesOrHandles: string[];
  visualObservations: string[];
  reverseSearchQueries: string[];
  contextComparisonSummary: string;
  contextFindings: Array<{
    claimChecked: string;
    status: string;
    explanation: string;
    sourceTitle: string;
    sourceUrl: string;
  }>;
  groundedSources: Array<{ title: string; url: string; domain: string }>;
  limitations: string[];
  model: string;
  analyzedAt: string;
}

export interface RumorTimelineEntry {
  id: string;
  date: string;
  datePrecision: string;
  phaseLabel: string;
  sourceName: string;
  sourceUrl: string;
  versionWording: string;
  wordingChange: string;
  contextChange: string;
  excerpt: string;
}

export interface RumorTimeResult {
  claim: string;
  timelineSummary: string;
  originStatus: string;
  originNote: string;
  entries: RumorTimelineEntry[];
  groundedSources: Array<{ title: string; url: string; domain: string }>;
  searchQueries: string[];
  model: string;
  analyzedAt: string;
}

export function safeExternalHref(url?: string): string | null {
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
