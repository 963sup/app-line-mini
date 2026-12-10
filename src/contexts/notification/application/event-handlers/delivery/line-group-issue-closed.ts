import { activeLineCapability } from '../../../../interaction/contracts/index.ts'
import { eligibleForGroupDelivery } from '../../../domain/delivery/group-delivery.ts'
import type { GroupNotificationSources } from '../../ports/out/delivery/group-notification-sources.ts'
import type { LineGroupClosure, LineGroupDelivery } from '../../../contracts/index.ts'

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
    !eligibleForGroupDelivery(repository)
  )
    return
  const bindings = await sources.bindings({ kind: 'Repository', id: event.repositoryId })
  const eligible = await Promise.all(
    bindings.map(async (binding) =>
      binding.ownerId === repository.ownerId &&
      binding.incarnation === repository.incarnation &&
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
    repository?.ownerId === binding.ownerId &&
    binding.incarnation === repository.incarnation &&
    eligibleForGroupDelivery(repository)
  )
}
