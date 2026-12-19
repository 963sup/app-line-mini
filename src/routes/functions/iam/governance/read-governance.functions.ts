import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readGovernanceContract } from '../../../../contexts/governance/organization/contracts/operations/governance/read-governance.contract.ts'
import { readGovernanceForActor } from '../../../../bootstrap/operations/account/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readGovernanceContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readGovernanceContract.output,
      await withPrincipal(getRequest(), data, readGovernanceForActor),
    ),
  )
