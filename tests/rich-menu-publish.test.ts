import assert from 'node:assert/strict'
import test from 'node:test'
import { messagingApi } from '@line/bot-sdk'
import { publishGrid } from '../src/integrations/line/messaging/rich-menu/publish-grid.server.ts'

test('上傳失敗時保留舊預設；相同產物再次發布時跳過', async t => {
  const config = { channelAccessToken: 'test' }
  const client = new messagingApi.MessagingApiClient(config)
  const images = new messagingApi.MessagingApiBlobClient(config)
  let active = 'old'
  let name = ''
  let fail = true
  t.mock.method(client, 'validateRichMenuObject', async () => {})
  t.mock.method(client, 'getDefaultRichMenuId', async () => ({ richMenuId: active }))
  t.mock.method(client, 'getRichMenu', async () => ({ name: active === 'old' ? 'previous' : name }))
  const create = t.mock.method(client, 'createRichMenu', async (menu: { name: string }) => {
    name = menu.name
    return { richMenuId: 'new' }
  })
  t.mock.method(images, 'setRichMenuImage', async () => { if (fail) throw Error('upload') })
  const activate = t.mock.method(client, 'setDefaultRichMenu', async (id: string) => { active = id })
  const run = () => publishGrid(client, images, { name: 'test' }, Buffer.from('image'))
  await assert.rejects(run, /upload/)
  assert.equal(active, 'old')
  fail = false
  await run()
  await run()
  assert.equal(active, 'new')
  assert.equal(create.mock.callCount(), 2)
  assert.equal(activate.mock.callCount(), 1)
})

test('選單切換使用精確版型與有效 LINE Alias', async () => {
  const { gridMenu } = await import('../src/integrations/line/messaging/rich-menu/grid.ts')
  const tiles = Array.from({ length: 6 }, () => ({
    title: '下一頁', icon: 'dashboard', color: '#195442', kind: 'alias' as const, value: 'next-menu',
  }))
  const menu = gridMenu(tiles)
  assert.deepEqual(menu.areas?.[5], {
    bounds: { x: 1666, y: 843, width: 834, height: 843 },
    action: { type: 'richmenuswitch', label: '下一頁', richMenuAliasId: 'next-menu', data: 'alias=next-menu' },
  })
  tiles[0].value = 'Invalid/alias'
  assert.throws(() => gridMenu(tiles), /第 1 格/)
})
