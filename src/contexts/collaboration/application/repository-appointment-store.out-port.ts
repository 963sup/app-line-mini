import type { Appointment } from '../domain/repository-actions-appointment.model.ts'

type Scope = Pick<Appointment, 'subject' | 'ownerId' | 'repositoryId'>
export type AppointmentStore = {
  key: (parts: ReadonlyArray<string>) => string
  read: (id: string) => Promise<Appointment | undefined>
  list: (
    scope: Scope & { ownerGeneration: number },
    cursor?: string,
  ) => Promise<{ rows: Array<Appointment>; nextCursor: string | null }>
  create: (record: Appointment) => void
  save: (record: Appointment) => void
}
