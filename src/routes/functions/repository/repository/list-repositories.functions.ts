import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware'
import { resourceFields } from '../../../../core/resource/input'
import { listRepositories } from '../../../../bootstrap/operations/repository/repository/repositories.server'

export const readRepositoryList = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator(
    (input: { subject: string; ownerId: string; teamId?: string; repositoryId?: string }) => {
      if (
        input.repositoryId !== undefined &&
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.repositoryId)
      )
        throw new Error('無效的 Repository ID')
      return {
        ...resourceFields(input, ['subject', 'ownerId']),
        ...(input.repositoryId === undefined ? {} : resourceFields(input, ['repositoryId'])),
        ...(input.teamId === undefined ? {} : resourceFields(input, ['teamId'])),
      }
    },
  )
  .handler(({ data }) =>
    withPrincipal(getRequest(), data, (actor, input) =>
      actor.subject === input.subject
        ? listRepositories(actor, input)
        : { status: 'forbidden' as const },
    ),
  )
