import { useEffect, useState } from 'react';
import {
  Dna,
  Gavel,
  History,
  Network,
  Radar,
  ScanEye,
} from 'lucide-react';
import type { SpatialModule } from '../spatial/spatialStore.ts';
import { ClaimDnaModule } from './ClaimDnaModule.tsx';
import { ManipulationRadarModule } from './ManipulationRadarModule.tsx';
import { SourceDnaModule } from './SourceDnaModule.tsx';
import { TruthTribunalModule } from './TruthTribunalModule.tsx';
import { ImageForensicsModule } from './ImageForensicsModule.tsx';
import { RumorTimeMachineModule } from './RumorTimeMachineModule.tsx';

export type InvestigationRoute =
  | 'claim-dna'
  | 'manipulation'
  | 'source-dna'
  | 'tribunal'
  | 'image-forensics'
  | 'rumor-time';

export const INVESTIGATION_TABS: Array<{
  id: InvestigationRoute;
  label: string;
  shortLabel: string;
  Icon: typeof Dna;
}> = [
  { id: 'claim-dna', label: 'Claim DNA', shortLabel: 'Claim DNA', Icon: Dna },
  { id: 'manipulation', label: 'Manipulation Radar', shortLabel: 'Radar', Icon: Radar },
  { id: 'source-dna', label: 'Source DNA', shortLabel: 'Source DNA', Icon: Network },
  { id: 'tribunal', label: 'Truth Tribunal', shortLabel: 'Tribunal', Icon: Gavel },
  { id: 'image-forensics', label: 'Image Forensics', shortLabel: 'Image Lab', Icon: ScanEye },
  { id: 'rumor-time', label: 'Rumor Time Machine', shortLabel: 'Timeline', Icon: History },
];

interface InvestigationWorkspaceProps {
  activeRoute: InvestigationRoute;
  initialSharedText?: string;
}

function navigateToModule(mod: SpatialModule) {
  if (window.location.hash !== `#${mod}`) {
    window.location.hash = `#${mod}`;
  } else {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
}

export function InvestigationWorkspace({
  activeRoute,
  initialSharedText = '',
}: InvestigationWorkspaceProps) {
  const [sharedText, setSharedText] = useState(initialSharedText);

  useEffect(() => {
    if (initialSharedText && initialSharedText.trim()) {
      setSharedText(initialSharedText);
    }
  }, [initialSharedText]);

  const handleHandoff = (targetModule: string, text: string) => {
    setSharedText(text);
    navigateToModule(targetModule as SpatialModule);
  };

  return (
    <div className="inv-workspace-root">
      {/* Compact Investigation Suite Module Switcher */}
      <nav className="inv-suite-nav" aria-label="Investigation Laboratory Modules">
        {INVESTIGATION_TABS.map(({ id, label, shortLabel, Icon }) => {
          const active = activeRoute === id;
          return (
            <button
              key={id}
              type="button"
              className={`inv-suite-tab${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => navigateToModule(id)}
            >
              <Icon size={14} aria-hidden="true" />
              <span className="inv-suite-tab-full">{label}</span>
              <span className="inv-suite-tab-short">{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {activeRoute === 'claim-dna' && (
        <ClaimDnaModule initialClaim={sharedText} onHandoff={handleHandoff} />
      )}
      {activeRoute === 'manipulation' && (
        <ManipulationRadarModule initialText={sharedText} onHandoff={handleHandoff} />
      )}
      {activeRoute === 'source-dna' && (
        <SourceDnaModule initialQuery={sharedText} onHandoff={handleHandoff} />
      )}
      {activeRoute === 'tribunal' && (
        <TruthTribunalModule initialClaim={sharedText} onHandoff={handleHandoff} />
      )}
      {activeRoute === 'image-forensics' && (
        <ImageForensicsModule onHandoff={handleHandoff} />
      )}
      {activeRoute === 'rumor-time' && (
        <RumorTimeMachineModule initialClaim={sharedText} onHandoff={handleHandoff} />
      )}
    </div>
  );
}
