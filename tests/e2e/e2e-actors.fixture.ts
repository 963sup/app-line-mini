import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { mockScopeKey } from '../../mocks/config/config-mock-values.mock.ts'

export const accountMenu = /^(Account menu|帳戶選單)$/
export async function login(page: Page, label: string, scope?: string) {
  if (scope)
    await page.addInitScript(({ key, value }) => sessionStorage.setItem(key, value), {
      key: mockScopeKey,
      value: scope,
    })
  await page.goto('/home')
  await page.getByRole('combobox', { name: '本機模擬的 LINE 使用者' }).selectOption({ label })
  await page.getByRole('button', { name: '使用 LINE 登入' }).click()
  await expect(page.getByRole('button', { name: accountMenu })).toBeVisible()
  return sessionUid(page)
}
export async function sessionUid(page: Page) {
  const uid = await page.evaluate(async () =>
    (
      await fetch('/api/firebase-session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"resume":true}',
      })
    ).headers.get('x-session-uid'),
  )
  if (!uid) throw Error('No server session')
  return decodeURIComponent(uid)
}
export async function api(page: Page, path: string, data?: object, method = 'POST') {
  const response = await page.request.fetch(path, {
    method: data ? method : 'GET',
    data,
    headers: { origin: 'http://127.0.0.1:15873' },
  })
  return { code: response.status(), body: await response.json() }
}

export async function repositoryOwnerName(subject: string, organizationId?: string) {
  const { readManagedUsername, changeUsernameForActor } =
    await import('../../src/bootstrap/operations/account/username/account-username.server.ts')
  const target = organizationId
    ? { kind: 'Organization' as const, id: organizationId }
    : { kind: 'User' as const, id: subject }
  const current = await readManagedUsername({ subject }, { subject, target })
  if (current.status === 'current') return current.username
  if (organizationId)
    throw Error('Organization must have a verified login at creation: ' + current.status)
  if (current.status !== 'unassigned') throw Error('Cannot claim login: ' + current.status)
  const username = 'owner-' + crypto.randomUUID().slice(0, 8)
  const claim = await changeUsernameForActor(
    { subject },
    { subject, target, username, expectedVersion: 0, requestId: crypto.randomUUID() },
  )
  expect(claim.status).toBe('ok')
  return username
}

// Invoke Vite's compiled TanStack client with this browser context's cookies.
// Restore a blank page when the scenario intentionally left the app.
const clients = {
  label: ['collaboration', 'repository/label/manage-labels', 'run'],
  milestone: ['collaboration', 'repository/milestone/manage-milestones', 'run'],
  access: ['collaboration', 'repository/access/manage-access', 'manageAccess'],
  teams: ['governance', 'iam/team/manage-teams', 'manageTeams'],
  owners: ['governance', 'iam/ownership/manage-owners', 'manageOwners'],
  erase: ['governance', 'iam/profile/delete-profile', 'deleteProfile'],
  teamRoster: ['governance', 'iam/membership/change-team-membership', 'changeTeamMembership'],
  membership: ['governance', 'iam/membership/change-owner-eligibility', 'changeOwnerEligibility'],
  directory: ['governance', 'iam/directory/list-my-accounts', 'listMyAccounts'],
  self: ['governance', 'iam/directory/read-account', 'readAccount'],
  createProject: ['collaboration', 'project/project/create-project', 'submitCreateProject'],
  listProjects: ['collaboration', 'project/project/list-my-projects', 'run'],
  locale: ['governance', 'iam/profile/update-locale', 'updateLocale'],
} as const
export async function callOperation(page: Page, operation: keyof typeof clients, data: object) {
  const [area, resource, symbol] = clients[operation]
  const url = '/src/contexts/' + area + '/adapters/inbound/functions/' + resource + '.functions.ts'
  const client = page
  const blank = page.url() === 'about:blank'
  try {
    if (blank) await client.goto('/home')
    await client.waitForFunction(
      () => typeof process !== 'undefined' && Boolean(process.env.TSS_SERVER_FN_BASE),
    )
    return await client.evaluate(
      async (args) => {
        const module = await import(args.url)
        return module[args.symbol]({
          data: Object.fromEntries(
            Object.entries(args.data).filter(([, value]) => value !== undefined),
          ),
        })
      },
      { url, symbol, data },
    )
  } finally {
    if (blank) await client.goto('about:blank')
  }
}
