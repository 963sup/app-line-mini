import type { Principal } from '../../../../core/identity/principal.ts'
import type { ActivityInput } from '../../../../contexts/repository/contracts/activity.ts'
import { performActivity } from '../activity.server.ts'
import { repositoryEventBus } from '../../../events/repository-event-bus.server.ts'

export function repositoryActivityForActor(actor: Principal, input: ActivityInput) {
  return performActivity(actor, input, repositoryEventBus())
}
