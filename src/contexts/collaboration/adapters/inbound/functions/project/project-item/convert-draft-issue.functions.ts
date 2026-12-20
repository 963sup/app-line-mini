import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { convertDraftIssueContract } from '../../../../../contracts/project-item-convert-draft-issue.contract.ts'
import { convertDraftIssueForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(convertDraftIssueContract.input))
  .handler(async ({ data }) =>
    v.parse(
      convertDraftIssueContract.output,
      await withPrincipal(getRequest(), data, convertDraftIssueForActor),
    ),
  )
