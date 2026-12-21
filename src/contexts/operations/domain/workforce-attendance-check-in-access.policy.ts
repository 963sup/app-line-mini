import { canParticipate } from './workforce-attendance-participation.aggregate.ts'

/** 個人庫限本人，組織庫限現行成員。兩者均須符合當前歸屬與完整讀權。 */
export function participationAccess(
  subject: string,
  ownerId: string,
  access:
    | {
        affiliation?: { enterpriseId: string; affiliationVersion: number }
        canRead: boolean
        organizationMember: boolean
        ownerId: string
        owner: boolean
        archived: boolean
        ownerGeneration: number
      }
    | undefined
    | null,
) {
  if (!access?.canRead || access.ownerId !== ownerId) return
  if (!canParticipate(subject, ownerId, access.organizationMember)) return
  return {
    ownerId: access.ownerId,
    canManage: access.organizationMember && access.owner,
    ...(access.affiliation && { affiliation: access.affiliation }),
    archived: access.archived,
    ownerGeneration: access.ownerGeneration,
  }
}

/** 組織庫參與紀錄僅供現行成員查看本人，管理者可查看其他成員。 */
export function canViewOrganizationParticipation(
  subject: string,
  ownerId: string,
  actorId: string,
  access: { canRead: boolean; ownerId: string; organizationMember: boolean; owner: boolean },
) {
  return (
    access.canRead &&
    ownerId === access.ownerId &&
    access.organizationMember &&
    (actorId === subject || access.owner)
  )
}

export function canEnableGroupCheckIn(repository: {
  organizationOwned: boolean
  archived: boolean
}) {
  return repository.organizationOwned && !repository.archived
}
