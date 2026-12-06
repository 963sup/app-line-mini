import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { isGrid } from '../../src/integrations/line/messaging/rich-menu/grid.ts'
import { renderMenu } from '../../src/integrations/line/messaging/rich-menu/render.server.ts'

const file = new URL('../../src/integrations/line/messaging/rich-menu/rich-menu.json', import.meta.url)
const source: unknown = JSON.parse(await readFile(file, 'utf8'))
if (!isGrid(source)) throw new Error('六格選單設定格式錯誤')
const { menu, png, svg } = await renderMenu(source)
await mkdir('dist/rich-menu', { recursive: true })
await Promise.all([
  writeFile('dist/rich-menu/menu.json', JSON.stringify(menu, null, 2) + '\n'),
  writeFile('dist/rich-menu/menu.svg', svg),
  writeFile('dist/rich-menu/menu.png', png),
])
