import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { readProjectBindingScope } from '../project/project-collaboration.server.ts'
import {
  readRepositorySummary,
  readRepositoryWorkAccess,
} from '../repository/repository-collaboration.server.ts'
import {
  listGroupResources,
  manageGroupSettings,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import type {
  GroupSettingsCommand,
  GroupSources,
  GroupWorkCommand,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import { canEnableGroupCheckIn } from '../../../contexts/operations/contracts/workforce-application.api.ts'
import { eligibleForGroupDelivery } from '../../../contexts/collaboration/contracts/repository-application.api.ts'
import { resolveLineResource } from './line-messaging-line-resource-scope.server.ts'
import { lineGroupBindingAccess } from '../account/account-line-group-bindings.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'

function groupSources(scope: TransactionScope): GroupSources {
  return {
    resolve: (resource, actor) => resolveLineResource(scope, resource, actor),
    workAccess: (id, actor) => readRepositoryWorkAccess(scope, id, actor),
  }
}

/** 兩種設定入口共用當次交易，接入來源管理權與各業務能力的資格判定。 */
export async function operateGroupSettings(
  subject: string,
  command: GroupSettingsCommand | GroupWorkCommand,
) {
  return firestoreUnitOfWork().run((scope) =>
    manageGroupSettings(subject, command, lineGroupBindingAccess(scope), {
      ...groupSources(scope),
      canEnableGroupCheckIn,
      eligibleForGroupDelivery,
      now: Date.now,
    }),
  )
}

export function managedGroupResources(subject: string, groupId: string, work: boolean) {
  return firestoreUnitOfWork().run((scope) =>
    listGroupResources(subject, groupId, work, lineGroupBindingAccess(scope), {
      ...groupSources(scope),
      project: (id) => readProjectBindingScope(scope, id),
      repositorySummary: (id, actor) => readRepositorySummary(scope, id, actor),
    }),
  )
}
