import { commitAuthorized } from '../../../core/operation/operation-authorized-write.core.ts'
import type { LabelWrite, MilestoneWrite } from '../ports/outbound/repository-metadata.out-port.ts'

export const manageLabels = commitAuthorized<LabelWrite>
export const manageMilestones = commitAuthorized<MilestoneWrite>
