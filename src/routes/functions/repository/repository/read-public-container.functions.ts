import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { readPublicRepositorySummaryContract as contract } from '../../../../contexts/repository/contracts/operations/repository/read-public-container.contract.ts'
import { readPublicRepositorySummary } from '../../../../bootstrap/operations/repository/repository/read-public-container.server.ts'
export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((value: unknown) => v.parse(contract.input, value))
  .handler(async ({ data }) => v.parse(contract.output, await readPublicRepositorySummary(data)))
