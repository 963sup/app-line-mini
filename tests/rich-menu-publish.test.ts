import assert from 'node:assert/strict'
import test from 'node:test'
import { messagingApi } from '@line/bot-sdk'
import { publishGrid } from '../src/infrastructure/integrations/line/messaging/rich-menu/publish-grid.server.ts'

void test('上傳失敗時保留舊預設；相同產物再次發布時跳過', async (t) => {
  const config = { channelAccessToken: 'test' }
  const client = new messagingApi.MessagingApiClient(config)
  const images = new messagingApi.MessagingApiBlobClient(config)
  let active = 'old'
  let name = ''
  let fail = true
  t.mock.method(client, 'validateRichMenuObject', async () => {})
  t.mock.method(client, 'getDefaultRichMenuId', () => Promise.resolve({ richMenuId: active }))
  t.mock.method(client, 'getRichMenu', () =>
    Promise.resolve({ name: active === 'old' ? 'previous' : name }),
  )
  const create = t.mock.method(client, 'createRichMenu', (menu: { name: string }) =>
    Promise.try(() => {
      name = menu.name
      return { richMenuId: 'new' }
    }),
  )
  t.mock.method(images, 'setRichMenuImage', () =>
    Promise.try(() => {
      if (fail) throw Error('upload')
    }),
  )
  const activate = t.mock.method(client, 'setDefaultRichMenu', (id: string) =>
    Promise.try(() => {
      active = id
    }),
  )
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

void test('選單切換使用精確版型與有效 LINE Alias', async () => {
  const { gridMenu } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts')
  const tiles = Array.from({ length: 6 }, () => ({
    title: '下一頁',
    icon: 'dashboard',
    color: '#195442',
    kind: 'alias' as const,
    value: 'next-menu',
  }))
  const menu = gridMenu(tiles)
  assert.deepEqual(menu.areas?.[5], {
    bounds: { x: 1666, y: 843, width: 834, height: 843 },
    action: {
      type: 'richmenuswitch',
      label: '下一頁',
      richMenuAliasId: 'next-menu',
      data: 'alias=next-menu',
    },
  })
  tiles[0].value = 'Invalid/alias'
  assert.throws(() => gridMenu(tiles), /第 1 格/)
})

void test('原生選單展開、跨頁、收合均指向同一契約中的 Alias', async () => {
  const { nativeMenus } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/native-menu.ts')
  const [compact, first, second] = nativeMenus('https://miniapp.line.me/example', [
    { alias: 'first', title: '第一頁', sections: [] },
    { alias: 'second', title: '第二頁', sections: [] },
  ])
  assert.equal(compact.definition.size.height, 250)
  assert.equal(compact.definition.areas[0].action.type, 'richmenuswitch')
  assert.deepEqual(first.definition.areas[0].action, {
    type: 'richmenuswitch',
    label: '第二頁',
    richMenuAliasId: 'second',
    data: 'tab=second',
  })
  assert.ok(
    second.definition.areas.some(
      ({ action }) => action.type === 'richmenuswitch' && action.richMenuAliasId === compact.alias,
    ),
  )
  assert.ok(second.definition.areas.some(({ action }) => action.type === 'uri'))
})

void test('原生選單完成全部上傳才切換，重送沿用現有 Alias', async (t) => {
  const { publishNative } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/publish-native.server.ts')
  const { nativeMenus } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/native-menu.ts')
  const client = new messagingApi.MessagingApiClient({ channelAccessToken: 'fixture' })
  const images = new messagingApi.MessagingApiBlobClient({ channelAccessToken: 'fixture' })
  const names = new Map<string, string>()
  const aliases = new Map<string, string>()
  const menus = nativeMenus('https://miniapp.line.me/example')
  const artifacts = menus.map(({ alias, definition }) => {
    const png = Buffer.alloc(24)
    Buffer.from('89504e470d0a1a0a', 'hex').copy(png)
    png.writeUInt32BE(definition.size.width, 16)
    png.writeUInt32BE(definition.size.height, 20)
    return { alias, definition, png }
  })
  const legacyId = 'richmenu-' + 'a'.repeat(32)
  const aliasProtectedId = 'richmenu-' + 'b'.repeat(32)
  aliases.set('manual-alias', aliasProtectedId)
  let active = legacyId
  let uploads = 0
  let fail = true
  t.mock.method(client, 'validateRichMenuObject', async () => {})
  let hidePublishedAlias = true
  t.mock.method(client, 'getRichMenuAliasList', () =>
    Promise.resolve({
      aliases: [...aliases]
        .filter(([alias]) => !hidePublishedAlias || alias !== menus[0].alias)
        .map(([richMenuAliasId, richMenuId]) => ({ richMenuAliasId, richMenuId })),
    }),
  )
  t.mock.method(client, 'getRichMenu', (id: string) => Promise.resolve({ name: names.get(id) }))
  t.mock.method(client, 'createRichMenu', ({ name }: { name: string }) =>
    Promise.try(() => {
      const id = String(names.size + 1)
      names.set(id, name)
      return { richMenuId: id }
    }),
  )
  t.mock.method(images, 'setRichMenuImage', () =>
    Promise.try(() => {
      if (++uploads === 2 && fail) throw new Error('upload failed')
    }),
  )
  t.mock.method(
    client,
    'createRichMenuAlias',
    ({ richMenuAliasId, richMenuId }: { richMenuAliasId: string; richMenuId: string }) =>
      Promise.try(() => {
        aliases.set(richMenuAliasId, richMenuId)
      }),
  )
  t.mock.method(client, 'getDefaultRichMenuId', () => Promise.resolve({ richMenuId: active }))
  const activate = t.mock.method(client, 'setDefaultRichMenu', (id: string) =>
    Promise.try(() => {
      active = id
    }),
  )
  const removed: Array<string> = []
  let keepRetiredMenu = true
  t.mock.method(client, 'getRichMenuList', () =>
    Promise.resolve({
      richmenus: [
        { richMenuId: 'old', name: 'workspace-native-' + 'a'.repeat(64) },
        { richMenuId: legacyId, name: '舊版預設選單' },
        {
          richMenuId: aliasProtectedId,
          name: 'workspace-native-' + 'd'.repeat(64),
        },
        { richMenuId: 'manual', name: '手動選單', chatBarText: '活動' },
        ...[...names].map(([richMenuId, name]) => ({ richMenuId, name })),
      ].filter(({ richMenuId }) => !removed.includes(richMenuId)),
    }),
  )
  t.mock.method(client, 'deleteRichMenu', (id: string) =>
    Promise.try(() => {
      assert.notEqual(active, legacyId)
      assert.ok(![...aliases.values()].includes(id))
      if (keepRetiredMenu && id === 'old') return
      removed.push(id)
    }),
  )
  const publish = () => publishNative(client, images, artifacts, menus[0].alias)

  await assert.rejects(publish, /upload failed/)
  assert.equal(active, legacyId)
  assert.equal(aliases.size, 1)
  assert.deepEqual(removed, [])
  fail = false
  await assert.rejects(publish, /LINE 尚未確認新版選單 Alias/)
  assert.equal(active, legacyId)
  assert.equal(activate.mock.callCount(), 0)
  hidePublishedAlias = false
  await assert.rejects(publish, /LINE 仍存在已淘汰的選單：old/)
  keepRetiredMenu = false
  await publish()
  await publish()
  assert.equal(aliases.size, menus.length + 1)
  assert.equal(activate.mock.callCount(), 1)
  assert.equal(uploads, menus.length + 2)
  assert.deepEqual(
    removed.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['1', '2', 'old'],
  )
})

void test('三個頁籤的六格功能與固定操作熱區完整覆蓋版型', async () => {
  const { nativeMenus } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/native-menu.ts')
  const menus = nativeMenus('https://miniapp.line.me/example')
  const titles = [
    ['進度', '問題', '討論', '協作', '通報', '知識'],
    ['簽到', '休息', '簽退', '審查', '移動', '排程'],
    ['請假', '加班', '異動', '費用', '預約', '紀錄'],
  ]
  for (const [index, menu] of menus.slice(1).entries()) {
    assert.deepEqual(
      menu.panels.slice(0, 3).map(({ tile }) => tile.title),
      ['業務', '日常', '服務'],
    )
    assert.deepEqual(
      menu.panels.slice(3, 9).map(({ tile }) => tile.title),
      titles[index],
    )
    assert.deepEqual(menu.panels.slice(-2), menus[1].panels.slice(-2))
    assert.equal(
      menu.panels.reduce((area, { bounds }) => area + bounds.width * bounds.height, 0),
      2500 * 1686,
    )
    assert.deepEqual(menu.panels[8].bounds, { x: 1666, y: 843, width: 834, height: 523 })
    for (const panel of menu.panels.slice(3, 9)) {
      assert.equal(panel.bounds.height, 523)
      assert.ok(panel.tile.icon)
      if (panel.action?.type === 'message') assert.match(panel.action.text ?? '', /尚未開放$/)
    }
  }
  // Every tile has either the intended existing destination or an explicit unavailable message.
  const destinations = [
    [
      '/dashboard',
      '/browse/issues',
      '/browse/discussions',
      '/browse/projects',
      '/tools/announcements',
      '/browse/repositories',
    ],
    ['', '', '', '', '', '/tools/calendar'],
    ['', '', '', '/tools/finance-applications', '', '/feed'],
  ]
  for (const [index, menu] of menus.slice(1).entries()) {
    for (const [tileIndex, panel] of menu.panels.slice(3, 9).entries()) {
      const path = destinations[index][tileIndex]
      assert.deepEqual(
        panel.action,
        path
          ? {
              type: 'uri',
              label: titles[index][tileIndex],
              uri: 'https://miniapp.line.me/example' + path,
            }
          : {
              type: 'message',
              label: titles[index][tileIndex],
              text: titles[index][tileIndex] + '尚未開放',
            },
      )
    }
  }
  assert.deepEqual(
    menus.map((menu) => menu.alias),
    [
      'workspace-menu-compact',
      'workspace-menu-main',
      'workspace-menu-daily',
      'workspace-menu-requests',
    ],
  )
})
