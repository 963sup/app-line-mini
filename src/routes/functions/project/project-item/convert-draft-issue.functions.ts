import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { contract } from '../../../../contexts/project/contracts/operations/project-item/convert-draft-issue.contract.ts'
import { convertDraftIssueForActor } from '../../../../bootstrap/operations/project/project-item/convert-draft-issue.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, convertDraftIssueForActor)),
  )
