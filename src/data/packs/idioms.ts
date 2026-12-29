import type { WordEntry, WordPack } from '../../types.ts';
import { IDIOMS_PART_1 } from './idioms-part1.ts';
import { IDIOMS_PART_2 } from './idioms-part2.ts';
import { IDIOMS_PART_3 } from './idioms-part3.ts';
import { IDIOMS_PART_4 } from './idioms-part4.ts';
import { IDIOMS_PART_5 } from './idioms-part5.ts';
import { IDIOMS_PART_6 } from './idioms-part6.ts';
import { IDIOMS_PART_7 } from './idioms-part7.ts';
import { IDIOMS_PART_8 } from './idioms-part8.ts';

const IDIOMS_ENTRIES: readonly WordEntry[] = [
  ...IDIOMS_PART_1,
  ...IDIOMS_PART_2,
  ...IDIOMS_PART_3,
  ...IDIOMS_PART_4,
  ...IDIOMS_PART_5,
  ...IDIOMS_PART_6,
  ...IDIOMS_PART_7,
  ...IDIOMS_PART_8,
];

export const IDIOMS_PACK: WordPack = {
  id: 'idioms',
  name: '经典成语',
  shortName: '成语',
  description: '精选逾四千五百条规范经典四字成语，纵横交错，温故知新。',
  unitLabel: '成语',
  entries: IDIOMS_ENTRIES,
  minWords: 3,
  maxWords: 10,
  tone: 'jade',
};
