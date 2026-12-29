import type { WordEntry, WordPack } from '../../types.ts';
import { IDIOMS_PACK } from './idioms.ts';
import { POETRY_PACK } from './poetry.ts';
import { PROVERBS_PACK } from './proverbs.ts';
import { FOLKLORE_PACK } from './folklore.ts';
import { HISTORY_PACK } from './history.ts';
import { CULTURE_PACK } from './culture.ts';
import { COUPLETS_PACK } from './couplets.ts';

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
    COUPLETS_PACK,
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
  description: '融汇成语、诗词、格言、俗语、史典、风物与楹联七大词库逾六千四百佳句，纵横交错。',
  unitLabel: '词句',
  entries: buildMixedEntries(),
  minWords: 3,
  maxWords: 8,
  tone: 'seal',
  isComposite: true,
};
