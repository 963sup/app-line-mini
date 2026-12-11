import { withPrincipal } from '../account/principal.server.ts'
import type { ActivityInput } from '../../../contexts/repository/contracts/index.ts'
import { repositoryActivityForActor } from '../repository/activity/repository-activity.server.ts'

export function handleActivity(request: Request, input: ActivityInput) {
  return withPrincipal(request, input, repositoryActivityForActor)
}
