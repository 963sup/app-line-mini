import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import type { FieldAction, ViewAction } from '../ports/outbound/project-tracking.out-port.ts'

export const manageFields = commitAuthorized<FieldAction>
export const manageViews = commitAuthorized<ViewAction>
