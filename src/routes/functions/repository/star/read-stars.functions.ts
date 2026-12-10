import { resourceFields } from '../../../../core/resource/input.ts'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseReadStarsInput } from '../../../../contexts/repository/contracts/operations/star/read-stars.input.ts'
import {
  readPopularRepositoriesForActor,
  readRepositoryRowsForActor,
  readStarsForActor,
} from '../../../../bootstrap/operations/repository/star/read-stars.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseReadStarsInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, readStarsForActor))

export const readPopularRepositories = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: unknown) => resourceFields(input, ['ownerId']))
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, async (actor, input) => ({
      status: 'ok' as const,
      repositories: await readPopularRepositoriesForActor(actor, input),
    })),
  )
export const readRepositoryRows = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: unknown) => resourceFields(input, ['ownerId']))
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, async (actor, input) => ({
      status: 'ok' as const,
      repositories: await readRepositoryRowsForActor(actor, input),
    })),
  )
