import { expect } from '@playwright/test'
import { openScopedPage, scopedTest as test } from '../support/browser-firebase.ts'

test(
  'Infrastructure browser capabilities remain isolated while the app renders and interacts',
  { tag: '@isolated' },
  async ({ page, actorScope, baseURL }) => {
    test.setTimeout(90_000)
    const pageErrors: Array<string> = []
    const consoleErrors: Array<string> = []
    const requestFailures: Array<{ path: string; error: string }> = []
    const serverErrors: Array<string> = []
    const privilegedRequests: Array<string> = []
    const origin = new URL(baseURL!).origin
    let responseCount = 0
    page.on('pageerror', (error) => pageErrors.push(error.name))
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 160))
    })
    page.on('requestfailed', (request) =>
      requestFailures.push({
        path: new URL(request.url()).pathname,
        error: request.failure()?.errorText ?? '',
      }),
    )
    page.on('response', (response) => {
      responseCount++
      const url = new URL(response.url())
      if (url.origin === origin && response.status() >= 500) serverErrors.push(url.pathname)
    })
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (
        url.hostname === 'api.telegram.org' ||
        /(?:firebase-admin|grammy|infrastructure\/index\.server\.ts)/.test(url.pathname)
      )
        privilegedRequests.push(url.pathname)
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await openScopedPage(page, baseURL!, actorScope[0])
    await expect(page.getByRole('heading', { name: '首頁', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: '時間軸', exact: true })).toBeVisible()
    const entries = await page.evaluate(async (browser) => {
      const capabilities = await import(browser)
      return {
        browser: Object.keys(capabilities).sort(),
        firebase: typeof capabilities.firebase.firebaseAuth,
        maps: typeof capabilities.googleMaps.loadMaps,
        line: typeof capabilities.line.shareText,
        firestore: capabilities.firebase.firebaseFirestore === capabilities.firebaseFirestore,
      }
    }, '/src/infrastructure/index.browser.ts')
    expect(entries).toEqual({
      browser: [
        'firebase',
        'firebaseFirestore',
        'firestoreCollection',
        'googleMaps',
        'line',
        'useObservedCollection',
      ],
      firebase: 'function',
      maps: 'function',
      line: 'function',
      firestore: true,
    })
    await page.getByRole('button', { name: '切換側欄' }).click()
    const sidebar = page.getByRole('dialog', { name: '側欄' })
    await expect(sidebar.getByRole('button', { name: '建立程式庫', exact: true })).toBeVisible()
    await sidebar.getByRole('button', { name: '建立程式庫', exact: true }).click()
    const editor = page.getByRole('dialog', { name: '建立程式庫', exact: true })
    await expect(editor.getByLabel('程式庫名稱')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(editor).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(sidebar).toBeHidden()
    console.log('Provider browser evidence', {
      responseCount,
      consoleErrors,
      pageErrors,
      requestFailures,
      serverErrors,
      privilegedRequests,
    })
    expect(pageErrors).toEqual([])
    expect(serverErrors).toEqual([])
    expect(privilegedRequests).toEqual([])
  },
)
