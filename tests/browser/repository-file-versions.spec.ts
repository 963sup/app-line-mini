import { expect, test } from '@playwright/test'
import { loginThroughWorkspace } from '../support/browser-firebase.ts'

test('儲存庫檔案可建立、追加版次與下載', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  const origin = new URL(baseURL!).origin
  const ownerId = await loginThroughWorkspace(page, origin)
  const createdRepo = await page.request.post('/api/repository/', {
    headers: { origin },
    data: { ownerId, name: 'repo-files-' + crypto.randomUUID() },
  })
  expect(createdRepo.ok()).toBe(true)
  const repositoryId = (await createdRepo.json()).repository.id
  const path =
    '/repositories/' + encodeURIComponent(ownerId) + '/' + repositoryId + '/content/files'
  await page.goto(path)
  const files = page.getByRole('main')

  const title = 'Repository file ' + crypto.randomUUID()
  const original = Buffer.from('原始證據')
  await files.getByRole('button', { name: '新增檔案' }).click()
  const dialog = page.getByRole('dialog', { name: '新增檔案' })
  await dialog.getByLabel('檔案名稱').fill(title)
  await dialog.getByLabel('上傳檔案').setInputFiles({
    name: 'original.txt',
    mimeType: 'text/plain',
    buffer: original,
  })
  await dialog.getByRole('button', { name: '建立檔案' }).click()
  const created = files.getByRole('link', { name: title, exact: true })
  await created.click()
  await files.getByLabel('新版本檔案').setInputFiles({
    name: 'revision.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('新證據'),
  })
  await files.getByRole('button', { name: '追加版本' }).click()
  await expect(files.getByRole('link', { name: '下載 revision.txt' })).toBeVisible()

  await page.goto(path)
  await created.click()
  await expect(files.getByRole('link', { name: '下載 revision.txt' })).toBeVisible()
  await files.getByRole('button', { name: '版本 1', exact: true }).click()
  const download = files.getByRole('link', { name: '下載 original.txt' })
  await expect(download).toBeVisible()
  const downloaded = await page.request.get((await download.getAttribute('href'))!)
  expect(downloaded.status()).toBe(200)
  expect(await downloaded.body()).toEqual(original)
})
