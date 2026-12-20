import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readContributionSummaryContract } from '../../../../../contracts/repository-contribution-read-contribution-summary.contract.ts'
import { contributionSummaryForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readSummary = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readContributionSummaryContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readContributionSummaryContract.output,
      await withPrincipal(getRequest(), data, contributionSummaryForActor),
    ),
  )
