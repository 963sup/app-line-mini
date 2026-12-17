import { expect, test } from '@playwright/test'
import { guestMode } from '../../mocks/line/guest-mode.ts'

const scenario = process.env.VITE_MOCK_WORKSPACE
if (guestMode(scenario))
  test('Guest to first repository · ' + scenario, async ({ page }) => {
    test.setTimeout(120000)
    await page.goto('/')
    const click = (name: string) =>
      page.getByRole('button', { name, exact: true }).click({ timeout: 12000 })
    const send = async (text: string) => {
      await page.getByLabel('私聊訊息').fill(text)
      await click('送出')
    }
    await click('加入好友')
    await expect(page.getByText('Guest Menu · 訪客')).toBeVisible()
    await click(scenario === 'guest' ? '開始註冊' : '接受邀請')
    await expect(page.getByText(/請輸入顯示名稱/)).toBeVisible()
    await send('Demo newcomer')
    await expect(page.getByText(/請輸入公開 ID/)).toBeVisible()
    await send('demo-newcomer')
    await expect(page.getByText('Registered Menu · 已註冊')).toBeVisible({ timeout: 15000 })
    await click('重新追蹤')
    await expect(page.getByRole('button', { name: '重新追蹤' })).toBeEnabled()
    await expect(page.getByText('Registered Menu · 已註冊')).toBeVisible()
    if (scenario === 'guest') {
      await click('進入 MINI App')
      await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
      await click('建立資源')
      await page.getByRole('menuitem', { name: '建立程式庫' }).click({ timeout: 10000 })
      const dialog = page.getByRole('dialog', { name: '建立程式庫' })
      await dialog.getByLabel('程式庫名稱').fill('first', { timeout: 10000 })
      await dialog.getByRole('button', { name: '建立程式庫' }).click()
      await expect(dialog).toBeHidden()
    } else {
      await click('查看邀請')
      await click('接受邀請')
      await expect(page.getByText('已接受', { exact: true }).first()).toBeVisible()
      if (scenario === 'collaborator') {
        await page.getByRole('link', { name: '開啟 Repository' }).click()
        await expect(page).toHaveURL(/\/content\/documents/)
      }
    }
    await page.goto('/quick/participation?action=check-in')
    if (scenario === 'collaborator')
      await expect(page.getByText('目前沒有符合資格的作業。')).toBeVisible()
    else {
      await click('簽到')
      await expect(page.getByRole('status')).toHaveText(
        '操作已完成 · ' + (scenario === 'guest' ? 'first' : 'operations'),
      )
      await page.goto('/quick/participation?action=check-out')
      await click('簽退')
      await expect(page.getByRole('status')).toHaveText(
        '操作已完成 · ' + (scenario === 'guest' ? 'first' : 'operations'),
      )
    }
    const { adminFirestore } = await import('../../src/infrastructure/index.server.ts')
    expect((await adminFirestore().collection('repositories').get()).size).toBe(1)
  })
