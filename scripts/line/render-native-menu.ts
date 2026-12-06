import { createElement as h } from 'react'
import { mkdir, writeFile } from 'node:fs/promises'
import { miniAppUrl, required } from '../../src/integrations/line/config.server.ts'
import { PanelArtwork } from '../../src/integrations/line/messaging/rich-menu/artwork.ts'
import { nativeMenus } from '../../src/integrations/line/messaging/rich-menu/native-menu.ts'
import { renderArtwork } from '../../src/integrations/line/messaging/rich-menu/render.server.ts'

const menus = nativeMenus(miniAppUrl(required('VITE_LIFF_ID')))
const dir = 'dist/line-native-menu'
await mkdir(dir, { recursive: true })
for (const { alias, definition, panels } of menus) {
  const artwork = h('div', { style: { ...definition.size, display: 'flex', position: 'relative' } },
    panels.map(({ tile, bounds }) => h('div', {
      key: bounds.x + ':' + bounds.y,
      style: { display: 'flex', position: 'absolute', left: bounds.x, top: bounds.y },
    }, h(PanelArtwork, { tile, width: bounds.width, height: bounds.height }))))
  const { png, svg } = await renderArtwork(panels.map(({ tile }) => tile), artwork, definition.size)
  await Promise.all([
    writeFile(dir + '/' + alias + '.png', png),
    writeFile(dir + '/' + alias + '.svg', svg),
    writeFile(dir + '/' + alias + '.json', JSON.stringify(definition, null, 2) + '\n'),
  ])
}
await writeFile(dir + '/manifest.json', JSON.stringify({ defaultAlias: menus[0].alias, aliases: menus.map(({ alias }) => alias) }, null, 2) + '\n')
