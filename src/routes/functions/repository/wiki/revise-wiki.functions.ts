import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import * as v from 'valibot'
import { reviseWikiContract } from '../../../../contexts/collaboration/repository/contracts/operations/wiki/revise-wiki.contract.ts'
import { reviseWikiForActor } from '../../../../bootstrap/operations/repository/index.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(reviseWikiContract.input))
  .handler(async ({ data }) =>
    v.parse(reviseWikiContract.output, await withPrincipal(getRequest(), data, reviseWikiForActor)),
  )
