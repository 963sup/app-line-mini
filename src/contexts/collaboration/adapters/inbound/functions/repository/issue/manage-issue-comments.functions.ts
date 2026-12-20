import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageIssueCommentsContract } from '../../../../../contracts/repository-issue-manage-issue-comments.contract.ts'
import { issueOperation } from '../../../../../../../bootstrap/operations/issue/issue-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

/** Uses the existing Issue composition to resolve the trusted actor and source resource. */
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageIssueCommentsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageIssueCommentsContract.output,
      await withPrincipal(getRequest(), data, issueOperation(getRequest())),
    ),
  )
