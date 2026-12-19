import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { readPublicSummaryContract } from '../../../../contexts/governance/organization/contracts/operations/directory/read-public-summary.contract.ts'
import { publicAccountSummary } from '../../../../bootstrap/operations/account/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicSummaryContract.input))
  .handler(async ({ data }) =>
    v.parse(readPublicSummaryContract.output, await publicAccountSummary(data)),
  )
