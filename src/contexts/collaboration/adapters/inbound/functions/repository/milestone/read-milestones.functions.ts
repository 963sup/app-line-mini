import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readMilestonesContract } from '../../../../../contracts/repository-milestone-read-milestones.contract.ts'
import { readMilestonesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readMilestonesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readMilestonesContract.output,
      await withPrincipal(getRequest(), data, readMilestonesForActor),
    ),
  )
