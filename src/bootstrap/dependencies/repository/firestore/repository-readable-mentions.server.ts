import { readableMentions as sourceReadableMentions } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-readable-mentions.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import {
  accountUserExists,
  teamRecipients,
} from '../../../operations/account/account-collaboration.server.ts'

/** Bind only the source dependencies required by the persistence adapter. */
export const readableMentions = sourceReadableMentions.bind(
  undefined,
  firestoreRepositories,
  accountUserExists,
  teamRecipients,
)
