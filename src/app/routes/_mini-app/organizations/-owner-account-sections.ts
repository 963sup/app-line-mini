export function accountTabs(
  raw: Record<string, unknown>,
  kind: 'Enterprise' | 'Organization',
): { section?: string; people?: string } {
  const sections = [
    'people',
    'settings',
    ...(kind === 'Enterprise'
      ? ['overview', 'organizations', 'teams']
      : ['overview', 'teams', 'insights']),
  ]
  const people = [
    'members',
    'owners',
    'outside',
    'invitations',
    ...(kind === 'Enterprise' ? ['enterprise-teams'] : ['pending', 'failed']),
  ]
  return {
    section:
      typeof raw.section === 'string' && sections.includes(raw.section) ? raw.section : undefined,
    people:
      raw.section === 'people' && typeof raw.people === 'string' && people.includes(raw.people)
        ? raw.people
        : undefined,
  }
}
