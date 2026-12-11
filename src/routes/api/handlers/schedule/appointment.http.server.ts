/** @publicHttpRoute /api/schedule/appointments */
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import {
  performAppointment,
  performAppointmentAgenda,
  performUserAppointmentList,
} from '../../../../bootstrap/operations/schedule/appointment.server.ts'
import { contract } from '../../../../contexts/schedule/contracts/operations/appointment/appointment.contract.ts'
import { matchesExpectedSubject } from '../../../../core/authorization/expected-subject.ts'
import { contractJsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, async (actor, { expectedSubject, ...command }) => {
      if (!matchesExpectedSubject(actor.subject, expectedSubject))
        return { status: 'forbidden' } as const
      if (command.action === 'list') return performUserAppointmentList(actor)
      return command.action === 'agenda'
        ? performAppointmentAgenda(actor, command.references)
        : performAppointment(actor, command)
    }),
  )
}
