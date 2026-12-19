import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readRepositoryRowsContract } from '../../../../contexts/collaboration/repository/contracts/operations/repository/read-repository-rows.contract.ts'
import { readRepositoryRowsProjectionForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readRepositoryRows = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readRepositoryRowsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readRepositoryRowsContract.output,
      await withPrincipal(getRequest(), data, readRepositoryRowsProjectionForActor),
    ),
  )
