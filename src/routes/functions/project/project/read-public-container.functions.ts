import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { readPublicProjectSummaryContract as contract } from '../../../../contexts/project/contracts/operations/project/read-public-container.contract.ts'
import { readPublicProjectSummary } from '../../../../bootstrap/operations/project/project/read-public-container.server.ts'
export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((value: unknown) => v.parse(contract.input, value))
  .handler(async ({ data }) => v.parse(contract.output, await readPublicProjectSummary(data)))
