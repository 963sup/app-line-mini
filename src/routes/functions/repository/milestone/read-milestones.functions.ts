import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readMilestonesContract } from '../../../../contexts/collaboration/repository/contracts/operations/milestone/read-milestones.contract.ts'
import { readMilestonesForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readMilestonesContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readMilestonesContract.output,
      await withPrincipal(getRequest(), data, readMilestonesForActor),
    ),
  )
