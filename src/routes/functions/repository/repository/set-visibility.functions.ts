import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { setVisibilityContract } from '../../../../contexts/collaboration/repository/contracts/operations/repository/set-visibility.contract.ts'
import { setRepositoryVisibilityForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(setVisibilityContract.input))
  .handler(async ({ data }) =>
    v.parse(
      setVisibilityContract.output,
      await withPrincipal(getRequest(), data, setRepositoryVisibilityForActor),
    ),
  )
