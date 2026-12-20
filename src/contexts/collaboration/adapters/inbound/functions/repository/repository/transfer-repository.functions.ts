import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { transferRepositoryContract } from '../../../../../contracts/repository-transfer-repository.contract.ts'
import { transferRepositoryForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(transferRepositoryContract.input))
  .handler(async ({ data }) =>
    v.parse(
      transferRepositoryContract.output,
      await withPrincipal(getRequest(), data, transferRepositoryForActor),
    ),
  )
