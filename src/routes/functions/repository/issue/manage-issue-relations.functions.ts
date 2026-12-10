import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseManageIssueRelationsInput } from '../../../../contexts/repository/contracts/operations/issue/manage-issue-relations.input.ts'
import { manageIssueRelationsForActor } from '../../../../bootstrap/operations/repository/issue/manage-issue-relations.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseManageIssueRelationsInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, manageIssueRelationsForActor))
