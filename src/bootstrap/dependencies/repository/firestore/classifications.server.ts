import {
  firestoreClassifications as sourceClassifications,
  readMilestoneDeadline,
} from '../../../../infrastructure/persistence/repository/firestore/classifications.server.ts'
import { firestoreRepositories } from './repository.server.ts'

/** Bind the shared Repository dependency; persistence and queries belong to Infrastructure. */
export const firestoreClassifications = sourceClassifications.bind(undefined, firestoreRepositories)

export const readPublishedMilestoneDeadline = readMilestoneDeadline.bind(
  undefined,
  firestoreRepositories,
)
