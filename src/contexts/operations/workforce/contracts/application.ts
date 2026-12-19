import { readParticipation } from '../application/queries/participation/read-participation.ts'

import { recordParticipation } from '../application/commands/participation/record-participation.ts'

export {
  eligibleParticipation,
  readParticipationAccess,
  listEligibleActivities,
} from '../application/queries/participation/eligible-participation.ts'
export { readOwnActiveParticipation } from '../application/queries/participation/active-participation.ts'
export { participationAccess } from '../domain/attendance/check-in-access.ts'
export {
  commitGroupCheckIn,
  runGroupCheckIn,
} from '../application/commands/participation/group-check-in.ts'
export { authorizeBoundCheckIn } from '../application/queries/participation/authorize-bound-check-in.ts'
export { canEnableGroupCheckIn } from '../domain/attendance/group-check-in.ts'

export const participationHandlers = { readParticipation, recordParticipation }

export {
  manageHuman,
  toggleHumanInterval,
  operateHuman,
} from '../application/commands/participation/manage-human.ts'

export { operateParticipation } from '../application/commands/participation/operate-participation.ts'

export { projectParticipationCalendar } from '../application/queries/participation/participation-calendar.ts'
export { cachedCalendar } from '../application/commands/participation/calendar-cache.ts'
export { readSchedule } from '../application/queries/participation/schedule.ts'
