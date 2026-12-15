/** 個人庫限本人，組織庫限現行成員。兩者均須符合當前歸屬與完整讀權。 */
export function checkInAccess(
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
  if (subject !== ownerId && !access.organizationMember) return
  return {
    ownerId: access.ownerId,
    canManage: access.organizationMember && access.owner,
    ...(access.affiliation && { affiliation: access.affiliation }),
    archived: access.archived,
    ownerGeneration: access.ownerGeneration,
  }
}
