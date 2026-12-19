import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { manageIssueItemsContract } from '../../../../contexts/collaboration/project/contracts/operations/project-item/manage-issue-items.contract.ts'
import { manageIssueItemsForActor } from '../../../../bootstrap/operations/project/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageIssueItemsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageIssueItemsContract, data),
      await withPrincipal(getRequest(), data, manageIssueItemsForActor),
    ),
  )
