import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { messagingApi } from '@line/bot-sdk'
import {
  compileGrid,
  defaultMenuAlias,
  gridMenu,
  guestMenuAlias,
  nativeMenus,
} from '../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'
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

void test('選單切換使用精確版型與有效 LINE Alias', () => {
  const tiles = Array.from({ length: 6 }, () => ({
    title: '下一頁',
    icon: 'dashboard',
    color: '#195442',
    kind: 'alias' as const,
    value: 'next-menu',
  }))
  const menu = gridMenu(tiles)
  assert.deepEqual(menu.areas[5], {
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

void test('Grid 與 Native 共用動作內容限制，Alias 作用域仍獨立', () => {
  const appUrl = 'https://miniapp.line.me/example'
  const tile = { title: '訊息', icon: 'tasks', color: '#ffffff', kind: 'message' as const }
  for (const value of ['', ' ', 'x'.repeat(301)]) {
    const sections = Array.from({ length: 6 }, () => ({ ...tile, value }))
    assert.throws(() => gridMenu(sections))
    assert.throws(() => nativeMenus(appUrl, [{ alias: 'first', title: '第一頁', sections }]))
  }
  for (const value of ['正常', 'x'.repeat(300)]) {
    const sections = Array.from({ length: 6 }, () => ({ ...tile, value }))
    assert.equal(gridMenu(sections).areas[0].action.type, 'message')
    assert.equal(
      nativeMenus(appUrl, [{ alias: 'first', title: '第一頁', sections }])[0].definition.areas[0]
        .action.type,
      'message',
    )
  }
  const sections = Array.from({ length: 6 }, () => ({
    ...tile,
    kind: 'alias' as const,
    value: 'external',
  }))
  assert.equal(gridMenu(sections).areas[0].action.type, 'richmenuswitch')
  assert.throws(
    () => nativeMenus(appUrl, [{ alias: 'first', title: '第一頁', sections }]),
    /未知的 Rich Menu Alias/,
  )
  const grid = compileGrid(sections)
  assert.deepEqual(
    grid.panels.map(({ bounds, action }) => ({ bounds, action })),
    grid.definition.areas,
  )
  const native = nativeMenus(appUrl, [{ alias: 'external', title: '第一頁', sections }])[0]
  assert.deepEqual(
    native.panels.flatMap(({ bounds, action }) => (action ? [{ bounds, action }] : [])),
    native.definition.areas,
  )
})

void test('原生選單預設展開、跨頁均指向同一契約中的 Alias', () => {
  const [first, second] = nativeMenus('https://miniapp.line.me/example', [
    { alias: 'first', title: '第一頁', sections: [] },
    { alias: 'second', title: '第二頁', sections: [] },
  ])
  assert.equal(first.definition.size.height, 1686)
  assert.deepEqual(first.definition.areas[0].action, {
    type: 'richmenuswitch',
    label: '第二頁',
    richMenuAliasId: 'second',
    data: 'tab=second',
  })
  assert.ok(
    second.definition.areas.some(
      ({ action }) => action.type === 'richmenuswitch' && action.richMenuAliasId === first.alias,
    ),
  )
  assert.ok(second.definition.areas.some(({ action }) => action.type === 'uri'))
})

void test('原生選單完成全部上傳才切換，重送沿用現有 Alias', async (t) => {
  const { publishNative } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/publish-native.server.ts')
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
        .filter(([alias]) => !hidePublishedAlias || alias !== defaultMenuAlias)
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
  let omitDesiredMenu = false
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
      ].filter(
        ({ richMenuId }) =>
          !removed.includes(richMenuId) && (!omitDesiredMenu || richMenuId !== active),
      ),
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
  const publish = () => publishNative(client, images, artifacts, defaultMenuAlias)

  await assert.rejects(publish, /upload failed/)
  assert.equal(active, legacyId)
  assert.equal(aliases.size, 1)
  assert.deepEqual(removed, [])
  fail = false
  await assert.rejects(publish, /LINE 尚未確認新版選單 Alias/)
  assert.equal(active, legacyId)
  assert.equal(activate.mock.callCount(), 0)
  hidePublishedAlias = false
  await publishNative(client, images, artifacts, defaultMenuAlias, 'prepare')
  assert.equal(active, legacyId)
  assert.equal(activate.mock.callCount(), 0)
  assert.deepEqual(removed, [])
  omitDesiredMenu = true
  await assert.rejects(publish, /LINE.*缺少新版選單/)
  assert.deepEqual(removed, [])
  omitDesiredMenu = false
  await assert.rejects(publish, /LINE 仍存在已淘汰的選單：old/)
  keepRetiredMenu = false
  await publish()
  await publish()
  assert.equal(aliases.size, menus.length + 1)
  assert.equal(active, aliases.get('workspace-menu-daily'))
  assert.equal(activate.mock.callCount(), 1)
  assert.equal(uploads, menus.length + 2)
  const onboarding = [...artifacts, { ...artifacts[0], alias: guestMenuAlias }]
  await assert.rejects(publishNative(client, images, onboarding, guestMenuAlias), /尚未準備/)
  await publishNative(client, images, onboarding, guestMenuAlias, 'prepare')
  const daily = active
  await assert.rejects(publish, /完整發布清單/)
  assert.equal(active, daily)
  await publishNative(client, images, onboarding, guestMenuAlias)
  assert.equal(active, aliases.get(guestMenuAlias))
  await publishNative(client, images, onboarding, defaultMenuAlias)
  assert.equal(active, daily)
  assert.equal(uploads, menus.length + 3)
  assert.deepEqual(
    removed.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    ['1', '2', 'old'],
  )
})

void test('三個頁籤的六格功能與固定操作熱區完整覆蓋版型', () => {
  const menus = nativeMenus('https://miniapp.line.me/example')
  const titles = [
    ['進度', '問題', '討論', '專案', '排程', '知識'],
    ['簽到', '移動', '簽退', '待辦', '休息', '通報'],
    ['請假', '審批', '補卡', '費用', '預約', '公告'],
  ]
  for (const [index, menu] of menus.entries()) {
    assert.deepEqual(
      menu.panels.slice(0, 3).map(({ tile }) => tile.title),
      ['業務', '日常', '服務'],
    )
    assert.deepEqual(
      menu.panels.slice(3, 9).map(({ tile }) => tile.title),
      titles[index],
    )
    assert.equal(menu.definition.selected, true)
    assert.equal(menu.panels.length, 10)
    assert.deepEqual(
      menu.panels.slice(0, 3).map((p) => p.bounds.width),
      [833, 833, 834],
    )
    assert.deepEqual(menu.panels[9].bounds, { x: 0, y: 1366, width: 2500, height: 320 })
    assert.deepEqual(menu.panels[9].action, {
      type: 'uri',
      label: '開啟 MINI App',
      uri: 'https://miniapp.line.me/example',
    })
    assert.equal(
      menu.panels.reduce((area, { bounds }) => area + bounds.width * bounds.height, 0),
      2500 * 1686,
    )
    assert.deepEqual(menu.panels[8].bounds, { x: 1666, y: 843, width: 834, height: 523 })
    for (const panel of menu.panels.slice(3, 9)) {
      assert.equal(panel.bounds.height, 523)
      assert.ok(panel.tile.icon)
      assert.equal(panel.action?.type, 'uri')
    }
  }
  // Every official tile has its intended canonical destination.
  const destinations = [
    [
      '/dashboard',
      '/browse/issues',
      '/browse/discussions',
      '/browse/projects',
      '/calendar',
      '/browse/repositories?destination=wiki',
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
      '/quick/participation?action=review',
      '/quick/participation?action=correction',
      '/finance/applications',
      '/quick/appointment',
      '/feed',
    ],
  ]
  for (const [index, menu] of menus.entries()) {
    const areas = menu.definition.areas
    assert.equal(areas.length, 9, menu.alias) // Two switches, six URI actions and the footer.
    for (const [tileIndex, path] of destinations[index].entries()) {
      const panel = menu.panels[3 + tileIndex]
      const column = tileIndex % 3
      const bounds = {
        x: [0, 833, 1666][column],
        y: tileIndex < 3 ? 320 : 843,
        width: column === 2 ? 834 : 833,
        height: 523,
      }
      const action = {
        type: 'uri',
        label: titles[index][tileIndex],
        uri: 'https://miniapp.line.me/example' + path,
      }
      const location = menu.alias + ' ' + action.label
      assert.deepEqual(panel.bounds, bounds, location)
      assert.deepEqual(panel.action, action, location)
      // Check the LINE request separately from the rendered panel at the same position.
      const area = areas.find(({ bounds: b }) => b.x === bounds.x && b.y === bounds.y)
      assert.deepEqual(area, { bounds, action }, location)
    }
  }
  assert.deepEqual(
    menus.map((menu) => menu.alias),
    ['workspace-menu-main', 'workspace-menu-daily', 'workspace-menu-requests'],
  )
})

void test('native destinations use registered canonical routes without retired Tools routes', () => {
  const generated = readFileSync(new URL('../src/routeTree.gen.ts', import.meta.url), 'utf8')
  const paths = new Set(Array.from(generated.matchAll(/fullPath: '([^']+)'/g), ([, path]) => path))
  for (const path of [
    '/tasks',
    '/calendar',
    '/announcements',
    '/chat-import',
    '/geolocation',
    '/templates',
    '/finance/applications',
    '/finance/approvals',
    '/finance/budget',
    '/finance/ledger',
    '/finance/reconciliation',
    '/quick/participation',
    '/quick/report',
    '/quick/appointment',
  ]) {
    assert.ok(paths.has(path), path)
  }
  assert.ok([...paths].every((path) => !/^\/(tools|playground)(\/|$)/.test(path)))
  for (const page of nativeMenus('https://miniapp.line.me/example')) {
    for (const { action } of page.panels.slice(3, 9)) {
      if (action?.type !== 'uri') continue
      assert.ok(action.uri)
      const path = new URL(action.uri).pathname.replace(/^\/example/, '')
      assert.ok(
        paths.has(path) ||
          (/^\/browse\/(issues|repositories|projects|discussions)$/.test(path) &&
            paths.has('/browse/$section')),
        path,
      )
    }
  }
})

void test('訪客獨立編譯，三個熱區與畫稿一致，註冊不走舊 postback', async () => {
  const { guestMenu } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts')
  const { renderRichMenu } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts')
  const app = 'https://miniapp.line.me/example'
  const guest = guestMenu(app)
  assert.equal(nativeMenus(app).length, 3)
  assert.deepEqual(
    guest.definition.areas.map((a) => a.action),
    [
      { type: 'message', label: '開始註冊', text: '註冊' },
      { type: 'uri', label: '接受邀請', uri: app + '/notifications' },
      { type: 'message', label: '使用說明', text: '選單說明' },
    ],
  )
  assert.deepEqual(
    guest.panels.map(({ bounds, action }) => ({ bounds, action })),
    guest.definition.areas,
  )
  assert.throws(() => guestMenu('http://untrusted.example'))
  const { png } = await renderRichMenu(guest)
  assert.equal(png.readUInt32BE(16), 2500)
  assert.equal(png.readUInt32BE(20), 1686)
  assert.ok(png.length <= 1024 * 1024)
})

void test('個人選單重播、解除、錯序、未確認與無關選單保護', async () => {
  const { syncUserMenu } =
    await import('../src/infrastructure/integrations/line/messaging/rich-menu/user-menu.server.ts')
  const user = 'U' + '0'.repeat(32)
  let state: 'registered' | 'unregistered' | 'conflict' = 'registered'
  let active: string | undefined
  let writes = 0
  let drop = false
  let liveDefault = 'daily'
  let enabled = false
  const request = (path: string, method = 'GET', field = 'richMenuId') =>
    Promise.try(() => {
      if (path.endsWith('/all/richmenu')) return liveDefault
      if (path.endsWith('-guest')) return enabled ? 'guest' : undefined
      if (path.endsWith('-daily')) return 'daily'
      if (field === 'name')
        return active === 'manual' ? 'external' : 'workspace-native-' + 'b'.repeat(64)
      if (method === 'GET') return active
      writes++
      if (!drop) active = method === 'POST' ? path.split('/').at(-1) : undefined
      return undefined
    })
  const run = () => syncUserMenu(user, () => Promise.resolve(state), request)
  assert.equal(await run(), 'inactive')
  enabled = true
  assert.equal(await run(), 'confirmed')
  assert.equal(await run(), 'confirmed')
  assert.equal(writes, 1)
  state = 'conflict'
  assert.equal(await run(), 'conflict')
  state = 'unregistered'
  assert.equal(await run(), 'inactive')
  assert.equal(active, 'daily')
  assert.equal(writes, 1)
  liveDefault = 'guest'
  assert.equal(await run(), 'confirmed')
  assert.equal(active, undefined)
  assert.equal(writes, 2)
  state = 'registered'
  drop = true
  assert.equal(await run(), 'unconfirmed')
  active = 'manual'
  assert.equal(await run(), 'unmanaged')
  active = undefined
  let reads = 0
  assert.equal(
    await syncUserMenu(
      user,
      () => Promise.resolve(++reads === 1 ? 'registered' : 'unregistered'),
      request,
    ),
    'confirmed',
  )
  assert.equal(writes, 4)
  drop = false
  const registered = () => Promise.resolve('registered' as const)
  assert.equal(
    await syncUserMenu(user, registered, async (path, method, field) => {
      const result = await request(path, method, field)
      if (method === 'POST') throw Error('lost acknowledgement')
      return result
    }),
    'confirmed',
  )
  assert.equal(writes, 5)
  active = undefined
  let blocked = 0
  await assert.rejects(
    syncUserMenu(user, registered, (path, method, field) => {
      if (method === 'POST') {
        blocked++
        return Promise.reject(429)
      }
      return request(path, method, field)
    }),
    (error: unknown) => error === 429,
  )
  assert.equal(blocked, 1)
  await assert.rejects(syncUserMenu('invalid', () => Promise.resolve(state), request))
})
