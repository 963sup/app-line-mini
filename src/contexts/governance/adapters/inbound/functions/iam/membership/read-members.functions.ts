import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { readMembersContract } from '../../../../../contracts/organization-membership-read-members.contract.ts'
import { readMembersForActor } from '../../../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const readMembers = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(v.parser(readMembersContract.input))
  .handler(async ({ data }) =>
    v.parse(
      readMembersContract.output,
      await withPrincipal(getRequest(), data, readMembersForActor),
    ),
  )
