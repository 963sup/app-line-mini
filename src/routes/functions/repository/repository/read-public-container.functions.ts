import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { readPublicContainerContract } from '../../../../contexts/collaboration/repository/contracts/operations/repository/read-public-container.contract.ts'
import { readPublicRepositorySummary } from '../../../../bootstrap/operations/repository/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicContainerContract.input))
  .handler(async ({ data }) =>
    v.parse(readPublicContainerContract.output, await readPublicRepositorySummary(data)),
  )
