import { readableMentions as sourceReadableMentions } from '../../../../infrastructure/persistence/repository/firestore/readable-mentions.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import {
  accountUserExists,
  teamRecipients,
} from '../../../operations/account/collaboration.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const readableMentions = sourceReadableMentions.bind(
  undefined,
  firestoreRepositories,
  accountUserExists,
  teamRecipients,
)
