import { validMenuAlias } from '../../src/infrastructure/integrations/line/messaging/actions/rich-menu-switch.ts'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createElement as h } from 'react'
import { miniAppUrl } from '../../src/infrastructure/integrations/line/index.ts'
import { PanelArtwork } from '../../src/infrastructure/integrations/line/messaging/rich-menu/artwork.ts'
import { nativeMenus } from '../../src/infrastructure/integrations/line/messaging/rich-menu/native-menu.ts'
import { renderArtwork } from '../../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts'
import { join } from 'node:path'
import { isGrid } from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'
import { renderMenu } from '../../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts'
import { botClient } from '../../src/infrastructure/integrations/line/messaging/client.server.ts'
import { manageRichMenu } from '../../src/infrastructure/integrations/line/messaging/rich-menu/manage-menu.server.ts'
import { publishNative } from '../../src/infrastructure/integrations/line/messaging/rich-menu/publish-native.server.ts'

async function renderGrid() {
  const file = new URL(
    '../../src/infrastructure/integrations/line/messaging/rich-menu/rich-menu.json',
    import.meta.url,
  )
  const source: unknown = JSON.parse(await readFile(file, 'utf8'))
  if (!isGrid(source)) throw new Error('六格選單設定格式錯誤')
  const { menu, png, svg } = await renderMenu(source)
  const output = process.env.RICH_MENU_RENDER_DIR ?? 'dist/rich-menu'
  await mkdir(output, { recursive: true })
  await Promise.all([
    writeFile(join(output, 'menu.json'), JSON.stringify(menu, null, 2) + '\n'),
    writeFile(join(output, 'menu.svg'), svg),
    writeFile(join(output, 'menu.png'), png),
  ])
}

async function renderNative() {
  const menus = nativeMenus(miniAppUrl())
  const dir = 'dist/line-native-menu'
  await mkdir(dir, { recursive: true })
  for (const { alias, definition, panels } of menus) {
    const artwork = h(
      'div',
      { style: { ...definition.size, display: 'flex', position: 'relative' } },
      panels.map(({ tile, bounds }) =>
        h(
          'div',
          {
            key: bounds.x + ':' + bounds.y,
            style: { display: 'flex', position: 'absolute', left: bounds.x, top: bounds.y },
          },
          h(PanelArtwork, { tile, width: bounds.width, height: bounds.height }),
        ),
      ),
    )
    const { png, svg } = await renderArtwork(
      panels.map(({ tile }) => tile),
      artwork,
      definition.size,
    )
    await Promise.all([
      writeFile(dir + '/' + alias + '.png', png),
      writeFile(dir + '/' + alias + '.svg', svg),
      writeFile(dir + '/' + alias + '.json', JSON.stringify(definition, null, 2) + '\n'),
    ])
  }
  await writeFile(
    dir + '/manifest.json',
    JSON.stringify(
      { defaultAlias: menus[0].alias, aliases: menus.map(({ alias }) => alias) },
      null,
      2,
    ) + '\n',
  )
}

async function publishRenderedNative() {
  const dir = 'dist/line-native-menu'
  const manifest = JSON.parse(await readFile(dir + '/manifest.json', 'utf8'))
  if (
    !Array.isArray(manifest.aliases) ||
    manifest.aliases.some((alias: unknown) => !validMenuAlias(alias))
  )
    throw new Error('無效的 LINE 選單發布清單')
  const artifacts = await Promise.all(
    manifest.aliases.map(async (alias: string) => {
      const [definition, png] = await Promise.all([
        readFile(join(dir, alias + '.json'), 'utf8'),
        readFile(join(dir, alias + '.png')),
      ])
      return { alias, definition: JSON.parse(definition), png }
    }),
  )
  const client = await botClient()
  const { basicId, displayName } = await client.getBotInfo()
  console.log(JSON.stringify({ basicId, displayName }))
  const result = await publishNative(client, client, artifacts, manifest.defaultAlias)
  console.log(JSON.stringify(result))
}

const [command] = process.argv.slice(2)
switch (command) {
  case 'render':
    await renderGrid()
    break
  case 'render-native':
    await renderNative()
    break
  case 'publish-native':
    await publishRenderedNative()
    break
  default:
    await manageRichMenu(process.argv.slice(2))
}
