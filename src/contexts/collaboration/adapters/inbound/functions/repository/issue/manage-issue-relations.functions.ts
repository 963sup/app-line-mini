import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { manageIssueRelationsContract } from '../../../../../contracts/repository-issue-manage-issue-relations.contract.ts'
import { manageIssueRelationsForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageIssueRelationsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageIssueRelationsContract.output,
      await withPrincipal(getRequest(), data, manageIssueRelationsForActor),
    ),
  )
