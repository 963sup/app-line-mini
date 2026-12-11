import { operationOutputFor } from '../../../../core/operation/contract.ts'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { contract } from '../../../../contexts/project/contracts/operations/project-item/manage-issue-items.contract.ts'
import { manageIssueItemsForActor } from '../../../../bootstrap/operations/project/project-item/manage-issue-items.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(contract.input, data))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(contract, data),
      await withPrincipal(getRequest(), data, manageIssueItemsForActor),
    ),
  )
