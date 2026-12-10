import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../../infrastructure/http/middleware/server-function-middleware.ts'
import { parseSetStarInput } from '../../../../contexts/repository/contracts/operations/star/set-star.input.ts'
import { resourceFields } from '../../../../core/resource/input.ts'
import {
  setStarForActor,
  updateStarListForActor,
  readStarListsForActor,
} from '../../../../bootstrap/operations/repository/star/set-star.server.ts'
import { withPrincipal } from '../../../../bootstrap/index.server.ts'
export const run = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((data: unknown) => parseSetStarInput(data))
  .handler(async ({ data }) => withPrincipal(getRequest(), data, setStarForActor))

export const readLists = createServerFn({ method: 'GET' })
  .middleware([operationResponse])
  .validator((input: unknown) => resourceFields(input, ['subject']))
  .handler(({ data }) => withPrincipal(getRequest(), data, readStarListsForActor))
export const updateList = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: unknown) => {
    const { subject, name } = resourceFields(input, ['subject', 'name'])
    if (name.trim().length > 80) throw new Error('清單名稱最多 80 字元')
    if (input && typeof input === 'object' && 'repositoryId' in input) {
      if (!('included' in input) || typeof input.included !== 'boolean')
        throw new Error('無效的清單狀態')
      return {
        subject,
        name: name.trim(),
        ...resourceFields(input, ['repositoryId']),
        included: input.included,
      }
    }
    return { subject, name: name.trim() }
  })
  .handler(({ data }) => withPrincipal(getRequest(), data, updateStarListForActor))
