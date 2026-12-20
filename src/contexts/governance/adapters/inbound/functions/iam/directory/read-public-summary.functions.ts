import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { readPublicSummaryContract } from '../../../../../contracts/organization-directory-read-public-summary.contract.ts'
import { publicAccountSummary } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readPublicSummaryContract.input))
  .handler(async ({ data }) =>
    v.parse(readPublicSummaryContract.output, await publicAccountSummary(data)),
  )
