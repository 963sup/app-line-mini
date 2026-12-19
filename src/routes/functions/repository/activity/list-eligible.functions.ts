import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { listEligibleContract } from '../../../../contexts/collaboration/repository/contracts/operations/activity/list-eligible.contract.ts'
import { listEligibleRepositoryActivities } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const listEligibleActivities = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(listEligibleContract.input))
  .handler(async ({ data }) =>
    v.parse(
      listEligibleContract.output,
      await withPrincipal(getRequest(), data, (actor) => listEligibleRepositoryActivities(actor)),
    ),
  )
