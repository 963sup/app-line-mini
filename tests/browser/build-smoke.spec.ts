import { expect, test } from '@playwright/test'
import { previewOrigin } from '../../mocks/line/simulator/ports.ts'

test('正式 SPA 以相同 shell 提供深層連結，API 請求不回退至 HTML', async ({ request }) => {
  const shell = await request.get(previewOrigin + '/_shell.html')
  expect(shell.ok()).toBe(true)
  const deep = previewOrigin + '/repositories/owner/repo/issues/1?workspace=owner'
  for (const path of [
    deep,
    previewOrigin + '/alice/demo/branches?branch=draft',
    previewOrigin + '/alice/demo/issues/1',
  ]) {
    const response = await request.get(path, { headers: { accept: 'text/html' } })
    expect(response.ok()).toBe(true)
    expect(await response.text()).toBe(await shell.text())
  }
  const api = await request.post(previewOrigin + '/api/account/read-account', {
    headers: { origin: previewOrigin },
    data: {},
  })
  expect(api.status()).toBe(401)
  expect(await api.json()).toEqual({ status: 'unauthenticated' })
})
