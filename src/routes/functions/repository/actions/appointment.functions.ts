import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { appointmentContract } from '../../../../contexts/collaboration/repository/contracts/operations/actions/appointment.contract.ts'
import { appointmentForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(appointmentContract.input))
  .handler(async ({ data }) =>
    v.parse(
      appointmentContract.outputFor(data),
      await withPrincipal(getRequest(), data, appointmentForActor),
    ),
  )
