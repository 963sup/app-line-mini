import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { matchesBindingScope } from '../../../contexts/communication/contracts/channel-public.api.ts'
import { readProjectBindingScope } from '../project/project-collaboration.server.ts'
import {
  readRepositorySummary,
  readRepositoryWorkAccess,
} from '../repository/repository-collaboration.server.ts'
import {
  manageGroupSettings,
  permitsWork,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import type {
  GroupSettingsCommand,
  GroupWorkCommand,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import { canEnableGroupCheckIn } from '../../../contexts/operations/contracts/workforce-application.api.ts'
import { eligibleForGroupDelivery } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { resolveLineResource } from './line-messaging-line-resource-scope.server.ts'
import { lineGroupBindingAccess } from '../account/account-line-group-bindings.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'

async function workScope(
  scope: TransactionScope,
  resource: ResourceScope,
  subject: string,
  change?: GroupWorkCommand['data']['change'],
): ReturnType<typeof resolveLineResource> {
  if (resource.kind === 'Project') return resolveLineResource(scope, resource, subject)
  if (resource.kind !== 'Repository' || !/^[a-z0-9_-]{1,128}$/i.test(resource.id))
    return { status: 'invalid' }
  const access = await readRepositoryWorkAccess(scope, resource.id, subject)
  if (!access || !permitsWork(access, change?.step)) return { status: 'forbidden' }
  return {
    status: 'ok',
    target: {
      ownerId: access.ownerId,
      incarnation: String(access.ownerGeneration),
      public: access.publicSummary,
      archived: access.archived,
      organizationOwned: access.ownerId.startsWith('organization:'),
    },
  }
}

/** 兩種設定入口共用當次交易，接入來源管理權與各業務能力的資格判定。 */
export async function operateGroupSettings(
  subject: string,
  command: GroupSettingsCommand | GroupWorkCommand,
) {
  return firestoreUnitOfWork().run((scope) =>
    manageGroupSettings(subject, command, lineGroupBindingAccess(scope), {
      resolve: (resource, actor) =>
        command.kind === 'work'
          ? workScope(scope, resource, actor, command.data.change)
          : resolveLineResource(scope, resource, actor),
      canEnableGroupCheckIn,
      eligibleForGroupDelivery,
      now: Date.now,
    }),
  )
}

export function managedGroupResources(subject: string, groupId: string, work: boolean) {
  return firestoreUnitOfWork().run(async (scope) => {
    const store = lineGroupBindingAccess(scope)
    const bindings = await store.forGroup(groupId)
    const rows = []
    for (const binding of bindings) {
      const { resource } = binding
      if (resource.kind !== 'Project' && resource.kind !== 'Repository') continue
      const source = work
        ? await workScope(scope, resource, subject)
        : await resolveLineResource(scope, resource, subject)
      if (source.status !== 'ok' || !matchesBindingScope(binding, source.target)) continue
      const name =
        resource.kind === 'Project'
          ? (await readProjectBindingScope(scope, resource.id))?.title
          : (await readRepositorySummary(scope, resource.id, subject))?.name
      if (name)
        rows.push({
          resource,
          name,
          active: binding.state === 'active' && (await store.isPresent(binding)),
        })
    }
    return { status: 'ok' as const, rows }
  })
}
