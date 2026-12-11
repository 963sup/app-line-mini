import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { contract } from '../../../../contexts/contract/contracts/operations/issue-trace/manage-issue-traces.contract.ts'
import { manageIssueTracesForActor } from '../../../../bootstrap/operations/contract/issue-trace/manage-issue-traces.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, manageIssueTracesForActor)),
  )
