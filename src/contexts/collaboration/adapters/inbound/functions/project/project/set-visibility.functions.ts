import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { setVisibilityContract } from '../../../../../contracts/project-set-visibility.contract.ts'
import { setProjectVisibilityForActor } from '../../../../../../../bootstrap/operations/project/project-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setVisibilityContract.input))
  .handler(async ({ data }) =>
    v.parse(
      setVisibilityContract.output,
      await withPrincipal(getRequest(), data, setProjectVisibilityForActor),
    ),
  )
