import type { WordEntry, WordPack } from '../../types.ts';
import { IDIOMS_PACK } from './idioms.ts';
import { POETRY_PACK } from './poetry.ts';

function buildMixedEntries(): readonly WordEntry[] {
  const seen = new Set<string>();
  const combined: WordEntry[] = [];
  for (const entry of IDIOMS_PACK.entries) {
    if (!seen.has(entry.text)) {
      seen.add(entry.text);
      combined.push(entry);
    }
  }
  for (const entry of POETRY_PACK.entries) {
    if (!seen.has(entry.text)) {
      seen.add(entry.text);
      combined.push(entry);
    }
  }
  return combined;
}

export const MIXED_PACK: WordPack = {
  id: 'mixed',
  name: '综合雅集',
  shortName: '综合',
  description: '融汇经典成语与诗词名句，四言五言七言纵横交错，别添雅趣。',
  unitLabel: '词句',
  entries: buildMixedEntries(),
  minWords: 3,
  maxWords: 8,
};
