import { firestoreContracts as sourceContracts } from '../../../../infrastructure/persistence/contract/firestore/contract.server.ts'
import { contentFileRevisionExists } from '../../../operations/content/file/read-file-reference.server.ts'
import {
  readRepositoryWriteState,
  readRepositorySummary,
  readVisibleIssueSources,
  findRepositoryIssueId,
} from '../../../operations/repository/collaboration.server.ts'
/** Supply source-owned evidence and Issue operations to Contract. */
export const firestoreContracts = sourceContracts.bind(undefined, {
  contentFileRevisionExists,
  readRepositoryWriteState,
  readRepositorySummary,
  readVisibleIssueSources,
  findRepositoryIssueId,
})
