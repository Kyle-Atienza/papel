import type { TestType } from '@/exam/types'
import { enumeration } from './enum'
import { essay } from './essay'
import { id, idbox } from './id'
import { match } from './match'
import { mc } from './mc'
import { mtf } from './mtf'
import type { TestPlugin } from './plugin'
import { tf } from './tf'

export const PLUGINS: Record<TestType, TestPlugin> = {
  mc,
  tf,
  mtf,
  id,
  idbox,
  match,
  enum: enumeration,
  essay,
}

/** Order of the "Add a test" tiles. */
export const TEST_TYPES: TestType[] = ['mc', 'tf', 'mtf', 'id', 'idbox', 'match', 'enum', 'essay']
