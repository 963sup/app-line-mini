import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { readDiscussionsContract } from '../../../../contexts/collaboration/repository/contracts/operations/discussion/read-discussions.contract.ts'
import { readDiscussionsForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readDiscussionsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(readDiscussionsContract, data),
      await withPrincipal(getRequest(), data, readDiscussionsForActor),
    ),
  )
