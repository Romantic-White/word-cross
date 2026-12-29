import type { WordEntry, WordPack } from '../../types.ts';
import { IDIOMS_PACK } from './idioms.ts';
import { POETRY_PACK } from './poetry.ts';
import { PROVERBS_PACK } from './proverbs.ts';
import { FOLKLORE_PACK } from './folklore.ts';
import { HISTORY_PACK } from './history.ts';
import { CULTURE_PACK } from './culture.ts';

function buildMixedEntries(): readonly WordEntry[] {
  const seen = new Set<string>();
  const combined: WordEntry[] = [];
  const sources: readonly WordPack[] = [
    IDIOMS_PACK,
    POETRY_PACK,
    PROVERBS_PACK,
    FOLKLORE_PACK,
    HISTORY_PACK,
    CULTURE_PACK,
  ];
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
  description: '融汇成语、诗词、格言、俗语、史典与风物六大词库逾六千佳句，纵横交错，百玩不厌。',
  unitLabel: '词句',
  entries: buildMixedEntries(),
  minWords: 3,
  maxWords: 8,
  tone: 'seal',
  isComposite: true,
};
