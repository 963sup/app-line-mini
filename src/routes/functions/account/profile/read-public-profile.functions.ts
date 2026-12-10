import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadPublicProfileInput } from '../../../../contexts/account/contracts/operations/profile/read-public-profile.input.ts'
import { readPublicProfileForActor } from '../../../../bootstrap/operations/account/profile/read-public-profile.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadPublicProfileInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readPublicProfileForActor))
