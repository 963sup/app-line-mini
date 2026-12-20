import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import * as v from 'valibot'
import { renameWikiContract } from '../../../../../contracts/repository-wiki-rename-wiki.contract.ts'
import { renameWikiForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(renameWikiContract.input))
  .handler(async ({ data }) =>
    v.parse(renameWikiContract.output, await withPrincipal(getRequest(), data, renameWikiForActor)),
  )
