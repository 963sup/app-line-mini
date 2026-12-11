import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/star/read-stars.contract.ts'
import { readStarsForActor } from '../../../../bootstrap/operations/repository/star/read-stars.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(contract, data),
      await withPrincipal(getRequest(), data, readStarsForActor),
    ),
  )

export { readPopularRepositories } from '../repository/read-popular-repositories.functions.ts'
export { readRepositoryRows } from '../repository/read-repository-rows.functions.ts'
