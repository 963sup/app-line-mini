import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readPulseContract } from '../../../../../contracts/repository-pulse-read-pulse.contract.ts'
import { readPulseForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readPulse = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readPulseContract.input))
  .handler(async ({ data }) =>
    v.parse(readPulseContract.output, await withPrincipal(getRequest(), data, readPulseForActor)),
  )
