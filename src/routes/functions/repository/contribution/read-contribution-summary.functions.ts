import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readContributionSummaryContract } from '../../../../contexts/collaboration/repository/contracts/operations/contribution/read-contribution-summary.contract.ts'
import { contributionSummaryForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readSummary = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readContributionSummaryContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readContributionSummaryContract.output,
      await withPrincipal(getRequest(), data, contributionSummaryForActor),
    ),
  )
