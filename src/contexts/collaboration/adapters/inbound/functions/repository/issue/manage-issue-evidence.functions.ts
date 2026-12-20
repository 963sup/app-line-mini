import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageIssueEvidenceContract } from '../../../../../contracts/repository-issue-manage-issue-evidence.contract.ts'
import { manageIssueEvidenceForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageIssueEvidenceContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageIssueEvidenceContract.output,
      await withPrincipal(getRequest(), data, manageIssueEvidenceForActor),
    ),
  )
