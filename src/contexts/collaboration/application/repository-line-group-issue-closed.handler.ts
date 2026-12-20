import {
  activeLineCapability,
  matchesBindingScope,
} from '../../communication/contracts/channel-public.api.ts'
import { isRepositoryEligibleForGroupDelivery } from '../domain/repository-delivery-group-delivery.policy.ts'
import type { GroupNotificationSources } from '../ports/outbound/repository-group-notification-sources.out-port.ts'
import type { LineGroupClosure, LineGroupDelivery } from '../contracts/repository-public.api.ts'

type Closure = { id: string; repositoryId: string; occurredAt: number; number: number }

export async function notifyLineGroupOfIssueClosure(
  event: Closure,
  sources: GroupNotificationSources,
  enqueue: (notification: LineGroupClosure) => void,
) {
  const repository = await sources.repository(event.repositoryId)
  if (
    !repository ||
    !repository.ownerId.startsWith('organization:') ||
    !isRepositoryEligibleForGroupDelivery(repository)
  )
    return
  const bindings = await sources.bindings({ kind: 'Repository', id: event.repositoryId })
  const eligible = await Promise.all(
    bindings.map(async (binding) =>
      matchesBindingScope(binding, repository) &&
      activeLineCapability(binding, 'issue-closed', event.occurredAt) &&
      (await sources.isPresent(binding))
        ? binding
        : undefined,
    ),
  )
  for (const binding of eligible) {
    if (!binding) continue
    enqueue({
      eventId: event.id,
      repositoryId: event.repositoryId,
      number: event.number,
      ownerId: repository.ownerId,
      groupId: binding.groupId,
      revision: binding.revision,
    })
  }
}

export async function mayDeliverLineGroupNotification(
  { repositoryId, revision, groupId }: LineGroupDelivery,
  sources: GroupNotificationSources,
) {
  const bindings = await sources.bindings({ kind: 'Repository', id: repositoryId })
  const binding = bindings.find((row) => row.groupId === groupId && row.revision === revision)
  if (
    !binding ||
    !activeLineCapability(binding, 'issue-closed', Date.now()) ||
    !(await sources.isPresent(binding))
  )
    return false
  const repository = await sources.repository(repositoryId)
  return (
    !!repository &&
    matchesBindingScope(binding, repository) &&
    isRepositoryEligibleForGroupDelivery(repository)
  )
}
