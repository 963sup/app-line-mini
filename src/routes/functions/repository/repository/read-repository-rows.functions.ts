import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/repository/read-repository-rows.contract.ts'
import { readRepositoryRowsProjectionForActor } from '../../../../bootstrap/operations/repository/star/read-stars.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readRepositoryRows = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      contract.output,
      await withPrincipal(getRequest(), data, readRepositoryRowsProjectionForActor),
    ),
  )
