import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/issue/manage-issue-comments.contract.ts'
import { issueOperation } from '../../../../bootstrap/operations/issue/manage-issue.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

/** Uses the existing Issue composition to resolve the trusted actor and source resource. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, issueOperation(getRequest()))),
  )
