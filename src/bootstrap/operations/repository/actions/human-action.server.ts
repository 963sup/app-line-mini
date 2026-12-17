import type { Principal } from '../../../../core/identity/principal.ts'
import type { HumanInput } from '../../../../contexts/resource/contracts/index.ts'
import { manageHuman } from '../../../../contexts/resource/contracts/application.ts'
import { isOrganizationId } from '../../../../contexts/account/contracts/index.ts'
import { humanRecords } from '../../../../infrastructure/persistence/resource/firestore/human.server.ts'
import { readActivitySession } from '../../../../infrastructure/persistence/repository/firestore/activity.server.ts'
import {
  adminFirestore,
  firestoreTransaction,
  firestoreUnitOfWork,
} from '../../../../infrastructure/index.server.ts'
import { repositoryActivityAccess } from '../../resource/human/access.server.ts'
import { projectHumanActivity } from '../../../../contexts/repository/contracts/application.ts'

export function repositoryHumanActionForActor({ subject }: Principal, input: HumanInput) {
  const db = adminFirestore()
  return firestoreUnitOfWork(db).run(async (scope) => {
    const tx = firestoreTransaction(scope)
    const access = await repositoryActivityAccess(tx, input.repositoryId, subject, input.ownerId)
    if (!access) return { status: 'forbidden' } as const
    const { transaction } = tx
    const store = humanRecords(db, transaction, input, (id) =>
      readActivitySession(db, transaction, input, id),
    )
    const result = await manageHuman(
      store,
      subject,
      input,
      access,
      isOrganizationId(input.ownerId),
      Date.now(),
    )
    if (!('rows' in result) || !result.rows) return result
    return { ...result, rows: projectHumanActivity(result.rows) }
  })
}
