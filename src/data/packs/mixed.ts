import type { WordEntry, WordPack } from '../../types.ts';
import { IDIOMS_PACK } from './idioms.ts';
import { POETRY_PACK } from './poetry.ts';
import { PROVERBS_PACK } from './proverbs.ts';

function buildMixedEntries(): readonly WordEntry[] {
  const seen = new Set<string>();
  const combined: WordEntry[] = [];
  const sources: readonly WordPack[] = [IDIOMS_PACK, POETRY_PACK, PROVERBS_PACK];
  for (const pack of sources) {
    for (const entry of pack.entries) {
      if (!seen.has(entry.text)) {
        seen.add(entry.text);
        combined.push({ ...entry, sourcePackId: pack.id });
      }
    }
  }
  return combined;
}

export const MIXED_PACK: WordPack = {
  id: 'mixed',
  name: '综合雅集',
  shortName: '综合',
  description: '融汇经典成语、诗词名句与圣贤格言，纵横交错，别添雅趣。',
  unitLabel: '词句',
  entries: buildMixedEntries(),
  minWords: 3,
  maxWords: 8,
};
