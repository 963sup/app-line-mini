import {
  readMilestoneDeadline,
  firestoreClassifications as sourceClassifications,
} from '../../../../infrastructure/persistence/repository/firestore/repository-classifications.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreClassifications = sourceClassifications.bind(undefined, firestoreRepositories)

export const readPublishedMilestoneDeadline = readMilestoneDeadline.bind(
  undefined,
  firestoreRepositories,
)
