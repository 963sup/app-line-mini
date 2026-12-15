import { expect, test } from '@playwright/test'

test('Maps shares one native initialization, retries definite failure, and bounds caller wait', async ({
  page,
}) => {
  let requests = 0
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('https://maps.googleapis.com/maps/api/js?**', async (route) => {
    requests++
    if (requests === 1) {
      await route.fulfill({ contentType: 'application/javascript', body: 'void 0' })
      return
    }
    await delayed
    await route.fulfill({
      contentType: 'application/javascript',
      body: 'window.google = {maps:{importLibrary:async () => ({Map: class {},Circle:class {}})}}',
    })
  })
  await page.goto('/')
  const path = '/src/infrastructure/integrations/google-maps/interactive-map.browser.ts'
  const failed = await page.evaluate(async (targetPath) => {
    const { loadMaps } = await import(targetPath)
    return loadMaps('fixture-key').then(
      () => false,
      () => true,
    )
  }, path)
  expect(failed).toBe(true)
  expect(requests).toBe(1)
  const timed = await page.evaluate(async (targetPath) => {
    const { loadMaps } = await import(targetPath)
    const results = await Promise.allSettled([
      loadMaps('fixture-key', 100),
      loadMaps('fixture-key', 100),
    ])
    return results.map((r) => r.status === 'rejected' && String(r.reason).includes('逾時'))
  }, path)
  expect(timed).toEqual([true, true])
  expect(requests).toBe(2)
  release()
  expect(
    await page.evaluate(async (targetPath) => {
      const { loadMaps } = await import(targetPath)
      const [a, b] = await Promise.all([loadMaps('fixture-key'), loadMaps('fixture-key')])
      return a === b
    }, path),
  ).toBe(true)
  expect(requests).toBe(2)
})

test('LIFF pins the first document entry, shares initialization and does not reinitialize on a changed hint', async ({
  page,
}) => {
  await page.goto('/?lineEntry=full')
  await expect(page.getByRole('button', { name: '使用 LINE 登入', exact: true })).toBeVisible()
  const path = '/src/infrastructure/integrations/line/mini-app/initialize.ts'
  const result = await page.evaluate(async (targetPath) => {
    const { miniAppSdk } = await import(targetPath)
    const [first, second] = await Promise.all([miniAppSdk(), miniAppSdk()])
    history.replaceState(history.state, '', '/')
    const withoutHint = await miniAppSdk()
    history.replaceState(history.state, '', '/?lineEntry=compact')
    const conflict = await miniAppSdk().then(
      () => false,
      (error: unknown) => String(error).includes('入口已變更'),
    )
    history.replaceState(history.state, '', '/?lineEntry=full')
    const original = await miniAppSdk()
    return { shared: first === second && first === withoutHint && first === original, conflict }
  }, path)
  expect(result).toEqual({ shared: true, conflict: true })
})

test('LIFF failure permits retry only for the original document entry', async ({ page }) => {
  await page.route(
    '**/mocks/line/mini-app/init-mock.ts*',
    (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `import { initMock as startMock } from '/mocks/line/mini-app/init-mock.ts?actual'
      export * from '/mocks/line/mini-app/init-mock.ts?actual'
      let attempts = 0
      export async function initMock(sdk) {
        if (++attempts === 1) throw Error('offline')
        return startMock(sdk)
      }`,
      }),
    { times: 1 },
  )
  // LIFF must start even when the lazy access UI has not arrived yet.
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/src/app/features/iam/authorization/index.ts*', async (route) => {
    await gate
    await route.continue()
  })
  try {
    await Promise.all([
      page.waitForRequest('**/mocks/line/mini-app/init-mock.ts*', { timeout: 15000 }),
      page.goto('/?lineEntry=full', { waitUntil: 'commit' }),
    ])
  } finally {
    release()
  }
  await expect(page.getByRole('alert')).toContainText('offline')
  const retry = page.getByRole('button', { name: '重試', exact: true })
  await page.evaluate(() => history.replaceState(history.state, '', '/?lineEntry=compact'))
  await retry.click()
  await expect(page.getByRole('alert')).toContainText('入口已變更')
  await page.evaluate(() => history.replaceState(history.state, '', '/?lineEntry=full'))
  await retry.click()
  await expect(page.getByRole('button', { name: '使用 LINE 登入', exact: true })).toBeVisible()
})
