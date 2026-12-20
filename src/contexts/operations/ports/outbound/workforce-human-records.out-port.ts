import type { Movement } from '../../domain/workforce-movement.entity.ts'
import type { CheckInSession, HumanRecord } from '../../contracts/workforce-public.api.ts'

/** All methods share the caller's transaction and current repository ownership generation. */
export type HumanRecords = {
  movement: (subject: string) => Promise<Movement | undefined>
  clearMovement: (subject: string) => void
  list: (subject?: string) => Promise<Array<HumanRecord>>
  get: (id: string) => Promise<HumanRecord | undefined>
  session: (id: string) => Promise<CheckInSession | undefined>
  open: (
    subject: string,
    kind: 'movement' | 'break',
  ) => Promise<(HumanRecord & { kind: 'movement' | 'break' }) | undefined>
  receipt: (id: string) => Promise<{ fingerprint: string; target: string } | undefined>
  key: (parts: ReadonlyArray<string | number | null>) => string
  commit: (id: string, fingerprint: string, row: HumanRecord) => void
}
