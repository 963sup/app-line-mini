import { readParticipation } from '../application/workforce-read-participation.query.ts'

import { recordParticipation } from '../application/workforce-record-participation.command.ts'

export {
  readParticipationAccess,
  listEligibleActivities,
} from '../application/workforce-eligible-participation.query.ts'
export { readOwnActiveParticipation } from '../application/workforce-active-participation.query.ts'

export {
  commitGroupCheckIn,
  runGroupCheckIn,
} from '../application/workforce-group-check-in.command.ts'
export { authorizeBoundCheckIn } from '../application/workforce-authorize-bound-check-in.query.ts'
export { canEnableGroupCheckIn } from '../domain/workforce-attendance-group-check-in.policy.ts'

export const participationHandlers = { readParticipation, recordParticipation }

export { toggleHumanInterval, operateHuman } from '../application/workforce-manage-human.command.ts'

export { operateParticipation } from '../application/workforce-operate-participation.command.ts'

export { cachedCalendar } from '../application/workforce-calendar-cache.command.ts'
export { readSchedule } from '../application/workforce-schedule.query.ts'
export { organizationObservations } from '../application/workforce-working-time.query.ts'
export {
  manageOrganizationTime,
  operateOrganizationTime,
} from '../application/workforce-organization-time.command.ts'
export {
  stagePrivateActivityResult,
  authorizePrivateActivity,
} from '../application/workforce-private-activity.handler.ts'
