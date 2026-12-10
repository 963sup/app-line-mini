import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { operationResponse } from '../../../infrastructure/http/middleware/server-function-middleware'
import {
  parseActivity,
  type ActivityInput,
  type ActivityResult,
} from '../../../contexts/repository/contracts/client'
import { isOrganizationId } from '../../../contexts/account/contracts/client'

export const repositoryActivity = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: ActivityInput) => parseActivity(input, isOrganizationId))
  .handler(async ({ data }): Promise<ActivityResult> => {
    const { handleActivity } =
      await import('../../../bootstrap/operations/activity/repository-activity.server')
    return handleActivity(getRequest(), data)
  })
