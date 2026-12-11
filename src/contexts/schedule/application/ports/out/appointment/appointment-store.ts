import type { Appointment } from '../../../../domain/appointment/appointment.ts'

/** Both operations participate in the transaction that reads the current source authorization. */
export interface AppointmentStore {
  /** Null means this ID belongs to an earlier repository ownership generation. */
  read(): Promise<Appointment | null | undefined>
  save(record: Appointment): void
}
