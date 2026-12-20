import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readRepositoryRowsContract } from '../../../../../contracts/repository-read-repository-rows.contract.ts'
import { readRepositoryRowsProjectionForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readRepositoryRows = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readRepositoryRowsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readRepositoryRowsContract.output,
      await withPrincipal(getRequest(), data, readRepositoryRowsProjectionForActor),
    ),
  )
