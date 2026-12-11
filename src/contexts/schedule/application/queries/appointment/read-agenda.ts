import type { Appointment, AppointmentReference } from '../../../domain/appointment/appointment.ts'

/** Compose an agenda from the actor's currently readable scheduled appointments. */
export async function readAgenda(
  references: readonly AppointmentReference[],
  read: (reference: AppointmentReference) => Promise<Appointment | undefined>,
) {
  const unique = new Map(
    references.map((reference) => [
      JSON.stringify([reference.ownerId, reference.repositoryId, reference.id]),
      reference,
    ]),
  )
  const entries = await Promise.all(
    [...unique.values()].map(async (reference) => {
      const record = await read(reference)
      if (record?.state === 'scheduled') return { ...reference, record }
    }),
  )
  return entries
    .filter((entry) => entry !== undefined)
    .sort((first, second) => first.record.startsAt - second.record.startsAt)
}
