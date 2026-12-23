import { useCallback, useEffect, useRef, useState } from 'react';
import { runCollector, type ExtractionFailure } from '../collector/runCollector';
import { buildDirectory } from '../domain/buildContacts';
import { buildGroups, type Group } from '../domain/groups';
import { createPhoneResolver } from '../domain/phoneResolver';
import { assessQuality, type QualityReport } from '../domain/quality';
import type { Directory, SchemaReport } from '../domain/types';

export interface ExtractedData {
  directory: Directory;
  groups: Group[];
  quality: QualityReport;
  schema: SchemaReport;
}

export type Extraction =
  | { status: 'scanning' }
  | { status: 'failed'; reason: ExtractionFailure }
  | ({ status: 'done' } & ExtractedData);

async function extract(): Promise<Extraction> {
  const result = await runCollector();
  if (!result.ok) return { status: 'failed', reason: result.reason };

  const { snapshot } = result;
  const directory = buildDirectory(snapshot);
  const groups = buildGroups(snapshot.groupMetadata, snapshot.groupParticipants, createPhoneResolver(snapshot), snapshot.ownIds);
  return { status: 'done', directory, groups, quality: assessQuality(directory), schema: snapshot.schema };
}

/**
 * Reads the contacts when the popup opens. They live only in this state, so
 * closing the popup discards them.
 */
export function useExtraction(): { extraction: Extraction; refresh: () => void } {
  const [extraction, setExtraction] = useState<Extraction>({ status: 'scanning' });
  const latestRun = useRef(0);

  const refresh = useCallback(() => {
    const run = ++latestRun.current;
    setExtraction({ status: 'scanning' });
    void extract().then((result) => {
      if (run === latestRun.current) setExtraction(result);
    });
  }, []);

  useEffect(refresh, [refresh]);
  return { extraction, refresh };
}
