import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { guestMode } from '../../mocks/line/guest-mode.ts'

const scenario = process.env.VITE_MOCK_WORKSPACE
if (guestMode(scenario))
  test('Guest to first repository · ' + scenario, async ({ page }) => {
    test.setTimeout(120000)
    if (scenario === 'guest') await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/__mock/chat')
    const menu = page.getByRole('group', { name: 'Rich Menu' })
    async function inspect(alias: string, rows: Array<[number, Array<string | null>]>) {
      const image = menu.getByRole('img', { name: 'workspace-menu-' + alias })
      await expect(image).toHaveJSProperty('naturalWidth', 2500)
      await expect(image).toHaveJSProperty('naturalHeight', 1686)
      await image.scrollIntoViewIfNeeded()
      const hits = await image.evaluate((node, points) => {
        const rect = node.getBoundingClientRect()
        return points.map(([y, labels]) =>
          labels.map((_, i) =>
            document
              .elementFromPoint(
                rect.left + (rect.width * (i + 0.5)) / labels.length,
                rect.top + (rect.height * y) / 1686,
              )
              ?.getAttribute('aria-label'),
          ),
        )
      }, rows)
      expect(hits).toEqual(rows.map(([, labels]) => labels))
    }
    const click = (name: string, view: Page = page) =>
      view.getByRole('button', { name, exact: true }).click({ timeout: 10000 })
    async function open(name: string) {
      const [popup] = await Promise.all([
        page.waitForEvent('popup', { timeout: 12000 }),
        click(name),
      ])
      return popup
    }
    const { adminFirestore } = await import('../../src/infrastructure/index.server.ts')
    const db = adminFirestore()
    async function readers() {
      return (await db.collection('repositories').get()).docs[0].get('directReaders') ?? []
    }
    const send = async (text: string) => {
      await page.getByLabel('私聊訊息').fill(text)
      await click('送出')
    }
    if (scenario === 'guest') {
      // Lose the response after the signed follow reached the receiver.
      await page.route(
        '**/__mock/guest',
        async (route) => {
          expect((await route.fetch()).ok()).toBe(true)
          await route.abort()
        },
        { times: 1 },
      )
      await click('加入好友')
      await expect(page.getByRole('alert')).toContainText('請重試')
      expect((await db.collection('users').get()).empty).toBe(true)
    }
    await click('加入好友')
    await expect(page.getByText('Guest Menu · 訪客')).toBeVisible()
    await inspect('guest', [
      [420, ['開始註冊']],
      [1260, ['接受邀請', '使用說明']],
    ])
    if (scenario === 'guest') {
      await click('使用說明')
      await expect(page.getByText(/收到邀請時請開啟原連結/)).toBeVisible()
      await expect(page.getByText('Guest Menu · 訪客')).toBeVisible()
    }
    const invite =
      scenario === 'guest'
        ? undefined
        : await open(scenario === 'summary' ? '開啟摘要邀請連結' : '接受邀請')
    if (invite) {
      await expect(invite).toHaveURL(/\/notifications(?:#invite=[a-f0-9]{64})?$/)
      await expect(invite.getByText(/請在 LINE 官方帳號的私聊輸入/)).toBeVisible({ timeout: 15000 })
      expect((await db.collection('accessInvitations').get()).size).toBe(
        scenario === 'summary' ? 1 : 0,
      )
      await page.bringToFront()
    }
    await click('開始註冊')
    await expect(page.getByText(/請輸入顯示名稱/)).toBeVisible()
    await send('Demo newcomer')
    await expect(page.getByText(/請輸入公開 ID/)).toBeVisible()
    await send('demo-newcomer')
    await expect(page.getByText('Registered Menu · 已註冊')).toBeVisible({ timeout: 15000 })
    const users = async () => (await db.collection('users').get()).docs.map((user) => user.id)
    const registered = await users()
    expect(registered).toHaveLength(scenario === 'guest' ? 1 : 2)
    await click('重新追蹤')
    await expect(page.getByRole('button', { name: '重新追蹤' })).toBeEnabled()
    await expect(page.getByText('Registered Menu · 已註冊')).toBeVisible()
    expect(await users()).toEqual(registered)
    if (!invite) {
      await inspect('daily', [
        [160, ['業務', null, '服務']],
        [580, ['簽到', '移動', '簽退']],
        [1100, ['待辦', '休息', '通報']],
        [1526, ['開啟 MINI App']],
      ])
      await click('業務')
      await inspect('main', [
        [160, [null, '日常', '服務']],
        [580, ['進度', '問題', '討論']],
        [1100, ['專案', '排程', '知識']],
        [1526, ['開啟 MINI App']],
      ])
      await click('服務')
      await inspect('requests', [
        [160, ['業務', '日常', null]],
        [580, ['請假', '審批', '補卡']],
        [1100, ['費用', '預約', '公告']],
        [1526, ['開啟 MINI App']],
      ])
      await click('日常')
      await expect(menu.getByRole('img', { name: 'workspace-menu-daily' })).toBeVisible()
      const app = await open('開啟 MINI App')
      await expect(app.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
      await click('建立資源', app)
      await app.getByRole('menuitem', { name: '建立程式庫' }).click({ timeout: 10000 })
      const dialog = app.getByRole('dialog', { name: '建立程式庫' })
      await dialog.getByLabel('程式庫名稱').fill('first', { timeout: 10000 })
      await dialog.getByRole('button', { name: '建立程式庫' }).click()
      await expect(dialog).toBeHidden()
      await app.close()
    } else {
      const states = async () =>
        (await db.collection('accessInvitations').get()).docs.map((doc) => doc.get('state'))
      expect(await states()).toEqual(['pending'])
      await invite.bringToFront()
      if (scenario === 'summary') {
        // Headless Chromium keeps both windows focused. Exercise the existing focus listener.
        await invite.evaluate(() => window.dispatchEvent(new Event('focus')))
        await expect(invite.getByRole('heading', { name: '儲存庫存取邀請' })).toBeVisible({
          timeout: 10000,
        })
        expect(await readers()).toEqual([])
        await click('接受邀請', invite)
        await expect(invite.getByRole('link', { name: '開啟儲存庫' })).toBeVisible()
        expect(await readers()).toHaveLength(1)
      } else {
        await click('重試', invite)
        await click('邀請', invite)
        await click('接受邀請', invite)
        await expect(invite.getByText('已接受', { exact: true }).first()).toBeVisible()
        if (scenario === 'collaborator') {
          await invite.getByRole('link', { name: '開啟 Repository' }).click()
          await expect(invite).toHaveURL(/\/content\/documents/)
        }
      }
      expect(await states()).toEqual(['accepted'])
      await invite.close()
    }
    const checkIn = await open('簽到')
    await expect(checkIn).toHaveURL(/\/quick\/participation\?action=check-in$/)
    if (scenario === 'collaborator' || scenario === 'summary') {
      await expect(checkIn.getByText('目前沒有符合資格的作業。')).toBeVisible()
      await expect(checkIn.getByRole('button', { name: '簽到', exact: true })).toHaveCount(0)
    } else {
      const status = '操作已完成 · ' + (scenario === 'guest' ? 'first' : 'operations')
      await click('簽到', checkIn)
      await expect(checkIn.getByRole('status')).toHaveText(status)
      await checkIn.close()
      const checkOut = await open('簽退')
      await expect(checkOut).toHaveURL(/\/quick\/participation\?action=check-out$/)
      await click('簽退', checkOut)
      await expect(checkOut.getByRole('status')).toHaveText(status)
    }
    expect((await db.collection('repositories').get()).size).toBe(1)
  })
