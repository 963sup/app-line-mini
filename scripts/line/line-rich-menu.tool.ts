import { isValidMenuAlias } from '../../src/infrastructure/integrations/line/messaging/actions/line-rich-menu-switch.protocol.ts'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { miniAppUrl } from '../../src/infrastructure/integrations/line/mini-app/line-url.protocol.ts'
import { renderRichMenu } from '../../src/infrastructure/integrations/line/messaging/rich-menu/line-render.server.ts'
import { join } from 'node:path'
import {
  defaultMenuAlias,
  nativeMenus,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts'
import { botClient } from '../../src/infrastructure/integrations/line/messaging/line-client.server.ts'
import { manageRichMenu } from '../../src/infrastructure/integrations/line/messaging/rich-menu/line-manage-menu.server.ts'
import { publishNative } from '../../src/infrastructure/integrations/line/messaging/rich-menu/line-publish-native.server.ts'

// Preserve the single-artifact CLI contract using the default native page.
async function renderDefaultPage() {
  const menu = nativeMenus(miniAppUrl()).find((page) => page.alias === defaultMenuAlias)
  if (!menu) throw new Error('找不到預設選單')
  const { definition, png, svg } = await renderRichMenu(menu)
  const output = process.env.RICH_MENU_RENDER_DIR ?? 'dist/rich-menu'
  await mkdir(output, { recursive: true })
  await Promise.all([
    writeFile(join(output, 'menu.json'), JSON.stringify(definition, null, 2) + '\n'),
    writeFile(join(output, 'menu.svg'), svg),
    writeFile(join(output, 'menu.png'), png),
  ])
}

async function renderNative() {
  const menus = nativeMenus(miniAppUrl())
  const dir = 'dist/line-native-menu'
  await mkdir(dir, { recursive: true })
  for (const menu of menus) {
    const { alias } = menu
    const { definition, png, svg } = await renderRichMenu(menu)
    await Promise.all([
      writeFile(dir + '/' + alias + '.png', png),
      writeFile(dir + '/' + alias + '.svg', svg),
      writeFile(dir + '/' + alias + '.json', JSON.stringify(definition, null, 2) + '\n'),
    ])
  }
  await writeFile(
    dir + '/manifest.json',
    JSON.stringify(
      { defaultAlias: defaultMenuAlias, aliases: menus.map(({ alias }) => alias) },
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
    manifest.aliases.some((alias: unknown) => !isValidMenuAlias(alias))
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
  const source = nativeMenus(miniAppUrl())
  if (manifest.defaultAlias !== defaultMenuAlias || artifacts.length !== source.length)
    throw new Error('正式選單發布清單不完整')
  for (const [index, menu] of source.entries()) {
    const artifact = artifacts[index]
    if (
      artifact.alias !== menu.alias ||
      JSON.stringify(artifact.definition) !== JSON.stringify(menu.definition) ||
      !artifact.png.equals((await renderRichMenu(menu)).png)
    )
      throw new Error('正式選單產物與版本不符')
  }
  const client = await botClient()
  const { basicId, displayName } = await client.getBotInfo()
  console.log(JSON.stringify({ basicId, displayName }))
  const result = await publishNative(client, client, artifacts, manifest.defaultAlias)
  console.log(JSON.stringify(result))
}

const [command] = process.argv.slice(2)
switch (command) {
  case 'render':
    await renderDefaultPage()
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
