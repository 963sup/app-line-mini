import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseManageIssueEvidenceInput } from '../../../../contexts/repository/contracts/operations/issue/manage-issue-evidence.input.ts'
import { manageIssueEvidenceForActor } from '../../../../bootstrap/operations/repository/issue/manage-issue-evidence.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseManageIssueEvidenceInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, manageIssueEvidenceForActor))
