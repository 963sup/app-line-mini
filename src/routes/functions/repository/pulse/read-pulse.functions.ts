import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readPulseContract } from '../../../../contexts/collaboration/repository/contracts/operations/pulse/read-pulse.contract.ts'
import { readPulseForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readPulse = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readPulseContract.input))
  .handler(async ({ data }) =>
    v.parse(readPulseContract.output, await withPrincipal(getRequest(), data, readPulseForActor)),
  )
