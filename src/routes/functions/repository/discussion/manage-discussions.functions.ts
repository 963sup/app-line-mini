import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { manageDiscussionsContract } from '../../../../contexts/collaboration/repository/contracts/operations/discussion/manage-discussions.contract.ts'
import { manageDiscussionsForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageDiscussionsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageDiscussionsContract.output,
      await withPrincipal(getRequest(), data, manageDiscussionsForActor),
    ),
  )
