export const organizationSettings = [
  'general',
  'integrations',
  'role-management',
  'role-assignments',
  'repository-roles',
  'member-privileges',
  'import-export',
  'blocked-users',
  'interaction-limits',
  'code-review-limits',
  'moderators',
] as const
export type OrganizationSetting = (typeof organizationSettings)[number]
export function isOrganizationSetting(value: unknown): value is OrganizationSetting {
  return organizationSettings.some((key) => key === value)
}
