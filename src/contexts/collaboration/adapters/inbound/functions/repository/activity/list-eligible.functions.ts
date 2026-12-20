import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { listEligibleContract } from '../../../../../contracts/repository-activity-list-eligible.contract.ts'
import { listEligibleRepositoryActivities } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const listEligibleActivities = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(listEligibleContract.input))
  .handler(async ({ data }) =>
    v.parse(
      listEligibleContract.output,
      await withPrincipal(getRequest(), data, (actor) => listEligibleRepositoryActivities(actor)),
    ),
  )
