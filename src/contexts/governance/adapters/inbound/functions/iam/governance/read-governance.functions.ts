import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readGovernanceContract } from '../../../../../contracts/organization-governance-read-governance.contract.ts'
import { readGovernanceForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readGovernanceContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readGovernanceContract.output,
      await withPrincipal(getRequest(), data, readGovernanceForActor),
    ),
  )
