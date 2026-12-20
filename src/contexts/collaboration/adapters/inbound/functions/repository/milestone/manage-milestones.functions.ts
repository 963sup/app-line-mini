import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageMilestonesContract } from '../../../../../contracts/repository-milestone-manage-milestones.contract.ts'
import { manageMilestonesForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageMilestonesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageMilestonesContract.output,
      await withPrincipal(getRequest(), data, manageMilestonesForActor),
    ),
  )
