import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { manageIssueRelationsContract } from '../../../../contexts/collaboration/repository/contracts/operations/issue/manage-issue-relations.contract.ts'
import { manageIssueRelationsForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageIssueRelationsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      manageIssueRelationsContract.output,
      await withPrincipal(getRequest(), data, manageIssueRelationsForActor),
    ),
  )
