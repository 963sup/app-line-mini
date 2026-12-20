import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { messagingApi } from '@line/bot-sdk'
import {
  defaultMenuAlias,
  nativeMenus,
} from '../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts'
import { renderRichMenu } from '../src/infrastructure/integrations/line/messaging/rich-menu/line-render.server.ts'
import { publishNative } from '../src/infrastructure/integrations/line/messaging/rich-menu/line-publish-native.server.ts'
import { miniAppUrl } from '../src/infrastructure/integrations/line/mini-app/line-url.protocol.ts'

const dir = 'dist/line-native-menu/'
const menus = nativeMenus()
const expectedAliases = ['workspace-menu-main', 'workspace-menu-daily', 'workspace-menu-requests']
const paths = [
  [
    '/dashboard',
    '/browse/issues',
    '/quick/appointment',
    '/browse/projects',
    '/browse/discussions',
    '/calendar',
  ],
  [
    '/quick/participation?action=check-in',
    '/quick/participation?action=movement',
    '/quick/participation?action=check-out',
    '/tasks',
    '/quick/participation?action=break',
    '/quick/report',
  ],
  [
    '/quick/participation?action=leave',
    '/feed',
    '/quick/participation?action=review',
    '/quick/participation?action=correction',
    '/finance/applications',
    '/profile',
  ],
]
const artifacts = await Promise.all(
  menus.map(async ({ alias, definition }) => ({
    alias,
    definition,
    png: await readFile(dir + alias + '.png'),
  })),
)

await test('native release manifest, PNGs and all three pages match the source and shortcut destinations', async () => {
  assert.equal(defaultMenuAlias, 'workspace-menu-daily')
  assert.deepEqual(
    menus.map((m) => m.alias),
    expectedAliases,
  )
  assert.deepEqual(JSON.parse(await readFile(dir + 'manifest.json', 'utf8')), {
    aliases: expectedAliases,
    defaultAlias: defaultMenuAlias,
  })
  for (const [index, menu] of menus.entries()) {
    const { alias, definition, png } = artifacts[index]
    assert.deepEqual(JSON.parse(await readFile(dir + alias + '.json', 'utf8')), definition)
    assert.deepEqual(definition.size, { width: 2500, height: 1686 })
    assert.equal(definition.selected, true)
    assert.deepEqual(png, (await renderRichMenu(menu)).png)
    assert.ok(png.length > 24 && png.length <= 1024 * 1024)
    assert.equal(png.readUInt32BE(16), 2500)
    assert.equal(png.readUInt32BE(20), 1686)
    const areas = definition.areas
    assert.equal(areas.length, 9)
    const tabs = areas.slice(0, 2)
    assert.deepEqual(
      tabs.map(({ action }) => {
        assert.equal(action.type, 'richmenuswitch')
        assert.equal(action.data, 'tab=' + action.richMenuAliasId)
        return action.richMenuAliasId
      }),
      expectedAliases.filter((a) => a !== alias),
    )
    assert.deepEqual(
      areas.slice(2).map(({ action }) => {
        assert.equal(action.type, 'uri')
        return action.uri
      }),
      [...paths[index], ''].map((path) => miniAppUrl() + path),
    )
    assert.deepEqual(
      areas.map((a) => a.bounds),
      menu.panels.filter((p) => p.action).map((p) => p.bounds),
    )
    assert.equal(menu.panels.length, 10)
    for (const [i, { bounds: b }] of menu.panels.entries()) {
      const row = i < 3 ? 0 : i < 6 ? 1 : i < 9 ? 2 : 3
      const col = i % 3
      assert.deepEqual(b, {
        x: [0, 833, 1666][col],
        y: [0, 320, 843, 1366][row],
        width: i === 9 ? 2500 : [833, 833, 834][col],
        height: [320, 523, 523, 320][row],
      })
    }
  }
})

await test('原生發布先清空再上傳，處理配額、殘留與失敗重送', async (t) => {
  const client = new messagingApi.MessagingApiClient({ channelAccessToken: 'fixture' })
  const images = new messagingApi.MessagingApiBlobClient({ channelAccessToken: 'fixture' })
  const names = new Map<string, string>()
  const aliases = new Map<string, string>()
  for (let i = 0; i < 238; i++) names.set(String(i), '歷史選單')
  aliases.set('manual-alias', '2')
  let active = '1'
  let waits = 0
  let created = 0
  let uploads = 0
  let blocked = true
  let throttled = true
  let failUpload = true
  let hideAlias = true
  let hideMenu = false
  t.mock.method(client, 'validateRichMenuObject', () => Promise.resolve())
  t.mock.method(client, 'getRichMenuList', () =>
    Promise.resolve({
      richmenus: [...names]
        .filter(([id]) => !hideMenu || id !== active)
        .map(([richMenuId, name]) => ({ richMenuId, name })),
    }),
  )
  t.mock.method(client, 'getRichMenuAliasList', () =>
    Promise.resolve({
      aliases: [...aliases]
        .filter(([alias]) => !hideAlias || alias !== defaultMenuAlias)
        .map(([richMenuAliasId, richMenuId]) => ({ richMenuAliasId, richMenuId })),
    }),
  )
  t.mock.method(client, 'getDefaultRichMenuId', () =>
    Promise.try(() => {
      if (!active) throw Object.assign(new Error('missing'), { status: 404 })
      return { richMenuId: active }
    }),
  )
  t.mock.method(client, 'cancelDefaultRichMenu', () =>
    Promise.try(() => {
      active = ''
    }),
  )
  t.mock.method(client, 'deleteRichMenuAlias', (alias: string) =>
    Promise.try(() => {
      aliases.delete(alias)
    }),
  )
  t.mock.method(client, 'deleteRichMenu', (id: string) =>
    Promise.try(() => {
      assert.notEqual(active, id)
      assert.ok(![...aliases.values()].includes(id))
      if (throttled) {
        throttled = false
        throw Object.assign(new Error('quota'), { status: 429 })
      }
      if (!blocked || id !== '5') names.delete(id)
    }),
  )
  t.mock.method(client, 'createRichMenu', ({ name }: { name: string }) =>
    Promise.try(() => {
      assert.equal(active, '')
      assert.equal(aliases.size, 0)
      assert.ok([...names.values()].every((value) => value.startsWith('workspace-native-')))
      const richMenuId = 'new-' + ++created
      names.set(richMenuId, name)
      return { richMenuId }
    }),
  )
  t.mock.method(images, 'setRichMenuImage', () =>
    Promise.try(() => {
      if (++uploads === 2 && failUpload) throw new Error('upload failed')
    }),
  )
  t.mock.method(
    client,
    'createRichMenuAlias',
    ({ richMenuAliasId, richMenuId }: { richMenuAliasId: string; richMenuId: string }) =>
      Promise.try(() => {
        assert.equal(names.size, menus.length)
        aliases.set(richMenuAliasId, richMenuId)
      }),
  )
  const activate = t.mock.method(client, 'setDefaultRichMenu', (id: string) =>
    Promise.try(() => {
      active = id
    }),
  )
  const publish = () =>
    publishNative(client, images, artifacts, defaultMenuAlias, () =>
      Promise.try(() => {
        assert.equal(active, '1')
        waits++
      }),
    )

  // Invalid input on the last page must leave the entire live set untouched.
  const broken = artifacts.map((item, index) =>
    index === artifacts.length - 1 ? { ...item, png: Buffer.alloc(0) } : item,
  )
  await assert.rejects(publishNative(client, images, broken, defaultMenuAlias), /PNG/)
  await assert.rejects(publishNative(client, images, artifacts, 'missing'), /發布清單/)
  await assert.rejects(publishNative(client, images, artifacts.slice(1), defaultMenuAlias), /Alias/)
  assert.equal(names.size, 238)
  assert.equal(aliases.get('manual-alias'), '2')
  assert.equal(active, '1')
  assert.equal(created, 0)
  assert.equal(waits, 0)
  await assert.rejects(publish, /尚未清空/)
  assert.equal(waits, 3)
  assert.equal(created, 0)
  blocked = false
  await assert.rejects(publish, /upload failed/)
  assert.equal(active, '')
  assert.equal(aliases.size, 0)
  failUpload = false
  await assert.rejects(publish, /數量不符/)
  assert.equal(activate.mock.callCount(), 0)
  hideAlias = false
  hideMenu = true
  await assert.rejects(publish, /數量不符/)
  hideMenu = false
  const first = await publish()
  const second = await publish()
  assert.deepEqual(second.deletedIds.sort(), Object.values(first.menus).sort())
  assert.equal(names.size, menus.length)
  assert.equal(aliases.size, menus.length)
  assert.equal(active, aliases.get(defaultMenuAlias))
  assert.equal(activate.mock.callCount(), 3)
})
