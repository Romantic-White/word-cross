import type { PackTone, WordEntry, WordPack } from '../types.ts';
import { IDIOMS_PACK } from './packs/idioms.ts';
import { POETRY_PACK } from './packs/poetry.ts';
import { PROVERBS_PACK } from './packs/proverbs.ts';
import { FOLKLORE_PACK } from './packs/folklore.ts';
import { HISTORY_PACK } from './packs/history.ts';
import { CULTURE_PACK } from './packs/culture.ts';
import { COUPLETS_PACK } from './packs/couplets.ts';
import { MIXED_PACK } from './packs/mixed.ts';

/**
 * Pluggable WordPack Registry.
 * Adding a new category only requires creating a pack module under `src/data/packs/`
 * and registering it here. All UI tabs, wordbook filters, and validators derive from this list.
 */
export const BASE_WORD_PACKS: readonly WordPack[] = [
  IDIOMS_PACK,
  POETRY_PACK,
  PROVERBS_PACK,
  FOLKLORE_PACK,
  HISTORY_PACK,
  CULTURE_PACK,
  COUPLETS_PACK,
];

export const WORD_PACKS: readonly WordPack[] = [...BASE_WORD_PACKS, MIXED_PACK];

const PACK_MAP = new Map<string, WordPack>(WORD_PACKS.map((p) => [p.id, p]));

/** O(1) lookup index across all base packs for save compression & wordbook restoration */
const ENTRY_INDEX = new Map<string, { entry: WordEntry; packId: string }>();
for (const pack of BASE_WORD_PACKS) {
  for (const entry of pack.entries) {
    if (!ENTRY_INDEX.has(entry.text)) {
      ENTRY_INDEX.set(entry.text, { entry, packId: pack.id });
    }
  }
}

export function getBaseWordPacks(): readonly WordPack[] {
  return BASE_WORD_PACKS;
}

export function getWordPacks(): readonly WordPack[] {
  return WORD_PACKS;
}

export function getWordPack(packId: string): WordPack {
  return PACK_MAP.get(packId) ?? IDIOMS_PACK;
}

export function getPackMeta(packId: string): { label: string; shortName: string; tone: PackTone } {
  const pack = PACK_MAP.get(packId);
  if (pack) {
    return {
      label: pack.name,
      shortName: pack.shortName,
      tone: pack.tone ?? 'jade',
    };
  }
  return { label: '经典成语', shortName: '成语', tone: 'jade' };
}

export function findEntryInPacks(text: string): { entry: WordEntry; packId: string } | null {
  return ENTRY_INDEX.get(text) ?? null;
}
