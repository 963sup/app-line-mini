import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { transferRepositoryContract } from '../../../../contexts/collaboration/repository/contracts/operations/repository/transfer-repository.contract.ts'
import { transferRepositoryForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(transferRepositoryContract.input))
  .handler(async ({ data }) =>
    v.parse(
      transferRepositoryContract.output,
      await withPrincipal(getRequest(), data, transferRepositoryForActor),
    ),
  )
