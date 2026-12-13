import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test(
  'authenticated home requests only activated capabilities; mobile sidebar and editor load on demand',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    test.setTimeout(90_000)
    const requests = new Set<string>()
    const origin = new URL(baseURL!).origin
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.origin === origin && request.resourceType() === 'script') requests.add(url.pathname)
    })
    await page.addInitScript(() => performance.setResourceTimingBufferSize(3000))
    await page.setViewportSize({ width: 390, height: 844 })
    await openScopedPage(page, baseURL!, actorScope[0]!)
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
    await expect
      .poll(() => [...requests].some((path) => path.endsWith('/account-access-signal.ts')))
      .toBe(true)
    const source = (filename: string) => [...requests].some((path) => path.endsWith('/' + filename))
    for (const file of [
      'sidebar-repositories.tsx',
      'repository-directory.tsx',
      'template-source.tsx',
      'repository-creation-dialog.tsx',
      'conversation-calendar.tsx',
      'digest-settings.tsx',
      'insight-chart.tsx',
      'quick-search.tsx',
      '-quick-search.tsx',
      'status-dialog.tsx',
    ])
      expect(source(file), file + ' must not be requested before demand').toBe(false)
    const homeRequests = requests.size
    await page.getByRole('button', { name: '切換側欄' }).click()
    const sidebar = page.getByRole('dialog', { name: '側欄' })
    await expect(sidebar.getByRole('button', { name: '建立程式庫', exact: true })).toBeVisible()
    expect(source('sidebar-repositories.tsx')).toBe(true)
    expect(source('repository-directory.tsx')).toBe(true)
    expect(source('repository-creation-dialog.tsx')).toBe(false)
    expect(source('template-source.tsx')).toBe(false)
    const sidebarRequests = requests.size
    await sidebar.getByRole('button', { name: '建立程式庫', exact: true }).click()
    const editor = page.getByRole('dialog', { name: '建立程式庫', exact: true })
    await expect(editor.getByLabel('程式庫名稱')).toBeFocused()
    expect(source('repository-creation-dialog.tsx')).toBe(true)
    await page.keyboard.press('Escape')
    await expect(editor).toBeHidden()
    await expect(sidebar.getByRole('button', { name: '建立程式庫', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(sidebar).toBeHidden()
    const samples = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(
          (entry) =>
            (entry as PerformanceResourceTiming).initiatorType === 'script' &&
            new URL(entry.name).origin === location.origin,
        )
        .reduce((sum, entry) => sum + (entry as PerformanceResourceTiming).encodedBodySize, 0),
    )
    console.log('Emulator/dev actual script requests', {
      homeRequests,
      sidebarRequests,
      afterEditorRequests: requests.size,
      encodedBytes: samples,
    })
    await page.goto('/tools/templates')
    await expect(page.getByRole('heading', { name: '工序模板', exact: true })).toBeVisible()
    expect(source('template-source.tsx')).toBe(true)
    await expect(page.getByRole('button', { name: '新增模板' })).toBeVisible()
  },
)
