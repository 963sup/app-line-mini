import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { readMembersContract } from '../../../../contexts/governance/organization/contracts/operations/membership/read-members.contract.ts'
import { readMembersForActor } from '../../../../bootstrap/operations/iam/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const readMembers = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readMembersContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readMembersContract.output,
      await withPrincipal(getRequest(), data, readMembersForActor),
    ),
  )
