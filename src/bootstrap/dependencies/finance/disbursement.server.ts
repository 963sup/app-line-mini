import type { UnitOfWork } from '../../../core/transaction/unit-of-work.ts'
import type { DisbursementDependencies } from '../../../contexts/finance/contracts/application.ts'
import { isAccountMember } from '../../../contexts/iam/contracts/application.ts'
import {
  executeFinancialPoints,
  readFinancialPointsReceipt,
} from '../../../contexts/points/contracts/application.ts'
import { firestoreDisbursements } from '../../../infrastructure/persistence/finance/firestore/disbursement.server.ts'
import { accountPublicProfileLabels } from '../../operations/account/collaboration.server.ts'
import { contentFileRevisionExists } from '../../operations/content/file/read-file-reference.server.ts'
import { pointsDependencies } from '../points/points.server.ts'
import { budgetDependencies } from './budget.server.ts'

/** Trusted composition uses the same scope for both source owners; the Points receipt is the only movement result. */
export function disbursementDependencies(unitOfWork?: UnitOfWork): DisbursementDependencies {
  const budget = budgetDependencies(unitOfWork)
  const points = pointsDependencies(budget.unitOfWork)
  return {
    ...budget,
    disbursements: firestoreDisbursements,
    isMember: isAccountMember,
    memberLabels: accountPublicProfileLabels,
    evidenceExists: (scope, repositoryId, evidence) =>
      contentFileRevisionExists(scope, repositoryId, evidence.fileId, evidence.revisionId),
    readPointsReceipt: (scope, actor, target) =>
      readFinancialPointsReceipt(scope, actor, target, points),
    movePoints: (scope, actor, intentId, movement, now) =>
      executeFinancialPoints(actor, movement, points, now, scope, intentId),
  }
}
