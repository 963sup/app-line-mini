import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadWikiInput } from '../../../../contexts/repository/contracts/operations/wiki/read-wiki.input.ts'
import { readWikiForActor } from '../../../../bootstrap/operations/repository/wiki/read-wiki.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadWikiInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readWikiForActor))
