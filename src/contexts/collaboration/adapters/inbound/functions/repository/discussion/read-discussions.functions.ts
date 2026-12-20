import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { readDiscussionsContract } from '../../../../../contracts/repository-discussion-read-discussions.contract.ts'
import { readDiscussionsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readDiscussionsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(readDiscussionsContract, data),
      await withPrincipal(getRequest(), data, readDiscussionsForActor),
    ),
  )
