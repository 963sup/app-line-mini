import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { organizationTimeContract } from '../../../../../contracts/workforce-time-organization-time.contract.ts'
import { organizationTimeForActor } from '../../../../../../../bootstrap/operations/workforce/workforce-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const organizationTime = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(organizationTimeContract.input))
  .handler(async ({ data }) =>
    v.parse(
      organizationTimeContract.output,
      await withPrincipal(getRequest(), data, organizationTimeForActor),
    ),
  )
