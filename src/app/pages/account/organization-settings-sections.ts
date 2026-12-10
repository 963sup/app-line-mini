export const settingLabels = {
  general: 'General',
  'role-management': 'Role management',
  'role-assignments': 'Role assignments',
  'repository-roles': 'Repository roles',
  'member-privileges': 'Member privileges',
  'import-export': 'Import/Export',
  'blocked-users': 'Blocked users',
  'interaction-limits': 'Interaction limits',
  'code-review-limits': 'Code review limits',
  moderators: 'Moderators',
} as const

export type OrganizationSetting = keyof typeof settingLabels

export function isOrganizationSetting(value: unknown): value is OrganizationSetting {
  return typeof value === 'string' && Object.hasOwn(settingLabels, value)
}
