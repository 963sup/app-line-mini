import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { api, login, repositoryOwnerName } from './e2e-actors.fixture'

test('discussion survives navigation and notification inbox remains accessible', async ({
  page,
}, info) => {
  page.setDefaultTimeout(15000)
  const ownerId = await login(page, 'Local owner')
  const name = 'forum-' + randomUUID().slice(0, 8)
  await repositoryOwnerName(ownerId)
  const repo = await api(page, '/api/user/repos', { name, requestId: randomUUID() })
  expect(repo.code).toBe(201)
  const path = '/repositories/' + ownerId + '/' + repo.body.repository.id + '/discussions'
  await page.goto(path)
  const button = (label: string) => page.getByRole('button', { name: label, exact: true })
  await button('New category').click()
  await page.getByLabel('Category name').fill('Design')
  await button('Create category').click()
  await button('New discussion').click()
  const title = 'Proposal ' + randomUUID().slice(0, 8)
  await page.getByLabel('Discussion title').fill(title)
  await page.getByLabel('Discussion content').fill('Review this proposal')
  await button('Start discussion').click()
  await expect(page.getByText(title, { exact: false }).first()).toBeVisible()
  await page.goto('/notifications')
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()
  await page.goto(path)
  await expect(page.getByRole('link', { name: title })).toBeVisible()
  await page.screenshot({ path: info.outputPath('discussion.png') })
  await page.goto('/tasks')
  await button('Create task').click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(title)
  await button('Create').click()
  const task = page.getByRole('listitem').filter({ hasText: title })
  await task.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(task).toContainText('Completed')
  await page.reload()
  await expect(task).toContainText('Completed')
})
