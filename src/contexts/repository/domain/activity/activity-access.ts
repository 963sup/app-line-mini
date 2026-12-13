/** 簽到與活動入口共用當前儲存庫的成員資格與所有者，避免換綁後沿用舊權限。 */
export function activityAccess(
  ownerId: string,
  access:
    | {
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
  if (!access?.canRead || !access.organizationMember || access.ownerId !== ownerId) return
  return {
    ownerId: access.ownerId,
    canManage: access.owner,
    archived: access.archived,
    ownerGeneration: access.ownerGeneration,
  }
}
