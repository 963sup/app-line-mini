import * as v from 'valibot'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { resourceFieldSchema as id } from '../../../../core/resource/input.ts'
import { contract } from '../../../../contexts/repository/contracts/operations/repository/list-repositories.contract.ts'
import { listRepositoriesForActor } from '../../../../bootstrap/operations/repository/repository/repositories.server.ts'

const input = v.intersect([
  contract.input,
  v.object({
    subject: id,
    teamId: v.optional(id),
    repositoryId: v.optional(
      v.pipe(v.string(), v.regex(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)),
    ),
  }),
])

export const readRepositoryList = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((data: unknown) => v.parse(input, data))
  .handler(async ({ data }) =>
    v.parse(contract.output, await withPrincipal(getRequest(), data, listRepositoriesForActor)),
  )
