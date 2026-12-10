import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseWriteContractInput } from '../../../../contexts/contract/contracts/operations/contract/write-contract.input.ts'
import { writeContractForActor } from '../../../../bootstrap/operations/contract/contract/write-contract.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseWriteContractInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, writeContractForActor))
