import {
  preparePersonalTaskDraft as prepareDraft,
  readProjectDateDeadline as readDeadline,
  firestoreProjects as sourceProjects,
} from '../../../../infrastructure/persistence/project/firestore/project.server.ts'
import {
  createRepositoryIssue,
  readIssueSource,
  readRepositorySummary,
  readVisibleIssueSource,
  readVisibleIssueSources,
} from '../../../operations/repository/collaboration.server.ts'
import { matchesResourceOwnerSnapshot } from '../../../operations/account/collaboration.server.ts'
import { readResourceOwnerAccess } from '../../../operations/iam/resource-owner-access.server.ts'
/** Bind shared source dependencies without opening their collections or transactions here. */
export const firestoreProjects = sourceProjects.bind(undefined, {
  readRepositorySummary,
  readVisibleIssueSource,
  readVisibleIssueSources,
  readIssueSource,
  createRepositoryIssue,
  matchesResourceOwnerSnapshot,
  readResourceOwnerAccess,
})

export const readProjectDateDeadline = readDeadline.bind(undefined, {
  readResourceOwnerAccess,
  readVisibleIssueSource,
})
export const preparePersonalTaskDraft = prepareDraft.bind(undefined, readVisibleIssueSource)
