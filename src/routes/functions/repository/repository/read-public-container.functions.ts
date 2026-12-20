import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { readPublicContainerContract } from '../../../../contexts/collaboration/contracts/repository-read-public-container.contract.ts'
import { readPublicRepositorySummary } from '../../../../bootstrap/operations/repository/repository-public.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicContainerContract.input))
  .handler(async ({ data }) =>
    v.parse(readPublicContainerContract.output, await readPublicRepositorySummary(data)),
  )
