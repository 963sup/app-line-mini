import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/pulse/read-pulse.contract.ts'
import { readPulseForActor } from '../../../../bootstrap/operations/repository/pulse/read-pulse.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readPulse = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, readPulseForActor)),
  )
