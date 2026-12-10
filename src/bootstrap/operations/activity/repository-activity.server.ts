import { withPrincipal } from '../account/principal.server.ts'
import type { ActivityInput } from '../../../contexts/repository/contracts/index.ts'
import { performActivity } from '../repository/activity.server.ts'
import { repositoryEventBus } from '../../events/repository-event-bus.server.ts'

export function handleActivity(request: Request, input: ActivityInput) {
  return withPrincipal(request, input, (actor, data) =>
    performActivity(actor, data, repositoryEventBus()),
  )
}
