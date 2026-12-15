import { expect } from '@playwright/test'
import type { APIRequestContext } from '@playwright/test'

/** 兩種 Team 的擁有者不同，分別驗證組織與企業的授權路徑。 */
export async function createBindingScopes(
  client: APIRequestContext,
  origin: string,
  subject: string,
) {
  const headers = { origin }
  const organization = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  const teamSlug = crypto.randomUUID()
  const team = organization + '/' + teamSlug
  async function post(path: string, data: object) {
    const response = await client.post('/api/' + path, { headers, data })
    expect(response.ok(), await response.text()).toBe(true)
    return response.json()
  }
  await post('account/manage-owners', {
    action: 'create',
    accountId: organization,
    name: '群組組織',
  })
  await post('account/manage-owners', {
    action: 'create',
    accountId: enterprise,
    name: '群組企業',
    organizationId: organization,
  })
  await post('account/manage-teams', {
    action: 'create',
    accountId: organization,
    teamId: team,
    name: '群組團隊',
    expectedVersion: 2,
  })
  const enterpriseTeam = enterprise + '/' + crypto.randomUUID()
  await post('account/manage-teams', {
    action: 'create',
    accountId: enterprise,
    teamId: enterpriseTeam,
    name: '群組企業團隊',
    expectedVersion: 1,
  })
  const groupId = 'C' + crypto.randomUUID().replaceAll('-', '')
  const organizationPath = '/organizations/' + encodeURIComponent(organization)
  const { project } = await post('project/create-project', {
    organizationId: organization,
    title: '群組專案',
    requestId: crypto.randomUUID(),
  })
  const { repository } = await post('repository/', {
    ownerId: organization,
    name: 'line-' + crypto.randomUUID(),
  })
  const scopes = [
    { kind: 'User', id: subject, path: '/profile?tab=settings' },
    { kind: 'Organization', id: organization, path: organizationPath + '?section=settings' },
    {
      kind: 'Enterprise',
      id: enterprise,
      path: '/enterprises/' + encodeURIComponent(enterprise) + '?section=settings',
    },
    { kind: 'Team', id: team, path: organizationPath + '/teams/' + teamSlug + '/settings' },
    {
      kind: 'Team',
      id: enterpriseTeam,
      path:
        '/enterprises/' +
        encodeURIComponent(enterprise) +
        '?section=teams&teamSettings=' +
        encodeURIComponent(enterpriseTeam),
    },
    {
      kind: 'Project',
      id: project.id,
      path: '/projects/' + encodeURIComponent(organization) + '/' + project.number + '/settings',
    },
    {
      kind: 'Repository',
      id: repository.id,
      path: '/repositories/' + encodeURIComponent(organization) + '/' + repository.id + '/settings',
    },
  ] as const
  return { organization, enterprise, enterpriseTeam, groupId, scopes }
}
