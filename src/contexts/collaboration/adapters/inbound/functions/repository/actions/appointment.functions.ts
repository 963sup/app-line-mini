import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { appointmentContract } from '../../../../../contracts/repository-actions-appointment.contract.ts'
import { appointmentForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(appointmentContract.input))
  .handler(async ({ data }) =>
    v.parse(
      appointmentContract.outputFor(data),
      await withPrincipal(getRequest(), data, appointmentForActor),
    ),
  )
