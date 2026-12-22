import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { changeTeamMembershipContract } from '../../../../../contracts/organization-membership-change-team-membership.contract.ts'
import { changeTeamMembershipForActor } from '../../../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const changeTeamMembership = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(changeTeamMembershipContract.input))
  .handler(async ({ data }) =>
    v.parse(
      changeTeamMembershipContract.output,
      await withPrincipal(getRequest(), data, changeTeamMembershipForActor),
    ),
  )
