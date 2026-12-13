import { queryOptions } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/schedule/contracts/operations/appointment/appointment.contract'

type InputCommand = v.InferOutput<typeof contract.input>
export async function requestAppointment(command: InputCommand, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
    signal,
  })
  const result = v.safeParse(contract.outputFor(command), await response.json())
  if (!result.success) throw response
  if (result.output.status !== 'ok') throw result.output
  if (!response.ok) throw response
  return result.output
}

/** Shared, subject-scoped read for the personal calendar and home upcoming preview. */
export function personalAppointmentOptions(subject: string) {
  return queryOptions({
    queryKey: ['schedule', 'appointments', subject] as const,
    queryFn: async ({ signal }) => {
      const output = await requestAppointment({ action: 'list', expectedSubject: subject }, signal)
      if (!('appointments' in output)) throw new Error('Missing appointment list')
      return output.appointments
    },
  })
}
