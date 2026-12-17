import { validMenuAlias } from '../../src/infrastructure/integrations/line/messaging/actions/rich-menu-switch.ts'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { miniAppUrl } from '../../src/infrastructure/integrations/line/index.ts'
import { renderRichMenu } from '../../src/infrastructure/integrations/line/messaging/rich-menu/render.server.ts'
import { join } from 'node:path'
import {
  compileGrid,
  defaultMenuAlias,
  guestMenu,
  guestMenuAlias,
  isGrid,
  nativeMenus,
} from '../../src/infrastructure/integrations/line/messaging/rich-menu/grid.ts'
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
  const { definition, png, svg } = await renderRichMenu(compileGrid(source))
  const output = process.env.RICH_MENU_RENDER_DIR ?? 'dist/rich-menu'
  await mkdir(output, { recursive: true })
  await Promise.all([
    writeFile(join(output, 'menu.json'), JSON.stringify(definition, null, 2) + '\n'),
    writeFile(join(output, 'menu.svg'), svg),
    writeFile(join(output, 'menu.png'), png),
  ])
}

async function renderNative(guest = false) {
  const menus = [...nativeMenus(miniAppUrl()), ...(guest ? [guestMenu()] : [])]
  const dir = guest ? 'dist/line-onboarding' : 'dist/line-native-menu'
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

async function publishRenderedNative(rollout?: 'prepare' | 'activate' | 'rollback') {
  const dir = rollout ? 'dist/line-onboarding' : 'dist/line-native-menu'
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
  if (rollout) {
    const source = [...nativeMenus(miniAppUrl()), guestMenu()]
    if (artifacts.length !== source.length || manifest.defaultAlias !== defaultMenuAlias)
      throw Error('訪客發布清單不完整')
    for (const [i, menu] of source.entries()) {
      const artifact = artifacts[i]
      if (
        artifact.alias !== menu.alias ||
        JSON.stringify(artifact.definition) !== JSON.stringify(menu.definition) ||
        !artifact.png.equals((await renderRichMenu(menu)).png)
      )
        throw Error('訪客發布產物與版本不符')
    }
  }
  const client = await botClient()
  const { basicId, displayName, userId } = await client.getBotInfo()
  if (rollout && (!userId || process.argv[3] !== userId)) throw Error('請明確核對目標 Bot ID')
  console.log(JSON.stringify({ basicId, displayName }))
  const result = await publishNative(
    client,
    client,
    artifacts,
    rollout === 'activate' ? guestMenuAlias : manifest.defaultAlias,
    rollout === 'prepare' ? 'prepare' : 'activate',
  )
  console.log(JSON.stringify(result))
}

const [command] = process.argv.slice(2)
switch (command) {
  case 'render':
    await renderGrid()
    break
  case 'render-onboarding':
    await renderNative(true)
    break
  case 'render-native':
    await renderNative()
    break
  case 'prepare-onboarding':
    await publishRenderedNative('prepare')
    break
  case 'activate-onboarding':
    await publishRenderedNative('activate')
    break
  case 'rollback-onboarding':
    await publishRenderedNative('rollback')
    break
  case 'publish-native':
    await publishRenderedNative()
    break
  default:
    await manageRichMenu(process.argv.slice(2))
}
