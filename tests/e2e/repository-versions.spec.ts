import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test('版本化資料經正式頁面建立分支、提交、合併與跨庫 Fork，重載後內容及歷史不變', async ({
  page,
  baseURL,
  actorScope,
}) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin
  const actor = actorScope[0]
  await openScopedPage(page, origin, actor)
  const created = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId: actor.accountId, name: 'versions-' + crypto.randomUUID() },
  })
  expect(created.ok()).toBe(true)
  const { repository } = await created.json()
  const url =
    '/repositories/' +
    encodeURIComponent(actor.accountId) +
    '/' +
    repository.id +
    '/content/versions'
  await page.goto(url)
  await page.getByRole('button', { name: 'Initialize version control' }).click()
  await expect(page.getByRole('heading', { name: 'Commits', exact: true })).toBeVisible()
  await page.getByLabel('New branch').fill('draft')
  await page.getByRole('button', { name: 'Create branch' }).click()
  await expect(
    page.getByRole('combobox', { name: 'Branch', exact: true }).locator('option[value="draft"]'),
  ).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Branch', exact: true }).selectOption('draft')
  await page.getByLabel('Data document ID').fill('guide')
  await page.getByLabel('Data content').fill('Draft document')
  await page.getByLabel('Commit message').fill('Add guide')
  await page.getByRole('button', { name: 'Commit & push' }).click()
  await expect(page.getByRole('button', { name: /Add guide/ })).toBeVisible()
  await page.getByRole('combobox', { name: 'Branch', exact: true }).selectOption('main')
  await expect(page.getByText('此版本沒有資料文件。')).toBeVisible()
  await page.getByRole('combobox', { name: 'Head branch' }).selectOption('draft')
  await page.getByLabel('Pull request title').fill('Publish guide')
  await page.getByRole('button', { name: 'Create pull request' }).click()
  await page.getByText('#1 Publish guide · open', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Merge pull request' })).toBeEnabled()
  await page.getByRole('button', { name: 'Merge pull request' }).click()
  await expect(page.getByText('#1 Publish guide · merged', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Add guide/ })).toBeVisible()
  await expect(
    page.getByRole('article', { name: 'Data files' }).getByText('Draft document', { exact: true }),
  ).toBeVisible()
  const forkName = 'fork-' + crypto.randomUUID()
  await page.getByLabel('Fork repository name').fill(forkName)
  await page.getByRole('button', { name: 'Fork', exact: true }).click()
  await page.getByRole('link', { name: 'Open new fork' }).click()
  await expect(page.getByRole('heading', { name: forkName, exact: true })).toBeVisible()
  await expect(
    page.getByRole('article', { name: 'Data files' }).getByText('Draft document', { exact: true }),
  ).toBeVisible()
  await page.getByLabel('Data document ID').fill('guide')
  await page.getByLabel('Data content').fill('Fork updated')
  await page.getByLabel('Commit message').fill('Fork change')
  await page.getByRole('button', { name: 'Commit & push' }).click()
  await expect(page.getByRole('button', { name: /Fork change/ })).toBeVisible()
  await page.getByRole('link', { name: 'upstream', exact: true }).click()
  await expect(
    page.getByRole('article', { name: 'Data files' }).getByText('Draft document', { exact: true }),
  ).toBeVisible()
  await page.getByRole('combobox', { name: 'Head repository' }).selectOption({ label: forkName })
  await expect(
    page.getByRole('combobox', { name: 'Head branch' }).locator('option[value="main"]'),
  ).toHaveCount(1)
  await page.getByLabel('Pull request title').fill('Accept fork')
  await page.getByRole('button', { name: 'Create pull request' }).click()
  await page.getByText('#2 Accept fork · open', { exact: true }).click()
  await page.getByRole('button', { name: 'Merge pull request' }).click()
  await expect(page.getByText('#2 Accept fork · merged', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Fork change/ })).toBeVisible()
  await expect(
    page.getByRole('article', { name: 'Data files' }).getByText('Fork updated', { exact: true }),
  ).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true)
  await page.getByRole('link', { name: 'Insights', exact: true }).click()
  const insights = page.getByRole('navigation', { name: 'Repository Insights' })
  await insights.getByRole('link', { name: 'Commits', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Weekly commits' })).toBeVisible()
  await insights.getByRole('link', { name: 'Frequency', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Weekly document changes' })).toBeVisible()
  await insights.getByRole('link', { name: 'Network', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Commit ancestry' })).toBeVisible()
  await expect(page.getByText(/← .*Fork change/)).toBeVisible()
  await insights.getByRole('link', { name: 'Forks', exact: true }).click()
  await expect(page.getByRole('link', { name: forkName, exact: true }).last()).toBeVisible()
  await insights.getByRole('link', { name: 'Contributors', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Commit contributors' })).toBeVisible()
  await expect(page.getByText(/· 3 commits/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
