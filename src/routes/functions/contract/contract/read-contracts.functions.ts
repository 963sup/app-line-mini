import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadContractsInput } from '../../../../contexts/contract/contracts/operations/contract/read-contracts.input.ts'
import { readContractsForActor } from '../../../../bootstrap/operations/contract/contract/read-contracts.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadContractsInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readContractsForActor))
