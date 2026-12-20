import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { manageIssueItemsContract } from '../../../../../contracts/project-item-manage-issue-items.contract.ts'
import { manageIssueItemsForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(manageIssueItemsContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(manageIssueItemsContract, data),
      await withPrincipal(getRequest(), data, manageIssueItemsForActor),
    ),
  )
