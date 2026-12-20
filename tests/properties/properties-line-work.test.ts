import { expect, it } from 'vitest'
import {
  advanceWork,
  permitsWork,
} from '../../src/contexts/communication/domain/channel-group-binding-group-work.policy.ts'
import type {
  GroupWork,
  WorkChange,
} from '../../src/contexts/communication/domain/channel-group-binding-group-work.policy.ts'

it('requires a complete report before delivery and prevents skipped or duplicated reviews', () => {
  const run = (
    current: GroupWork | undefined,
    step: WorkChange['step'],
    version: number,
    percent?: number,
  ) => advanceWork(current, { step, version, percent, revision: 'r', note: 'ok' }, 'u', 123)
  const initial = run(undefined, 'report', 0, 80)
  expect(run(initial, 'deliver', 1)).toBeUndefined()
  expect(run(initial, 'report', 1, 101)).toBeUndefined()
  const ready = run(initial, 'report', 1, 100)
  const sent = run(ready, 'deliver', 2)
  expect(run(sent, 'accept', 3)).toBeUndefined()
  expect(run(sent, 'check', 2)).toBeUndefined()
  const approved = run(sent, 'check', 3)
  expect(run(approved, 'return', 4)?.stage).toBe('reported')
  expect(run(approved, 'accept', 4)).toMatchObject({ stage: 'accepted', version: 5 })
})

it('uses live repository rights and prevents a writer from reviewing or accepting work', () => {
  const writer = {
    canRead: true,
    canWrite: true,
    canMaintain: false,
    canManageAccess: false,
    archived: false,
  }
  expect(permitsWork(writer, 'report')).toBe(true)
  expect(permitsWork(writer, 'check')).toBe(false)
  expect(permitsWork({ ...writer, canMaintain: true }, 'check')).toBe(true)
  expect(permitsWork({ ...writer, canMaintain: true }, 'accept')).toBe(false)
  expect(permitsWork({ ...writer, canManageAccess: true }, 'accept')).toBe(true)
  expect(permitsWork({ ...writer, archived: true }, 'deliver')).toBe(false)
  expect(permitsWork({ ...writer, canRead: false })).toBe(false)
})
