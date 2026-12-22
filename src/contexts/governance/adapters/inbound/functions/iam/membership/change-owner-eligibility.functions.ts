import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { changeOwnerEligibilityContract } from '../../../../../contracts/organization-membership-change-owner-eligibility.contract.ts'
import { changeOwnerEligibilityForActor } from '../../../../../../../bootstrap/operations/iam/iam-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const changeOwnerEligibility = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(changeOwnerEligibilityContract.input))
  .handler(async ({ data }) =>
    v.parse(
      changeOwnerEligibilityContract.output,
      await withPrincipal(getRequest(), data, changeOwnerEligibilityForActor),
    ),
  )
