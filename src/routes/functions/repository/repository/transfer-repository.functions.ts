import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseTransferRepositoryInput } from '../../../../contexts/repository/contracts/operations/repository/transfer-repository.input.ts'
import { transferRepositoryForActor } from '../../../../bootstrap/operations/repository/repository/transfer-repository.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseTransferRepositoryInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, transferRepositoryForActor))
