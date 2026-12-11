/** @publicHttpRoute /api/schedule/appointments */
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { performAppointment } from '../../../../bootstrap/operations/schedule/appointment.server.ts'
import { contract } from '../../../../contexts/schedule/contracts/operations/appointment/appointment.contract.ts'
import { contractJsonEndpoint } from '../../../../infrastructure/http/response/json-endpoint.server.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(request, contract, (input) =>
    withPrincipal(request, input, performAppointment),
  )
}
