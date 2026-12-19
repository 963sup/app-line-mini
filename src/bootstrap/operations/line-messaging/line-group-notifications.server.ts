import { manageGroupSettings } from '../../../contexts/communication/channel/contracts/application.ts'
import type { GroupSettingsCommand } from '../../../contexts/communication/channel/contracts/application.ts'
import { canEnableGroupCheckIn } from '../../../contexts/operations/workforce/contracts/application.ts'
import { eligibleForGroupDelivery } from '../../../contexts/collaboration/repository/contracts/application.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'
import { lineGroupBindingAccess } from '../account/line-group-bindings.server.ts'
import { firestoreUnitOfWork } from '../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'

/** 兩種設定入口共用當次交易，接入來源管理權與各業務能力的資格判定。 */
export async function operateGroupSettings(subject: string, command: GroupSettingsCommand) {
  return firestoreUnitOfWork().run((scope) =>
    manageGroupSettings(subject, command, lineGroupBindingAccess(scope), {
      resolve: (resource, actor) => resolveLineResource(scope, resource, actor),
      canEnableGroupCheckIn,
      eligibleForGroupDelivery,
      now: Date.now,
    }),
  )
}
