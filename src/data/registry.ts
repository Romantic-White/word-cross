import type { WordEntry, WordPack } from '../types.ts';
import { IDIOMS_PACK } from './packs/idioms.ts';
import { POETRY_PACK } from './packs/poetry.ts';
import { PROVERBS_PACK } from './packs/proverbs.ts';
import { MIXED_PACK } from './packs/mixed.ts';

/**
 * Pluggable WordPack Registry.
 * Adding a new category only requires creating a pack module under `src/data/packs/`
 * and registering it here.
 */
export const WORD_PACKS: readonly WordPack[] = [
  IDIOMS_PACK,
  POETRY_PACK,
  PROVERBS_PACK,
  MIXED_PACK,
];

const PACK_MAP = new Map<string, WordPack>(WORD_PACKS.map((p) => [p.id, p]));

export function getWordPacks(): readonly WordPack[] {
  return WORD_PACKS;
}

export function getWordPack(packId: string): WordPack {
  return PACK_MAP.get(packId) ?? IDIOMS_PACK;
}

export function findEntryInPacks(text: string): { entry: WordEntry; packId: string } | null {
  for (const pack of [IDIOMS_PACK, POETRY_PACK, PROVERBS_PACK]) {
    const found = pack.entries.find((e) => e.text === text);
    if (found) return { entry: found, packId: pack.id };
  }
  return null;
}
