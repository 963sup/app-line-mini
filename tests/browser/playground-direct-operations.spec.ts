import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { loginThroughWorkspace } from '../support/browser-firebase.ts'

test('Playground 標籤可直接建立、更新、重讀與刪除', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  const path = execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
    encoding: 'utf8',
    timeout: 45_000,
  }).trim()
  await loginThroughWorkspace(page, baseURL!)
  const url = new URL(path, baseURL)
  url.searchParams.set('playground', 'tools')
  await page.goto(url.href)
  const panel = page.getByRole('region', { name: '標籤', exact: true })
  await panel.getByRole('button', { name: '直接操作', exact: true }).click()
  await panel.getByLabel('業務帳戶', { exact: true }).selectOption({ label: 'Demo Organization' })
  await panel.getByLabel('目標儲存庫', { exact: true }).selectOption({ label: 'demo-repository' })
  const name = 'Playground label ' + crypto.randomUUID()
  await panel.getByRole('button', { name: '新增標籤', exact: true }).click()
  await panel.getByLabel('標籤名稱').fill(name)
  await panel.getByRole('button', { name: '儲存標籤', exact: true }).click()
  await expect(panel.getByRole('button', { name: '編輯 ' + name, exact: true })).toBeVisible()
  await panel.getByRole('button', { name: '編輯 ' + name, exact: true }).click()
  await panel.getByLabel('標籤名稱').fill(name + ' updated')
  await panel.getByRole('button', { name: '儲存標籤', exact: true }).click()
  await expect(
    panel.getByRole('button', { name: '編輯 ' + name + ' updated', exact: true }),
  ).toBeVisible()
  await panel.getByRole('button', { name: '收起操作', exact: true }).click()
  await panel.getByRole('button', { name: '直接操作', exact: true }).click()
  await panel.getByLabel('業務帳戶', { exact: true }).selectOption({ label: 'Demo Organization' })
  await panel.getByLabel('目標儲存庫', { exact: true }).selectOption({ label: 'demo-repository' })
  await panel.getByRole('button', { name: '刪除 ' + name + ' updated', exact: true }).click()
  await panel.getByRole('button', { name: '確認刪除 ' + name + ' updated', exact: true }).click()
  await expect(panel.getByText(name + ' updated', { exact: true })).toHaveCount(0)
})
