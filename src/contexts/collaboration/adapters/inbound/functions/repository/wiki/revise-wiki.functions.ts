import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { reviseWikiContract } from '../../../../../contracts/repository-wiki-revise-wiki.contract.ts'
import { reviseWikiForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(reviseWikiContract.input))
  .handler(async ({ data }) =>
    v.parse(reviseWikiContract.output, await withPrincipal(getRequest(), data, reviseWikiForActor)),
  )
