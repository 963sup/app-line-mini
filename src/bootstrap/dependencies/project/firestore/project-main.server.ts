import {
  applyDraftConversion,
  resolveProjectItems,
} from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { firestoreProjects as sourceProjects } from '../../../../contexts/collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts'
import {
  createRepositoryIssue,
  readIssueSource,
  readRepositorySummary,
  readVisibleIssueSource,
  readVisibleIssueSources,
} from '../../../operations/repository/repository-collaboration.server.ts'
import { matchesResourceOwnerSnapshot } from '../../../operations/account/account-collaboration.server.ts'
import { readResourceOwnerAccess } from '../../../operations/iam/iam-resource-owner-access.server.ts'
/** Bind shared source dependencies without opening their collections or transactions here. */
export const firestoreProjects = sourceProjects.bind(undefined, {
  applyDraftConversion,
  resolveProjectItems,
  readRepositorySummary,
  readVisibleIssueSource,
  readVisibleIssueSources,
  readIssueSource,
  createRepositoryIssue,
  matchesResourceOwnerSnapshot,
  readResourceOwnerAccess,
})
