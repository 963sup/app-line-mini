import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { readPublicContainerContract } from '../../../../contexts/collaboration/project/contracts/operations/project/read-public-container.contract.ts'
import { readPublicProjectSummary } from '../../../../bootstrap/operations/project/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicContainerContract.input))
  .handler(async ({ data }) =>
    v.parse(readPublicContainerContract.output, await readPublicProjectSummary(data)),
  )
