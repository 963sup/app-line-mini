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
  await panel
    .getByRole('combobox', { name: '業務帳戶', exact: true })
    .selectOption({ label: 'Demo Organization' })
  await panel
    .getByRole('combobox', { name: '目標儲存庫', exact: true })
    .selectOption({ label: 'demo-repository' })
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
  await panel
    .getByRole('combobox', { name: '業務帳戶', exact: true })
    .selectOption({ label: 'Demo Organization' })
  await panel
    .getByRole('combobox', { name: '目標儲存庫', exact: true })
    .selectOption({ label: 'demo-repository' })
  await panel.getByRole('button', { name: '刪除 ' + name + ' updated', exact: true }).click()
  await panel.getByRole('button', { name: '確認刪除 ' + name + ' updated', exact: true }).click()
  await expect(panel.getByText(name + ' updated', { exact: true })).toHaveCount(0)
})

test('Playground 以具名操作建立、查閱、改期及取消曆日行程', async ({ page, baseURL }) => {
  test.slow()
  const path = execFileSync(process.execPath, ['mocks/firebase/seed-playground.ts'], {
    encoding: 'utf8',
    timeout: 45_000,
  }).trim()
  await loginThroughWorkspace(page, baseURL!)
  const url = new URL(path, baseURL)
  url.searchParams.set('playground', 'tools')
  await page.goto(url.href)
  const panel = page.getByRole('region', { name: '行程', exact: true })
  const choices = panel.getByRole('group', { name: '日曆操作' })
  async function selectOperation(label: string, operationId: string) {
    const button = choices.getByRole('button', { name: label, exact: true })
    await button.click()
    await expect(button).toHaveAttribute('data-operation-id', operationId)
    await panel
      .getByRole('combobox', { name: '業務帳戶', exact: true })
      .selectOption({ label: 'Demo Organization' })
    await panel
      .getByRole('combobox', { name: '目標儲存庫', exact: true })
      .selectOption({ label: 'demo-repository' })
  }
  const title = 'Playground calendar ' + crypto.randomUUID()
  await selectOperation('建立', 'schedule.calendarEvent.create')
  await panel.getByRole('button', { name: '建立日期行程', exact: true }).click()
  const form = panel.getByRole('form', { name: '日期行程表單' })
  await form.getByLabel('名稱', { exact: true }).fill(title)
  await form.getByLabel('日期', { exact: true }).fill('2026-12-11')
  await form.getByRole('button', { name: '建立', exact: true }).click()
  await expect(panel.getByRole('status').filter({ hasText: '已建立' })).toBeVisible()
  await page.reload()
  await selectOperation('查閱', 'schedule.calendarEvent.list')
  const entry = panel.getByRole('listitem').filter({ hasText: title })
  await expect(entry).toContainText('2026-12-11')
  await expect(entry.getByRole('button')).toHaveCount(0)
  await selectOperation('改期', 'schedule.calendarEvent.reschedule')
  await entry.getByRole('button', { name: '編輯', exact: true }).click()
  await form.getByLabel('日期', { exact: true }).fill('2026-12-12')
  await form.getByRole('button', { name: '改期', exact: true }).click()
  await expect(entry).toContainText('2026-12-12')
  await selectOperation('取消', 'schedule.calendarEvent.cancel')
  await entry.getByRole('button', { name: '取消安排', exact: true }).click()
  await expect(panel.getByRole('status').filter({ hasText: '已取消' })).toBeVisible()
  await page.reload()
  await selectOperation('查閱', 'schedule.calendarEvent.list')
  await expect(panel.getByRole('status').filter({ hasText: '沒有日期行程' })).toBeVisible()
  await expect(entry).toHaveCount(0)
})
