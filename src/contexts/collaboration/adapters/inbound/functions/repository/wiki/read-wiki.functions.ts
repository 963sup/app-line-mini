import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../../../../infrastructure/http/middleware/http-server-function-middleware.adapter.ts'
import { operationOutputFor } from '../../../../../../../core/operation/operation-contract.core.ts'
import { readWikiContract } from '../../../../../contracts/repository-wiki-read-wiki.contract.ts'
import { readWikiForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'

export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator(v.parser(readWikiContract.input))
  .handler(async ({ data }) =>
    v.parse(
      operationOutputFor(readWikiContract, data),
      await withPrincipal(getRequest(), data, readWikiForActor),
    ),
  )
